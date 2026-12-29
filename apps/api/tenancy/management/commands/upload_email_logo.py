"""Put the logo that heads every email on Cloudinary.

Run it once for each Cloudinary account, and again after changing
``tenancy/brand/email-wordmark.png``.
"""

import cloudinary.uploader
from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from ems.cloudinary_storage import _configure
from tenancy import emails


class Command(BaseCommand):
    help = "Upload Ordo's email logo to Cloudinary"

    def handle(self, *args, **options):
        if not settings.CLOUDINARY_URL:
            raise CommandError("Set CLOUDINARY_URL first.")
        _configure()
        cloudinary.uploader.upload(
            str(emails.LOGO_FILE),
            public_id=emails.LOGO_PUBLIC_ID,
            resource_type="image",
            overwrite=True,
            invalidate=True,
        )
        self.stdout.write(self.style.SUCCESS(f"Uploaded: {emails.ordo_logo_url()}"))
