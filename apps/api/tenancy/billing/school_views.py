"""A school's own billing, ``/api/billing/`` on its host.

Super Admins and Bursars only, and always narrowed to ``request.tenant``:
these tables hold every school's rows. Ordo support may look but not act.
"""
import uuid
from datetime import timedelta

from django.conf import settings
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from rest_framework import serializers, status
from rest_framework.permissions import SAFE_METHODS, BasePermission
from rest_framework.response import Response
from rest_framework.views import APIView

from ems.api.exceptions import CodedAPIException, Conflict
from ems.api.pagination import DefaultPagination
from ems.middleware import set_audit
from tenancy.billing import bachs, documents, history, ledger, notify
from tenancy.billing.history import school_actor
from tenancy.billing.models import (
    BillingAccount,
    BillingDocument,
    Checkout,
    Invoice,
    Payment,
)
from tenancy.billing.money import display, to_naira
from tenancy.billing.views_common import (
    NairaField,
    file_response,
    invoice_detail,
    invoice_row,
    payment_row,
    save_document,
)
from tenancy.models import School

# Ordo's own notes to itself; a school's history leaves them out.
INTERNAL_ACTIONS = ("suspension_notice", "suspension_held")

DETAIL_FIELDS = ("bill_to_name", "bill_to_address", "tax_id", "billing_email")


class CanUseBilling(BasePermission):
    def has_permission(self, request, view):
        user = request.user
        if not (user and user.is_authenticated and user.can_see_billing):
            return False
        return request.method in SAFE_METHODS or not user.is_support


class PaymentUnavailable(CodedAPIException):
    status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    default_detail = "Online payment isn't available right now. Try again, or pay by bank transfer."
    default_code = "payment_unavailable"


class BillingView(APIView):
    permission_classes = [CanUseBilling]

    def invoice(self, number):
        return get_object_or_404(
            Invoice.objects.select_related("school"), number=number, school=self.request.tenant
        )


class SummaryView(BillingView):
    """What is owed, the plan, and the details printed on invoices."""

    def get(self, request):
        school = request.tenant
        unpaid = list(school.invoices.filter(status=Invoice.Status.OPEN).order_by("due_on", "id"))
        return Response(
            {
                "owed_kobo": sum(i.balance_kobo() for i in unpaid),
                "next_due": invoice_row(unpaid[0]) if unpaid else None,
                "suspended": school.status == school.Status.SUSPENDED,
                "plan": school.plan.name,
                "renews_on": school.renews_on,
                "details": _details(school),
            }
        )

    def patch(self, request):
        """Change who future invoices are made out to. Issued ones stay."""
        serializer = _DetailsSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        school = request.tenant
        with transaction.atomic():
            BillingAccount.objects.get_or_create(school=school)
            account = BillingAccount.objects.select_for_update().get(school=school)
            changes = {}
            for field, value in serializer.validated_data.items():
                if getattr(account, field) != value:
                    changes[field] = {"from": getattr(account, field), "to": value}
                    setattr(account, field, value)
            if changes:
                account.save()
                history.record(
                    "billing_details_changed", school_actor(request), school=school,
                    changes=changes,
                )
        set_audit(request, "Changed billing details", object_type="billing")
        return Response(_details(school, account))


class _DetailsSerializer(serializers.Serializer):
    bill_to_name = serializers.CharField(max_length=255, allow_blank=True)
    bill_to_address = serializers.CharField(max_length=500, allow_blank=True)
    tax_id = serializers.CharField(max_length=50, allow_blank=True)
    billing_email = serializers.EmailField(allow_blank=True)


def _details(school, account=None):
    account = account or BillingAccount.objects.filter(school=school).first()
    return {field: getattr(account, field, "") for field in DETAIL_FIELDS}


class InvoiceListView(BillingView):
    def get(self, request):
        paginator = DefaultPagination()
        page = paginator.paginate_queryset(
            request.tenant.invoices.select_related("school"), request, view=self
        )
        return paginator.get_paginated_response([invoice_row(i) for i in page])


class InvoiceDetailView(BillingView):
    def get(self, request, number):
        invoice = self.invoice(number)
        events = (
            invoice.events.exclude(action__in=INTERNAL_ACTIONS)
            .select_related("invoice", "school")
        )
        return Response(invoice_detail(invoice, events=events))


class InvoicePdfView(BillingView):
    def get(self, request, number):
        invoice = self.invoice(number)
        return file_response(documents.invoice(invoice), f"{invoice.number}.pdf")


class ReceiptPdfView(BillingView):
    def get(self, request, number):
        payment = get_object_or_404(
            Payment.objects.select_related("invoice__school"),
            receipt_number=number, school=request.tenant,
        )
        return file_response(documents.receipt(payment), f"{payment.receipt_number}.pdf")


class StatementPdfView(BillingView):
    def get(self, request):
        school = request.tenant
        content = documents.statement(school, ledger.seller(), ledger.buyer(school))
        return file_response(content, f"statement-{school.slug}-{ledger.today_for(school)}.pdf")


class DocumentView(BillingView):
    def get(self, request, pk):
        document = get_object_or_404(BillingDocument, pk=pk, school=request.tenant)
        return file_response(document.content, document.filename, document.content_type)


class _PaySerializer(serializers.Serializer):
    # Left out, the whole balance.
    amount = NairaField(required=False)


class PayView(BillingView):
    """Open a Bachs checkout page for all or part of the balance.

    Paying is only ever recorded by the webhook. Coming back from the page
    proves nothing, so nothing here marks an invoice paid.
    """

    def post(self, request, number):
        serializer = _PaySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        invoice = self.invoice(number)
        balance = invoice.balance_kobo()
        if invoice.status != Invoice.Status.OPEN:
            raise Conflict(f"This invoice is {invoice.get_status_display().lower()}.")
        amount = serializer.validated_data.get("amount", balance)
        if amount > balance:
            raise serializers.ValidationError(
                {"amount": [f"The balance is only {display(balance)}."]}
            )
        if not settings.BACHS_API_KEY:
            raise PaymentUnavailable()
        set_audit(
            request, f"Opened a payment for {invoice.number}",
            object_type="invoice", object_id=invoice.number, amount=display(amount),
        )
        checkout = self._open_checkout(invoice, amount) or self._new_checkout(
            request, invoice, amount
        )
        return Response({"checkout_url": checkout.url})

    def _open_checkout(self, invoice, amount):
        """A page still good for this amount, so a second click or a second
        person lands on the same one instead of paying twice."""
        paid = [
            detail.get("checkout_id") or ""
            for detail in Payment.objects.filter(
                invoice=invoice, kind=Payment.Kind.CHECKOUT
            ).values_list("detail", flat=True)
        ]
        return (
            invoice.checkouts.filter(
                amount_kobo=amount, expires_at__gt=timezone.now() + timedelta(minutes=10)
            )
            .exclude(url="")
            # One already paid would take the money again.
            .exclude(checkout_id__in=paid)
            .order_by("-id")
            .first()
        )

    def _new_checkout(self, request, invoice, amount):
        actor = school_actor(request)
        # Saved before Bachs hears of it: if the answer is lost and someone
        # pays anyway, the webhook still finds this invoice by reference.
        with transaction.atomic():
            checkout = Checkout.objects.create(
                invoice=invoice, amount_kobo=amount, opened_by=actor.label,
                reference=f"{invoice.number}-{uuid.uuid4().hex[:12]}",
            )
            history.record(
                "checkout_opened", actor, invoice=invoice, amount=display(amount),
                reference=checkout.reference,
            )
        local = settings.PLATFORM_BASE_DOMAIN.split(":")[0].endswith("localhost")
        try:
            answer = bachs.create_checkout(
                reference=checkout.reference,
                amount=to_naira(amount),
                email=request.user.email,
                name=actor.name,
                invoice_number=invoice.number,
                return_url="" if local else notify.school_url(
                    invoice.school, f"/{invoice.number}"
                ),
            )
        except bachs.BachsError as exc:
            with transaction.atomic():
                history.record(
                    "checkout_failed", actor, invoice=invoice, reference=checkout.reference,
                    error=exc.detail,
                )
            # Over a limit is the payer's to act on: they can pay in parts.
            if exc.status == 400:
                raise serializers.ValidationError({"amount": [exc.detail]})
            raise PaymentUnavailable()
        checkout.checkout_id = answer["checkout_id"]
        checkout.url = answer["checkout_url"]
        checkout.expires_at = parse_datetime(answer.get("expires_at") or "")
        checkout.save(update_fields=["checkout_id", "url", "expires_at"])
        return checkout


class _WithholdingSerializer(serializers.Serializer):
    amount = NairaField()
    reference = serializers.CharField(max_length=128)
    file = serializers.FileField()


class WithholdingView(BillingView):
    """Claim tax the school withheld, with its credit note as proof. An Owner
    checks it before it counts."""

    def post(self, request, number):
        serializer = _WithholdingSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        actor = school_actor(request)
        set_audit(
            request, f"Claimed withholding tax on {number}", object_type="invoice",
            object_id=number, amount=display(data["amount"]), reference=data["reference"],
        )
        with transaction.atomic():
            # The school first, then the invoice: the ledger's lock order.
            School.objects.select_for_update().get(pk=request.tenant.pk)
            invoice = get_object_or_404(
                Invoice.objects.select_for_update(), number=number, school=request.tenant
            )
            if invoice.status != Invoice.Status.OPEN:
                raise Conflict(f"This invoice is {invoice.get_status_display().lower()}.")
            if invoice.payments.filter(
                kind=Payment.Kind.WITHHOLDING, status=Payment.Status.PENDING
            ).exists():
                raise Conflict("A tax claim on this invoice is already waiting for review.")
            if data["amount"] > invoice.balance_kobo():
                raise serializers.ValidationError(
                    {"amount": [f"The balance is only {display(invoice.balance_kobo())}."]}
                )
            document = save_document(data["file"], request.tenant, actor.label)
            payment = ledger.receive(
                kind=Payment.Kind.WITHHOLDING, amount_kobo=data["amount"],
                received_at=timezone.now(), actor=actor, invoice_id=invoice.pk,
                reference=data["reference"], payer=invoice.buyer["name"], document=document,
            )
        return Response(payment_row(payment), status=status.HTTP_201_CREATED)
