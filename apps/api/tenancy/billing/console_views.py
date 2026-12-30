"""Billing in the console, ``/api/platform/billing/``. Support may read;
only an Owner may change anything about money."""
import csv
from datetime import datetime, time
from zoneinfo import ZoneInfo

from django.conf import settings
from django.db import transaction
from django.db.models import F, Q, Sum
from django.http import StreamingHttpResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.response import Response

from ems.api.exceptions import CodedAPIException, Conflict
from ems.api.pagination import DefaultPagination
from tenancy import audit
from tenancy.billing import analytics, bachs, documents, history, ledger
from tenancy.billing.history import platform_actor
from tenancy.billing.models import (
    BachsEvent,
    BillingAccount,
    BillingCycle,
    BillingDocument,
    BillingEvent,
    Invoice,
    Payment,
)
from tenancy.billing.money import display
from tenancy.billing.views_common import (
    NairaField,
    event_row,
    file_response,
    invoice_detail,
    invoice_row,
    payment_row,
    save_document,
)
from tenancy.models import School
from tenancy.permissions import IsPlatformOwner, IsPlatformStaff
from tenancy.views import PlatformView


class BachsUnavailable(CodedAPIException):
    status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    default_detail = "Bachs could not be reached, so nothing was issued. Try again."
    default_code = "bachs_unavailable"


class BillingConsoleView(PlatformView):
    def get_permissions(self):
        if self.request.method in ("GET", "HEAD", "OPTIONS"):
            return [IsPlatformStaff()]
        return [IsPlatformOwner()]

    def paginate(self, queryset, row):
        paginator = DefaultPagination()
        page = paginator.paginate_queryset(queryset, self.request, view=self)
        return paginator.get_paginated_response([row(item) for item in page])


def _valid(serializer_class, request):
    serializer = serializer_class(data=request.data)
    serializer.is_valid(raise_exception=True)
    return serializer.validated_data


def _school(pk):
    return get_object_or_404(School.objects.exclude(schema_name="public"), pk=pk)


def _invoice(number):
    return get_object_or_404(Invoice.objects.select_related("school"), number=number)


def _invoice_response(invoice, code=status.HTTP_200_OK):
    invoice = _invoice(invoice.number)
    events = invoice.events.select_related("invoice", "school")
    return Response(invoice_detail(invoice, events=events), status=code)


def _bank():
    if not ledger.configured():
        raise Conflict(
            "Billing isn't set up on the server yet: the seller's details or the Bachs keys "
            "are missing."
        )
    try:
        return bachs.transfer_account()
    except bachs.BachsError as exc:
        raise BachsUnavailable() from exc


class OverviewView(BillingConsoleView):
    def get(self, request):
        unpaid = Invoice.objects.filter(status=Invoice.Status.OPEN)
        billed = unpaid.aggregate(total=Sum("total_kobo"))["total"] or 0
        received = (
            Payment.objects.filter(
                invoice__in=unpaid, status=Payment.Status.CONFIRMED
            ).aggregate(total=Sum("amount_kobo"))["total"]
            or 0
        )
        today = timezone.now().date()
        off = (
            School.objects.filter(
                status=School.Status.ACTIVE, is_demo=False, billing_account__enabled=False
            ).order_by("name")
        )
        stuck = BachsEvent.objects.filter(processed_at__isnull=True).order_by("received_at")
        return Response(
            {
                "configured": ledger.configured(),
                "live": bachs.is_live(),
                "owed_kobo": billed - received,
                "unpaid": unpaid.count(),
                "overdue": unpaid.filter(due_on__lt=today).count(),
                "to_review": Payment.objects.filter(status=Payment.Status.PENDING).count(),
                # Schools that will not be invoiced, so none is forgotten.
                "not_billed": [
                    {"id": s.pk, "name": s.name, "why": why}
                    for s in ledger.billable() if (why := ledger.missing(s))
                ] + [{"id": s.pk, "name": s.name, "why": "off"} for s in off],
                "stuck_events": [
                    {"id": e.pk, "event_id": e.event_id, "type": e.type, "error": e.error,
                     "received_at": e.received_at}
                    for e in stuck[:20]
                ],
            }
        )


class AnalyticsView(BillingConsoleView):
    """Invoiced, received and owed, over the last 6, 12 or 24 months."""

    def get(self, request):
        months = request.query_params.get("months")
        return Response(analytics.report(int(months) if months in ("6", "24") else 12))


class InvoiceListView(BillingConsoleView):
    def get(self, request):
        queryset = Invoice.objects.select_related("school")
        params = request.query_params
        if params.get("status") == "overdue":
            queryset = queryset.filter(
                status=Invoice.Status.OPEN, due_on__lt=timezone.now().date()
            )
        elif params.get("status") in Invoice.Status.values:
            queryset = queryset.filter(status=params["status"])
        if params.get("school", "").isdigit():
            queryset = queryset.filter(school_id=int(params["school"]))
        if q := params.get("q", "").strip():
            queryset = queryset.filter(Q(number__icontains=q) | Q(school__name__icontains=q))
        return self.paginate(queryset, invoice_row)


class InvoiceDetailView(BillingConsoleView):
    def get(self, request, number):
        return _invoice_response(_invoice(number))


class InvoicePdfView(BillingConsoleView):
    def get(self, request, number):
        invoice = _invoice(number)
        return file_response(documents.invoice(invoice), f"{number}.pdf")


class ReceiptPdfView(BillingConsoleView):
    def get(self, request, number):
        payment = get_object_or_404(
            Payment.objects.select_related("invoice__school"), receipt_number=number
        )
        return file_response(documents.receipt(payment), f"{number}.pdf")


class DocumentView(BillingConsoleView):
    def get(self, request, pk):
        document = get_object_or_404(BillingDocument, pk=pk)
        return file_response(document.content, document.filename, document.content_type)


class _ReasonSerializer(serializers.Serializer):
    reason = serializers.CharField(max_length=1000)


class _ExtendSerializer(_ReasonSerializer):
    suspend_on = serializers.DateField()


class InvoiceVoidView(BillingConsoleView):
    def post(self, request, number):
        data = _valid(_ReasonSerializer, request)
        invoice = _invoice(number)
        with transaction.atomic():
            ledger.void(invoice.pk, data["reason"], platform_actor(request))
            audit.record(
                request, "invoice_voided", invoice.school, invoice=number, reason=data["reason"]
            )
        return _invoice_response(invoice)


class InvoiceExtendView(BillingConsoleView):
    def post(self, request, number):
        data = _valid(_ExtendSerializer, request)
        invoice = _invoice(number)
        with transaction.atomic():
            ledger.extend(invoice.pk, data["suspend_on"], data["reason"], platform_actor(request))
            audit.record(
                request, "invoice_deadline_extended", invoice.school, invoice=number,
                suspend_on=str(data["suspend_on"]), reason=data["reason"],
            )
        return _invoice_response(invoice)


class _ManualPaymentSerializer(serializers.Serializer):
    amount = NairaField()
    received_on = serializers.DateField()
    reference = serializers.CharField(max_length=128)
    note = serializers.CharField(max_length=1000)
    file = serializers.FileField(required=False)


class InvoicePaymentView(BillingConsoleView):
    """Record money that didn't come through Bachs: a cheque, or a transfer
    to another account. It counts at once, under the Owner's name."""

    def post(self, request, number):
        data = _valid(_ManualPaymentSerializer, request)
        invoice = _invoice(number)
        actor = platform_actor(request)
        if data["received_on"] > ledger.today_for(invoice.school):
            raise serializers.ValidationError({"received_on": ["This day hasn't come yet."]})
        with transaction.atomic():
            # Locked first, so a double click can't slip past the checks.
            School.objects.select_for_update().get(pk=invoice.school_id)
            invoice.refresh_from_db()
            if invoice.status != Invoice.Status.OPEN:
                raise Conflict(f"This invoice is {invoice.get_status_display().lower()}.")
            if Payment.objects.filter(
                invoice=invoice, kind=Payment.Kind.MANUAL, reference=data["reference"],
                status=Payment.Status.CONFIRMED,
            ).exists():
                raise Conflict("A payment with this reference is already on this invoice.")
            document = (
                save_document(data["file"], invoice.school, actor.label)
                if data.get("file") else None
            )
            payment = ledger.receive(
                kind=Payment.Kind.MANUAL, amount_kobo=data["amount"],
                received_at=datetime.combine(
                    data["received_on"], time(12), ZoneInfo(invoice.school.timezone)
                ),
                actor=actor, invoice_id=invoice.pk, confirmed=True,
                reference=data["reference"], note=data["note"], document=document,
                payer=invoice.buyer["name"],
            )
            audit.record(
                request, "payment_recorded", invoice.school, invoice=number,
                amount=display(data["amount"]), receipt=payment.receipt_number,
            )
        return _invoice_response(invoice, status.HTTP_201_CREATED)


class PaymentListView(BillingConsoleView):
    def get(self, request):
        queryset = Payment.objects.select_related("school", "invoice")
        params = request.query_params
        if params.get("status") in Payment.Status.values:
            queryset = queryset.filter(status=params["status"])
        if params.get("school", "").isdigit():
            queryset = queryset.filter(school_id=int(params["school"]))
        return self.paginate(
            queryset,
            lambda p: {
                **payment_row(p),
                "narration": (p.detail or {}).get("narration"),
                "sender_bank": (p.detail or {}).get("sender_bank"),
            },
        )


class _ApproveSerializer(serializers.Serializer):
    invoice = serializers.CharField(max_length=20)
    note = serializers.CharField(max_length=1000, allow_blank=True, default="")


class PaymentApproveView(BillingConsoleView):
    def post(self, request, pk):
        data = _valid(_ApproveSerializer, request)
        get_object_or_404(Payment, pk=pk)
        invoice = Invoice.objects.filter(number=data["invoice"].strip().upper()).first()
        if invoice is None:
            raise serializers.ValidationError({"invoice": ["No invoice has this number."]})
        with transaction.atomic():
            payment = ledger.approve(pk, invoice.pk, data["note"], platform_actor(request))
            audit.record(
                request, "payment_approved", payment.school, invoice=invoice.number,
                receipt=payment.receipt_number, amount=display(payment.amount_kobo),
            )
        return Response(payment_row(payment))


class PaymentRejectView(BillingConsoleView):
    def post(self, request, pk):
        data = _valid(_ReasonSerializer, request)
        get_object_or_404(Payment, pk=pk)
        with transaction.atomic():
            payment = ledger.reject(pk, data["reason"], platform_actor(request))
            audit.record(
                request, "payment_rejected", payment.school, payment=pk, reason=data["reason"]
            )
        return Response(payment_row(payment))


class PaymentReverseView(BillingConsoleView):
    """For what Bachs doesn't tell us: a bounced cheque, a wrong entry. Its
    own refunds arrive by webhook and must not be entered twice."""

    def post(self, request, pk):
        data = _valid(_ReasonSerializer, request)
        payment = get_object_or_404(Payment, pk=pk)
        if payment.kind not in (Payment.Kind.MANUAL, Payment.Kind.WITHHOLDING):
            raise Conflict("Refund this payment in Bachs; the reversal is recorded by itself.")
        with transaction.atomic():
            reversal = ledger.reverse(
                pk, payment.amount_kobo, data["reason"], platform_actor(request)
            )
            audit.record(
                request, "payment_reversed", payment.school, receipt=payment.receipt_number,
                reason=data["reason"],
            )
        return Response(payment_row(reversal), status=status.HTTP_201_CREATED)


class _AccountSerializer(serializers.Serializer):
    enabled = serializers.BooleanField(required=False)
    cycle = serializers.ChoiceField(choices=BillingCycle.choices, required=False)
    agreed_price = serializers.IntegerField(
        min_value=1, max_value=10**11, allow_null=True, required=False
    )


def _account_data(school, account):
    account = account or BillingAccount(school=school)
    return {
        "enabled": account.enabled and not school.is_demo,
        "missing": ledger.missing(school) if account.enabled else None,
        "cycle": account.cycle,
        "agreed_price": account.agreed_price,
        "plan_price": school.plan.price,
        "plan_semester_price": school.plan.semester_price,
        "renews_on": school.renews_on,
        "lead_days": settings.BILLING_LEAD_DAYS,
        "grace_days": settings.BILLING_GRACE_DAYS,
        "suspended_for_invoice": school.suspended_for_invoice
        and school.suspended_for_invoice.number,
    }


class SchoolAccountView(BillingConsoleView):
    """Whether and how Ordo invoices a school by itself."""

    def get(self, request, pk):
        school = _school(pk)
        return Response(
            _account_data(school, BillingAccount.objects.filter(school=school).first())
        )

    def patch(self, request, pk):
        data = _valid(_AccountSerializer, request)
        school = _school(pk)
        with transaction.atomic():
            BillingAccount.objects.get_or_create(school=school)
            account = BillingAccount.objects.select_for_update().get(school=school)
            changes = {}
            for field, value in data.items():
                if getattr(account, field) != value:
                    changes[field] = {"from": getattr(account, field), "to": value}
                    setattr(account, field, value)
            if data.get("enabled") and school.is_demo:
                raise Conflict("A demo school is never invoiced.")
            if changes:
                account.save()
                history.record(
                    "billing_setup_changed", platform_actor(request), school=school,
                    changes=changes,
                )
                audit.record(request, "billing_setup_changed", school, changes=changes)
        return Response(_account_data(school, account))


class _LineSerializer(serializers.Serializer):
    description = serializers.CharField(max_length=255)
    quantity = serializers.IntegerField(min_value=1, max_value=10_000)
    unit_price = serializers.DecimalField(max_digits=13, decimal_places=2, min_value=1)


class _OneOffSerializer(serializers.Serializer):
    lines = _LineSerializer(many=True, allow_empty=False, max_length=30)
    due_on = serializers.DateField()


class SchoolInvoiceView(BillingConsoleView):
    """Issue a one off invoice: onboarding, exam day licences, extras."""

    def post(self, request, pk):
        data = _valid(_OneOffSerializer, request)
        school = _school(pk)
        bank = _bank()
        with transaction.atomic():
            invoice = ledger.issue_one_off(
                school.pk,
                [ledger.line(i["description"], i["quantity"], i["unit_price"])
                 for i in data["lines"]],
                data["due_on"], bank, platform_actor(request),
            )
            audit.record(
                request, "invoice_issued", school, invoice=invoice.number,
                total=display(invoice.total_kobo),
            )
        return _invoice_response(invoice, status.HTTP_201_CREATED)


class SchoolStatementView(BillingConsoleView):
    def get(self, request, pk):
        school = _school(pk)
        content = documents.statement(school, ledger.seller(), ledger.buyer(school))
        return file_response(content, f"statement-{school.slug}.pdf")


class EventDismissView(BillingConsoleView):
    def post(self, request, pk):
        data = _valid(_ReasonSerializer, request)
        get_object_or_404(BachsEvent, pk=pk)
        with transaction.atomic():
            event = ledger.dismiss_event(pk, data["reason"], platform_actor(request))
            audit.record(
                request, "bachs_event_dismissed", event=event.event_id, reason=data["reason"]
            )
        return Response(status=status.HTTP_204_NO_CONTENT)


def _history(params):
    queryset = BillingEvent.objects.select_related("school", "invoice", "payment")
    if params.get("school", "").isdigit():
        queryset = queryset.filter(school_id=int(params["school"]))
    return queryset


class HistoryView(BillingConsoleView):
    def get(self, request):
        return self.paginate(_history(request.query_params), event_row)


class _Echo:
    def write(self, value):
        return value


def _cell(value):
    """Text a spreadsheet won't run as a formula."""
    text = "" if value is None else str(value)
    return f"'{text}" if text[:1] in ("=", "+", "-", "@", "\t", "\r") else text


class HistoryExportView(BillingConsoleView):
    """The whole history as CSV, for an auditor."""

    HEADER = ["Time (UTC)", "School", "Invoice", "Receipt", "Action", "Who", "Name", "Email",
              "IP address", "Details"]

    def get(self, request):
        writer = csv.writer(_Echo())

        def rows():
            yield writer.writerow(self.HEADER)
            events = _history(request.query_params).order_by(F("created_at").asc(), "id")
            for e in events.iterator(chunk_size=1000):
                yield writer.writerow([_cell(c) for c in (
                    f"{e.created_at:%Y-%m-%d %H:%M:%S}", e.school and e.school.name,
                    e.invoice and e.invoice.number, e.payment and e.payment.receipt_number,
                    e.action, e.get_actor_type_display(), e.actor_name, e.actor_email, e.ip,
                    "; ".join(f"{k}: {v}" for k, v in e.detail.items() if v is not None),
                )])

        response = StreamingHttpResponse(rows(), content_type="text/csv")
        stamp = timezone.now().strftime("%Y%m%d-%H%M%S")
        response["Content-Disposition"] = f'attachment; filename="billing-history-{stamp}.csv"'
        audit.record(request, "billing_history_exported")
        return response
