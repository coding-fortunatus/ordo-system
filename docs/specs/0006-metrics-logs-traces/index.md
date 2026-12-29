# 0006. In house metrics, logs and traces per school

**Date**: 2026-10-20
**Status**: In Progress (storage, alerts and console parts are being replaced by [0007](../0007-self-hosted-grafana/index.md))

## Summary

Ordo gets its own observability (seeing what the running system is doing) for all three signals: metrics (numbers over time, such as requests per minute or p95 latency), logs (the app's own log lines) and traces (the timed steps of one request or job). OpenTelemetry (the standard library for capturing traces) records the steps, Ordo's own small registry records the numbers, and everything is stored in Ordo's Postgres and shown in new console pages, overall and for each school. Nothing new is shown to schools apart from a short reference code on error screens. The build is in five child specs (capture pipeline, metrics, traces and logs, alerts, console screens), built as one thin end to end thread first and then thickened.

## Structure

This is an umbrella spec. `index.md` holds the requirements, the shared data model and the contracts between the parts. Each child is complete enough to build from on its own.

- [0001-capture-pipeline.md](0001-capture-pipeline.md): OpenTelemetry setup, school attribution, the telemetry Redis, the 10 second flush, sampling and daily partitions. Supports the decision to build in house with Postgres storage.
- [0002-metrics.md](0002-metrics.md): the declared metric registry, built in and business metrics, minute points, hourly rollups and the query layer. Supports the metrics signal.
- [0003-traces-logs.md](0003-traces-logs.md): what is traced, how spans and logs are stored, scrubbed, searched and linked to spec 0004 errors. Supports the traces and logs signals.
- [0004-alert-rules.md](0004-alert-rules.md): threshold rules on any metric, per school or platform, with state, incidents and email. Supports alerting.
- [0005-console-screens.md](0005-console-screens.md): the Observability overview, per school tab, trace explorer, log search, metric explorer, dashboards, rule editor, browser vitals and purge. Supports the console views.

Reasoning and options: see [rationale.md](rationale.md).

## Requirements

**User stories**:
- As a platform admin, I want to open a school and see its traffic, latency, errors, jobs and usage over time so that I can tell whether it is healthy and growing.
- As a platform admin, I want to follow one slow or failed request or job step by step, with its logs beside it, so that I can find the cause without guessing.
- As a platform admin, I want to search logs by school, level, text and trace so that I can answer "what happened at 10:42 for this school".
- As a platform Owner, I want threshold alerts on any metric, per school, so that I hear about a struggling school before it calls us.
- As a school user who hits an error, I want a short reference code so that Ordo support can find exactly what went wrong.
- As the person running the VPS, I want host, database and storage numbers so that I can plan capacity.

**Acceptance criteria**:

Capture and storage (child 0001)
- **AC-1**: Every API request on a school host or the console host (except `/healthz`, `/static/`, `/media/` and `/api/telemetry/`) produces a root span; SQL, Redis and outgoing HTTP calls inside it produce child spans with the same trace id. Every span, log and metric carries the school it belongs to, taken from the request's resolved school, the WebSocket scope's school, or the Celery task's schema (child 0001, *School attribution*).
- **AC-2**: A Celery task queued during a request carries the trace context and the request id, so its spans share the request's trace id; a task with no request (beat) starts its own trace.
- **AC-3**: A segment (the spans of one request, one job or one WebSocket message in one process) is always stored when it is an error (HTTP 5xx or an unhandled exception; a job's final failure that is not an expected failure such as `NotReady`; an exception in a WebSocket handler) or slow (over `OBS_SLOW_HTTP_MS` for HTTP and WebSocket, `OBS_SLOW_JOB_MS` or the task's override for jobs). 4xx responses, Celery retries and expected failures are not errors. Other segments are stored when an HMAC of the trace id (keyed by `SECRET_KEY`) falls in the `OBS_TRACE_SAMPLE_PERCENT` (default 10) bucket, so every process agrees and a client cannot choose to be sampled. Segments of jobs are held at least `CELERY_TASK_TIME_LIMIT` plus 60 seconds, so the longest jobs are kept.
- **AC-4**: Telemetry never blocks or fails a request or job. Telemetry buffers live in their own Redis (`OBSERVABILITY_BUFFER_REDIS_URL`) with a memory cap in production, so a full buffer can never fill the Celery and Channels Redis. If that Redis is unreachable or full, or a buffer holds more than `OBS_BUFFER_MAX` items, new items are dropped; each process counts drops per minute in memory and pushes the counts as `obs.dropped` (by signal and reason) once Redis answers again. The overview marks each minute with drops.
- **AC-5**: Buffered telemetry reaches Postgres within 20 seconds in normal running (flush every 10 seconds on the `observability` queue, one flush at a time).
- **AC-6**: Traces and spans older than `OBS_TRACE_KEEP_DAYS` (3), logs older than `OBS_LOG_KEEP_DAYS` (7) and minute metric points older than `OBS_POINT_KEEP_DAYS` (7) are removed by detaching and dropping whole daily partitions, without blocking the flush for more than the 5 second lock timeout; partitions for the next 3 days always exist.
- **AC-7**: With tracing on, the p95 latency of a typical API route (the student list), measured through the running ASGI server (Daphne), rises by less than 5% compared with `OBSERVABILITY_TRACING_ENABLED=False` under the same load. `OBSERVABILITY_TRACING_ENABLED`, `OBSERVABILITY_LOGS_ENABLED` and `OBSERVABILITY_METRICS_ENABLED` each switch their signal off without a code change (turning tracing off keeps the DB and Redis metrics), and `OBSERVABILITY_ENABLED=False` switches off everything as it does today.

Metrics (child 0002)
- **AC-8**: Built in metrics are recorded per school (null for platform): HTTP requests and duration by route template, method and status class; DB query count and time per request and slow queries; Redis call time; Celery task duration and failures by task name; queue depth and wait time by queue; host CPU, memory and disk; Postgres database size and size per school schema; media bytes per school on local storage.
- **AC-9**: Business metrics are recorded per school at the call sites named in child 0002: generation runs by kind (timetable, distribution, allocation, distribution_all, allocation_all; started, succeeded, failed, duration; each run counted once even when an outer task runs inner ones); portal sync runs and records by outcome; sign ins and failed sign ins; daily active users; uploads and exports with bytes.
- **AC-10**: A metric can only be recorded if it is declared in the registry, and only with its declared label names (and, where declared, allowed label values); a value for an undeclared metric or label is refused (an error in tests and DEBUG, dropped and counted in `obs.dropped{reason=undeclared}` in production). The school is attached automatically, never passed by the caller.
- **AC-11**: Minute points are rolled into hourly rollups; a query over 48 hours or less reads minute points, longer reads rollups; rollups are kept `OBS_ROLLUP_KEEP_DAYS` (90). For counters and histograms, a minute that was flushed with no points for a series reads as 0, not as missing; only minutes after the last flushed minute or minutes marked with drops are missing. Gauges are carried forward within their declared interval. p50, p95 and p99 come from merged histogram buckets, bounded by the stored min and max, and are within one bucket width of the true value.

Traces and logs (child 0003)
- **AC-12**: Python log records from the `ems`, `tenancy` and `core` loggers at INFO and above, and from `django.request` and `celery` at ERROR and above, are stored with school, level, logger, message, trace id, span id, request id and user id; records produced inside observability tasks are not stored. Text search on the message finds partial words and ids.
- **AC-13**: Stored SQL never contains bound values: only the parameterised statement, cut to 2 KB. Span attributes are an allowlist, and attributes and log messages pass through the spec 0004 scrubber before storage.
- **AC-14**: Every API response carries `X-Trace-ID`, exposed to the browser through CORS. In the school dashboard, the API error toast (shown for 5xx responses) and the route error page show "Reference:" with the first 8 characters; nothing is shown when no response arrived. The console finds the trace by any prefix of 8 or more characters, searching all retained days.
- **AC-15**: A spec 0004 error event records the trace id of the request or job it happened in, and the error detail page links to that trace and its logs.
- **AC-16**: WebSocket connect, each received message and disconnect produce spans on the consumers using `ObservedConsumerMixin`, per school.

Alerts (child 0004)
- **AC-17**: A platform Owner can create, edit, enable, disable and delete an alert rule: metric, aggregation (rate, sum, avg, p95, last, max), optional label filters, comparison (`>`, `<`), threshold, duration in minutes, and scope (each school separately, or the platform total), within the metric and scope combinations allowed by child 0004.
- **AC-18**: Rules are evaluated every 60 seconds over closed minutes up to two minutes ago. When a rule's condition holds for every minute of its duration for a school (or the platform), one incident opens and one email goes to the platform alert recipients; when the latest minute is clear for 5 evaluations in a row, the incident resolves and one resolved email is sent. No repeat emails while an incident stays open.
- **AC-19**: Missing data (as defined in AC-11) never opens or resolves an incident; the rule shows "no data" for that target. A built in alert emails if no flush has succeeded for 5 minutes.

Console (child 0005)
- **AC-20**: Every platform admin can view the Observability pages; only Owners can create, change or delete alert rules and delete dashboards. School users and anonymous callers get 403 or 404 from every new console endpoint. Rule and dashboard changes are written to the platform audit log.
- **AC-21**: The Observability overview shows platform charts (requests, error rate as the 5xx share of requests, p95 latency, queue depth, host CPU, memory, disk) with a school picker and time range (1h, 6h, 24h, 7d, 30d, 90d), a slowest routes table and top schools by requests; each school's detail page has an Observability tab with the same charts for that school plus its business metrics and Postgres and media size.
- **AC-22**: The trace explorer lists stored segments filtered by school, kind, route, status, error only, minimum duration and time range, newest first with cursor paging; opening one shows every stored segment of that trace as one span waterfall (bars by start and duration, nested by parent, segments from other processes and schools labelled) with the trace's logs listed under it.
- **AC-23**: Log search filters by school, level, logger, trace id, request id, user id, text and time range, newest first with cursor paging; "Live" polls for newer rows every 5 seconds.
- **AC-24**: The metric explorer lets an admin pick any declared metric, an aggregation, a group by label and filters, and see the chart; any admin can save it to a shared dashboard, and dashboards show who created and last edited them.
- **AC-25**: Purging a school deletes its traces, spans, logs, metric series, points, rollups, alert states and alert incidents in the purge task, alongside its error data.
- **AC-26**: The school dashboard and the console send a `traceparent` header on API calls (allowed through CORS) so the browser call and its server trace share one id, and report Web Vitals (LCP, INP, CLS) per school and page through `POST /api/telemetry/vitals/` on both school hosts and the console host. It needs no token, accepts the beacon's `text/plain` JSON body, is size capped and throttled like the spec 0004 error ingest.

## Decision

**Chosen option**: Option 1: In house, OpenTelemetry for traces, Ordo's own registry for metrics, stored in partitioned Postgres through a dedicated telemetry Redis, shown in the console.

Trace capture uses the OpenTelemetry Python SDK and the official instrumentation packages with Ordo's own span processor and exporter; metrics use Ordo's own small registry that aggregates in process; logs use Ordo's own logging handler. All three push to a telemetry Redis, a Celery task flushes into daily partitioned Postgres tables in the public schema, and the console reads them through Ordo's own API and pages. The only new running pieces are a small capped Redis and one Celery worker for the `observability` queue in production.

**Implementation skills**: `opentelemetry` (`grafana/skills`, `.agents/skills/opentelemetry/`) · `python-observability` (`wshobson/agents`, `.agents/skills/python-observability/`) · `postgresql-table-design` (`wshobson/agents`, `.agents/skills/postgresql-table-design/`) · `django-perf-review` (`getsentry/skills`, `.agents/skills/django-perf-review/`)

## Rationale

Reasoning and options: see [rationale.md](rationale.md).

## Feature design (shared contracts)

**Data model** (target; confirmed with the engineer, revised after the cross check). All tables are in the public schema. `school_id` null means platform (the console or work with no school). Partitioned tables are created by raw SQL migrations and mapped by `managed = False` Django models, because Django 5.0 cannot declare a partitioned table or a composite primary key; the model marks the id column `primary_key=True` for the ORM while the real key includes the partition column. Ids are `varchar` (not `char`) so `text_pattern_ops` prefix indexes work.

Daily partitioned by the time column (range partitions, one per UTC day):

| Table | Real primary key | Fields | Indexes |
|---|---|---|---|
| `obs_segment` | (`root_span_id`, `started_at`) | `root_span_id` varchar(16), `trace_id` varchar(32), `started_at` timestamptz, `school_id` int null, `kind` varchar(8) (`http`, `job`, `ws`), `root_name` varchar(255), `route` varchar(255) blank, `method` varchar(8) blank, `status_code` smallint null, `duration_ms` int, `is_error` bool, `is_slow` bool, `span_count` int, `truncated` bool, `user_id` int null, `request_id` varchar(32) blank, `release` varchar(64), `process_role` varchar(24) | (`school_id`, `started_at` desc), (`started_at` desc) where `is_error`, (`route`, `started_at` desc), (`trace_id` text_pattern_ops) |
| `obs_span` | (`span_id`, `started_at`) | `span_id` varchar(16), `trace_id` varchar(32), `parent_span_id` varchar(16) null, `root_span_id` varchar(16), `started_at`, `school_id` int null, `name` varchar(255), `kind` varchar(8) (`server`, `db`, `redis`, `job`, `ws`, `http_out`, `internal`), `duration_ms` numeric(10,2), `status` varchar(5) (`ok`, `error`), `attributes` jsonb | (`trace_id`), (`school_id`) |
| `obs_log` | (`id`, `logged_at`) | `id` bigint identity, `logged_at`, `school_id` int null, `level` smallint (Python level number), `logger` varchar(100), `message` text (scrubbed, max 4000 chars), `trace_id` varchar(32) null, `span_id` varchar(16) null, `request_id` varchar(32) blank, `user_id` int null, `attributes` jsonb | (`school_id`, `logged_at` desc), (`trace_id`), (`request_id`), GIN `message gin_trgm_ops` |
| `obs_metric_point` | (`series_id`, `minute`) | `series_id` bigint, `minute` timestamptz (start of the UTC minute), `count` bigint, `sum` double, `min` double null, `max` double null, `last` double null (gauges), `buckets` int[] null (histograms only) | primary key only (a separate (`series_id`) index is not needed) |

One stored row per segment: a trace that spans a request and its task is two `obs_segment` rows with the same `trace_id`, grouped when read. There is no cross segment upsert.

Normal tables:

| Table | Key | Fields | Relationships |
|---|---|---|---|
| `MetricSeries` | `id` bigint | `metric_name` varchar(100), `school` FK School null on delete cascade, `labels` jsonb, `labels_hash` char(40) (sha1 of the canonical label JSON), `last_seen` timestamptz | unique (`metric_name`, `school`, `labels_hash`) with nulls not distinct; 1:N points and rollups |
| `MetricRollup` | `id` bigint | `series` FK MetricSeries cascade, `hour` timestamptz, same values as a point | unique (`series`, `hour`) |
| `MetricWatermark` | `name` varchar(32) | `minute` timestamptz | single row `metrics`: the last minute the flush has fully written (the line between 0 and missing, AC-11) |
| `Dashboard` | `id` | `name` varchar(100), `created_by` FK PlatformAdmin set null, `updated_by` FK set null, `created_at`, `updated_at` | 1:N Chart |
| `Chart` | `id` | `dashboard` FK cascade, `title` varchar(100), `metric_name`, `aggregation`, `group_by` varchar(50) blank, `filters` jsonb, `school` FK null (fixed school; null follows the page's school picker), `position` smallint | N:1 Dashboard. Charts always use the page's time range |
| `AlertRule` | `id` | `name` varchar(100), `metric_name`, `aggregation` (`rate`, `sum`, `avg`, `p95`, `last`, `max`), `filters` jsonb, `comparison` (`gt`, `lt`), `threshold` double, `for_minutes` smallint (1 to 120), `scope` (`per_school`, `platform`), `enabled` bool, `created_by` FK set null, `created_at`, `updated_at` | 1:N AlertState, AlertIncident |
| `AlertState` | `id` | `rule` FK cascade, `school` FK null cascade, `state` (`ok`, `firing`, `no_data`), `clear_streak` smallint, `last_value` double null, `evaluated_at` | unique (`rule`, `school`) nulls not distinct |
| `AlertIncident` | `id` | `rule` FK cascade, `school` FK null cascade, `started_at`, `resolved_at` null, `peak_value` double, `last_value` double, `notified_at` null, `resolved_notified_at` null | partial unique (`rule`, `school`) where `resolved_at` is null, nulls not distinct |

Change to spec 0004: `ErrorEvent.trace_id` varchar(32) null, indexed. Added nullable, so no backfill.

Metric definitions (name, type, unit, scope, label names, allowed values, description, gauge interval) are code in the registry (child 0002), not rows.

**Cross child contracts**:
- **Ids**: trace ids are 32 lowercase hex chars, span ids 16 (W3C trace context). The spec 0004 request id (`request.ordo_request_id`) stays separate and is stored next to the trace id.
- **School attribution** (one helper, `observability.context.school_id()`, used by spans, logs and metrics, in this order): the request context variable set from `request.tenant` by `RequestObservabilityMiddleware` after `SchoolMiddleware` runs; the WebSocket context variable set from `scope["school"]` by `ObservedConsumerMixin`; the Celery task's schema, mapped to a school id through a per process cache (refreshed every 5 minutes, loaded with instrumentation suppressed so the lookup is never traced); else null. Root spans get their school when they end, because the tracing middleware starts before the school is known.
- **Redis**: telemetry buffers and metric hashes use `OBSERVABILITY_BUFFER_REDIS_URL` (production: a separate `redis-obs` instance with `maxmemory 256mb` and `noeviction`, so a full buffer refuses writes, which count as drops). Spec 0004's counters stay on `OBSERVABILITY_REDIS_URL`. Keys: `obs:buf:segment`, `obs:buf:span`, `obs:buf:log` (lists of JSON items), `obs:mx:<minute>` (hash of `series_key -> packed values`; `obs:m:` belongs to spec 0004 and is never read or deleted by this work), `obs:mx:pending` (set of minutes waiting to flush), `obs:dropped:<minute>`, `obs:flush:lock`, `obs:flush:last_ok`, `obs:dau:<school>:<date>`.
- **The query function** `observability.query.metric_series(...)` (child 0002) is the only reader of points and rollups. Fixed panel endpoints, the explorer endpoint, dashboards and alert evaluation all call it.
- **Histogram bounds** (milliseconds, shared by every duration metric): 5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000, 30000, 60000, 300000, then overflow.
- **Process roles** (`OBS_PROCESS_ROLE`, set per service): `web`, `worker`, `worker-observability`, `beat`; unset means `other` (management commands, shells), which does not set up tracing.

**Value sourcing**:
| Action | Value | Source |
|---|---|---|
| Any span, log or metric | school | `observability.context.school_id()` (see *School attribution*) |
| Segment, span | process role | `OBS_PROCESS_ROLE` |
| HTTP segment | route, method, status | `request.resolver_match.route` (`unmatched` when none), `request.method`, the response status, read in the Django instrumentation response hook |
| HTTP segment, log | user id | on a school host, `request.user.pk` (the school's `ems.User`) when authenticated, read after the view; on the console host, null with the `PlatformAdmin` id in `attributes.platform_admin_id` |
| HTTP segment, log | request id | `request.ordo_request_id` (spec 0004) |
| Job segment, log | request id, user id | request id from the `ordo_request_id` task header added at publish (`before_task_publish`) from the current request context; user id from the task's `user_id` argument when it has one (the generation tasks), else null |
| Job segment | root name, route, method, status | task name; route, method and status are blank or null |
| WS segment, log | root name, route, user id | `ws.<event> <ConsumerClass>[.<message type>]`; route is the consumer class name; user id from `scope["user"].pk`; request id blank; status null |
| Segment | is error, is slow | the keep rule in AC-3 |
| Segment | release | `settings.ORDO_RELEASE` |
| Host metrics | CPU, memory, disk | `psutil` in `observe_host`, run only on `worker-observability`, which mounts `OBS_DISK_PATHS` read only |
| Postgres sizes | bytes | `pg_database_size(current_database())` for the platform; sum of `pg_total_relation_size` over the school schema's tables per school |
| Media bytes per school | bytes | a walk of `MEDIA_ROOT/<schema_name>` (`SchoolFileSystemStorage`) on `worker-observability`, which mounts the media volume read only. Logos on Cloudinary are not counted |
| Daily active users | count | distinct user ids with an authenticated API request on a school host that UTC day (`PFADD obs:dau:<school>:<date>` in the request middleware), written by `record_daily_active` at 00:10 UTC as a gauge stamped 23:59 of that day |
| Queue depth, wait | count, ms | `LLEN` of each Celery queue on the broker every minute; wait from the `ordo_sent_at` header set at publish to task start |
| Portal sync records | count by outcome | the keys and values of `SyncRun.counts` when the run finishes; allowed outcome values are the keys the sync code writes |
| Upload, export bytes | bytes | the uploaded file's `size`; the export response's content length |
| Web Vitals | name, value, page | the `web-vitals` callback; page is the matched React Router pattern; school from the request host |
| Error rate | 5xx share | `metric_series` ratio mode: `http.server.requests{status_class=5xx}` over all `http.server.requests` |
| Alert email | recipients | `tenancy.alerts.recipients()` (`PLATFORM_ALERT_EMAILS`, else active Owners) |
| Reference code | first 8 chars | the `X-Trace-ID` response header, read by the API client |
| Time ranges in the UI | start, end | client sends ISO UTC; the console shows times in the browser's local zone |

**Security model**:
- All new console endpoints live under `/api/platform/observability/` on the console host. Reading needs `IsPlatformStaff`; writing alert rules and deleting dashboards needs `IsPlatformOwner`; creating and editing dashboards needs `IsPlatformStaff`. Rule creates, updates and deletes and dashboard deletes are written to `PlatformAuditLog` with actions `observability.rule.create`, `observability.rule.update`, `observability.rule.delete`, `observability.dashboard.delete` and a payload of the object id, name and changed fields.
- No school host endpoint returns telemetry. School users only ever see the 8 character reference.
- Logs and spans can carry personal data (names in messages, user ids). Bound SQL values are never stored, span attributes are an allowlist, everything passes the spec 0004 scrubber, retention is short (3 and 7 days), and a purge deletes the school's data immediately.
- An inbound `traceparent` is accepted (so browser and server share a trace id), but its sampled flag is ignored and sampling uses an HMAC of the trace id, so a client cannot force storage. A client choosing another trace's id only adds its own segment, stored with its own school; the trace view labels each segment's school.
- `POST /api/telemetry/vitals/` takes no token: body capped at 4 KB, throttled per IP and per school with the spec 0004 throttle keys, and it only accepts the three vital names with a numeric value in range.

**Configuration required**:
- `OBSERVABILITY_TRACING_ENABLED`, `OBSERVABILITY_LOGS_ENABLED`, `OBSERVABILITY_METRICS_ENABLED` (default True): switch one signal off.
- `OBSERVABILITY_BUFFER_REDIS_URL` (default: `OBSERVABILITY_REDIS_URL`): the telemetry Redis. Production points it at `redis-obs`.
- `OBS_PROCESS_ROLE` (no default): set per service in compose and the entrypoint.
- `OBS_TRACE_SAMPLE_PERCENT` (10): share of normal traces kept.
- `OBS_SLOW_HTTP_MS` (1000), `OBS_SLOW_JOB_MS` (30000): slow thresholds. Per task overrides in `OBS_SLOW_TASK_OVERRIDES` (settings dict).
- `OBS_TRACE_KEEP_DAYS` (3), `OBS_LOG_KEEP_DAYS` (7), `OBS_POINT_KEEP_DAYS` (7), `OBS_ROLLUP_KEEP_DAYS` (90): retention.
- `OBS_BUFFER_MAX` (50000): items per buffer list before dropping.
- `OBS_DISK_PATHS` (default `/`): comma separated paths sampled for disk use; production sets the Postgres and media volume mounts inside `worker-observability`.
- `OBS_VITALS_IP_PER_MIN` (60), `OBS_VITALS_SCHOOL_PER_MIN` (600): vitals ingest throttle.
- `OTEL_PYTHON_DJANGO_EXCLUDED_URLS` is set in code, not env: `healthz,static/,media/,api/telemetry/`.
- CORS: `CORS_ALLOW_HEADERS = (*corsheaders.defaults.default_headers, "traceparent")`; `CORS_EXPOSE_HEADERS` adds `X-Trace-ID`.
- No new secrets (the sampling HMAC uses `SECRET_KEY`).

**Key invariants**:
- Capture code never raises into its caller and never waits more than `TIMEOUT_SECONDS` (0.5s) on Redis.
- Only the flush task writes `obs_*` tables and `MetricWatermark`, through the `observability` database alias with `statement_timeout` raised to 30 seconds for its session; only `maintain_partitions` detaches and drops partitions.
- Observability tasks run with instrumentation suppressed: they produce no spans and no stored logs.
- A school's telemetry is always queried with an explicit `school_id` filter or the platform scope; no endpoint returns rows from two schools unless it is an "all schools" platform view.
- Every metric name, label and limited label value in storage is in the registry.

**Critical test scenarios**:
- Happy path: a request on a school host that queues a timetable task produces two segments with one trace id, each with the right school; after a flush, the trace explorer lists them and the waterfall shows all spans, verifies **AC-1**, **AC-2**, **AC-5**, **AC-22**.
- Through ASGI: the same request through the Daphne ASGI application (not the Django test client) yields one root span with nested SQL spans and no "Failed to detach context" warnings, verifies **AC-1**, **AC-7**.
- Sampling: with sample percent 0, a fast 200 and a 404 are not stored; a 500, a request over the slow threshold and a failed final task are; a `NotReady` task failure is not an error; an inbound `traceparent` with flags `01` does not force storage, verifies **AC-3**.
- Long job: a job running 20 minutes that fails is stored with all its spans, verifies **AC-3**.
- Failure: with the telemetry Redis stopped, requests still succeed with no added latency over 0.5s, and `obs.dropped` shows the drops for those minutes after it returns; the spec 0004 health counters are unaffected, verifies **AC-4**.
- Redis keys: a flush leaves every `obs:m:*` key of spec 0004 in place, verifies **AC-4**.
- Retention: with a fake clock, `maintain_partitions` detaches and drops the 4 day old trace partition, keeps 3, and creates the next 3, while a concurrent flush completes, verifies **AC-6**.
- Registry: recording an undeclared metric, label or limited value raises in tests, verifies **AC-10**.
- Zero vs missing: a school with no requests reads 0 for flushed minutes and missing after the watermark, verifies **AC-11**.
- Privacy: a query with a student's name as a bound value stores only `%s` in the span, verifies **AC-13**.
- CORS: a preflight from a school host with `traceparent` succeeds and `X-Trace-ID` is readable in the browser, verifies **AC-14**, **AC-26**.
- Alerts: a p95 rule over 2000 ms for 10 minutes fires once for the one slow school, not for others, sends one email, and resolves with one email after 5 clear evaluations; a 10 minute data gap neither fires nor resolves, verifies **AC-18**, **AC-19**.
- Auth: a non Owner admin gets 403 creating a rule; a school user gets 404 on the console host routes, verifies **AC-20**.
- Purge: purging a school leaves no `obs_*` rows, series, states or incidents with its id, verifies **AC-25**.

## Build plan

Build approach: Tracer Bullet (none was recorded for the project; the engineer chose it here). First a thin thread from capture to the console for HTTP traces only, then each slice thickens one signal end to end. Each slice ships its own migration.

**Slice 1: thin thread, HTTP traces end to end**
1. Add pinned `opentelemetry-api`, `opentelemetry-sdk`, `opentelemetry-instrumentation-django`, and `fakeredis` (tests); the settings and switches; `OBS_PROCESS_ROLE`; `tenancy/observability/otel.py` setup (web in `ready()` only when the role is `web`; workers in `worker_process_init`), excluded URLs, and the `context.school_id()` helper, satisfies **AC-1**, **AC-7**.
2. Migration: `pg_trgm` extension, partitioned `obs_segment` and `obs_span` with their indexes, the `managed = False` models, and the first partitions, satisfies **AC-6**.
3. The segment span processor with the keep rule (error, slow, HMAC bucket), hold expiry, and the Redis exporter for segments and spans, with in process drop counting, on `OBSERVABILITY_BUFFER_REDIS_URL`, satisfies **AC-3**, **AC-4**.
4. The `observability` Celery queue and routes, the `flush_telemetry` task every 10 seconds with the lock, raised statement timeout and COPY inserts; the local `celery` command listens on both queues; `SERVICE_TYPE=worker-observability` branch in `docker-entrypoint.sh`, satisfies **AC-5**.
5. `maintain_partitions` daily (create 3 days ahead, detach concurrently with a 5 second lock timeout, then drop) and a run at the end of `migrate_platform`, satisfies **AC-6**.
6. `X-Trace-ID` response header and the CORS settings, satisfies **AC-14**, **AC-26**.
7. Console endpoints for the segment list (cursor) and trace detail, and the trace explorer page with the waterfall, satisfies **AC-20**, **AC-22**.
8. The ASGI test, and `obs_benchmark` against a running Daphne; record the numbers in this spec, satisfies **AC-7**.

**Slice 2: full trace coverage**
9. Instrumentation for psycopg2 (parameterised SQL only, cut to 2 KB), redis, httpx and Celery (trace context and `ordo_request_id`, `ordo_sent_at` headers), installed when tracing or metrics is on; attribute allowlist; suppression inside observability tasks, satisfies **AC-1**, **AC-2**, **AC-13**.
10. WebSocket spans in `ObservedConsumerMixin` (`tenancy/ws.py`), adding a `websocket_disconnect` hook, satisfies **AC-16**.
11. Migration: `ErrorEvent.trace_id`; spec 0004 capture records it; the error detail page links to the trace, satisfies **AC-15**.
12. The school dashboard shows "Reference:" in the API error toast and route error page; trace search by id prefix over all retained days, satisfies **AC-14**.

**Slice 3: logs**
13. Migration: partitioned `obs_log` with the trigram index; `TelemetryLogHandler` and the `LOGGING` changes, with trace context, scrubbing and the `OBSERVABILITY_LOGS_ENABLED` switch; logs join the flush, satisfies **AC-12**, **AC-13**.
14. Log search endpoint and page with live polling; logs under the trace waterfall, satisfies **AC-22**, **AC-23**.

**Slice 4: metrics**
15. Migration: `MetricSeries`, partitioned `obs_metric_point`, `MetricRollup`, `MetricWatermark`; the registry with in process aggregation, the Lua merge into `obs:mx:<minute>`, the minute flush and watermark, and `rollup_metrics` hourly, satisfies **AC-10**, **AC-11**.
16. Built in HTTP, DB, Redis and Celery metrics; `observe_queues`; `observe_host`, `observe_db_size`, `observe_media` on `worker-observability`, satisfies **AC-8**.
17. Business metrics at the named call sites and `record_daily_active`, satisfies **AC-9**.
18. `metric_series()` with series, ratio and totals modes, fixed panel endpoints, the overview page and the school Observability tab, satisfies **AC-11**, **AC-21**.

**Slice 5: explorer, dashboards, alerts**
19. Migration: `Dashboard`, `Chart`; the restricted explorer query endpoint, the metric explorer page and shared dashboards, with audit log entries, satisfies **AC-24**, **AC-20**.
20. Migration: `AlertRule`, `AlertState`, `AlertIncident`; the `evaluate_alert_rules` task every 60 seconds, emails through `tenancy.alerts.send`, the flush stalled alert, and the Owner only rule editor with audit log entries, satisfies **AC-17**, **AC-18**, **AC-19**, **AC-20**.

**Slice 6: browser and lifecycle**
21. `traceparent` on API calls from both frontends, Web Vitals reporting, and the vitals ingest endpoint on both urlconfs with throttling, satisfies **AC-26**.
22. Purge task deletes the school's telemetry, satisfies **AC-25**.
23. Per minute drop marks on the overview, satisfies **AC-4**.
24. Production: `redis-obs` and `worker-observability` services in `deploy/compose.prod.yml` (volumes mounted read only for disk and media), `OBS_PROCESS_ROLE` on every service, and `deploy/README.md`, satisfies **AC-4**, **AC-5**, **AC-8**.

## Migration plan

**Strategy**: feature flagged, additive.
**Phases**:
1. Slices ship with their signal switch on in local and staging, and off in production until the slice's overhead and storage numbers are checked.
2. Deploy `redis-obs` and `worker-observability` before turning anything on in production.
3. Turn on tracing in production with `OBS_TRACE_SAMPLE_PERCENT=10`, watch the `obs_*` table sizes and `redis-obs` memory for a week, then turn on logs and metrics.
**Rollback**: set the signal's switch to False (no code change). The new tables and Redis are separate from everything that exists; the only change to live data is the nullable `ErrorEvent.trace_id`, which reverting leaves harmless. The CORS header additions are harmless to keep.
**Risks**: the Postgres disk on the VPS fills faster than expected (watch with the new disk metric and lower retention); instrumentation overhead above budget (drop per query spans to a per request summary); the flush falls behind under load (raise the batch size or the `observability` worker concurrency); `DETACH PARTITION CONCURRENTLY` needs Postgres 14 or newer (check the production version in slice 1; on older versions, drop with a short lock timeout at a quiet hour).

## Consequences

**Positive**:
- One place to answer "what happened for this school", with traces, logs, metrics and the existing errors linked by trace id.
- No new database; Postgres and Celery are reused, and the only new pieces are a small capped Redis and one worker.
- OpenTelemetry trace capture means a later move to a hosted tracing backend is an exporter change, not a rewrite of the instrumentation.

**Negative / tradeoffs**:
- Telemetry shares Postgres with the product. Heavy trace or log search competes with school traffic, and the database and backups grow. Retention is kept short for this reason.
- Ordo owns real code that hosted tools would provide: the processors and exporters, the metric registry, the flush, partition upkeep, the query layer, the waterfall and the rule evaluator.
- Raw data is lossy by design: 90% of normal traces are dropped, anything is dropped when the telemetry Redis is down or full, and a job killed at the hard time limit loses its segment.
- Percentiles are approximate (one bucket width).
- Partitioned tables sit outside normal Django migrations (raw SQL and unmanaged models), which is a pattern new to this codebase.
- Two more services to run in production (`redis-obs`, `worker-observability`).

**Neutral**:
- A new Celery queue `observability`; local development listens on both queues.
- New dependencies: the OpenTelemetry packages, `psutil`, `fakeredis` (tests), and in the frontend `recharts` (via shadcn charts) and `web-vitals`.
- Spec 0004 health stays as it is; health and the new metrics count requests separately for now.

## Follow-up

- [ ] Root `AGENTS.md` does not exist. Run `/audit` so the project's conventions (and the four agent skills installed here: `opentelemetry`, `python-observability`, `postgresql-table-design`, `django-perf-review`) are recorded; partitioning and telemetry conventions belong in a nested `tenancy/observability/AGENTS.md`.
- [ ] Specs 0003, 0004 and 0005 are referenced in code but not in the repo. Restore them into `docs/specs/` if a copy exists, so this spec's links to spec 0004 resolve.
- [ ] The migration that creates `pg_trgm` needs the database user to have CREATE on the database; check this in production before slice 1 ships.
- [ ] Later, consider rebuilding spec 0004 health on the new metrics to remove the duplicate counting (deliberately left out here).
- [ ] No scope row exists for this work. Enroll it with `/scope` if you want it tracked there.
