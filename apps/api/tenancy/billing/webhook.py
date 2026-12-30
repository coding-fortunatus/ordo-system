"""``POST https://api.<base>/api/public/bachs/webhook/``, and what each event does.

The event is stored first, in its own transaction, then acted on. If acting
fails the row stays unprocessed, Bachs is told to try again, and a beat task
retries too. ``BachsEvent.event_id`` and ``Payment.provider_ref`` are unique,
so however often an event arrives its money counts once.
"""
import json
import logging
import re

from django.db import transaction
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from tenancy import alerts
from tenancy.billing import bachs, ledger
from tenancy.billing.history import BACHS
from tenancy.billing.models import BachsEvent, Checkout, Invoice, Payment
from tenancy.billing.money import display, from_naira

logger = logging.getLogger(__name__)

MAX_BODY = 256 * 1024

# Banks drop or change the dashes, so any punctuation or none will do.
INVOICE_IN_TEXT = re.compile(r"ORD\W*(20\d{2})\W*(\d{6})(?!\d)", re.IGNORECASE)

# Bachs holds a bigger deposit for review without saying so.
HELD_DEPOSIT_KOBO = 5_000_000 * 100


class BachsWebhookView(APIView):
    """Open to anyone, trusted only with a valid signature."""

    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request):
        body = request._request.body
        header = request.META.get("HTTP_X_BACHS_SIGNATURE_V2", "")
        if len(body) > MAX_BODY or not bachs.signature_is_valid(header, body):
            return Response({"detail": "Invalid signature."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            payload = json.loads(body)
            event = store(payload)
        except (ValueError, KeyError, TypeError):
            return Response({"detail": "Not an event."}, status=status.HTTP_400_BAD_REQUEST)
        if not process(event.pk):
            return Response(
                {"detail": "Stored, not processed yet."},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )
        return Response({"received": True})


def store(payload):
    event, _created = BachsEvent.objects.get_or_create(
        event_id=payload["id"], defaults={"type": payload["type"], "payload": payload}
    )
    return event


def process(event_pk):
    """Act on a stored event once. False when it failed and must be retried."""
    try:
        with transaction.atomic():
            event = BachsEvent.objects.select_for_update().get(pk=event_pk)
            if event.processed_at is not None:
                return True
            if handler := HANDLERS.get(event.type):
                handler(event.payload["data"], event)
            event.processed_at = timezone.now()
            event.error = ""
            event.save(update_fields=["processed_at", "error"])
        return True
    except Exception as exc:
        logger.exception("Bachs event %s could not be processed", event_pk)
        BachsEvent.objects.filter(pk=event_pk, processed_at__isnull=True).update(
            error=f"{type(exc).__name__}: {exc}"[:2000]
        )
        return False


def _transfer(data):
    details = data.get("payment_method_details") or {}
    return details.get("bank_transfer") or {}


def invoice_named_in(text):
    """The one invoice a transfer's narration names, or None if it names
    none, an unknown one, or several."""
    numbers = {f"ORD-{year}-{serial}" for year, serial in INVOICE_IN_TEXT.findall(text or "")}
    if len(numbers) != 1:
        return None
    return Invoice.objects.filter(number=numbers.pop()).first()


def _find_invoice(data):
    checkout = None
    if data.get("reference"):
        checkout = Checkout.objects.filter(reference=data["reference"]).first()
    if checkout is None and data.get("checkout_id"):
        checkout = Checkout.objects.filter(checkout_id=data["checkout_id"]).first()
    if checkout is not None:
        return checkout.invoice
    # Only a plain transfer is matched on what the sender typed.
    if data.get("checkout_id"):
        return None
    return invoice_named_in(_transfer(data).get("narration"))


def collection_succeeded(data, event):
    provider_ref = data.get("charge_id") or event.event_id
    if Payment.objects.filter(provider_ref=provider_ref).exists():
        return
    if data["currency"] != "NGN":
        raise ValueError(f"Paid in {data['currency']}, but invoices are in naira.")
    # Only an overpayment carries ``received_amount``: what really arrived.
    amount = from_naira(data.get("received_amount") or data["amount"])
    transfer = _transfer(data)
    is_checkout = bool(data.get("checkout_id"))
    invoice = _find_invoice(data)
    # A void or settled invoice takes no more money without a person looking.
    # A checkout we opened is the exception: the payer chose that invoice.
    fits = invoice is not None and (
        invoice.status == Invoice.Status.OPEN
        or (is_checkout and invoice.status == Invoice.Status.PAID)
    )
    ledger.receive(
        kind=Payment.Kind.CHECKOUT if is_checkout else Payment.Kind.TRANSFER,
        amount_kobo=amount,
        received_at=parse_datetime(event.payload.get("created_at") or "") or timezone.now(),
        actor=BACHS,
        invoice_id=invoice.pk if fits else None,
        school_id=invoice.school_id if invoice else None,
        confirmed=fits,
        provider_ref=provider_ref,
        reference=(transfer.get("session_id") or data.get("reference") or "")[:128],
        payer=(transfer.get("sender_name") or (data.get("customer") or {}).get("name") or "")[:255],
        detail={
            "event": event.event_id,
            "checkout_id": data.get("checkout_id"),
            "method": (data.get("payment_method_details") or {}).get("type"),
            "fee": data.get("processing_fee"),
            "sender_bank": transfer.get("sender_bank"),
            "sender_account": transfer.get("sender_account_number"),
            "narration": transfer.get("narration"),
        },
    )
    if not is_checkout and amount > HELD_DEPOSIT_KOBO:
        alerts.send(
            f"Check that a {display(amount)} deposit reached our Bachs balance",
            ["Bachs may hold a deposit over NGN 5,000,000 for review without saying so.",
             f"Charge: {provider_ref}. Ask support@bachs.io if it isn't in the balance."],
            "/billing",
        )


def _reversal(data, event, ref, amount, reason):
    if Payment.objects.filter(provider_ref=ref).exists():
        return
    # Not here yet means the payment's own event is still on its way: fail,
    # and the retry finds it.
    payment = Payment.objects.get(provider_ref=data["charge_id"])
    if payment.status == Payment.Status.REJECTED:
        return  # Never counted toward an invoice, so nothing to take back.
    if payment.status != Payment.Status.CONFIRMED:
        raise ValueError(f"Payment {payment.pk} is {payment.status}; review it first.")
    ledger.reverse(
        payment.pk, from_naira(amount), reason, BACHS,
        provider_ref=ref, detail={"event": event.event_id},
    )


def refund_paid(data, event):
    _reversal(
        data, event, data["refund_id"], data.get("refunded_amount") or data["requested_amount"],
        data.get("reason") or "Refunded through Bachs",
    )


def dispute_created(data, event):
    alerts.send(
        "A school's bank disputes a payment",
        [f"Charge: {data.get('charge_id')}", f"Amount: {data.get('currency')} {data.get('amount')}",
         f"Answer in Bachs before {data.get('response_deadline_at')}."],
        "/billing",
    )


def dispute_lost(data, event):
    if data["currency"] != "NGN":
        raise ValueError(f"Dispute in {data['currency']}, but invoices are in naira.")
    _reversal(data, event, data["dispute_id"], data["amount"], "Dispute lost")


# Any other event is stored and needs nothing done.
HANDLERS = {
    "collection.succeeded": collection_succeeded,
    "refund.paid": refund_paid,
    "dispute.created": dispute_created,
    "dispute.lost": dispute_lost,
}
