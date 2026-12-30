"""Every change to what a school owes goes through here (spec 0008).

Each function locks the school, then the invoice, always in that order, and
writes its history rows in the same transaction. Emails are queued on commit.
"""
from datetime import timedelta
from zoneinfo import ZoneInfo

from dateutil.relativedelta import relativedelta
from django.conf import settings
from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from django_tenants.utils import get_public_schema_name

from ems.api.exceptions import Conflict
from tenancy.billing import history, notify
from tenancy.billing.history import SYSTEM
from tenancy.billing.models import (
    BachsEvent,
    BillingAccount,
    BillingCycle,
    BillingSequence,
    Invoice,
    Payment,
)
from tenancy.billing.money import display, from_naira, percent_of
from tenancy.models import PlatformAuditLog, School

# Owners hear about a suspension at least this many days ahead.
OWNER_NOTICE_DAYS = 3
# What a school gets when someone reopens it by hand while it still owes.
REOPENED_DAYS = 7

CYCLE_MONTHS = {BillingCycle.SESSION: 12, BillingCycle.SEMESTER: 6}


def configured():
    """Whether invoices can go out: a seller to name, and a way to be paid."""
    return bool(
        settings.BILLING_SELLER_NAME
        and settings.BILLING_SELLER_ADDRESS
        and settings.BACHS_API_KEY
        and settings.BACHS_WEBHOOK_SECRET
    )


def today_for(school):
    return timezone.now().astimezone(ZoneInfo(school.timezone)).date()


def seller():
    return {
        "name": settings.BILLING_SELLER_NAME,
        "address": settings.BILLING_SELLER_ADDRESS,
        "rc_number": settings.BILLING_SELLER_RC_NUMBER,
        "tax_id": settings.BILLING_SELLER_TAX_ID,
        "email": settings.BILLING_SELLER_EMAIL,
    }


def buyer(school):
    account = getattr(school, "billing_account", None)
    return {
        "name": (account and account.bill_to_name) or school.name,
        "address": account.bill_to_address if account else "",
        "tax_id": account.tax_id if account else "",
        "email": (account and account.billing_email) or school.contact_email,
    }


def _next_number(prefix, year):
    name = f"{prefix}-{year}"
    BillingSequence.objects.get_or_create(name=name)
    sequence = BillingSequence.objects.select_for_update().get(name=name)
    sequence.value += 1
    sequence.save(update_fields=["value"])
    return f"{name}-{sequence.value:06d}"


def _lock_school(school_id):
    return School.objects.select_for_update().get(pk=school_id)


def _lock(invoice_id):
    """The invoice and its school, both locked."""
    school = _lock_school(Invoice.objects.values_list("school_id", flat=True).get(pk=invoice_id))
    invoice = Invoice.objects.select_for_update().get(pk=invoice_id)
    invoice.school = school
    return invoice, school


# ------------------------------------------------------------------ invoices


def line(description, quantity, unit_naira):
    unit = from_naira(unit_naira)
    return {
        "description": description, "quantity": quantity,
        "unit_kobo": unit, "amount_kobo": unit * quantity,
    }


def _issue(school, actor, *, kind, lines, due_on, bank, period=(None, None), **detail):
    today = today_for(school)
    subtotal = sum(item["amount_kobo"] for item in lines)
    vat = percent_of(subtotal, settings.BILLING_VAT_BASIS_POINTS)
    invoice = Invoice.objects.create(
        number=_next_number("ORD", today.year),
        school=school,
        kind=kind,
        seller=seller(),
        buyer=buyer(school),
        bank=bank,
        lines=lines,
        subtotal_kobo=subtotal,
        vat_basis_points=settings.BILLING_VAT_BASIS_POINTS,
        vat_kobo=vat,
        total_kobo=subtotal + vat,
        period_start=period[0],
        period_end=period[1],
        issued_on=today,
        due_on=due_on,
        suspend_on=due_on + timedelta(days=settings.BILLING_GRACE_DAYS),
    )
    history.record(
        "invoice_issued", actor, invoice=invoice, total=display(invoice.total_kobo),
        due_on=str(due_on), suspend_on=str(invoice.suspend_on), **detail,
    )
    notify.invoice_issued(invoice)
    return invoice


def billable():
    """Every school Ordo bills. Leaving one out is a choice someone made."""
    return (
        School.objects.filter(status=School.Status.ACTIVE, is_demo=False)
        .exclude(schema_name=get_public_schema_name())
        .exclude(billing_account__enabled=False)
        .select_related("plan", "billing_account")
        .order_by("name")
    )


def account_of(school):
    """The school's billing account, or the one it would start with."""
    return getattr(school, "billing_account", None) or BillingAccount(school=school)


def missing(school):
    """What stops a school that is billed from being invoiced, or None."""
    if school.renews_on is None:
        return "no_date"
    return None if account_of(school).price() else "no_price"


@transaction.atomic
def issue_renewal(school_id, bank, actor=SYSTEM):
    """Invoice the school's next period if it is time, else return None.

    Safe to run any number of times: a period that has an invoice is skipped,
    and the database refuses a second one.
    """
    school = _lock_school(school_id)
    account = account_of(school)
    if (
        school.status != School.Status.ACTIVE or school.is_demo or school.renews_on is None
        or not account.enabled
    ):
        return None
    today = today_for(school)
    start = school.renews_on
    if today < start - timedelta(days=settings.BILLING_LEAD_DAYS):
        return None
    if (
        Invoice.objects.filter(school=school, kind=Invoice.Kind.RENEWAL, period_start=start)
        .exclude(status=Invoice.Status.VOID)
        .exists()
    ):
        return None
    price = account.price()
    if not price:
        raise Conflict(f"{school.name} has no price for its billing cycle.")
    end = start + relativedelta(months=CYCLE_MONTHS[account.cycle]) - timedelta(days=1)
    return _issue(
        school, actor,
        kind=Invoice.Kind.RENEWAL,
        lines=[line(
            f"Ordo {school.plan.name} plan, one {account.get_cycle_display().lower()}", 1, price
        )],
        # Billing switched on late must not leave a school with days to pay.
        due_on=max(start, today + timedelta(days=settings.BILLING_GRACE_DAYS)),
        bank=bank,
        period=(start, end),
        plan=school.plan.code,
        cycle=account.cycle,
    )


@transaction.atomic
def issue_one_off(school_id, lines, due_on, bank, actor):
    """An invoice an Owner writes: onboarding, exam day licences, extras."""
    school = _lock_school(school_id)
    if school.status not in (School.Status.ACTIVE, School.Status.SUSPENDED):
        raise Conflict("Only an active or suspended school can be invoiced.")
    if due_on < today_for(school):
        raise Conflict("The due date can't be in the past.")
    return _issue(
        school, actor, kind=Invoice.Kind.ONE_OFF, lines=lines, due_on=due_on, bank=bank
    )


@transaction.atomic
def void(invoice_id, reason, actor):
    """Cancel an invoice issued by mistake. Its number stays used, and it
    stays on the record marked void. Money already on it blocks this."""
    invoice, school = _lock(invoice_id)
    if invoice.status != Invoice.Status.OPEN:
        raise Conflict(f"This invoice is {invoice.get_status_display().lower()}.")
    if invoice.paid_kobo() != 0:
        raise Conflict("This invoice has payments on it, so it can't be voided.")
    if invoice.payments.filter(status=Payment.Status.PENDING).exists():
        raise Conflict("Review the payments waiting on this invoice first.")
    invoice.status = Invoice.Status.VOID
    invoice.voided_at = timezone.now()
    invoice.void_reason = reason
    invoice.save(update_fields=["status", "voided_at", "void_reason"])
    history.record("invoice_voided", actor, invoice=invoice, reason=reason)
    _reopen_if_clear(school, actor)
    notify.invoice_voided(invoice)
    return invoice


@transaction.atomic
def extend(invoice_id, suspend_on, reason, actor):
    """Move the day access stops. A school already stopped opens again."""
    invoice, school = _lock(invoice_id)
    if invoice.status != Invoice.Status.OPEN:
        raise Conflict(f"This invoice is {invoice.get_status_display().lower()}.")
    if suspend_on <= max(today_for(school), invoice.suspend_on):
        raise Conflict("Pick a day after today and after the current deadline.")
    _move_deadline(invoice, suspend_on, reason, actor)
    _reopen_if_clear(school, actor)
    notify.deadline_extended(invoice)
    return invoice


def _move_deadline(invoice, suspend_on, reason, actor):
    before = invoice.suspend_on
    invoice.suspend_on = suspend_on
    invoice.owners_warned_on = None
    invoice.save(update_fields=["suspend_on", "owners_warned_on"])
    history.record(
        "deadline_extended", actor, invoice=invoice, reason=reason,
        before=str(before), after=str(suspend_on),
    )


# ------------------------------------------------------------------ payments


def _confirm_fields(payment, invoice):
    payment.status = Payment.Status.CONFIRMED
    payment.invoice = invoice
    payment.school = invoice.school
    payment.receipt_number = _next_number("RCT", today_for(invoice.school).year)


@transaction.atomic
def receive(
    *, kind, amount_kobo, received_at, actor, invoice_id=None, school_id=None,
    confirmed=False, **fields,
):
    """Record money or a tax claim. ``confirmed`` puts it on the invoice at
    once; otherwise it waits for an Owner."""
    invoice = school = None
    if invoice_id is not None:
        invoice, school = _lock(invoice_id)
    elif school_id is not None:
        school = _lock_school(school_id)
    payment = Payment(
        kind=kind, amount_kobo=amount_kobo, received_at=received_at, invoice=invoice,
        school=school, status=Payment.Status.PENDING, recorded_by=actor.label, **fields,
    )
    if confirmed:
        _confirm_fields(payment, invoice)
    payment.save()
    history.record(
        "payment_received" if confirmed else "payment_awaiting_review", actor,
        school=school, invoice=invoice, payment=payment, kind=kind,
        amount=display(amount_kobo), receipt=payment.receipt_number,
        reference=payment.reference, provider_ref=payment.provider_ref,
    )
    if confirmed:
        _settle(invoice, school, actor)
        notify.payment_confirmed(payment)
    else:
        notify.review_needed(payment)
    return payment


def _lock_pending(payment_id):
    payment = Payment.objects.select_for_update().get(pk=payment_id)
    if payment.status != Payment.Status.PENDING:
        raise Conflict(f"This payment is already {payment.get_status_display().lower()}.")
    return payment


@transaction.atomic
def approve(payment_id, invoice_id, note, actor):
    """Put a waiting payment on an invoice."""
    invoice, school = _lock(invoice_id)
    payment = _lock_pending(payment_id)
    if payment.school_id not in (None, school.pk):
        raise Conflict("That invoice belongs to another school.")
    if payment.kind == Payment.Kind.WITHHOLDING and payment.invoice_id != invoice.pk:
        raise Conflict("A tax credit stays on the invoice it was claimed for.")
    if invoice.status == Invoice.Status.VOID:
        raise Conflict("That invoice is void.")
    _confirm_fields(payment, invoice)
    payment.note = note or payment.note
    payment.reviewed_by = actor.label
    payment.reviewed_at = timezone.now()
    payment.save()
    history.record(
        "payment_approved", actor, invoice=invoice, payment=payment, note=note,
        amount=display(payment.amount_kobo), receipt=payment.receipt_number,
    )
    _settle(invoice, school, actor)
    notify.payment_confirmed(payment)
    return payment


@transaction.atomic
def reject(payment_id, reason, actor):
    """Turn down a tax claim, or mark a deposit as not for any invoice. The
    row and its reason stay; returning the money itself happens in Bachs."""
    payment = _lock_pending(payment_id)
    payment.status = Payment.Status.REJECTED
    payment.note = reason
    payment.reviewed_by = actor.label
    payment.reviewed_at = timezone.now()
    payment.save()
    history.record(
        "payment_rejected", actor, school=payment.school, invoice=payment.invoice,
        payment=payment, reason=reason, amount=display(payment.amount_kobo),
    )
    notify.payment_rejected(payment)
    return payment


@transaction.atomic
def reverse(payment_id, amount_kobo, reason, actor, *, provider_ref=None, detail=None):
    """Take a confirmed payment back off its invoice: a refund, a lost
    dispute, a bounced cheque. The first row stays; this adds a negative one."""
    invoice, school = _lock(
        Payment.objects.values_list("invoice_id", flat=True).get(pk=payment_id)
    )
    original = Payment.objects.select_for_update().get(pk=payment_id)
    if original.status != Payment.Status.CONFIRMED or original.kind == Payment.Kind.REVERSAL:
        raise Conflict("Only a confirmed payment can be reversed.")
    left = original.amount_kobo + sum(r.amount_kobo for r in original.reversals.all())
    if not 0 < amount_kobo <= left:
        raise Conflict(f"At most {display(left)} of this payment can be reversed.")
    payment = Payment.objects.create(
        kind=Payment.Kind.REVERSAL, status=Payment.Status.CONFIRMED,
        amount_kobo=-amount_kobo, invoice=invoice, school=school, reversal_of=original,
        provider_ref=provider_ref, note=reason, detail=detail or {},
        received_at=timezone.now(), recorded_by=actor.label,
    )
    history.record(
        "payment_reversed", actor, invoice=invoice, payment=payment, reason=reason,
        amount=display(amount_kobo), receipt=original.receipt_number,
    )
    _settle(invoice, school, actor)
    notify.payment_reversed(payment)
    return payment


def _settle(invoice, school, actor):
    """Bring the invoice's status in line with its balance."""
    balance = invoice.balance_kobo()
    if invoice.status == Invoice.Status.OPEN and balance <= 0:
        invoice.status = Invoice.Status.PAID
        invoice.paid_at = timezone.now()
        invoice.save(update_fields=["status", "paid_at"])
        history.record(
            "invoice_paid", actor, invoice=invoice,
            **({"overpaid": display(-balance)} if balance < 0 else {}),
        )
        if invoice.kind == Invoice.Kind.RENEWAL:
            _renew(invoice, school)
        _reopen_if_clear(school, actor)
    elif invoice.status == Invoice.Status.PAID and balance > 0:
        invoice.status = Invoice.Status.OPEN
        invoice.paid_at = None
        invoice.owners_warned_on = None
        invoice.suspend_on = max(
            invoice.suspend_on,
            today_for(school) + timedelta(days=settings.BILLING_GRACE_DAYS),
        )
        invoice.save(update_fields=["status", "paid_at", "owners_warned_on", "suspend_on"])
        history.record(
            "invoice_reopened", actor, invoice=invoice, balance=display(balance),
            suspend_on=str(invoice.suspend_on),
        )


def _renew(invoice, school):
    renews_on = invoice.period_end + timedelta(days=1)
    if school.renews_on is None or school.renews_on < renews_on:
        history.record(
            "plan_renewed", SYSTEM, invoice=invoice,
            before=str(school.renews_on or ""), after=str(renews_on),
        )
        school.renews_on = renews_on
        school.save(update_fields=["renews_on"])


# ---------------------------------------------------------------- suspension


def _overdue(school):
    """Open invoices whose deadline has passed."""
    return Invoice.objects.filter(
        school=school, status=Invoice.Status.OPEN, suspend_on__lte=today_for(school)
    ).order_by("suspend_on", "id")


def _reopen_if_clear(school, actor):
    """Lift a suspension that billing made, once nothing is past its deadline.
    One made by hand is never lifted here."""
    if school.status != School.Status.SUSPENDED or school.suspended_for_invoice_id is None:
        return
    still = _overdue(school).first()
    if still is not None:
        if still.pk != school.suspended_for_invoice_id:
            school.suspended_for_invoice = still
            school.save(update_fields=["suspended_for_invoice"])
        return
    invoice = school.suspended_for_invoice
    school.status = School.Status.ACTIVE
    school.suspended_at = None
    school.suspended_reason = ""
    school.suspended_for_invoice = None
    school.save(
        update_fields=["status", "suspended_at", "suspended_reason", "suspended_for_invoice"]
    )
    history.record("school_reopened", actor, invoice=invoice)
    PlatformAuditLog.objects.create(
        school=school, action="school_reactivated", detail={"invoice": invoice.number}
    )
    notify.school_reopened(school, invoice)


def reopened_by_hand(school, actor):
    """The console opened a school that still owes. Give it a few days, or
    tomorrow's run would close it again. Call with the school locked."""
    for invoice in _overdue(school).select_for_update():
        _move_deadline(
            invoice, today_for(school) + timedelta(days=REOPENED_DAYS),
            "Reopened from the console", actor,
        )


def blocker(school):
    """Why nobody may be suspended right now, or "". A deposit nobody has
    matched, or a webhook that failed, could be this school's money."""
    if Payment.objects.filter(
        Q(school=school) | Q(school__isnull=True), status=Payment.Status.PENDING
    ).exists():
        return "A payment or tax claim is waiting for review."
    if BachsEvent.objects.filter(processed_at__isnull=True).exists():
        return "A message from Bachs could not be processed yet."
    return ""


@transaction.atomic
def dismiss_event(event_pk, reason, actor):
    """Set aside a Bachs message that can never be processed, such as a refund
    of a payment that was never ours, so it stops holding up suspensions."""
    event = BachsEvent.objects.select_for_update().get(pk=event_pk)
    if event.processed_at is not None:
        raise Conflict("This message is already dealt with.")
    event.processed_at = timezone.now()
    event.save(update_fields=["processed_at"])
    history.record(
        "bachs_event_dismissed", actor, event=event.event_id, type=event.type,
        error=event.error, reason=reason,
    )
    return event


@transaction.atomic
def enforce(invoice_id):
    """Warn the Owners, then suspend, as the deadline arrives. One step per
    call. Returns what happened: "warned", "held", "suspended" or None."""
    invoice, school = _lock(invoice_id)
    today = today_for(school)
    if (
        invoice.status != Invoice.Status.OPEN
        or school.status != School.Status.ACTIVE
        or school.is_demo
        or today < invoice.suspend_on - timedelta(days=OWNER_NOTICE_DAYS)
    ):
        return None
    if invoice.owners_warned_on is None:
        invoice.owners_warned_on = today
        invoice.save(update_fields=["owners_warned_on"])
        history.record("suspension_notice", SYSTEM, invoice=invoice, on=str(invoice.suspend_on))
        notify.suspension_notice(invoice)
        return "warned"
    # The notice counts from the day it was sent, even if that was late.
    if today < max(
        invoice.suspend_on, invoice.owners_warned_on + timedelta(days=OWNER_NOTICE_DAYS)
    ):
        return None
    if reason := blocker(school):
        history.record("suspension_held", SYSTEM, invoice=invoice, reason=reason)
        notify.suspension_held(invoice, reason)
        return "held"
    school.status = School.Status.SUSPENDED
    school.suspended_at = timezone.now()
    school.suspended_reason = f"Invoice {invoice.number} is unpaid."
    school.suspended_for_invoice = invoice
    school.save(
        update_fields=["status", "suspended_at", "suspended_reason", "suspended_for_invoice"]
    )
    history.record(
        "school_suspended", SYSTEM, invoice=invoice, balance=display(invoice.balance_kobo())
    )
    PlatformAuditLog.objects.create(
        school=school, action="school_suspended",
        detail={"reason": school.suspended_reason, "invoice": invoice.number},
    )
    notify.school_suspended(invoice)
    return "suspended"
