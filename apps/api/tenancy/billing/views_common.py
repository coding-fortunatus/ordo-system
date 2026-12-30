"""What the school's billing pages and the console's both show."""
import hashlib

from django.http import HttpResponse
from rest_framework import serializers

from tenancy.billing import ledger
from tenancy.billing.models import BillingDocument, Payment
from tenancy.billing.money import from_naira

MAX_DOCUMENT = 5 * 1024 * 1024
# Told from the bytes themselves, never from the name or what the browser says.
SIGNATURES = {
    b"%PDF-": "application/pdf",
    b"\x89PNG\r\n\x1a\n": "image/png",
    b"\xff\xd8\xff": "image/jpeg",
}


class NairaField(serializers.DecimalField):
    """A naira amount in, whole kobo out."""

    def __init__(self, **kwargs):
        super().__init__(max_digits=14, decimal_places=2, **kwargs)

    def to_internal_value(self, data):
        return from_naira(super().to_internal_value(data))

    # Not ``min_value``: DRF would compare it with the result, in kobo.
    def run_validators(self, value):
        if value < 100:
            raise serializers.ValidationError("Enter at least one naira.")


def save_document(upload, school, uploaded_by):
    if upload.size > MAX_DOCUMENT:
        raise serializers.ValidationError({"file": ["The file is over 5 MB."]})
    content = upload.read()
    kind = next((mime for magic, mime in SIGNATURES.items() if content.startswith(magic)), None)
    if kind is None:
        raise serializers.ValidationError({"file": ["Upload a PDF, PNG or JPEG."]})
    return BillingDocument.objects.create(
        school=school, filename=upload.name[-255:], content_type=kind, size=len(content),
        sha256=hashlib.sha256(content).hexdigest(), content=content, uploaded_by=uploaded_by,
    )


def file_response(content, filename, content_type="application/pdf"):
    response = HttpResponse(bytes(content), content_type=content_type)
    safe = "".join(c if c.isalnum() or c in "-_. " else "_" for c in filename)
    response["Content-Disposition"] = f'attachment; filename="{safe}"'
    response["X-Content-Type-Options"] = "nosniff"
    response["Cache-Control"] = "private, no-store"
    return response


def invoice_row(invoice):
    return {
        "number": invoice.number,
        "school": {"id": invoice.school_id, "name": invoice.school.name},
        "kind": invoice.kind,
        "status": invoice.status,
        "total_kobo": invoice.total_kobo,
        "balance_kobo": invoice.balance_kobo(),
        "issued_on": invoice.issued_on,
        "due_on": invoice.due_on,
        "suspend_on": invoice.suspend_on,
        "is_overdue": invoice.status == invoice.Status.OPEN
        and invoice.due_on < ledger.today_for(invoice.school),
    }


def payment_row(payment):
    return {
        "id": payment.pk,
        "school": payment.school and {"id": payment.school_id, "name": payment.school.name},
        "invoice": payment.invoice and payment.invoice.number,
        "kind": payment.kind,
        "kind_label": payment.get_kind_display(),
        "status": payment.status,
        "amount_kobo": payment.amount_kobo,
        "receipt_number": payment.receipt_number,
        "reference": payment.reference,
        "payer": payment.payer,
        "note": payment.note,
        "received_at": payment.received_at,
        "document_id": payment.document_id,
        "reversal_of": payment.reversal_of_id,
        # So the page a payer comes back to knows when this one has landed.
        "checkout_id": (payment.detail or {}).get("checkout_id"),
    }


def event_row(event):
    return {
        "id": event.pk,
        "action": event.action,
        "actor_type": event.actor_type,
        "actor_name": event.actor_name,
        "detail": event.detail,
        "invoice": event.invoice and event.invoice.number,
        "school": event.school and {"id": event.school_id, "name": event.school.name},
        "created_at": event.created_at,
    }


def invoice_detail(invoice, *, events):
    payments = invoice.payments.select_related("invoice", "school").order_by("received_at", "id")
    return {
        **invoice_row(invoice),
        "seller": invoice.seller,
        "buyer": invoice.buyer,
        "bank": invoice.bank,
        "lines": invoice.lines,
        "subtotal_kobo": invoice.subtotal_kobo,
        "vat_basis_points": invoice.vat_basis_points,
        "vat_kobo": invoice.vat_kobo,
        "period_start": invoice.period_start,
        "period_end": invoice.period_end,
        "paid_at": invoice.paid_at,
        "void_reason": invoice.void_reason,
        "payments": [payment_row(p) for p in payments],
        "awaiting_review": any(p.status == Payment.Status.PENDING for p in payments),
        "events": [event_row(e) for e in events],
    }
