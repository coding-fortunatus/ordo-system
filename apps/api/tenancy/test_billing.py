"""School billing (spec 0008): invoices, Bachs webhooks, part payments, tax
claims, suspension and the history that can't be rewritten."""
import hashlib
import hmac
import json
import time
from datetime import date, datetime, timedelta, timezone as dt_timezone
from unittest import mock

from django.core import mail
from django.core.files.uploadedfile import SimpleUploadedFile
from django.db import DatabaseError, connection, transaction
from django.test import SimpleTestCase, override_settings
from rest_framework.authtoken.models import Token

from ems.api.exceptions import Conflict
from ems.models import AuditLog, User
from tenancy.billing import bachs, documents, ledger, money, tasks, webhook
from tenancy.billing.history import SYSTEM
from tenancy.billing.models import (
    BachsEvent, BillingAccount, BillingEvent, Checkout, Invoice, Payment,
)
from tenancy.models import Plan, PlatformAdmin, PlatformAuditLog, School
from tenancy.test_platform_auth import PlatformTestCase
from tenancy.testcases import SchoolClient

SECRET = "whsec_test"
BANK = {"bank_name": "Nombank MFB", "account_number": "9902847361", "account_name": "Ordo Ltd"}
CONFIG = {
    "BACHS_API_KEY": "sk_sandbox_test", "BACHS_WEBHOOK_SECRET": SECRET,
    "BILLING_SELLER_NAME": "Ordo Ltd", "BILLING_SELLER_ADDRESS": "1 Marina, Lagos",
    "BILLING_VAT_BASIS_POINTS": 750, "BILLING_LEAD_DAYS": 30, "BILLING_GRACE_DAYS": 14,
}
WEBHOOK = "/api/public/bachs/webhook/"
PDF = b"%PDF-1.4 credit note"


class MoneyTests(SimpleTestCase):
    def test_amounts_are_exact(self):
        self.assertEqual(money.from_naira("75000.10"), 7_500_010)
        self.assertEqual(money.from_naira("10.0000"), 1000)
        self.assertEqual(money.to_naira(7_500_010), "75000.10")
        self.assertEqual(money.display(-7_500_010), "-NGN 75,000.10")
        self.assertEqual(money.percent_of(72_000_000, 750), 5_400_000)
        for bad in ("1.001", "abc", "NaN", "Infinity"):
            with self.subTest(bad), self.assertRaises(ValueError):
                money.from_naira(bad)


@override_settings(**CONFIG)
class SignatureTests(SimpleTestCase):
    def sign(self, body, secret=SECRET, at=1000):
        return hmac.new(secret.encode(), f"{at}.".encode() + body, hashlib.sha256).hexdigest()

    def test_any_listed_signature_may_match_but_one_must(self):
        good, other = self.sign(b"{}"), self.sign(b"{}", "old")
        check = lambda header, body=b"{}", now=1000: bachs.signature_is_valid(header, body, now=now)  # noqa: E731
        self.assertTrue(check(f"t=1000,v1={good}"))
        self.assertTrue(check(f"t=1000,v1={other},v1={good}"))
        self.assertFalse(check(f"t=1000,v1={other}"))
        self.assertFalse(check(f"t=1000,v1={good}", b'{"a":1}'))
        self.assertFalse(check(f"t=1000,v1={good}", now=1301))
        self.assertFalse(check(f"t=999,v1={good}"))
        for junk in ("", "v1=abc", "t=x,v1=abc", "t=1000", "t=1000,v1=é"):
            self.assertFalse(check(junk), junk)

    def test_nothing_is_valid_without_a_secret(self):
        with override_settings(BACHS_WEBHOOK_SECRET=""):
            self.assertFalse(
                bachs.signature_is_valid(f"t=1000,v1={self.sign(b'{}', '')}", b"{}", now=1000)
            )


@override_settings(**CONFIG)
class BillingTestCase(PlatformTestCase):
    """The test school on a session plan at NGN 720,000, renewing 1 Sep 2026.
    With VAT an invoice is NGN 774,000."""

    TOTAL = 77_400_000

    def setUp(self):
        super().setUp()
        self.today = date(2026, 8, 5)
        patcher = mock.patch(
            "django.utils.timezone.now",
            side_effect=lambda: datetime(
                self.today.year, self.today.month, self.today.day, 6, tzinfo=dt_timezone.utc
            ),
        )
        # Signing in needs the real clock, so do it first.
        self.owner_admin = self.make_admin()
        self.owner = self.sign_in(self.owner_admin)
        patcher.start()
        self.addCleanup(patcher.stop)
        connection.set_tenant(self.tenant)
        self.addCleanup(connection.set_tenant, self.tenant)

        self.school = School.objects.get(pk=self.tenant.pk)
        self.school.plan = Plan.objects.create(
            code="billed", name="Standard", price=720_000, semester_price=405_000
        )
        self.school.renews_on = date(2026, 9, 1)
        self.school.contact_email = "bursary@test.localhost"
        self.school.save()
        self.account = BillingAccount.objects.create(school=self.school, enabled=True)
        self.admin = self.user("admin@test.localhost", User.Role.SUPER_ADMIN)
        self.bursar = self.user("bursar@test.localhost", User.Role.BURSAR)
        self.as_admin, self.as_bursar = self.client_for(self.admin), self.client_for(self.bursar)
        # Bachs has nothing we missed, and one transfer account.
        for name, value in (("list_events", []), ("transfer_account", BANK)):
            patch = mock.patch.object(bachs, name, return_value=value)
            setattr(self, name, patch.start())
            self.addCleanup(patch.stop)

    def user(self, email, role):
        return User.objects.create_user(
            email, "a long password", first_name="Ada", last_name="Obi", role=role,
            is_staff=User.role_is_staff(role),
        )

    def client_for(self, user):
        token, _ = Token.objects.get_or_create(user=user)
        return SchoolClient(HTTP_AUTHORIZATION=f"Token {token.key}")

    def issue(self):
        return ledger.issue_renewal(self.school.pk, BANK)

    def pay(self, invoice, kobo, **fields):
        return ledger.receive(
            kind=Payment.Kind.TRANSFER, amount_kobo=kobo, actor=SYSTEM, invoice_id=invoice.pk,
            received_at=datetime(2026, 8, 6, tzinfo=dt_timezone.utc), confirmed=True, **fields,
        )

    def run_day(self, day):
        """The daily task as beat runs it: from the public schema."""
        self.today = day
        connection.set_schema_to_public()
        with mock.patch.object(tasks.send_billing_email, "delay") as sent, \
                mock.patch("tenancy.tasks.send_email.delay") as owners, \
                self.captureOnCommitCallbacks(execute=True):
            tasks.run_billing()
        connection.set_tenant(self.tenant)
        self.school.refresh_from_db()
        self.sent = [call.args for call in sent.call_args_list]
        self.to_owners = [call.args[1] for call in owners.call_args_list]

    def deliver(self, payload, **headers):
        body = json.dumps(payload).encode()
        at = int(time.time())
        signature = hmac.new(SECRET.encode(), f"{at}.".encode() + body, hashlib.sha256).hexdigest()
        headers = headers or {"HTTP_X_BACHS_SIGNATURE_V2": f"t={at},v1={signature}"}
        response = SchoolClient(HTTP_HOST="api.localhost").post(
            WEBHOOK, body, content_type="application/json", **headers
        )
        connection.set_tenant(self.tenant)
        return response

    def collection(self, amount="774000.00", event="evt_1", charge="ch_1", **data):
        narration = data.pop("narration", None)
        return {
            "id": event, "type": "collection.succeeded", "created_at": "2026-08-06T10:00:00Z",
            "data": {
                "charge_id": charge, "checkout_id": None, "reference": None,
                "status": "SUCCEEDED", "amount": amount, "currency": "NGN",
                "processing_fee": "300.00", "customer": {"id": None},
                "payment_method_details": {"type": "bank_transfer", "bank_transfer": {
                    "sender_name": "UNI BURSARY", "narration": narration, "session_id": "0001",
                }},
                **data,
            },
        }

    def actions(self, **filters):
        return list(
            BillingEvent.objects.filter(**filters).order_by("id").values_list("action", flat=True)
        )


class IssuingTests(BillingTestCase):
    def test_a_renewal_is_invoiced_once_thirty_days_ahead(self):
        self.run_day(date(2026, 8, 1))
        self.assertFalse(Invoice.objects.exists())
        self.run_day(date(2026, 8, 2))
        invoice = Invoice.objects.get()
        self.assertEqual(invoice.number, "ORD-2026-000001")
        self.assertEqual(
            (invoice.subtotal_kobo, invoice.vat_kobo, invoice.total_kobo),
            (72_000_000, 5_400_000, self.TOTAL),
        )
        self.assertEqual(
            (invoice.period_start, invoice.period_end), (date(2026, 9, 1), date(2027, 8, 31))
        )
        self.assertEqual((invoice.due_on, invoice.suspend_on), (date(2026, 9, 1), date(2026, 9, 15)))
        self.assertEqual(
            sorted(args[0] for args in self.sent),
            ["admin@test.localhost", "bursar@test.localhost", "bursary@test.localhost"],
        )
        self.run_day(date(2026, 8, 2))
        self.run_day(date(2026, 8, 3))
        self.assertEqual(Invoice.objects.count(), 1)

    def test_a_semester_and_an_agreed_price(self):
        self.account.cycle = "semester"
        self.account.save()
        invoice = self.issue()
        self.assertEqual(invoice.subtotal_kobo, 40_500_000)
        self.assertEqual(invoice.period_end, date(2027, 2, 28))
        ledger.void(invoice.pk, "Wrong price", SYSTEM)
        self.account.agreed_price = 300_000
        self.account.save()
        again = self.issue()
        self.assertEqual(again.subtotal_kobo, 30_000_000)
        self.assertEqual(again.number, "ORD-2026-000002")

    def test_who_is_never_invoiced(self):
        for change in ({"is_demo": True}, {"status": "suspended"}, {"renews_on": None}):
            with self.subTest(change), transaction.atomic():
                School.objects.filter(pk=self.school.pk).update(**change)
                self.assertIsNone(self.issue())
                transaction.set_rollback(True)
        self.account.enabled = False
        self.account.save()
        self.assertIsNone(self.issue())

    def test_a_school_is_billed_unless_someone_turned_it_off(self):
        self.account.delete()
        self.run_day(date(2026, 8, 5))
        self.assertEqual(Invoice.objects.get().subtotal_kobo, 72_000_000)

    def test_schools_that_cannot_be_invoiced_are_reported_weekly(self):
        self.account.delete()
        School.objects.filter(pk=self.school.pk).update(renews_on=None)
        self.run_day(date(2026, 8, 3))
        self.assertEqual(self.to_owners, ["[Ordo] Some schools can't be invoiced"])
        self.run_day(date(2026, 8, 4))
        self.assertEqual(self.to_owners, [])

    def test_billing_switched_on_late_still_leaves_time_to_pay(self):
        self.today = date(2026, 9, 20)
        self.assertEqual(self.issue().due_on, date(2026, 10, 4))

    def test_nothing_runs_until_the_server_is_set_up(self):
        with override_settings(BILLING_SELLER_NAME=""):
            self.run_day(date(2026, 8, 4))
            self.assertEqual(self.to_owners, [])
            self.run_day(date(2026, 8, 10))
        self.assertFalse(Invoice.objects.exists())
        self.assertEqual(self.to_owners, ["[Ordo] Billing is not running"])

    def test_an_invoice_keeps_the_details_it_was_issued_with(self):
        invoice = self.issue()
        self.as_bursar.patch("/api/billing/", {"bill_to_name": "New name"}, format="json")
        invoice.refresh_from_db()
        self.assertEqual(invoice.buyer["name"], self.school.name)


class SettlementTests(BillingTestCase):
    def test_parts_add_up_and_the_last_one_renews_the_plan(self):
        invoice = self.issue()
        first = self.pay(invoice, 40_000_000)
        invoice.refresh_from_db()
        self.assertEqual((invoice.status, invoice.balance_kobo()), ("open", 37_400_000))
        second = self.pay(invoice, 37_400_000)
        invoice.refresh_from_db()
        self.school.refresh_from_db()
        self.assertEqual(invoice.status, "paid")
        self.assertEqual(self.school.renews_on, date(2027, 9, 1))
        self.assertEqual(
            [first.receipt_number, second.receipt_number], ["RCT-2026-000001", "RCT-2026-000002"]
        )
        self.assertEqual(
            self.actions(invoice=invoice),
            ["invoice_issued", "payment_received", "payment_received", "invoice_paid",
             "plan_renewed"],
        )

    def test_a_reversal_reopens_the_invoice_with_time_to_pay(self):
        invoice = self.issue()
        payment = self.pay(invoice, self.TOTAL)
        self.today = date(2026, 12, 1)
        ledger.reverse(payment.pk, self.TOTAL, "Bounced", SYSTEM)
        invoice.refresh_from_db()
        self.assertEqual((invoice.status, invoice.balance_kobo()), ("open", self.TOTAL))
        self.assertEqual(invoice.suspend_on, date(2026, 12, 15))
        with self.assertRaises(Conflict):
            ledger.reverse(payment.pk, 1, "Again", SYSTEM)

    def test_an_invoice_with_money_on_it_cannot_be_voided(self):
        invoice = self.issue()
        self.pay(invoice, 100)
        with self.assertRaises(Conflict):
            ledger.void(invoice.pk, "Oops", SYSTEM)

    def test_the_statement_runs_a_balance(self):
        invoice = self.issue()
        self.pay(invoice, 40_000_000)
        self.assertEqual(
            [r["balance_kobo"] for r in documents.statement_rows(self.school)],
            [self.TOTAL, 37_400_000],
        )


class HistoryGuardTests(BillingTestCase):
    def refused(self, sql, params):
        with self.assertRaises(DatabaseError), transaction.atomic(), connection.cursor() as c:
            c.execute(sql, params)

    def test_the_database_refuses_to_rewrite_the_record(self):
        invoice = self.issue()
        payment = self.pay(invoice, 100)
        event = BillingEvent.objects.first()
        for sql, pk in (
            ("UPDATE tenancy_billingevent SET actor_name = 'x' WHERE id = %s", event.pk),
            ("DELETE FROM tenancy_billingevent WHERE id = %s", event.pk),
            ("UPDATE tenancy_invoice SET total_kobo = 2, subtotal_kobo = 1, vat_kobo = 1"
             " WHERE id = %s", invoice.pk),
            ("UPDATE tenancy_invoice SET buyer = '{}' WHERE id = %s", invoice.pk),
            ("DELETE FROM tenancy_invoice WHERE id = %s", invoice.pk),
            ("UPDATE tenancy_payment SET amount_kobo = 5 WHERE id = %s", payment.pk),
            ("UPDATE tenancy_payment SET note = 'x' WHERE id = %s", payment.pk),
            ("DELETE FROM tenancy_payment WHERE id = %s", payment.pk),
        ):
            with self.subTest(sql):
                self.refused(sql, [pk])

    def test_a_change_and_its_history_stand_or_fall_together(self):
        with mock.patch("tenancy.billing.ledger.history.record", side_effect=RuntimeError):
            with self.assertRaises(RuntimeError):
                self.issue()
        self.assertFalse(Invoice.objects.exists())


class WebhookTests(BillingTestCase):
    def test_a_forged_event_is_refused_and_not_kept(self):
        self.issue()
        payload = self.collection(narration="ORD-2026-000001")
        for header in ("", f"t={int(time.time())},v1={'0' * 64}"):
            response = self.deliver(payload, HTTP_X_BACHS_SIGNATURE_V2=header)
            self.assertEqual(response.status_code, 400)
        self.assertFalse(BachsEvent.objects.exists() or Payment.objects.exists())

    def test_a_transfer_naming_the_invoice_settles_it_once(self):
        invoice = self.issue()
        payload = self.collection(narration="FT/ord 2026/000001 fees")
        self.assertEqual(self.deliver(payload).status_code, 200)
        self.assertEqual(self.deliver(payload).status_code, 200)
        # The same charge under another event id is still the same money.
        self.deliver(self.collection(event="evt_2", narration="ORD-2026-000001"))
        invoice.refresh_from_db()
        self.assertEqual((invoice.status, invoice.paid_kobo()), ("paid", self.TOTAL))
        self.assertEqual(Payment.objects.count(), 1)

    def test_a_deposit_that_names_nothing_clear_waits_for_a_person(self):
        self.issue()
        for i, text in enumerate((None, "SCHOOL FEES", "ORD-2026-999999", "ORD-2026-0000011")):
            self.deliver(self.collection(event=f"evt_{i}", charge=f"ch_{i}", narration=text))
        payments = Payment.objects.all()
        self.assertEqual({p.status for p in payments}, {"pending"})
        self.assertEqual({p.invoice_id for p in payments}, {None})

    def test_a_checkout_is_matched_by_our_reference(self):
        invoice = self.issue()
        Checkout.objects.create(
            invoice=invoice, reference="ORD-2026-000001-abc", amount_kobo=10_000_000, opened_by="x"
        )
        self.deliver(self.collection(
            "100000.00", checkout_id="chk_1", reference="ORD-2026-000001-abc"
        ))
        payment = Payment.objects.get()
        self.assertEqual((payment.kind, payment.status), ("checkout", "confirmed"))
        self.assertEqual(invoice.balance_kobo(), self.TOTAL - 10_000_000)

    def test_an_overpaid_charge_counts_what_arrived(self):
        self.issue()
        self.deliver(self.collection(
            narration="ORD-2026-000001", status="OVERPAID", received_amount="800000.00"
        ))
        self.assertEqual(Payment.objects.get().amount_kobo, 80_000_000)

    def test_a_refund_before_its_payment_is_retried_until_it_fits(self):
        invoice = self.issue()
        refund = {"id": "evt_r", "type": "refund.paid", "created_at": "2026-08-07T10:00:00Z",
                  "data": {"refund_id": "rf_1", "charge_id": "ch_1", "refunded_amount": "74000.0000",
                           "requested_amount": "74000"}}
        self.assertEqual(self.deliver(refund).status_code, 500)
        self.assertIsNone(BachsEvent.objects.get().processed_at)
        self.deliver(self.collection(narration="ORD-2026-000001"))
        self.assertEqual(self.deliver(refund).status_code, 200)
        self.assertEqual(self.deliver(refund).status_code, 200)
        invoice.refresh_from_db()
        self.assertEqual((invoice.status, invoice.balance_kobo()), ("open", 7_400_000))

    def test_foreign_money_is_never_guessed_at(self):
        self.issue()
        self.assertEqual(
            self.deliver(self.collection(currency="USD", narration="ORD-2026-000001")).status_code,
            500,
        )
        self.assertFalse(Payment.objects.exists())
        self.assertIn("USD", BachsEvent.objects.get().error)


class SuspensionTests(BillingTestCase):
    def test_reminders_notice_suspension_and_reopening_on_payment(self):
        invoice = self.issue()
        self.run_day(date(2026, 8, 18))
        self.assertIn("due in 14 days", self.sent[0][1])
        self.run_day(date(2026, 8, 19))
        self.assertEqual(self.sent, [])
        self.run_day(date(2026, 9, 12))
        self.assertIn(f"[Ordo] {self.school.name} will be suspended for non payment", self.to_owners)
        self.run_day(date(2026, 9, 14))
        self.assertEqual(self.school.status, "active")
        self.run_day(date(2026, 9, 15))
        self.assertEqual(self.school.status, "suspended")
        self.assertEqual(self.school.suspended_for_invoice, invoice)

        self.pay(invoice, self.TOTAL - 1)
        self.school.refresh_from_db()
        self.assertEqual(self.school.status, "suspended")
        self.pay(invoice, 1)
        self.school.refresh_from_db()
        self.assertEqual(self.school.status, "active")
        self.assertIsNone(self.school.suspended_for_invoice)
        self.assertEqual(
            list(PlatformAuditLog.objects.filter(school=self.school).order_by("id")
                 .values_list("action", flat=True)),
            ["school_suspended", "school_reactivated"],
        )

    def test_a_late_notice_still_gives_three_days(self):
        self.issue()
        self.run_day(date(2026, 9, 20))
        self.run_day(date(2026, 9, 22))
        self.assertEqual(self.school.status, "active")
        self.run_day(date(2026, 9, 23))
        self.assertEqual(self.school.status, "suspended")

    def held(self):
        self.run_day(date(2026, 9, 12))
        self.run_day(date(2026, 9, 15))
        self.assertEqual(self.school.status, "active")

    def test_a_waiting_tax_claim_holds_it(self):
        invoice = self.issue()
        ledger.receive(
            kind=Payment.Kind.WITHHOLDING, amount_kobo=100, actor=SYSTEM, invoice_id=invoice.pk,
            received_at=datetime(2026, 9, 1, tzinfo=dt_timezone.utc),
        )
        self.held()
        self.assertIn("suspension_held", self.actions(invoice=invoice))

    def test_an_unmatched_deposit_holds_it(self):
        self.issue()
        self.deliver(self.collection(narration="fees"))
        self.held()

    def test_a_failed_webhook_holds_it_until_dismissed(self):
        self.issue()
        event = webhook.store(self.collection(currency="USD"))
        self.held()
        response = self.owner.post(
            f"/api/platform/billing/events/{event.pk}/dismiss/", {"reason": "Not ours"}
        )
        self.assertEqual(response.status_code, 204)
        self.run_day(date(2026, 9, 16))
        self.assertEqual(self.school.status, "suspended")

    def test_no_one_is_suspended_when_bachs_cannot_be_asked(self):
        self.issue()
        self.list_events.side_effect = bachs.BachsError("down")
        self.held()

    def test_a_payment_whose_webhook_never_came_is_found_first(self):
        invoice = self.issue()
        payload = self.collection(narration=invoice.number)
        self.run_day(date(2026, 9, 12))
        self.list_events.return_value = [
            {"event_id": "evt_1", "event_type": "collection.succeeded",
             "created_at": "2026-09-14T10:00:00Z"},
        ]
        with mock.patch.object(bachs, "get_event", return_value=payload):
            self.run_day(date(2026, 9, 15))
        invoice.refresh_from_db()
        self.assertEqual((invoice.status, self.school.status), ("paid", "active"))

    def suspend(self):
        invoice = self.issue()
        self.run_day(date(2026, 9, 12))
        self.run_day(date(2026, 9, 15))
        self.assertEqual(self.school.status, "suspended")
        return invoice

    def test_an_extension_reopens_and_restarts_the_notice(self):
        invoice = self.suspend()
        response = self.owner.post(
            f"/api/platform/billing/invoices/{invoice.number}/extend/",
            {"suspend_on": "2026-09-30", "reason": "Council sits on the 28th"}, format="json",
        )
        connection.set_tenant(self.tenant)
        self.assertEqual(response.status_code, 200, response.data)
        self.school.refresh_from_db()
        self.assertEqual(self.school.status, "active")
        self.run_day(date(2026, 9, 29))
        self.run_day(date(2026, 9, 30))
        self.assertEqual(self.school.status, "active")
        self.run_day(date(2026, 10, 2))
        self.assertEqual(self.school.status, "suspended")

    def test_reactivating_by_hand_gives_a_week(self):
        invoice = self.suspend()
        self.owner.post(f"/api/platform/schools/{self.school.pk}/reactivate/")
        connection.set_tenant(self.tenant)
        self.run_day(date(2026, 9, 16))
        self.assertEqual(self.school.status, "active")
        invoice.refresh_from_db()
        self.assertEqual(invoice.suspend_on, date(2026, 9, 22))

    def test_paying_never_lifts_a_suspension_made_by_hand(self):
        invoice = self.issue()
        School.objects.filter(pk=self.school.pk).update(status="suspended")
        self.pay(invoice, self.TOTAL)
        self.school.refresh_from_db()
        self.assertEqual(self.school.status, "suspended")

    def test_a_suspended_school_can_sign_in_to_pay_and_nothing_else(self):
        invoice = self.suspend()
        anonymous = SchoolClient()
        self.assertTrue(anonymous.get("/api/school/status/").data["can_pay"])
        login = anonymous.post(
            "/api/auth/login/", {"email": self.bursar.email, "password": "a long password"}
        )
        self.assertEqual(login.status_code, 200)
        self.assertEqual(
            self.client_for(self.admin).get(f"/api/billing/invoices/{invoice.number}/").status_code,
            200,
        )
        self.assertEqual(self.as_admin.get("/api/students/").json()["code"], "school_suspended")
        School.objects.filter(pk=self.school.pk).update(suspended_for_invoice=None)
        self.assertEqual(self.as_admin.get("/api/billing/").json()["code"], "school_suspended")


class SchoolApiTests(BillingTestCase):
    def test_only_super_admins_and_bursars(self):
        self.issue()
        for role in (User.Role.DATA_OFFICER, User.Role.EXAM_COMMITTEE, None):
            client = self.client_for(self.user(f"{role}@test.localhost", role))
            self.assertEqual(client.get("/api/billing/").status_code, 403, role)
        self.assertEqual(SchoolClient().get("/api/billing/").status_code, 401)
        for client in (self.as_admin, self.as_bursar):
            self.assertEqual(client.get("/api/billing/").data["owed_kobo"], self.TOTAL)

    def test_a_bursar_reaches_no_exam_data(self):
        self.assertFalse(self.bursar.is_staff)
        for path in ("students", "classes", "courses", "halls", "departments", "users", "jobs",
                     "timetable", "allocation", "system/dashboard", "system/settings",
                     "audit-logs", "exports/timetable"):
            with self.subTest(path):
                response = self.as_bursar.get(f"/api/{path}/")
                self.assertEqual(response.status_code, 403)
                self.assertEqual(response.json()["code"], "billing_only")
        for path in ("auth/me", "school", "notifications"):
            self.assertEqual(self.as_bursar.get(f"/api/{path}/").status_code, 200, path)

    def test_another_schools_papers_do_not_exist(self):
        connection.set_schema_to_public()
        other = School(
            schema_name="school_other", slug="other", name="Other", plan=self.school.plan,
            status="active", renews_on=date(2026, 9, 1), first_admin_name="X",
            first_admin_email="x@other.test",
        )
        other.auto_create_schema = False
        other.save()
        connection.set_tenant(self.tenant)
        BillingAccount.objects.create(school=other, enabled=True)
        with mock.patch("tenancy.billing.notify.recipients", return_value=[]):
            invoice = ledger.issue_renewal(other.pk, BANK)
            payment = self.pay(invoice, 100)
        for path in (f"invoices/{invoice.number}/", f"invoices/{invoice.number}/pdf/",
                     f"receipts/{payment.receipt_number}/pdf/"):
            self.assertEqual(self.as_admin.get(f"/api/billing/{path}").status_code, 404, path)
        self.assertEqual(self.as_admin.get("/api/billing/invoices/").data["count"], 0)
        response = self.as_admin.post(f"/api/billing/invoices/{invoice.number}/pay/")
        self.assertEqual(response.status_code, 404)

    def checkout(self, n=1):
        return {"checkout_id": f"chk_{n}", "checkout_url": f"https://checkout.bachs.io/c/{n}",
                "expires_at": "2026-08-06T06:00:00Z"}

    def test_paying_opens_one_checkout_and_records_nothing_as_paid(self):
        invoice = self.issue()
        url = f"/api/billing/invoices/{invoice.number}/pay/"
        with mock.patch.object(bachs, "create_checkout", return_value=self.checkout()) as create:
            first = self.as_bursar.post(url, {"amount": "100000"}, format="json")
            again = self.as_admin.post(url, {"amount": "100000.00"}, format="json")
        self.assertEqual(first.status_code, 200, first.data)
        self.assertEqual(first.data, again.data)
        create.assert_called_once()
        self.assertEqual(create.call_args.kwargs["amount"], "100000.00")
        self.assertEqual(invoice.balance_kobo(), self.TOTAL)
        # Once that page is paid, the next part gets a page of its own.
        self.deliver(self.collection("100000.00", checkout_id="chk_1"))
        with mock.patch.object(bachs, "create_checkout", return_value=self.checkout(2)):
            third = self.as_bursar.post(url, {"amount": "100000"}, format="json")
        self.assertNotEqual(third.data, first.data)

    def test_paying_refuses_too_much_and_explains_a_limit(self):
        invoice = self.issue()
        url = f"/api/billing/invoices/{invoice.number}/pay/"
        for amount in ("774000.01", "0", "-5", "0.99", "x"):
            response = self.as_bursar.post(url, {"amount": amount}, format="json")
            self.assertEqual(response.status_code, 400, amount)
        with mock.patch.object(
            bachs, "create_checkout", side_effect=bachs.BachsError("Over your limit.", 400)
        ):
            response = self.as_bursar.post(url)
        self.assertEqual(response.data["errors"]["amount"], ["Over your limit."])
        with mock.patch.object(bachs, "create_checkout", side_effect=bachs.BachsError("Down")):
            self.assertEqual(self.as_bursar.post(url).status_code, 503)

    def claim(self, invoice, content=PDF, amount="36000"):
        return self.as_bursar.post(
            f"/api/billing/invoices/{invoice.number}/withholding/",
            {"amount": amount, "reference": "WHT/77",
             "file": SimpleUploadedFile("note.pdf", content, "application/pdf")},
            format="multipart",
        )

    def test_withheld_tax_counts_only_once_an_owner_agrees(self):
        invoice = self.issue()
        self.pay(invoice, self.TOTAL - 3_600_000)
        self.assertEqual(self.claim(invoice, b"<html>").status_code, 400)
        self.assertEqual(self.claim(invoice, amount="36000.01").status_code, 400)
        claim = self.claim(invoice)
        self.assertEqual(claim.status_code, 201, claim.data)
        self.assertEqual(self.claim(invoice).status_code, 409)
        self.assertEqual(invoice.balance_kobo(), 3_600_000)
        document = self.as_admin.get(f"/api/billing/documents/{claim.data['document_id']}/")
        self.assertEqual(document.content, PDF)
        response = self.owner.post(
            f"/api/platform/billing/payments/{claim.data['id']}/approve/",
            {"invoice": invoice.number}, format="json",
        )
        connection.set_tenant(self.tenant)
        self.assertEqual(response.status_code, 200, response.data)
        invoice.refresh_from_db()
        self.assertEqual(invoice.status, "paid")

    def test_downloads_are_pdfs_and_leave_a_trace(self):
        invoice = self.issue()
        payment = self.pay(invoice, 100, payer="<b>A & B</b>")
        for path in (f"invoices/{invoice.number}/pdf/",
                     f"receipts/{payment.receipt_number}/pdf/", "statement/"):
            response = self.as_bursar.get(f"/api/billing/{path}")
            self.assertEqual(response.status_code, 200)
            self.assertTrue(response.content.startswith(b"%PDF-"), path)
        self.assertEqual(
            set(AuditLog.objects.values_list("action", flat=True)),
            {"Downloaded invoice", "Downloaded receipt", "Downloaded statement of account"},
        )

    def test_ordo_support_can_look_but_not_act(self):
        invoice = self.issue()
        support = self.user("support@ordo.app", User.Role.SUPER_ADMIN)
        User.all_objects.filter(pk=support.pk).update(
            support_expires_at=datetime(2030, 1, 1, tzinfo=dt_timezone.utc)
        )
        client = self.client_for(support)
        self.assertEqual(client.get("/api/billing/").status_code, 200)
        self.assertEqual(
            client.post(f"/api/billing/invoices/{invoice.number}/pay/").status_code, 403
        )


class ConsoleApiTests(BillingTestCase):
    def test_support_reads_and_only_owners_write(self):
        invoice = self.issue()
        support = self.make_admin("support@ordo.app", PlatformAdmin.Role.SUPPORT)
        # Sign in reads the clock through pyotp, frozen like everything else.
        client = self.sign_in(support)
        self.assertEqual(client.get("/api/platform/billing/").status_code, 200)
        for path in (f"invoices/{invoice.number}/void/", f"invoices/{invoice.number}/extend/",
                     f"invoices/{invoice.number}/payments/", "payments/1/approve/",
                     "payments/1/reject/", "payments/1/reverse/",
                     f"schools/{self.school.pk}/invoices/", "events/1/dismiss/"):
            self.assertEqual(client.post(f"/api/platform/billing/{path}").status_code, 403, path)
        self.assertEqual(
            client.patch(f"/api/platform/billing/schools/{self.school.pk}/").status_code, 403
        )

    def test_a_cheque_is_recorded_under_the_owners_name_once(self):
        invoice = self.issue()
        body = {"amount": "774000", "received_on": "2026-08-04", "reference": "CHQ 001",
                "note": "Handed over in Lagos"}
        url = f"/api/platform/billing/invoices/{invoice.number}/payments/"
        response = self.owner.post(url, {**body, "amount": "100"}, format="json")
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(self.owner.post(url, body, format="json").status_code, 409)
        payment = Payment.objects.get()
        self.assertEqual(payment.recorded_by, "owner (Ordo)")
        reverse = f"/api/platform/billing/payments/{payment.pk}/reverse/"
        self.assertEqual(self.owner.post(reverse, {"reason": "Bounced"}).status_code, 201)
        self.assertEqual(self.owner.post(reverse, {"reason": "Bounced"}).status_code, 409)
        self.assertEqual(invoice.balance_kobo(), self.TOTAL)

    def test_the_console_names_every_school_that_is_not_billed(self):
        url = f"/api/platform/billing/schools/{self.school.pk}/"
        why = lambda: [  # noqa: E731
            r["why"] for r in self.owner.get("/api/platform/billing/").data["not_billed"]
        ]
        BillingAccount.objects.all().delete()
        self.assertTrue(self.owner.get(url).data["enabled"])
        self.assertEqual(why(), [])
        self.assertEqual(self.owner.patch(url, {"enabled": False}, format="json").status_code, 200)
        self.assertEqual(why(), ["off"])
        self.owner.patch(url, {"enabled": True}, format="json")
        Plan.objects.filter(code="billed").update(price=None)
        self.assertEqual(why(), ["no_price"])
        self.owner.patch(url, {"agreed_price": 900000}, format="json")
        self.assertEqual(why(), [])
        School.objects.filter(pk=self.school.pk).update(renews_on=None)
        self.assertEqual(why(), ["no_date"])
        School.objects.filter(pk=self.school.pk).update(is_demo=True)
        self.assertEqual(why(), [])
        self.assertEqual(self.owner.patch(url, {"enabled": True}, format="json").status_code, 409)

    def test_payment_analytics(self):
        """Tax credit is not cash, unconfirmed money doesn't count, and a
        reversal comes off the month it happened in."""
        invoice = self.issue()  # 5 Aug, NGN 774,000 due 1 Sep
        self.pay(invoice, 40_000_000)
        ledger.receive(
            kind=Payment.Kind.WITHHOLDING, amount_kobo=3_600_000, actor=SYSTEM,
            invoice_id=invoice.pk, confirmed=True,
            received_at=datetime(2026, 8, 7, tzinfo=dt_timezone.utc),
        )
        # 31 August 23:30 UTC is already September in Nigeria.
        cheque = ledger.receive(
            kind=Payment.Kind.MANUAL, amount_kobo=10_000_000, actor=SYSTEM,
            invoice_id=invoice.pk, confirmed=True,
            received_at=datetime(2026, 8, 31, 23, 30, tzinfo=dt_timezone.utc),
        )
        ledger.receive(
            kind=Payment.Kind.TRANSFER, amount_kobo=5_000_000, actor=SYSTEM,
            invoice_id=None, confirmed=False,
            received_at=datetime(2026, 8, 8, tzinfo=dt_timezone.utc),
        )
        self.today = date(2026, 10, 6)
        ledger.reverse(cheque.pk, 10_000_000, "Bounced", SYSTEM)

        data = self.owner.get("/api/platform/billing/analytics/", {"months": 6}).data
        self.assertEqual(len(data["months"]), 6)
        by_month = {m["month"].month: m for m in data["months"]}
        self.assertEqual(by_month[8]["invoiced_kobo"], self.TOTAL)
        self.assertEqual(by_month[8]["received_kobo"], 40_000_000)
        self.assertEqual(by_month[8]["tax_kobo"], 3_600_000)
        self.assertEqual(by_month[9]["received_kobo"], 10_000_000)
        self.assertEqual(by_month[10]["received_kobo"], -10_000_000)
        self.assertEqual((data["received_kobo"], data["tax_kobo"]), (40_000_000, 3_600_000))
        self.assertEqual(data["settled_kobo"], 43_600_000)
        self.assertEqual(
            {m["kind"]: m["total_kobo"] for m in data["methods"]},
            {"checkout": 0, "transfer": 40_000_000, "manual": 0, "withholding": 3_600_000},
        )
        # 35 days late.
        self.assertEqual(data["ageing"]["days_60"], self.TOTAL - 43_600_000)
        self.assertEqual(data["owed_kobo"], self.TOTAL - 43_600_000)
        self.assertEqual(data["schools"][0]["owed_kobo"], self.TOTAL - 43_600_000)
        self.assertIsNone(data["average_days_to_pay"])

        self.pay(invoice, self.TOTAL - 43_600_000)
        data = self.owner.get("/api/platform/billing/analytics/").data
        self.assertEqual(len(data["months"]), 12)
        self.assertEqual((data["paid_invoices"], data["paid_on_time"]), (1, 0))
        self.assertEqual((data["average_days_to_pay"], data["owed_kobo"]), (62, 0))

    def test_support_can_read_analytics_and_an_empty_ledger_works(self):
        support = self.make_admin("support@ordo.app", PlatformAdmin.Role.SUPPORT)
        data = self.sign_in(support).get("/api/platform/billing/analytics/").data
        self.assertEqual((data["received_kobo"], data["owed_kobo"]), (0, 0))
        self.assertEqual(data["schools"], [])
        self.assertEqual(self.as_bursar.get("/api/platform/billing/analytics/").status_code, 404)

    def test_a_one_off_invoice(self):
        response = self.owner.post(
            f"/api/platform/billing/schools/{self.school.pk}/invoices/",
            {"due_on": "2026-08-20", "lines": [
                {"description": "Onboarding", "quantity": 1, "unit_price": "600000"},
                {"description": "Exam days", "quantity": 10, "unit_price": "50000"},
            ]}, format="json",
        )
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(response.data["subtotal_kobo"], 110_000_000)
        self.assertEqual(response.data["total_kobo"], 118_250_000)

    def test_the_export_holds_the_history_and_no_formulas(self):
        invoice = self.issue()
        ledger.void(invoice.pk, "=HYPERLINK(1)", SYSTEM)
        response = self.owner.get("/api/platform/billing/history/export/")
        text = b"".join(response.streaming_content).decode()
        self.assertIn("invoice_voided", text)
        self.assertEqual(self.owner.get("/api/platform/billing/history/").data["count"], 2)


class EmailTests(BillingTestCase):
    def test_the_paper_is_attached(self):
        invoice = self.issue()
        payment = self.pay(invoice, 100)
        context = {"headline": "H", "lines": ["L"], "label": "Pay", "school": "S", "url": "https://x"}
        tasks.send_billing_email("a@b.test", "H", context, invoice.pk)
        tasks.send_billing_email("a@b.test", "H", context, None, payment.pk)
        self.assertEqual(
            [m.attachments[0][0] for m in mail.outbox],
            ["ORD-2026-000001.pdf", "RCT-2026-000001.pdf"],
        )
        self.assertIn("L", mail.outbox[0].body)
