"""The branded look every email shares, and the school's logo beside Ordo's."""
from io import StringIO
from unittest import mock

from django.core.management import call_command
from django.core.management.base import CommandError
from django.test import override_settings

from ems.models import SystemSettings
from tenancy import emails
from tenancy.testcases import SchoolTestCase

CLOUD = override_settings(CLOUDINARY_URL="cloudinary://key:secret@demo-cloud")
INVITE = {"school_name": "Unilag", "inviter": "Ada", "role": "Admin", "url": "https://x.test/i", "days": 7}
TEMPLATES = {
    "school_invite": INVITE,
    "staff_invite": INVITE,
    "platform_admin_invite": {"name": "Ada", "role": "Owner", "url": "https://x.test/a"},
    "school_billing": {
        "headline": "Invoice ORD-2026-000001 from Ordo", "lines": ["Due: 1 September 2026."],
        "label": "View and pay", "school": "Unilag", "url": "https://x.test/billing",
    },
    "platform_alert": {"headline": "Backup failed", "lines": ["No space"], "url": "https://x.test/c"},
}


def html(template, context):
    return emails.build(["a@example.com"], "Subject", template, context).alternatives[0][0]


class BrandedEmailTests(SchoolTestCase):
    def set_logo(self, name):
        SystemSettings.objects.all().delete()
        SystemSettings.objects.create(logo=name)

    def test_every_email_carries_the_logo(self):
        for template, context in TEMPLATES.items():
            with self.subTest(template), CLOUD:
                body = html(template, context)
                self.assertIn("https://res.cloudinary.com/demo-cloud/", body)
                self.assertIn("ordo/email-wordmark.png", body)
                self.assertIn('alt="Ordo"', body)
                self.assertIn("Outfit", body)
                self.assertIn(context["url"], body)

    @override_settings(CLOUDINARY_URL="")
    def test_without_cloudinary_the_name_is_text(self):
        self.assertNotIn("<img", html("staff_invite", INVITE))

    @CLOUD
    def test_school_logo_joins_its_own_emails(self):
        self.set_logo("school_test/branding/logo_1a2b.jpg")
        url = emails.school_logo_url(self.tenant)
        self.assertIn("c_pad", url)
        self.assertTrue(url.endswith("school_test/branding/logo_1a2b.png"), url)
        body = html("staff_invite", {**INVITE, "school_logo_url": url})
        self.assertIn('alt="Unilag"', body)
        self.assertEqual(body.count("<img"), 2)

    @CLOUD
    def test_no_school_logo(self):
        self.set_logo("")
        self.assertEqual(emails.school_logo_url(self.tenant), "")
        self.assertEqual(html("staff_invite", {**INVITE, "school_logo_url": ""}).count("<img"), 1)

    @CLOUD
    def test_plan_without_branding_leaves_the_school_logo_out(self):
        self.set_logo("school_test/branding/logo_1a2b.jpg")
        with mock.patch("tenancy.emails.limits.effective", return_value=mock.Mock(features=set())):
            self.assertEqual(emails.school_logo_url(self.tenant), "")

    @CLOUD
    def test_a_logo_problem_never_stops_the_email(self):
        self.set_logo("school_test/branding/logo_1a2b.jpg")
        with mock.patch("tenancy.emails._url", side_effect=RuntimeError), self.assertLogs("tenancy.emails"):
            self.assertEqual(emails.school_logo_url(self.tenant), "")

    def test_upload_command(self):
        with override_settings(CLOUDINARY_URL=""), self.assertRaises(CommandError):
            call_command("upload_email_logo")
        with CLOUD, mock.patch("cloudinary.uploader.upload") as upload:
            call_command("upload_email_logo", stdout=StringIO())
        self.assertEqual(upload.call_args.kwargs["public_id"], "ordo/email-wordmark")
