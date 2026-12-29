"""Kept segments to Tempo and log lines to Loki, through Alloy (spec 0007,
Capture).

Used instead of the telemetry Redis when ``OBS_OTLP_ENDPOINT`` is set. The
keep rule, the queue and the background thread are ``SegmentExporter``'s;
only where a segment goes differs. Each span is rebuilt from the allowlisted
and scrubbed attributes, so nothing the instrumentors recorded leaves the
process any other way: events, links and status texts are left out, since
they can hold text that never met the scrubber.
"""
import logging
import os
from datetime import datetime

from django.conf import settings
from opentelemetry._logs import LogRecord, SeverityNumber
from opentelemetry.exporter.otlp.proto.http._log_exporter import OTLPLogExporter
from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter
from opentelemetry.instrumentation.utils import suppress_instrumentation
from opentelemetry.sdk._logs import ReadableLogRecord
from opentelemetry.sdk._logs.export import LogRecordExportResult
from opentelemetry.sdk.trace import ReadableSpan
from opentelemetry.sdk.trace.export import SpanExportResult
from opentelemetry.trace import Status, TraceFlags, format_trace_id

from tenancy.observability import buffer
from tenancy.observability.exporters import SegmentExporter, span_attributes, span_kind

logger = logging.getLogger("ordo.observability")

# Covers one send with its retries. While it waits, new segments queue.
TIMEOUT_SECONDS = 5
# Characters of the trace id shown to users as "Reference:". Tempo finds a
# trace by its whole id only, so the short form is stored as an attribute.
REFERENCE_LENGTH = 8

# The root's own fields, kept beside the allowlist.
ROOT_ATTRIBUTES = ("ordo.school", "ordo.user_id", "ordo.request_id")


def safe_span(span, root, kind, decision, truncated):
    """``span`` with only what may leave the process."""
    span_type = span_kind(span)
    attributes = span_attributes(span, span_type)
    recorded = span.attributes or {}
    attributes["ordo.kind"] = span_type
    if recorded.get("db.system"):
        attributes["db.system"] = recorded["db.system"]
    root_recorded = root.attributes or {}
    school_id = recorded.get("ordo.school_id", root_recorded.get("ordo.school_id"))
    if school_id is not None:
        attributes["ordo.school_id"] = school_id
    if span is root:
        for name in ROOT_ATTRIBUTES:
            if recorded.get(name) not in (None, ""):
                attributes[name] = recorded[name]
        if recorded.get("ordo.status_code") is not None:
            attributes["http.status_code"] = recorded["ordo.status_code"]
        if recorded.get("ordo.method"):
            attributes["http.method"] = recorded["ordo.method"]
        attributes["ordo.segment_kind"] = kind
        attributes["ordo.ref"] = format_trace_id(root.context.trace_id)[:REFERENCE_LENGTH]
        attributes["ordo.is_error"] = decision.error
        attributes["ordo.is_slow"] = decision.slow
        attributes["ordo.truncated"] = truncated
    return ReadableSpan(
        name=span.name[:255],
        context=span.context,
        parent=span.parent,
        resource=span.resource,
        attributes=attributes,
        kind=span.kind,
        status=Status(span.status.status_code),
        start_time=span.start_time,
        end_time=span.end_time,
        instrumentation_scope=span.instrumentation_scope,
    )


class OtlpSegmentExporter(SegmentExporter):
    def __init__(self, sync=False, sender=None):
        super().__init__(sync=sync)
        self._sender = sender or OTLPSpanExporter(
            endpoint=settings.OBS_OTLP_ENDPOINT.rstrip("/") + "/v1/traces",
            timeout=TIMEOUT_SECONDS,
        )

    def _push(self, jobs):
        spans, segments = [], 0
        for root, held, kind, decision, truncated in jobs:
            try:
                spans.extend([safe_span(span, root, kind, decision, truncated) for span in held])
            except Exception:
                logger.exception("Building a trace segment failed")
                continue
            segments += 1
        if not spans:
            return
        try:
            with suppress_instrumentation():
                sent = self._sender.export(spans) is SpanExportResult.SUCCESS
        except Exception:
            logger.exception("Sending traces failed")
            sent = False
        if not sent:
            buffer.count_drop("segment", "flush_error", segments)
            buffer.count_drop("span", "flush_error", len(spans))

    def shutdown(self):
        super().shutdown()
        self._sender.shutdown()


# Log lines per request to Alloy.
LOG_BATCH = 1000
# Python level -> what Loki shows and filters by.
SEVERITIES = (
    (logging.CRITICAL, "critical", SeverityNumber.FATAL),
    (logging.ERROR, "error", SeverityNumber.ERROR),
    (logging.WARNING, "warning", SeverityNumber.WARN),
    (logging.INFO, "info", SeverityNumber.INFO),
    (0, "debug", SeverityNumber.DEBUG),
)

# (process id, exporter, resource): a forked child makes its own.
_logs = None


def log_record(item, resource):
    """One of ``handler.record_item``'s items, already scrubbed, as OTLP."""
    _, text, number = next(s for s in SEVERITIES if item["level"] >= s[0])
    trace_id = item["trace_id"]
    attributes = {
        **item["attributes"],
        "logger": item["logger"],
        "ordo.school_id": item["school_id"],
        "ordo.school": item["school"],
        "ordo.request_id": item["request_id"],
        "ordo.user_id": item["user_id"],
        "ordo.ref": trace_id[:REFERENCE_LENGTH] if trace_id else None,
    }
    at = int(datetime.fromisoformat(item["logged_at"]).timestamp() * 1_000_000) * 1000
    record = LogRecord(
        timestamp=at,
        observed_timestamp=at,
        trace_id=int(trace_id, 16) if trace_id else None,
        span_id=int(item["span_id"], 16) if trace_id else None,
        trace_flags=TraceFlags(TraceFlags.SAMPLED) if trace_id else None,
        severity_text=text,
        severity_number=number,
        body=item["message"],
        attributes={k: v for k, v in attributes.items() if v not in (None, "")},
    )
    return ReadableLogRecord(log_record=record, resource=resource)


def _log_sender():
    global _logs
    if _logs is None or _logs[0] != os.getpid():
        from tenancy.observability import otel

        exporter = OTLPLogExporter(
            endpoint=settings.OBS_OTLP_ENDPOINT.rstrip("/") + "/v1/logs", timeout=TIMEOUT_SECONDS
        )
        _logs = (os.getpid(), exporter, otel.resource(settings.OBS_PROCESS_ROLE))
    return _logs[1], _logs[2]


def send_logs(items):
    """Send scrubbed log items. After one failed batch the rest are dropped
    and counted, so a dead collector costs one timeout, not one per batch."""
    if not items:
        return
    left = len(items)
    try:
        exporter, resource = _log_sender()
        with suppress_instrumentation():
            for start in range(0, len(items), LOG_BATCH):
                batch = [log_record(item, resource) for item in items[start:start + LOG_BATCH]]
                if exporter.export(batch) is not LogRecordExportResult.SUCCESS:
                    break
                left -= len(batch)
    except Exception:
        logger.exception("Sending log lines failed")
    buffer.count_drop("log", "flush_error", left)
