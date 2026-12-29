"""Ordo's branded emails: every one is built here, from ``emails/<template>``.

The look follows ``design-system/``. Email apps can't show SVGs, so the logo
is a PNG on Cloudinary, put there once by ``manage.py upload_email_logo``.
Without Cloudinary (local development) the name is set in type instead.
"""

import logging
from pathlib import Path

import cloudinary.utils
from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.template.loader import render_to_string

from tenancy import limits

logger = logging.getLogger(__name__)

LOGO_FILE = Path(__file__).parent / "brand" / "email-wordmark.png"
LOGO_PUBLIC_ID = "ordo/email-wordmark"

# The school's logo on its white tile, at twice the size it's shown (80 x 40).
SCHOOL_LOGO = {"width": 160, "height": 80, "crop": "pad", "background": "white"}


def ordo_logo_url():
    if not settings.CLOUDINARY_URL:
        return ""
    return _url(LOGO_PUBLIC_ID)


def school_logo_url(school):
    """The logo ``school`` uploaded, or "". Call it inside the school's schema.

    Empty too when the plan leaves ``branding`` off, and for a logo on the
    local disk, which an inbox can't reach. Never raises: an email without
    the logo beats no email.
    """
    from ems.cloudinary_storage import CloudinaryImageStorage
    from ems.models import SystemSettings

    try:
        logo = SystemSettings.objects.values_list("logo", flat=True).first()
        if not logo or not settings.CLOUDINARY_URL or "branding" not in limits.effective(school).features:
            return ""
        public_id, _ext = CloudinaryImageStorage()._split(logo)
        return _url(public_id, **SCHOOL_LOGO)
    except Exception:
        logger.warning("No logo for the email of %s.", school.schema_name, exc_info=True)
        return ""


def _url(public_id, **options):
    from ems.cloudinary_storage import _configure

    _configure()
    return cloudinary.utils.cloudinary_url(public_id, format="png", secure=True, **options)[0]


def build(to, subject, template, context):
    """An unsent message with a plain text and an HTML part. ``to`` is a list."""
    context = {"ordo_logo_url": ordo_logo_url(), "subject": subject, **context}
    text = render_to_string(f"emails/{template}.txt", context)
    html = render_to_string(f"emails/{template}.html", context)
    message = EmailMultiAlternatives(subject, text, None, to)
    message.attach_alternative(html, "text/html")
    return message
