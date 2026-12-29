"""Traces to the self hosted Grafana stack (spec 0007)."""
import json
import logging
import threading
import time
from datetime import timedelta
from unittest import mock
from urllib.parse import parse_qs, urlsplit

from django.test import SimpleTestCase, override_settings
from django.utils import timezone
from opentelemetry.sdk._logs.export import LogRecordExportResult
from opentelemetry.sdk.trace.export import SpanExportResult
from opentelemetry.trace import SpanKind, StatusCode

from tenancy.models import ErrorEvent, ErrorGroup
from tenancy.observability import buffer, context, exporters, grafana, handler, otel, otlp
from tenancy.test_observability import ObservabilityMixin, quiet_admin_emails
from tenancy.test_platform_auth import PlatformTestCase
from tenancy.test_telemetry import PUBLISHED, LogCaptureMixin, TracingMixin, run_like_worker
from tenancy.testcases import SchoolTestCase

TRACE_ID = "4bf92f3577b34da6a3ce929d0e0e4736"


class Sender:
    """Stands in for the OTLP client: keeps what would be sent."""

    def __init__(self, result=SpanExportResult.SUCCESS):
        self.spans = []
        self.result = result

    def export(self, spans):
        self.spans.extend(spans)
        return self.result

    def shutdown(self):
        pass


@override_settings(ROOT_URLCONF="tenancy.test_telemetry", OBS_TRACE_SAMPLE_PERCENT=100)
class OtlpCaptureTests(TracingMixin, ObservabilityMixin, SchoolTestCase):
    @classmethod
    def setUpClass(cls):
        cls.sender = Sender()
        exporter = otlp.OtlpSegmentExporter(sync=True, sender=cls.sender)
        # TracingMixin builds its own provider around this exporter.
        with mock.patch("tenancy.test_telemetry.SegmentExporter", return_value=exporter):
            super().setUpClass()

    def setUp(self):
        super().setUp()
        quiet_admin_emails(self)
        self.client.raise_request_exception = False
        self.sender.spans.clear()

    def sent(self):
        return "\n".join(span.to_json() for span in self.sender.spans)

    def root(self):
        [root] = [s for s in self.sender.spans if "ordo.ref" in s.attributes]
        return root

    def test_a_request_is_sent_with_its_school_route_ids_and_reference(self):
        # covers: AC-3, AC-6
        response = self.client.get("/api/ok/")
        root = self.root()
        trace_id = response["X-Trace-ID"]
        self.assertEqual(f"{root.context.trace_id:032x}", trace_id)
        expected = {
            "ordo.ref": trace_id[:8],
            "ordo.school_id": self.tenant.pk,
            "ordo.school": self.tenant.schema_name,
            "ordo.request_id": response["X-Request-ID"],
            "ordo.segment_kind": "http",
            "ordo.is_error": False,
            "http.route": "api/ok/",
            "http.method": "GET",
            "http.status_code": 200,
        }
        self.assertEqual({k: root.attributes.get(k) for k in expected}, expected)
        self.assertEqual(root.resource.attributes["service.name"], "ordo-web")
        self.assertEqual(self.buffered("segment") + self.buffered("span"), [])

    def test_bound_values_and_query_strings_are_never_sent(self):
        # covers: AC-4
        self.client.get("/api/queries/?student=Ada+Obi")
        kinds = {s.attributes["ordo.kind"] for s in self.sender.spans}
        self.assertTrue({"db", "http_out"} <= kinds, kinds)
        for private in ("Ada", "Obi", "student:ada"):
            self.assertNotIn(private, self.sent())

    def test_a_job_is_sent_with_its_school(self):
        # covers: AC-3
        PUBLISHED.clear()
        self.client.get("/api/queue/")
        self.sender.spans.clear()
        headers, args = PUBLISHED[0]
        run_like_worker("tenancy.test_telemetry.traced_job", args, headers)
        root = self.root()
        self.assertEqual(
            (root.attributes["ordo.segment_kind"], root.attributes["ordo.school"], root.attributes["ordo.user_id"]),
            ("job", self.tenant.schema_name, 7),
        )


@override_settings(OBS_TRACE_SAMPLE_PERCENT=100)
class SafeSpanTests(SimpleTestCase):
    def setUp(self):
        self.sender = Sender()
        self.exporter = otlp.OtlpSegmentExporter(sync=True, sender=self.sender)
        self.tracer = otel.build_provider("web", exporter=self.exporter).get_tracer("test")
        buffer._take_drops()
        self.addCleanup(buffer._take_drops)

    def test_exception_text_is_scrubbed_everywhere_in_the_span(self):
        # covers: AC-4
        with self.assertRaises(ValueError):
            with self.tracer.start_as_current_span("root", kind=SpanKind.SERVER, attributes={"http.user_agent": "x"}):
                raise ValueError("No student ada@example.com")
        [span] = self.sender.spans
        self.assertNotIn("ada@example.com", span.to_json())
        self.assertNotIn("http.user_agent", span.attributes)
        self.assertEqual((span.events, span.links, span.status.description), ((), (), None))
        self.assertIs(span.status.status_code, StatusCode.ERROR)
        self.assertEqual(span.attributes["exception.type"], "ValueError")
        self.assertIn("[email]", span.attributes["exception.message"])

    def test_a_failed_send_is_counted_and_never_raises(self):
        # covers: AC-5
        for result in (SpanExportResult.FAILURE, None):
            with self.subTest(result=result):
                self.sender.export = mock.Mock(return_value=result, side_effect=None if result else OSError("refused"))
                with self.tracer.start_as_current_span("root", kind=SpanKind.SERVER):
                    pass
                drops = {k[1:]: n for k, n in buffer._take_drops().items()}
                self.assertEqual(drops, {("segment", "flush_error"): 1, ("span", "flush_error"): 1})

    def test_a_stuck_collector_never_holds_up_the_caller(self):
        # covers: AC-5
        release = threading.Event()
        self.addCleanup(release.set)
        self.sender.export = lambda spans: release.wait(10) and SpanExportResult.SUCCESS
        exporter = otlp.OtlpSegmentExporter(sender=self.sender)
        tracer = otel.build_provider("web", exporter=exporter).get_tracer("test")
        with mock.patch.object(exporters, "QUEUE_MAX", 5), mock.patch.object(exporters, "BATCH_SEGMENTS", 1):
            started = time.monotonic()
            for _ in range(50):
                with tracer.start_as_current_span("root", kind=SpanKind.SERVER):
                    pass
            self.assertLess(time.monotonic() - started, 2)
        dropped = sum(n for k, n in buffer.pending_drops().items() if k[1:] == ("segment", "buffer_full"))
        self.assertGreaterEqual(dropped, 40)

    def test_the_endpoint_setting_chooses_where_traces_go(self):
        self.assertIs(type(otel.segment_exporter()), exporters.SegmentExporter)
        with override_settings(OBS_OTLP_ENDPOINT="http://alloy:4318/"):
            exporter = otel.segment_exporter()
        self.assertIsInstance(exporter, otlp.OtlpSegmentExporter)
        self.assertEqual(exporter._sender._endpoint, "http://alloy:4318/v1/traces")


class LogSender:
    def __init__(self, result=LogRecordExportResult.SUCCESS):
        self.batches = []
        self.result = result

    def export(self, batch):
        self.batches.append(batch)
        return self.result

    @property
    def records(self):
        return [r.log_record for batch in self.batches for r in batch]


class LogSenderMixin:
    """Log lines go to ``self.sender`` instead of a collector."""

    def setUp(self):
        super().setUp()
        self.sender = LogSender()
        self.enterContext(override_settings(OBS_OTLP_ENDPOINT="http://alloy:4318"))
        self.enterContext(
            mock.patch.object(otlp, "_log_sender", lambda: (self.sender, otel.resource("web")))
        )


@override_settings(ROOT_URLCONF="tenancy.test_telemetry", OBS_TRACE_SAMPLE_PERCENT=100)
class OtlpLogTests(LogSenderMixin, LogCaptureMixin, TracingMixin, ObservabilityMixin, SchoolTestCase):
    def test_a_line_is_sent_scrubbed_with_its_school_trace_request_and_user(self):
        # covers: AC-8, AC-4
        user, token = self.officer()
        response = self.client.get("/api/logs/", HTTP_AUTHORIZATION=f"Token {token}")
        self.assertEqual(self.logged(), [])
        [record] = self.sender.records
        trace_id = response["X-Trace-ID"]
        self.assertEqual((record.body, record.severity_text), ("Sent the timetable to [email]", "info"))
        self.assertEqual(f"{record.trace_id:032x}", trace_id)
        self.assertEqual(
            dict(record.attributes),
            {
                "student_count": 3,
                "note": "for [email]",
                "logger": "ems.test_telemetry",
                "ordo.school_id": self.tenant.pk,
                "ordo.school": self.tenant.schema_name,
                "ordo.request_id": response["X-Request-ID"],
                "ordo.user_id": user.pk,
                "ordo.ref": trace_id[:8],
            },
        )

    def test_a_job_s_line_names_its_school(self):
        # covers: AC-8
        run_like_worker("tenancy.test_telemetry.traced_job", ["job-1", 7])
        handler.drain()
        [record] = [r for r in self.sender.records if r.body.startswith("Ran ")]
        self.assertEqual((record.attributes["ordo.school"], record.attributes["ordo.user_id"]), (self.tenant.schema_name, 7))


class SendLogsTests(LogSenderMixin, SimpleTestCase):
    def setUp(self):
        super().setUp()
        buffer._take_drops()
        self.addCleanup(buffer._take_drops)

    def items(self, n, **fields):
        record = logging.makeLogRecord({"name": "ems.x", "levelno": logging.WARNING, "msg": "Line"})
        with mock.patch.object(context, "school_id", return_value=None), mock.patch.object(
            context, "school_name", return_value=None
        ):
            return [{**handler.record_item(record), **fields} for _ in range(n)]

    def test_a_line_outside_any_request_has_no_empty_fields(self):
        otlp.send_logs(self.items(1))
        [record] = self.sender.records
        self.assertEqual(dict(record.attributes), {"logger": "ems.x"})
        self.assertEqual(record.severity_text, "warning")
        self.assertFalse(record.trace_id)

    def test_large_drains_are_split(self):
        otlp.send_logs(self.items(otlp.LOG_BATCH + 1))
        self.assertEqual([len(b) for b in self.sender.batches], [otlp.LOG_BATCH, 1])
        self.assertEqual(buffer.pending_drops(), {})

    def test_a_dead_collector_is_tried_once_and_every_line_counted(self):
        # covers: AC-5
        self.sender.result = LogRecordExportResult.FAILURE
        otlp.send_logs(self.items(otlp.LOG_BATCH + 5))
        self.assertEqual(len(self.sender.batches), 1)
        drops = {k[1:]: n for k, n in buffer.pending_drops().items()}
        self.assertEqual(drops, {("log", "flush_error"): otlp.LOG_BATCH + 5})


class TraceLinkTests(PlatformTestCase):
    def test_an_error_links_to_its_trace_in_grafana_until_it_expires(self):
        # covers: AC-7
        owner = self.sign_in(self.make_admin("owner@ordo.app"))
        now = timezone.now()
        group = ErrorGroup.objects.create(fingerprint="f" * 40, title="Boom", first_seen=now, last_seen=now, last_opened_at=now)
        event = ErrorEvent.objects.create(group=group, occurred_at=now, message="Boom", trace_id=TRACE_ID)
        url = f"/api/platform/errors/{group.pk}/events/"
        self.assertIsNone(owner.get(url).data["results"][0]["trace_url"])
        with self.settings(GRAFANA_URL="https://grafana.ordo.app"):
            link = urlsplit(owner.get(url).data["results"][0]["trace_url"])
            self.assertEqual((link.netloc, link.path), ("grafana.ordo.app", "/explore"))
            pane = json.loads(parse_qs(link.query)["panes"][0])["ordo"]
            self.assertEqual((pane["datasource"], pane["queries"][0]["query"]), (grafana.TEMPO_UID, TRACE_ID))
            logs = json.loads(parse_qs(urlsplit(owner.get(url).data["results"][0]["logs_url"]).query)["panes"][0])
            self.assertIn(f'trace_id="{TRACE_ID}"', logs["ordo"]["queries"][0]["expr"])
            # Traces are kept 3 days, logs 7.
            for days, trace, lines in ((5, False, True), (8, False, False)):
                ErrorEvent.objects.filter(pk=event.pk).update(occurred_at=now - timedelta(days=days))
                [row] = owner.get(url).data["results"]
                self.assertEqual((bool(row["trace_url"]), bool(row["logs_url"])), (trace, lines))
