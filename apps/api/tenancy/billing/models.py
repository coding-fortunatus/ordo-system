"""Billing tables, all in the public schema (spec 0008).

An invoice, a confirmed payment, an uploaded document and a history row can't
be rewritten or deleted: triggers in migration 0022 refuse it whoever asks.
A mistake is corrected by adding a record (a void, a reversal), never by
changing one.
"""
from django.db import models
from django.db.models import Q, Sum


class BillingCycle(models.TextChoices):
    SESSION = "session", "Academic session"
    SEMESTER = "semester", "Semester"


class BillingAccount(models.Model):
    """How one school is billed. Every school is, unless an Owner turns
    ``enabled`` off, so no row yet means on, at the plan's price. Demo schools
    never are, whatever this says."""

    school = models.OneToOneField(
        "tenancy.School", on_delete=models.PROTECT, related_name="billing_account"
    )
    enabled = models.BooleanField(default=True)
    cycle = models.CharField(
        max_length=10, choices=BillingCycle.choices, default=BillingCycle.SESSION
    )
    # Whole naira a cycle, before VAT. Null means the plan's price.
    agreed_price = models.PositiveBigIntegerField(null=True, blank=True)
    # What the school wants printed on its invoices.
    bill_to_name = models.CharField(max_length=255, blank=True, default="")
    bill_to_address = models.TextField(max_length=500, blank=True, default="")
    tax_id = models.CharField(max_length=50, blank=True, default="")
    billing_email = models.EmailField(blank=True, default="")
    updated_at = models.DateTimeField(auto_now=True)

    def price(self):
        """Whole naira for one cycle, or None when nobody has set one."""
        if self.agreed_price is not None:
            return self.agreed_price
        plan = self.school.plan
        return plan.price if self.cycle == BillingCycle.SESSION else plan.semester_price


class BillingSequence(models.Model):
    """The last number used in a series. Locked while a number is taken, so a
    series has no gaps and no repeats."""

    name = models.CharField(max_length=32, primary_key=True)
    value = models.PositiveIntegerField(default=0)


class Invoice(models.Model):
    """What a school owes. ``seller``, ``buyer``, ``bank`` and ``lines`` are
    copies taken when it was issued, so it prints the same forever."""

    class Kind(models.TextChoices):
        RENEWAL = "renewal", "Renewal"
        ONE_OFF = "one_off", "One off"

    class Status(models.TextChoices):
        OPEN = "open", "Open"
        PAID = "paid", "Paid"
        VOID = "void", "Void"

    number = models.CharField(max_length=20, unique=True)
    school = models.ForeignKey(
        "tenancy.School", on_delete=models.PROTECT, related_name="invoices"
    )
    kind = models.CharField(max_length=10, choices=Kind.choices)
    status = models.CharField(max_length=5, choices=Status.choices, default=Status.OPEN)
    seller = models.JSONField()
    buyer = models.JSONField()
    # The account to transfer to; empty when there is none.
    bank = models.JSONField(default=dict, blank=True)
    # [{description, quantity, unit_kobo, amount_kobo}]
    lines = models.JSONField()
    subtotal_kobo = models.PositiveBigIntegerField()
    vat_basis_points = models.PositiveIntegerField()
    vat_kobo = models.PositiveBigIntegerField()
    total_kobo = models.PositiveBigIntegerField()
    # First and last day covered. Null on a one off invoice.
    period_start = models.DateField(null=True, blank=True)
    period_end = models.DateField(null=True, blank=True)
    issued_on = models.DateField()
    due_on = models.DateField()
    # The day access stops if it is still unpaid. Only this date can move.
    suspend_on = models.DateField()
    # The Owners must have had notice before a suspension.
    owners_warned_on = models.DateField(null=True, blank=True)
    # Days from ``due_on`` of the last reminder sent (tenancy.billing.tasks).
    last_reminder = models.SmallIntegerField(null=True, blank=True)
    paid_at = models.DateTimeField(null=True, blank=True)
    voided_at = models.DateTimeField(null=True, blank=True)
    void_reason = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-issued_on", "-id"]
        indexes = [
            models.Index(fields=["school", "-issued_on"]),
            models.Index(fields=["status", "suspend_on"]),
        ]
        constraints = [
            # Two runs of the daily task can't bill one period twice.
            models.UniqueConstraint(
                fields=["school", "period_start"],
                condition=Q(kind="renewal") & ~Q(status="void"),
                name="one_renewal_invoice_per_period",
            ),
            models.CheckConstraint(
                check=Q(total_kobo=models.F("subtotal_kobo") + models.F("vat_kobo")),
                name="invoice_total_adds_up",
            ),
            models.CheckConstraint(check=Q(total_kobo__gt=0), name="invoice_total_positive"),
        ]

    def __str__(self):
        return self.number

    def paid_kobo(self):
        """Confirmed payments less reversals. Always counted, never stored."""
        return (
            self.payments.filter(status=Payment.Status.CONFIRMED).aggregate(
                total=Sum("amount_kobo")
            )["total"]
            or 0
        )

    def balance_kobo(self):
        """Still owed. Negative when overpaid."""
        return self.total_kobo - self.paid_kobo()


class BillingDocument(models.Model):
    """Evidence someone uploaded: a tax credit note, a cheque or a teller.

    Kept in the database, not in media: media URLs are public, and this way
    the nightly backup holds the paper and the ledger together.
    """

    school = models.ForeignKey(
        "tenancy.School", on_delete=models.PROTECT, related_name="billing_documents"
    )
    filename = models.CharField(max_length=255)
    content_type = models.CharField(max_length=50)
    size = models.PositiveIntegerField()
    sha256 = models.CharField(max_length=64)
    content = models.BinaryField()
    uploaded_by = models.CharField(max_length=255)
    created_at = models.DateTimeField(auto_now_add=True)


class Payment(models.Model):
    """Money, or tax credit, toward an invoice. Reversals are negative rows.

    Without an ``invoice`` it is a deposit nobody could match yet.
    """

    class Kind(models.TextChoices):
        CHECKOUT = "checkout", "Online payment"
        TRANSFER = "transfer", "Bank transfer"
        MANUAL = "manual", "Recorded by Ordo"
        WITHHOLDING = "withholding", "Withholding tax"
        REVERSAL = "reversal", "Reversal"

    class Status(models.TextChoices):
        PENDING = "pending", "Awaiting review"
        CONFIRMED = "confirmed", "Confirmed"
        REJECTED = "rejected", "Rejected"

    school = models.ForeignKey(
        "tenancy.School", on_delete=models.PROTECT, null=True, blank=True,
        related_name="billing_payments",
    )
    invoice = models.ForeignKey(
        Invoice, on_delete=models.PROTECT, null=True, blank=True, related_name="payments"
    )
    kind = models.CharField(max_length=12, choices=Kind.choices)
    status = models.CharField(max_length=10, choices=Status.choices)
    amount_kobo = models.BigIntegerField()
    # Given on confirmation; a reversal has none.
    receipt_number = models.CharField(max_length=20, unique=True, null=True, blank=True)
    # The Bachs charge, refund or dispute. Unique, so one can't count twice.
    provider_ref = models.CharField(max_length=128, unique=True, null=True, blank=True)
    # A cheque, teller or credit note number, or the bank's session id.
    reference = models.CharField(max_length=128, blank=True, default="")
    payer = models.CharField(max_length=255, blank=True, default="")
    # What Bachs said about it: fee, method, sender, narration.
    detail = models.JSONField(default=dict, blank=True)
    document = models.ForeignKey(
        BillingDocument, on_delete=models.PROTECT, null=True, blank=True, related_name="payments"
    )
    reversal_of = models.ForeignKey(
        "self", on_delete=models.PROTECT, null=True, blank=True, related_name="reversals"
    )
    note = models.TextField(blank=True, default="")
    received_at = models.DateTimeField()
    recorded_by = models.CharField(max_length=255)
    reviewed_by = models.CharField(max_length=255, blank=True, default="")
    reviewed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-received_at", "-id"]
        indexes = [models.Index(fields=["status", "-received_at"])]
        constraints = [
            models.CheckConstraint(
                check=Q(kind="reversal", amount_kobo__lt=0, reversal_of__isnull=False)
                | (~Q(kind="reversal") & Q(amount_kobo__gt=0)),
                name="payment_sign_matches_kind",
            ),
            models.CheckConstraint(
                check=~Q(status="confirmed") | Q(invoice__isnull=False),
                name="confirmed_payment_has_invoice",
            ),
        ]


class Checkout(models.Model):
    """One Bachs checkout page opened for an invoice."""

    invoice = models.ForeignKey(Invoice, on_delete=models.PROTECT, related_name="checkouts")
    # Ours, sent to Bachs as the reference and the idempotency key.
    reference = models.CharField(max_length=64, unique=True)
    amount_kobo = models.PositiveBigIntegerField()
    checkout_id = models.CharField(max_length=64, blank=True, default="", db_index=True)
    url = models.URLField(max_length=500, blank=True, default="")
    expires_at = models.DateTimeField(null=True, blank=True)
    opened_by = models.CharField(max_length=255)
    created_at = models.DateTimeField(auto_now_add=True)


class BachsEvent(models.Model):
    """A webhook exactly as Bachs sent it, stored before anything acts on it."""

    event_id = models.CharField(max_length=128, unique=True)
    type = models.CharField(max_length=64)
    payload = models.JSONField()
    received_at = models.DateTimeField(auto_now_add=True)
    processed_at = models.DateTimeField(null=True, blank=True)
    error = models.TextField(blank=True, default="")

    class Meta:
        indexes = [
            models.Index(
                fields=["received_at"], condition=Q(processed_at__isnull=True),
                name="bachs_event_waiting",
            )
        ]


class BillingEvent(models.Model):
    """The history: who did what, when, from where. Written in the same
    transaction as the change it describes, so neither exists alone."""

    class Actor(models.TextChoices):
        SYSTEM = "system", "Ordo (automatic)"
        PLATFORM = "platform", "Ordo team"
        SCHOOL = "school", "School"
        BACHS = "bachs", "Bachs"

    school = models.ForeignKey(
        "tenancy.School", on_delete=models.PROTECT, null=True, blank=True,
        related_name="billing_events",
    )
    invoice = models.ForeignKey(
        Invoice, on_delete=models.PROTECT, null=True, blank=True, related_name="events"
    )
    payment = models.ForeignKey(
        Payment, on_delete=models.PROTECT, null=True, blank=True, related_name="events"
    )
    action = models.CharField(max_length=64)
    # Copied, not linked: an account can be deleted, the history can't.
    actor_type = models.CharField(max_length=10, choices=Actor.choices)
    actor_name = models.CharField(max_length=255, blank=True, default="")
    actor_email = models.CharField(max_length=254, blank=True, default="")
    ip = models.GenericIPAddressField(null=True, blank=True)
    detail = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        indexes = [
            models.Index(fields=["school", "-created_at"]),
            models.Index(fields=["invoice", "-created_at"]),
        ]
