"""The Bachs API (https://docs.bachs.io) and its webhook signature.

Only what billing needs: open a checkout page, read our transfer account, and
list events to catch any webhook that never arrived.
"""
import hashlib
import hmac
import logging
import time

import httpx
from django.conf import settings

logger = logging.getLogger(__name__)

LIVE_URL = "https://api.bachs.io"
SANDBOX_URL = "https://sandbox-api.bachs.io"
TIMEOUT = httpx.Timeout(15, connect=5)
SIGNATURE_TOLERANCE = 300

# Naira only: an invoice is in naira, and so is every payment toward it.
PAYMENT_METHODS = ["NGN_BANK_TRANSFER", "NGN_CARD", "NGN_OPAY"]
CHECKOUT_MINUTES = 24 * 60


class BachsError(Exception):
    """A call that failed. ``status`` is None when no answer came back, and
    ``detail`` is Bachs's own message, fit to show."""

    def __init__(self, detail, status=None, code=""):
        super().__init__(detail)
        self.detail = detail
        self.status = status
        self.code = code


def is_live():
    return settings.BACHS_API_KEY.startswith("sk_live_")


def _call(method, path, *, idempotency_key=None, **kwargs):
    headers = {"Authorization": f"Bearer {settings.BACHS_API_KEY}"}
    if idempotency_key:
        headers["Idempotency-Key"] = idempotency_key
    base = LIVE_URL if is_live() else SANDBOX_URL
    try:
        response = httpx.request(
            method, f"{base}{path}", headers=headers, timeout=TIMEOUT, **kwargs
        )
    except httpx.HTTPError as exc:
        raise BachsError("Bachs could not be reached.") from exc
    try:
        body = response.json()
    except ValueError:
        body = {}
    if response.is_success and isinstance(body, dict):
        return body
    body = body if isinstance(body, dict) else {}
    raise BachsError(
        str(body.get("detail") or f"Bachs answered {response.status_code}."),
        response.status_code,
        str(body.get("error_code") or ""),
    )


def create_checkout(*, reference, amount, email, name, invoice_number, return_url):
    body = {
        "pricing": {"currency": "NGN", "amount": amount},
        "customer": {"email": email, "name": name},
        "payment_method_types": PAYMENT_METHODS,
        "reference": reference,
        "metadata": {"invoice": invoice_number},
        "expires_in_minutes": CHECKOUT_MINUTES,
    }
    # Bachs refuses a local address, so development goes without.
    if return_url:
        body |= {"success_url": return_url, "cancel_url": return_url}
    return _call("POST", "/v1/checkout-sessions", idempotency_key=reference, json=body)


def transfer_account():
    """The account schools transfer to, or {} when we don't have one.

    Creating is safe to repeat: Bachs returns the same number every time.
    """
    try:
        try:
            found = _call("GET", "/v1/virtual-accounts", params={"currency": "NGN"})
        except BachsError as exc:
            if exc.status != 404:
                raise
            found = _call("POST", "/v1/virtual-accounts", json={"currency": "NGN"})
    except BachsError as exc:
        # Not switched on for our account (403) or refused by the bank (400):
        # schools can still pay online.
        if exc.status in (400, 403):
            logger.warning("No Bachs transfer account: %s", exc.detail)
            return {}
        raise
    return {
        "account_number": found["account_number"],
        "account_name": found.get("account_name") or settings.BILLING_SELLER_NAME,
        "bank_name": found["bank_name"],
    }


def list_events(offset, limit=100):
    return _call("GET", "/v1/webhooks/events", params={"limit": limit, "offset": offset})["items"]


def get_event(event_id):
    """The payload exactly as the webhook would have carried it."""
    return _call("GET", f"/v1/webhooks/events/{event_id}")["payload"]


def signature_is_valid(header, raw_body, *, now=None):
    """Check ``X-Bachs-Signature-V2``: ``t=<unix>,v1=<hex>[,v1=<hex>]``. Any
    one ``v1`` may match, which is what keeps a secret rotation working."""
    secret = settings.BACHS_WEBHOOK_SECRET
    if not secret or not header:
        return False
    parts = [part.strip().split("=", 1) for part in header.split(",") if "=" in part]
    try:
        timestamp = int(next(value for key, value in parts if key == "t"))
    except (StopIteration, ValueError):
        return False
    if abs((time.time() if now is None else now) - timestamp) > SIGNATURE_TOLERANCE:
        return False
    expected = hmac.new(
        secret.encode(), f"{timestamp}.".encode() + raw_body, hashlib.sha256
    ).hexdigest()
    return any(
        key == "v1" and hmac.compare_digest(expected.encode(), value.encode())
        for key, value in parts
    )
