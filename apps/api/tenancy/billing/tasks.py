"""Billing's background work. The daily run invoices, reminds and enforces;
each school is handled alone, so one failing never stops the rest."""
import logging
from datetime import timedelta

from celery import shared_task
from django.conf import settings
from django.db import transaction
from django.utils import timezone
from django.utils.dateparse import parse_datetime

from tenancy import alerts, emails
from tenancy.billing import bachs, documents, history, ledger, notify, webhook
from tenancy.billing.models import BachsEvent, Invoice, Payment

logger = logging.getLogger(__name__)

EMAIL_MAX_RETRIES = 3

# Days from the due date on which an unpaid school is emailed.
REMINDER_DAYS = (-14, -7, -1, 0, 3, 7, 10, 13)

# How far back to look for webhooks that never arrived. Bachs stops retrying
# after 80 minutes, so one daily run with a wide margin finds them all.
CATCH_UP = timedelta(days=4)
CATCH_UP_PAGES = 20


@shared_task(bind=True, ignore_result=True, max_retries=EMAIL_MAX_RETRIES)
def send_billing_email(self, to, subject, context, invoice_id=None, payment_id=None):
    """Email one person, with the invoice or receipt attached as a PDF."""
    message = emails.build([to], subject, "school_billing", context)
    if payment_id is not None:
        payment = Payment.objects.select_related("invoice__school").get(pk=payment_id)
        message.attach(
            f"{payment.receipt_number}.pdf", documents.receipt(payment), "application/pdf"
        )
    elif invoice_id is not None:
        invoice = Invoice.objects.select_related("school").get(pk=invoice_id)
        message.attach(f"{invoice.number}.pdf", documents.invoice(invoice), "application/pdf")
    try:
        message.send()
    except Exception as exc:
        if self.request.retries >= EMAIL_MAX_RETRIES:
            logger.exception("Giving up emailing %r about billing", to)
            return
        raise self.retry(exc=exc, countdown=60 * 2**self.request.retries)


@shared_task(ignore_result=True)
def retry_bachs_events():
    """Try again whatever a webhook could not finish (beat, 10 min)."""
    waiting = BachsEvent.objects.filter(
        processed_at__isnull=True, received_at__lte=timezone.now() - timedelta(minutes=2)
    )
    for pk in waiting.order_by("received_at").values_list("pk", flat=True)[:100]:
        webhook.process(pk)


def catch_up():
    """Fetch the events of the last few days that never reached us."""
    since = timezone.now() - CATCH_UP
    missed = []
    for page in range(CATCH_UP_PAGES):
        items = bachs.list_events(page * 100)
        recent = [i for i in items if parse_datetime(i["created_at"]) >= since]
        ids = [i["event_id"] for i in recent if i["event_type"] in webhook.HANDLERS]
        known = set(
            BachsEvent.objects.filter(event_id__in=ids).values_list("event_id", flat=True)
        )
        missed += [i for i in ids if i not in known]
        if len(recent) < 100:
            break
    else:
        raise bachs.BachsError("Too many events to be sure none was missed.")
    # Oldest first, so a refund finds the payment it refunds.
    for event_id in reversed(missed):
        logger.warning("Bachs event %s never arrived; fetched it", event_id)
        webhook.process(webhook.store(bachs.get_event(event_id)).pk)


@shared_task(ignore_result=True)
def run_billing():
    """Invoice what is due, remind, then warn and suspend (beat, daily)."""
    monday = timezone.now().weekday() == 0
    if not ledger.configured():
        # Weekly: the console says it every day, and nothing is lost by waiting.
        if monday and _due():
            alerts.send(
                "Billing is not running",
                ["Schools are due an invoice, but the seller's details or the Bachs keys "
                 "are missing from the server's settings."],
                "/billing",
            )
        return
    if monday:
        _report_unready()
    # Each step locks its rows and skips what is done, so a second run on the
    # same day bills, reminds and suspends nobody twice.
    _issue_renewals()
    _remind()
    _enforce()


def _due():
    """Schools whose next invoice may be due, and that can be invoiced."""
    horizon = timezone.now().date() + timedelta(days=settings.BILLING_LEAD_DAYS + 1)
    return [s for s in ledger.billable().filter(renews_on__lte=horizon) if not ledger.missing(s)]


def _report_unready():
    """A school that can't be invoiced uses Ordo for free, and only an Owner
    can fix it."""
    reasons = {"no_date": "no renewal date", "no_price": "no price"}
    unready = [
        f"{school.name}: {reasons[why]}"
        for school in ledger.billable() if (why := ledger.missing(school))
    ]
    if unready:
        alerts.send("Some schools can't be invoiced", unready, "/billing")


def _issue_renewals():
    due = [(school.pk, school.name) for school in _due()]
    if not due:
        return
    try:
        bank = bachs.transfer_account()
    except bachs.BachsError as exc:
        # Tomorrow's run picks them up; there is a month of slack.
        logger.error("No renewals invoiced today: %s", exc.detail)
        return
    failed = []
    for school_id, name in due:
        try:
            ledger.issue_renewal(school_id, bank)
        except Exception as exc:
            logger.exception("Invoicing school %s failed", school_id)
            failed.append(f"{name}: {exc}")
    if failed:
        alerts.send("Some schools could not be invoiced", failed, "/billing")


def _remind():
    for pk in Invoice.objects.filter(status=Invoice.Status.OPEN).values_list("pk", flat=True):
        try:
            _remind_one(pk)
        except Exception:
            logger.exception("Reminding about invoice %s failed", pk)


@transaction.atomic
def _remind_one(pk):
    invoice = Invoice.objects.select_for_update().get(pk=pk)
    if invoice.status != Invoice.Status.OPEN:
        return
    today = ledger.today_for(invoice.school)
    if invoice.issued_on == today:
        return
    reached = [d for d in REMINDER_DAYS if (today - invoice.due_on).days >= d]
    # After downtime only the latest one is sent, never a backlog.
    if not reached or (invoice.last_reminder is not None and invoice.last_reminder >= reached[-1]):
        return
    invoice.last_reminder = reached[-1]
    invoice.save(update_fields=["last_reminder"])
    history.record("reminder_sent", history.SYSTEM, invoice=invoice, days_from_due=reached[-1])
    notify.reminder(invoice, today)


def _enforce():
    """Suspending needs certainty that no payment was missed, so nothing is
    enforced on a day we can't ask Bachs."""
    try:
        catch_up()
    except Exception:
        logger.exception("No suspensions today: could not check Bachs for missed payments")
        return
    horizon = timezone.now().date() + timedelta(days=ledger.OWNER_NOTICE_DAYS + 1)
    for pk in Invoice.objects.filter(
        status=Invoice.Status.OPEN, suspend_on__lte=horizon
    ).values_list("pk", flat=True):
        try:
            ledger.enforce(pk)
        except Exception:
            logger.exception("Enforcing invoice %s failed", pk)
