"""Billing emails: the school's Super Admins, Bursars and billing address, and
the Ordo Owners through ``tenancy.alerts``. All queued on commit, so nobody
hears about a change that was rolled back."""
import logging

from django.conf import settings
from django.db import transaction
from django_tenants.utils import schema_context

from tenancy import alerts
from tenancy.billing.money import display

logger = logging.getLogger(__name__)


def _day(value):
    return f"{value.day} {value:%B %Y}"


def school_url(school, path=""):
    host = f"{school.slug}.{settings.PLATFORM_BASE_DOMAIN}"
    return f"{settings.PLATFORM_URL_SCHEME}://{host}/billing{path}"


def recipients(school):
    """Everyone at the school who may see its bills, each address once."""
    found = []
    if school.status in school.LIVE_STATUSES:
        with schema_context(school.schema_name):
            from ems.models import User

            found += User.objects.filter(
                is_active=True, role__in=[User.Role.SUPER_ADMIN, User.Role.BURSAR]
            ).values_list("email", flat=True)
    account = getattr(school, "billing_account", None)
    found.append((account and account.billing_email) or school.contact_email)
    return sorted({email.strip().lower() for email in found if email})


def _school(school, headline, lines, *, invoice=None, payment=None, label="Open billing"):
    """Queue one email to each recipient, with the PDF attached if there is
    one. A failure here is logged: it must never undo the ledger's work."""
    from tenancy.billing.tasks import send_billing_email

    try:
        with transaction.atomic():
            to = recipients(school)
    except Exception:
        logger.exception("Could not list who to email at %s", school.schema_name)
        return
    context = {
        "headline": headline, "lines": lines, "label": label, "school": school.name,
        "url": school_url(school, f"/{invoice.number}" if invoice else ""),
    }
    invoice_id = invoice.pk if invoice and not payment else None
    payment_id = payment.pk if payment else None

    def queue():
        for address in to:
            send_billing_email.delay(address, headline, context, invoice_id, payment_id)

    transaction.on_commit(queue, robust=True)


def _owners(headline, lines):
    alerts.send(headline, lines, "/billing")


def invoice_issued(invoice):
    _school(
        invoice.school, f"Invoice {invoice.number} from Ordo",
        [f"Amount: {display(invoice.total_kobo)}, VAT included.",
         f"Due: {_day(invoice.due_on)}.",
         "The invoice is attached. You can pay online, or by bank transfer with "
         f"{invoice.number} in the narration."],
        invoice=invoice, label="View and pay",
    )


def reminder(invoice, today):
    days = (invoice.due_on - today).days
    if days > 0:
        when = f"is due in {days} day{'s' if days != 1 else ''}"
    elif days == 0:
        when = "is due today"
    else:
        when = f"is {-days} day{'s' if days != -1 else ''} overdue"
    lines = [f"Balance: {display(invoice.balance_kobo())}.", f"Due: {_day(invoice.due_on)}."]
    if days <= 0:
        lines.append(
            f"If it is still unpaid on {_day(invoice.suspend_on)}, Ordo will be suspended for "
            "everyone at the school. No data is deleted, and paying opens it again."
        )
    lines.append("Already paid? Open the invoice to check that we've matched it.")
    _school(
        invoice.school, f"Invoice {invoice.number} {when}", lines,
        invoice=invoice, label="View and pay",
    )


def payment_confirmed(payment):
    invoice = payment.invoice
    balance = invoice.balance_kobo()
    if balance > 0:
        status = f"Balance left on invoice {invoice.number}: {display(balance)}."
    else:
        status = f"Invoice {invoice.number} is paid in full. Thank you."
    _school(
        invoice.school, f"Receipt {payment.receipt_number} from Ordo",
        [f"Received: {display(payment.amount_kobo)} ({payment.get_kind_display().lower()}).",
         status, "The receipt is attached."],
        invoice=invoice, payment=payment, label="View the invoice",
    )
    if balance < 0:
        _owners(
            f"{invoice.school.name} has overpaid",
            [f"Invoice {invoice.number} is over by {display(-balance)}.",
             "Refund it in Bachs, or agree with the school how to use it."],
        )


def review_needed(payment):
    who = payment.school.name if payment.school else "an unknown sender"
    lines = [
        f"{payment.get_kind_display()}: {display(payment.amount_kobo)}",
        f"From: {payment.payer or who}",
    ]
    if narration := (payment.detail or {}).get("narration"):
        lines.append(f"Narration: {narration}")
    lines.append("No unpaid school it could belong to is suspended until you review it.")
    _owners(f"A payment from {who} needs review", lines)


def payment_rejected(payment):
    if payment.invoice is None:
        return
    _school(
        payment.school, f"We couldn't accept a payment on invoice {payment.invoice.number}",
        [f"{payment.get_kind_display()}: {display(payment.amount_kobo)}.",
         f"Reason: {payment.note}"],
        invoice=payment.invoice,
    )


def payment_reversed(payment):
    invoice = payment.invoice
    amount = display(-payment.amount_kobo)
    lines = [f"Reason: {payment.note}", f"Balance now: {display(invoice.balance_kobo())}."]
    _school(
        invoice.school, f"{amount} was reversed on invoice {invoice.number}", lines,
        invoice=invoice,
    )
    _owners(f"{amount} reversed for {invoice.school.name}", [f"Invoice: {invoice.number}", *lines])


def invoice_voided(invoice):
    _school(
        invoice.school, f"Invoice {invoice.number} was cancelled",
        ["You don't need to pay it.", f"Reason: {invoice.void_reason}"], invoice=invoice,
    )


def deadline_extended(invoice):
    _school(
        invoice.school, f"More time to pay invoice {invoice.number}",
        [f"Balance: {display(invoice.balance_kobo())}.",
         f"Ordo stays open until {_day(invoice.suspend_on)}."],
        invoice=invoice, label="View and pay",
    )


def suspension_notice(invoice):
    _owners(
        f"{invoice.school.name} will be suspended for non payment",
        [f"Invoice {invoice.number}, balance {display(invoice.balance_kobo())}.",
         "It happens in 3 days at the earliest. Extend the deadline on the invoice to stop it."],
    )


def suspension_held(invoice, reason):
    _owners(
        f"The suspension of {invoice.school.name} is on hold",
        [f"Invoice {invoice.number}, balance {display(invoice.balance_kobo())}.", reason],
    )


def school_suspended(invoice):
    _school(
        invoice.school, f"{invoice.school.name} is suspended on Ordo",
        [f"Invoice {invoice.number} is unpaid. Balance: {display(invoice.balance_kobo())}.",
         "Your data is safe. Super Admins and Bursars can still sign in to pay, and paying "
         "opens Ordo again."],
        invoice=invoice, label="Pay now",
    )
    _owners(f"{invoice.school.name} was suspended for non payment", [f"Invoice {invoice.number}"])


def school_reopened(school, invoice):
    _school(
        school, f"{school.name} is open again on Ordo",
        ["Everyone at the school can sign in as usual."], invoice=invoice,
    )
