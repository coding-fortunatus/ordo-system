# 0006.3 Traces and logs: coverage, storage, privacy, links

## Summary

This part says what is traced, how log lines are captured with the trace they belong to, how both are kept free of personal data, and how errors from spec 0004 link to their trace. It also gives users a short reference code to quote. Covers **AC-12** to **AC-16**.

## Design

**Trace coverage**: HTTP requests (root `server` span), SQL (`db`), Redis (`redis`), outgoing httpx (`http_out`), Celery tasks (`job`, linked by context in headers), WebSockets (`ws`). Excluded: `/healthz`, `/static/`, `/media/`, `/api/telemetry/` and all observability tasks.

**WebSocket spans** in `ObservedConsumerMixin` (`tenancy/ws.py`): the mixin wraps `websocket_connect`, `receive_json` and adds a `websocket_disconnect` override that calls `super()`. Each wrapper sets the `ws_school_id` and user context variables from `scope["school"]` and `scope["user"]`, and starts a root span: `ws.connect <Consumer>` (attribute `ordo.ws_accepted`), `ws.receive <Consumer>.<type>` per message (`type` from the JSON body's `type` key, cut to 50 chars), `ws.disconnect <Consumer>` (attribute `ordo.ws_close_code`). Each is its own segment, kind `ws`, with route = consumer class name. An exception in the handler marks the span as an error. Spec 0004's existing error capture in the mixin is unchanged.

**Span attributes kept** (an allowlist; everything else from the instrumentors is removed before export):
- HTTP: `http.route`, `http.method`, `http.status_code`.
- Database and Redis: `db.operation`, `db.statement` (parameterised, max 2048), `db.rows` when known, `redis.command`.
- Outgoing calls: `http.url` (scheme, host and path only, no query string).
- Celery: `celery.task_name`, `celery.retries`.
- Errors: `exception.type`, `exception.message` (scrubbed).
- Ordo: `ordo.consumer`, `ordo.message_type`, `ordo.ws_accepted`, `ordo.ws_close_code`, `ordo.platform_admin_id`.

**Logs**: a new `TelemetryLogHandler` in `tenancy/observability/handler.py`, next to (not instead of) the spec 0004 `ObservabilityLogHandler`.

`LOGGING` changes in `core/settings.py`:
- add a `telemetry` handler (class `tenancy.observability.handler.TelemetryLogHandler`, level from `OBS_LOG_LEVEL`, default INFO);
- attach it to `ems`, `tenancy` and `core` alongside `observability`;
- add loggers `django.request` and `celery`, each with handler `telemetry` at level ERROR and `propagate: True`.

Filtering. The handler skips:
- records from `ordo.observability*`;
- records made while instrumentation is suppressed (inside observability tasks);
- `celery.app.trace` records for observability tasks.

Fields per record:
- `logged_at` from `record.created`.
- `school_id` from `context.school_id()`.
- `level` = `record.levelno`.
- `logger` = `record.name` (100 chars).
- `message` = scrubbed `record.getMessage()` (4000 chars). When `exc_info` is set, the exception type and message are appended, not the stack (the stack is in spec 0004).
- Trace and span id from the current span context.
- Request id and user id from the context variables. In a task, the request id is the `ordo_request_id` header and the user id is the task's `user_id` argument when present.
- `attributes` from the keys passed in `extra` (only JSON safe values, 2 KB total).

Records go into a `queue.SimpleQueue`, drained by a background thread every second into `obs:buf:log`, so logging never touches Redis on the caller's thread. Disabled by `OBSERVABILITY_LOGS_ENABLED=False`.

Logs are not sampled: every stored log keeps its trace id even if that trace's segment was not kept. The UI shows "trace not sampled" in that case.

**Privacy**: SQL bound values never leave the psycopg2 hook. All `exception.message` and log messages go through `scrub.scrub()` from spec 0004. Request bodies, headers, cookies and query strings are never recorded. Retention is 3 days for traces and 7 for logs. Purge deletes per school (child 0005).

**Reference code**:
- Server: `RequestObservabilityMiddleware` sets `X-Trace-ID` on every response, using the root span's trace id even when the segment is not kept. CORS exposes the header.
- Client: the school dashboard's API client (`apps/frontend/src/lib/api`) attaches the header value to the error envelope it builds for failed responses.
- Display: the API error toast (5xx responses) and the route level error page show `Reference: <first 8 chars>`. When no response arrived (network error, CORS failure), no reference is shown.
- Console search: the trace search accepts any id prefix of 8 or more hex chars (`trace_id LIKE 'prefix%'` on the `text_pattern_ops` index). When a trace prefix is given, the time range defaults to all retained days.

**Spec 0004 link**: `capture.py` reads the current span context when recording an occurrence and stores `ErrorEvent.trace_id` (null when tracing is off). Error detail shows two links:
- "View trace": an error segment is always kept, so the trace is normally there for 3 days; after that the link shows "expired".
- "View logs": log search filtered by trace id.

**Read endpoints** (all `IsPlatformStaff`, console host):

| Endpoint | Method | Inputs | Output |
|---|---|---|---|
| `/api/platform/observability/traces/` | GET | `school` (id or `platform`), `kind`, `route`, `status` (2xx, 4xx, 5xx), `errors` (bool), `min_ms`, `trace` (prefix), `start`, `end` (default last hour, or all retained days when `trace` is given; max 3 days), `cursor`, `limit` (max 100) | `results` (segment rows with school name), `next`, `previous` |
| `/api/platform/observability/traces/<trace_id>/` | GET | none | `segments` (every stored segment of the trace, with school name), `spans` (all, ordered by start), `logs` (first 500 by time), `missing_parents` (span parents not stored); 404 if no segment exists |
| `/api/platform/observability/logs/` | GET | `school`, `level` (minimum), `logger` (prefix), `trace`, `request`, `user`, `q` (text, min 3 chars, `ILIKE` on the trigram index), `start`, `end` (max 7 days), `after` (opaque cursor of the newest row seen, for live polling), `cursor`, `limit` (max 200) | `results`, `next`, `previous` |

Cursors are opaque base64 of (time, id). Errors: 400 for a bad range or filter, 404 for an unknown school.

## Build tasks

Umbrella build plan tasks 6, 7, 9 to 14.

## Rationale (short)

An attribute allowlist (rather than a blocklist) is the only safe default when instrumentors add new attributes on upgrade. Storing every log with its trace id, even for traces not kept, keeps the most useful debugging link without paying to store every trace. `django.request` and `celery` are stored at ERROR only, because their INFO and WARNING output (every 4xx, every task start) would be most of the volume and is already counted by metrics.
