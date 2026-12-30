"""Money is whole kobo everywhere inside billing: integers, never floats."""
from decimal import ROUND_HALF_UP, Decimal, InvalidOperation

KOBO = 100
CURRENCY = "NGN"


def from_naira(value):
    """Kobo from a naira amount given as a string, int or Decimal."""
    try:
        kobo = Decimal(str(value)) * KOBO
    except InvalidOperation as exc:
        raise ValueError(f"Not an amount: {value!r}") from exc
    if not kobo.is_finite() or kobo != kobo.to_integral_value():
        raise ValueError(f"Not a whole number of kobo: {value!r}")
    return int(kobo)


def to_naira(kobo):
    """``"75000.00"``, the decimal string Bachs takes."""
    return f"{Decimal(kobo) / KOBO:.2f}"


def display(kobo):
    """``"NGN 75,000.00"``. The PDF fonts have no naira sign."""
    sign = "-" if kobo < 0 else ""
    return f"{sign}{CURRENCY} {Decimal(abs(kobo)) / KOBO:,.2f}"


def percent_of(kobo, basis_points):
    """A share of an amount, rounded half up to the kobo. 750 is 7.5%."""
    share = Decimal(kobo) * basis_points / 10_000
    return int(share.quantize(Decimal(1), rounding=ROUND_HALF_UP))
