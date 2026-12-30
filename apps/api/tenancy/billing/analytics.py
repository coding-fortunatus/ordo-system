"""What the console's payment analytics page shows: money invoiced and
received by month, how it was paid, what is owed and by whom.

Months are Nigerian ones, and everything is counted from the ledger. Cash and
withholding tax credit are kept apart, since a credit never reaches the bank.
"""
from collections import defaultdict
from datetime import date, datetime, time
from zoneinfo import ZoneInfo

from django.db.models import F, Q, Sum
from django.db.models.functions import Coalesce, TruncMonth
from django.utils import timezone

from tenancy.billing.models import Invoice, Payment
from tenancy.models import School

ZONE = ZoneInfo("Africa/Lagos")
CONFIRMED = Payment.Status.CONFIRMED
TAX = Payment.Kind.WITHHOLDING
TOP_SCHOOLS = 10


def _months(last, count):
    """The first day of each of the ``count`` months ending with ``last``'s."""
    index = last.year * 12 + last.month - 1
    return [date(i // 12, i % 12 + 1, 1) for i in range(index - count + 1, index + 1)]


def _age(days):
    if days <= 0:
        return "not_due"
    return "days_30" if days <= 30 else "days_60" if days <= 60 else "older"


def report(count):
    today = timezone.now().astimezone(ZONE).date()
    months = _months(today, count)
    start = datetime.combine(months[0], time.min, ZONE)

    # A reversal takes back the way of paying it reverses, in the month it
    # happened, so a month already reported never changes afterwards.
    payments = Payment.objects.filter(status=CONFIRMED, received_at__gte=start).annotate(
        via=Coalesce("reversal_of__kind", "kind")
    ).order_by()
    invoices = Invoice.objects.exclude(status=Invoice.Status.VOID).order_by()
    issued = invoices.filter(issued_on__gte=months[0])

    by_month = {m: {"invoiced_kobo": 0, "received_kobo": 0, "tax_kobo": 0} for m in months}
    for row in issued.annotate(month=TruncMonth("issued_on")).values("month").annotate(
        total=Sum("total_kobo")
    ):
        by_month[row["month"]]["invoiced_kobo"] = row["total"]
    methods = defaultdict(int)
    for row in payments.annotate(month=TruncMonth("received_at", tzinfo=ZONE)).values(
        "month", "via"
    ).annotate(total=Sum("amount_kobo")):
        methods[row["via"]] += row["total"]
        key = "tax_kobo" if row["via"] == TAX else "received_kobo"
        by_month[row["month"].date()][key] += row["total"]

    ageing = dict.fromkeys(("not_due", "days_30", "days_60", "older"), 0)
    owed = defaultdict(int)
    unpaid = invoices.filter(status=Invoice.Status.OPEN).annotate(
        paid=Coalesce(Sum("payments__amount_kobo", filter=Q(payments__status=CONFIRMED)), 0)
    )
    for school_id, due_on, balance in unpaid.annotate(
        balance=F("total_kobo") - F("paid")
    ).values_list("school_id", "due_on", "balance"):
        ageing[_age((today - due_on).days)] += balance
        owed[school_id] += balance

    received = dict(
        payments.exclude(via=TAX).values("school_id").annotate(
            total=Sum("amount_kobo")
        ).values_list("school_id", "total")
    )
    ranked = sorted(
        received.keys() | owed.keys(),
        key=lambda pk: (-received.get(pk, 0), -owed.get(pk, 0), pk),
    )
    names = School.objects.in_bulk(ranked[:TOP_SCHOOLS])

    settled = invoices.filter(status=Invoice.Status.PAID, paid_at__gte=start).values_list(
        "issued_on", "due_on", "paid_at"
    )
    paid = [(i, due, at.astimezone(ZONE).date()) for i, due, at in settled]
    return {
        "months": [{"month": m, **values} for m, values in by_month.items()],
        "invoiced_kobo": sum(v["invoiced_kobo"] for v in by_month.values()),
        "received_kobo": sum(v["received_kobo"] for v in by_month.values()),
        "tax_kobo": sum(v["tax_kobo"] for v in by_month.values()),
        # Of what was invoiced in these months, how much is settled by now.
        "settled_kobo": Payment.objects.filter(
            status=CONFIRMED, invoice__in=issued
        ).aggregate(total=Sum("amount_kobo"))["total"] or 0,
        "paid_invoices": len(paid),
        "paid_on_time": sum(at <= due for _, due, at in paid),
        "average_days_to_pay": round(sum((at - i).days for i, _, at in paid) / len(paid))
        if paid else None,
        "methods": [
            {"kind": kind, "total_kobo": methods[kind]}
            for kind in Payment.Kind.values if kind != Payment.Kind.REVERSAL
        ],
        "owed_kobo": sum(ageing.values()),
        "ageing": ageing,
        "schools": [
            {"id": pk, "name": names[pk].name, "received_kobo": received.get(pk, 0),
             "owed_kobo": owed.get(pk, 0)}
            for pk in ranked[:TOP_SCHOOLS]
        ],
        "school_count": len(ranked),
    }
