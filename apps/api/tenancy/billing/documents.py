"""The printable papers: invoice, receipt and statement of account.

Built from what was stored when the invoice was issued, never from today's
settings, so a copy printed next year matches the one in the school's file.
"""
import io
from pathlib import Path
from xml.sax.saxutils import escape
from zoneinfo import ZoneInfo

from django.utils import timezone
from reportlab.lib import colors
from reportlab.lib.enums import TA_RIGHT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import KeepTogether, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from tenancy.billing.models import Invoice, Payment
from tenancy.billing.money import display

INK = colors.HexColor("#0c090c")
MUTED = colors.HexColor("#79697b")
RULE = colors.HexColor("#d9d4da")
WIDTH = A4[0] - 36 * mm


def _style(name, **options):
    return ParagraphStyle(
        name, **{"fontName": "Helvetica", "fontSize": 9, "leading": 13, "textColor": INK, **options}
    )


BODY = _style("body")
SMALL = _style("small", fontSize=8, leading=11, textColor=MUTED)
BOLD = _style("bold", fontName="Helvetica-Bold")
RIGHT = _style("right", alignment=TA_RIGHT)
RIGHT_BOLD = _style("right-bold", alignment=TA_RIGHT, fontName="Helvetica-Bold")
TITLE = _style("title", fontSize=22, leading=26)
STAMP = _style("stamp", fontSize=12, leading=26, alignment=TA_RIGHT, fontName="Helvetica-Bold")


def _p(text, style=BODY):
    """Plain text only: reportlab reads markup, so everything is escaped."""
    return Paragraph(escape(str(text or "")).replace("\n", "<br/>"), style)


def day(value):
    return f"{value.day} {value:%b %Y}" if value else ""


def _local_day(moment, school):
    return day(moment.astimezone(ZoneInfo(school.timezone)).date())


def _party(heading, party):
    rows = [_p(heading, SMALL), _p(party["name"], BOLD)]
    if party.get("address"):
        rows.append(_p(party["address"]))
    for label, key in (("RC number", "rc_number"), ("Tax ID", "tax_id"), ("Email", "email")):
        if party.get(key):
            rows.append(_p(f"{label}: {party[key]}"))
    return rows


def _header(title, stamp=""):
    table = Table([[_p(title, TITLE), _p(stamp, STAMP)]], colWidths=[WIDTH * 0.7, WIDTH * 0.3])
    table.setStyle(TableStyle([
        ("LEFTPADDING", (0, 0), (-1, -1), 0), ("RIGHTPADDING", (0, 0), (-1, -1), 0),
        ("LINEBELOW", (0, 0), (-1, -1), 1, INK), ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
    ]))
    return table


def _columns(*cells):
    table = Table([list(cells)], colWidths=[WIDTH / len(cells)] * len(cells))
    table.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 0), ("RIGHTPADDING", (0, 0), (-1, -1), 8),
    ]))
    return table


def _grid(header, rows, widths, numbers=()):
    data = [[_p(h, RIGHT_BOLD if i in numbers else BOLD) for i, h in enumerate(header)]]
    data += [[_p(c, RIGHT if i in numbers else BODY) for i, c in enumerate(row)] for row in rows]
    table = Table(data, colWidths=[WIDTH * w for w in widths], repeatRows=1)
    table.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LINEBELOW", (0, 0), (-1, 0), 0.8, INK),
        ("LINEBELOW", (0, 1), (-1, -1), 0.4, RULE),
        ("LEFTPADDING", (0, 0), (-1, -1), 2), ("RIGHTPADDING", (0, 0), (-1, -1), 2),
        ("TOPPADDING", (0, 0), (-1, -1), 5), ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ]))
    return table


def _facts(pairs):
    table = Table(
        [[_p(label, SMALL), _p(value)] for label, value in pairs if value],
        colWidths=[WIDTH * 0.25, WIDTH * 0.75], hAlign="LEFT",
    )
    table.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "TOP"), ("LEFTPADDING", (0, 0), (-1, -1), 0),
        ("TOPPADDING", (0, 0), (-1, -1), 2), ("BOTTOMPADDING", (0, 0), (-1, -1), 2),
    ]))
    return table


def _build(title, author, flow):
    out = io.BytesIO()
    printed = f"{title}. Printed {timezone.now():%d %b %Y %H:%M} UTC"

    def footer(canvas, doc):
        canvas.saveState()
        canvas.setFont("Helvetica", 7.5)
        canvas.setFillColor(MUTED)
        canvas.drawString(18 * mm, 10 * mm, printed)
        canvas.drawRightString(A4[0] - 18 * mm, 10 * mm, f"Page {doc.page}")
        canvas.restoreState()

    # The frame adds 6 points of its own on each side.
    side = 18 * mm - 6
    SimpleDocTemplate(
        out, pagesize=A4, title=title, author=author,
        leftMargin=side, rightMargin=side, topMargin=18 * mm, bottomMargin=20 * mm,
    ).build(flow, onFirstPage=footer, onLaterPages=footer)
    return out.getvalue()


def invoice(inv):
    paid, balance = inv.paid_kobo(), inv.balance_kobo()
    stamp = {
        Invoice.Status.PAID: "PAID", Invoice.Status.VOID: "VOID",
    }.get(inv.status, "PART PAID" if paid > 0 else "")
    period = f"{day(inv.period_start)} to {day(inv.period_end)}" if inv.period_start else ""
    flow = [
        _header("Invoice", stamp), Spacer(1, 5 * mm),
        _columns(_party("From", inv.seller), _party("Billed to", inv.buyer)), Spacer(1, 4 * mm),
        _facts([
            ("Invoice number", inv.number), ("Issued", day(inv.issued_on)),
            ("Due", day(inv.due_on)), ("Period covered", period),
            ("Reason voided", inv.void_reason),
        ]),
        Spacer(1, 5 * mm),
        _grid(
            ["Description", "Quantity", "Unit price", "Amount"],
            [[i["description"], i["quantity"], display(i["unit_kobo"]), display(i["amount_kobo"])]
             for i in inv.lines],
            [0.46, 0.12, 0.21, 0.21], numbers=(1, 2, 3),
        ),
        Spacer(1, 3 * mm),
    ]
    totals = [
        ("Subtotal", display(inv.subtotal_kobo)),
        (f"VAT at {inv.vat_basis_points / 100:g}%", display(inv.vat_kobo)),
        ("Total", display(inv.total_kobo)),
    ]
    if paid:
        totals += [("Received", display(paid)), ("Balance", display(balance))]
    table = Table(
        [[_p(label, RIGHT), _p(value, RIGHT_BOLD)] for label, value in totals],
        colWidths=[WIDTH * 0.2, WIDTH * 0.25], hAlign="RIGHT",
    )
    table.setStyle(TableStyle([
        ("LINEABOVE", (0, 2), (-1, 2), 0.8, INK), ("RIGHTPADDING", (0, 0), (-1, -1), 2),
    ]))
    flow += [table, Spacer(1, 6 * mm)]
    if inv.status == Invoice.Status.OPEN:
        flow.append(KeepTogether(_how_to_pay(inv)))
    return _build(f"Invoice {inv.number}", inv.seller["name"], flow)


def _how_to_pay(inv):
    from tenancy.billing.notify import school_url

    rows = [_p("How to pay", BOLD), Spacer(1, 1 * mm)]
    if inv.bank:
        rows += [
            _facts([
                ("Bank", inv.bank["bank_name"]), ("Account number", inv.bank["account_number"]),
                ("Account name", inv.bank["account_name"]), ("Narration", inv.number),
            ]),
            _p(f"Put {inv.number} in the transfer's narration so we can match it."),
        ]
    rows += [
        _p(f"Pay online: {school_url(inv.school, f'/{inv.number}')}"),
        _p("Deducting withholding tax? Pay the rest, then upload the credit note on the same page."),
        Spacer(1, 2 * mm),
        _p(f"Access to Ordo stops on {day(inv.suspend_on)} if this invoice is still unpaid.", SMALL),
    ]
    return rows


def receipt(payment):
    inv = payment.invoice
    reversed_kobo = -sum(r.amount_kobo for r in payment.reversals.all())
    is_tax = payment.kind == Payment.Kind.WITHHOLDING
    flow = [
        _header(
            "Withholding tax acknowledgement" if is_tax else "Receipt",
            "REVERSED" if reversed_kobo else "",
        ),
        Spacer(1, 5 * mm),
        _columns(_party("Received by", inv.seller), _party("Received from", inv.buyer)),
        Spacer(1, 5 * mm),
        _facts([
            ("Receipt number", payment.receipt_number),
            ("Date received", _local_day(payment.received_at, inv.school)),
            ("Amount", display(payment.amount_kobo)),
            ("How", payment.get_kind_display()),
            ("Paid by", payment.payer),
            ("Reference", payment.reference),
            ("Transaction", payment.provider_ref),
            ("For invoice", inv.number),
            ("Invoice total", display(inv.total_kobo)),
            ("Reversed since", display(reversed_kobo) if reversed_kobo else ""),
            ("Invoice balance today", display(max(inv.balance_kobo(), 0))),
        ]),
    ]
    return _build(f"Receipt {payment.receipt_number}", inv.seller["name"], flow)


def statement_rows(school):
    """Every charge and credit in date order, with the running balance.
    Voided invoices are listed by the history, not charged here."""
    entries = [
        (inv.issued_on, 0, inv.pk, f"Invoice {inv.number}", inv.total_kobo)
        for inv in school.invoices.exclude(status=Invoice.Status.VOID)
    ]
    zone = ZoneInfo(school.timezone)
    confirmed = Payment.objects.filter(
        school=school, status=Payment.Status.CONFIRMED
    ).select_related("invoice", "reversal_of")
    for p in confirmed:
        name = (
            f"Reversal of {p.reversal_of.receipt_number}" if p.reversal_of
            else f"{p.get_kind_display()}, receipt {p.receipt_number}"
        )
        entries.append((
            p.received_at.astimezone(zone).date(), 1, p.pk, f"{name} ({p.invoice.number})",
            -p.amount_kobo,
        ))
    balance, rows = 0, []
    for when, _order, _pk, text, amount in sorted(entries):
        balance += amount
        rows.append({"date": when, "description": text, "amount_kobo": amount,
                     "balance_kobo": balance})
    return rows


def statement(school, seller, buyer):
    rows = statement_rows(school)
    flow = [
        _header("Statement of account"), Spacer(1, 5 * mm),
        _columns(_party("From", seller), _party("Account of", buyer)), Spacer(1, 5 * mm),
        _grid(
            ["Date", "Details", "Charged", "Received", "Balance"],
            [[day(r["date"]), r["description"],
              display(r["amount_kobo"]) if r["amount_kobo"] > 0 else "",
              display(-r["amount_kobo"]) if r["amount_kobo"] < 0 else "",
              display(r["balance_kobo"])] for r in rows],
            [0.13, 0.36, 0.17, 0.17, 0.17], numbers=(2, 3, 4),
        ),
        Spacer(1, 4 * mm),
        _p(f"Balance owed: {display(rows[-1]['balance_kobo'] if rows else 0)}", RIGHT_BOLD),
    ]
    return _build(f"Statement of account, {school.name}", seller["name"], flow)
