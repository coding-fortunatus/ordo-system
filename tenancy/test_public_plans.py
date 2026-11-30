"""The marketing site's pricing: GET /api/public/plans/."""
from io import StringIO

from django.core.management import call_command

from tenancy.models import Plan
from tenancy.test_school_lifecycle import SchoolConsoleTestCase
from tenancy.testcases import SchoolClient

URL = "/api/public/plans/"


class PublicPlansTests(SchoolConsoleTestCase):
    def setUp(self):
        super().setUp()
        call_command("ensure_public_domains", stdout=StringIO())
        self.api = SchoolClient(HTTP_HOST="api.localhost")
        Plan.objects.all().update(is_active=False)

    def plan(self, code, **fields):
        return Plan.objects.create(code=code, name=code.title(), **fields)

    def test_lists_offered_plans_cheapest_first_without_a_token(self):
        self.plan("bespoke", price=None, features=["portal_sync", "distribution"])
        self.plan("large", price=900_000, max_students=25_000)
        self.plan("small", price=400_000, max_students=10_000, max_staff_users=20)
        self.plan("retired", price=100, is_active=False)

        response = self.api.get(URL)

        self.assertEqual(response.status_code, 200)
        self.assertIn("max-age", response["Cache-Control"])
        results = response.json()["results"]
        self.assertEqual([p["code"] for p in results], ["small", "large", "bespoke"])
        self.assertEqual(
            results[0],
            {
                "code": "small",
                "name": "Small",
                "max_students": 10_000,
                "max_staff_users": 20,
                "price": 400_000,
                "features": [],
            },
        )
        self.assertEqual(
            results[2]["features"],
            [
                {"key": "distribution", "label": "Distribution"},
                {"key": "portal_sync", "label": "Portal sync"},
            ],
        )

    def test_exposes_nothing_about_schools(self):
        self.plan("small", price=1)

        result = self.api.get(URL).json()["results"][0]

        self.assertNotIn("school_count", result)
        self.assertNotIn("id", result)
        self.assertNotIn("is_active", result)
