"""Writing the billing history. Call ``record`` inside the transaction of the
change it describes: if either fails, both go."""
from dataclasses import dataclass

from django.db import transaction

from tenancy.audit import request_ip
from tenancy.billing.models import BillingEvent


@dataclass(frozen=True)
class Actor:
    type: str
    name: str = ""
    email: str = ""
    ip: str | None = None

    @property
    def label(self):
        """How a payment or document names them."""
        if self.type == BillingEvent.Actor.PLATFORM:
            return f"{self.name} (Ordo)"[:255]
        return (f"{self.name} <{self.email}>" if self.email else self.name)[:255]


SYSTEM = Actor(BillingEvent.Actor.SYSTEM, "Ordo")
BACHS = Actor(BillingEvent.Actor.BACHS, "Bachs")


def platform_actor(request):
    admin = request.user
    return Actor(BillingEvent.Actor.PLATFORM, admin.name, admin.email, request_ip(request))


def school_actor(request):
    user = request.user
    name = f"{user.first_name} {user.last_name}".strip() or user.email
    return Actor(BillingEvent.Actor.SCHOOL, name, user.email, request_ip(request))


def record(action, actor, *, school=None, invoice=None, payment=None, **detail):
    if not transaction.get_connection().in_atomic_block:
        raise RuntimeError("Billing history is written in the change's own transaction.")
    if school is None and invoice is not None:
        school = invoice.school
    return BillingEvent.objects.create(
        school=school, invoice=invoice, payment=payment, action=action,
        actor_type=actor.type, actor_name=actor.name, actor_email=actor.email,
        ip=actor.ip, detail=detail,
    )
