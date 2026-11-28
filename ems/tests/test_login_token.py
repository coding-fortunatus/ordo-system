"""Logging in rotates the account's one token under a row lock, so two
logins at once (a double click, two devices) don't race into the token's
one-per-user unique constraint and 500."""
from django.db import connection
from django.test.utils import CaptureQueriesContext
from rest_framework.authtoken.models import Token

from ems.api.auth import rotate_token
from ems.models import User
from tenancy.testcases import SchoolClient, SchoolTestCase

PASSWORD = "pw-test-123"


class LoginTokenTests(SchoolTestCase):
    def setUp(self):
        super().setUp()
        self.user = User.objects.create_user("a@x.com", PASSWORD)

    def login(self):
        return SchoolClient().post(
            "/api/auth/login/", {"email": "a@x.com", "password": PASSWORD}, format="json"
        )

    def test_rotation_locks_the_users_row_before_replacing_the_token(self):
        with CaptureQueriesContext(connection) as queries:
            rotate_token(self.user)

        sql = [q["sql"] for q in queries.captured_queries]
        lock = next(i for i, s in enumerate(sql) if "FOR UPDATE" in s)
        delete = next(i for i, s in enumerate(sql) if s.startswith("DELETE"))
        self.assertLess(lock, delete)

    def test_a_new_login_replaces_the_earlier_token(self):
        first = self.login().data["token"]
        second = self.login().data["token"]

        self.assertNotEqual(first, second)
        self.assertEqual(list(Token.objects.filter(user=self.user).values_list("key", flat=True)), [second])
        self.assertEqual(
            SchoolClient(HTTP_AUTHORIZATION=f"Token {first}").get("/api/auth/me/").status_code, 401
        )
        self.assertEqual(
            SchoolClient(HTTP_AUTHORIZATION=f"Token {second}").get("/api/auth/me/").status_code, 200
        )

    def test_changing_a_password_still_signs_the_user_out(self):
        admin = User.objects.create_user("sa@x.com", PASSWORD, role=User.Role.SUPER_ADMIN, is_staff=True)
        old = self.login().data["token"]
        client = SchoolClient()
        client.force_authenticate(admin)

        response = client.post(
            f"/api/users/{self.user.pk}/change-password/", {"password": "N3w-pass-word!"}, format="json"
        )

        self.assertEqual(response.status_code, 200)
        self.assertFalse(Token.objects.filter(key=old).exists())
        self.assertEqual(Token.objects.filter(user=self.user).count(), 1)
