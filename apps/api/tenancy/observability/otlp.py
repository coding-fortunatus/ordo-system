"""Kept segments to Tempo, through Alloy (spec 0007, Capture).

Used instead of the telemetry Redis when ``OBS_OTLP_ENDPOINT`` is set. The
keep rule, the queue and the background thread are ``SegmentExporter``'s;
only where a segment goes differs. Each span is rebuilt from the allowlisted
and scrubbed attributes, so nothing the instrumentors recorded leaves the
process any other way: events, links and status texts are left out, since
they can hold text that never met the scrubber.
"""
import logging

from django.conf import settings
from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter
from opentelemetry.instrumentation.utils import suppress_instrumentation
from opentelemetry.sdk.trace import ReadableSpan
from opentelemetry.sdk.trace.export import SpanExportResult
from opentelemetry.trace import Status, format_trace_id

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
