"""School token authentication: DRF's token, plus the support cut off.

An Ordo support user's token stops working the moment its
``support_expires_at`` passes, with no sweeper in between
(spec 0003, child 0006). ``auth_ws`` applies the same rule to sockets.
"""
from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone
from rest_framework import status
from rest_framework.authentication import TokenAuthentication
from rest_framework.authtoken.models import Token
from rest_framework.exceptions import AuthenticationFailed

from ems.api.exceptions import CodedAPIException


def rotate_token(user):
    """Replace ``user``'s token with a new one and return it.

    The user's row is locked first, so two rotations at once (a double
    clicked login, two devices) run one after the other: the later one wins
    and neither hits the token's one-per-user unique constraint."""
    with transaction.atomic():
        get_user_model().all_objects.select_for_update().filter(pk=user.pk).first()
        Token.objects.filter(user=user).delete()
        return Token.objects.create(user=user)


class SupportExpired(CodedAPIException, AuthenticationFailed):
    status_code = status.HTTP_401_UNAUTHORIZED
    default_detail = "This Ordo support session has ended."
    default_code = "support_expired"


def support_expired(user):
    expires = getattr(user, "support_expires_at", None)
    return expires is not None and expires <= timezone.now()


# All a Bursar may reach (spec 0008). Many exam endpoints ask only for a
# signed in user, so the limit is set here, once, for every one of them.
BURSAR_PATHS = (
    "/api/auth/",
    "/api/billing/",
    "/api/notifications/",
    "/api/school/",
    "/api/system/branding/",
)


class BillingOnly(CodedAPIException):
    status_code = status.HTTP_403_FORBIDDEN
    default_detail = "Your account can only use billing."
    default_code = "billing_only"


class SchoolTokenAuthentication(TokenAuthentication):
    def authenticate(self, request):
        found = super().authenticate(request)
        if found and found[0].is_bursar and not request.path.startswith(BURSAR_PATHS):
            raise BillingOnly()
        return found

    def authenticate_credentials(self, key):
        user, token = super().authenticate_credentials(key)
        if support_expired(user):
            raise SupportExpired()
        return user, token
