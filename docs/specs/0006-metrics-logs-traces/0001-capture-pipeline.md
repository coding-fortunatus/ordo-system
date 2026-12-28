# 0006.1 Capture pipeline: OpenTelemetry, school attribution, telemetry Redis, flush, partitions

## Summary

This part sets up OpenTelemetry in every web and worker process, works out which school each piece of telemetry belongs to, decides which traces to keep, hands everything to a dedicated telemetry Redis without ever blocking a request, and moves it into partitioned Postgres tables every 10 seconds. It also keeps the daily partitions created ahead and dropped after retention. Covers **AC-1** to **AC-7** of the umbrella.

## Design

**Where the code lives**: new modules in `tenancy/observability/`: `otel.py` (provider setup), `context.py` (school, request and user context variables and `school_id()`), `sampling.py` (the segment processor and keep rule), `exporters.py` (Redis exporters), `buffer.py` (telemetry Redis client, push, drop counting), `flush.py` (Redis to Postgres), `partitions.py` (create, detach, drop), plus tasks in `tasks.py`. `buffer.py` has its own client on `OBSERVABILITY_BUFFER_REDIS_URL` with the same 0.5 second timeout and 15 second back off rule as spec 0004's `counters.py`, but never shares its keys.

**Process roles and setup** (`otel.setup()`): driven by `OBS_PROCESS_ROLE`.
- `web`: called from `TenancyConfig.ready()`. Only this role sets up in `ready()`; `ready()` also runs in Celery parents, beat and management commands, which must not start exporter threads.
- `worker` and `worker-observability`: called from Celery's `worker_process_init` in each prefork child (never in the parent, so nothing crosses a fork). `worker-observability` sets up metrics only, no tracing.
- `beat`, `other`: no setup.
Nothing is set up when `OBSERVABILITY_ENABLED` is False. Tracing parts are skipped when `OBSERVABILITY_TRACING_ENABLED` is False. Resource attributes: `service.name` = `ordo-<role>`, `service.version` = `ORDO_RELEASE`. Propagator: W3C `tracecontext` only. Sampler: `ALWAYS_ON` (every span is recorded; the keep rule below decides storage), so an inbound sampled flag of `00` cannot turn off error capture.

**Instrumentation**: installed when tracing or metrics is on (DB and Redis metrics come from the same hooks); spans are only exported when tracing is on.
- `DjangoInstrumentor` with excluded URLs `healthz,static/,media/,api/telemetry/` and a `response_hook(span, request, response)` that sets `http.route` from `request.resolver_match.route` and the span name to `<METHOD> <route>`.
- `Psycopg2Instrumentor` with `enable_commenter=False`; a span hook replaces `db.statement` with the parameterised text cut to 2048 chars and never records parameters.
- `RedisInstrumentor` (command name only, no arguments), on the default clients; the telemetry Redis client is created with instrumentation suppressed.
- `HTTPXClientInstrumentor`.
- `CeleryInstrumentor` (context travels in task headers). A `before_task_publish` handler also adds `ordo_request_id` (from the request context variable) and `ordo_sent_at` (epoch ms).
- WebSocket spans are hand written in `ObservedConsumerMixin` (child 0003).
- Observability tasks (`flush_telemetry`, `maintain_partitions`, `rollup_metrics`, `observe_*`, `record_daily_active`, `evaluate_alert_rules`, `prune_observability`) run inside `opentelemetry.context` suppression (`_SUPPRESS_INSTRUMENTATION_KEY`), so they produce no spans, and the log handler skips records made under suppression.

**School attribution** (`context.school_id()`), in order:
1. the `request_school_id` context variable, set by `RequestObservabilityMiddleware` from `request.tenant` (it runs after `SchoolMiddleware`); null for the public schema;
2. the `ws_school_id` context variable, set by `ObservedConsumerMixin` from `scope["school"]` for the duration of each handler;
3. in a Celery task, the current `connection.schema_name` looked up in a per process `{schema_name: school_id}` dict, loaded from `School` (with instrumentation suppressed) on first use and refreshed after 5 minutes or on a miss (at most once per 30 seconds);
4. else null.
Root HTTP spans set `ordo.school_id` in the response hook (the tracing middleware starts the span before `SchoolMiddleware` has run). Child spans set it at start. The segment's school is the root's.

**Segment collection and the keep rule** (`sampling.SegmentProcessor`, a `SpanProcessor`): spans ending in a process are held in a per process dict keyed by the local root span id (the server span, the Celery task span or the WS message span). When the local root ends, the segment is kept if any of:
- error: HTTP status 5xx or an unhandled exception on the root; for jobs, the task's final failure (`task_failure` without a further retry) whose exception type is not in spec 0004 `EXPECTED_JOB_FAILURES`; for WS, an exception in the handler. A Celery `Retry`, a 4xx and an expected failure are not errors;
- slow: root duration over `OBS_SLOW_HTTP_MS` (HTTP, WS) or `OBS_SLOW_JOB_MS` (jobs), or the task's entry in `OBS_SLOW_TASK_OVERRIDES` (defaults: the five `generate_*` tasks at 600000 ms, `portal_sync_task` at 300000 ms);
- sampled: `int.from_bytes(hmac_sha256(SECRET_KEY, trace_id)[:8]) % 100 < OBS_TRACE_SAMPLE_PERCENT`.
A kept segment becomes one `segment` item plus its `span` items; a dropped one is discarded. Over 2000 spans, the first 2000 are kept and `truncated` is set. Held segments expire after `CELERY_TASK_TIME_LIMIT + 60` seconds for jobs and 15 minutes otherwise. A task hitting the soft time limit raises `SoftTimeLimitExceeded`, which ends its root with an error, so it is kept; a task killed at the hard limit loses its segment (accepted).

**Segment row**: `root_span_id`, `trace_id`, `started_at`, `school_id`, `kind`, `root_name`, `route`, `method`, `status_code`, `duration_ms`, `is_error`, `is_slow`, `span_count`, `truncated`, `user_id`, `request_id`, `release`, `process_role`, sourced as in the umbrella value sourcing table. One row per segment; no upsert.

**Buffer** (`buffer.push(kind, items)`): items are compact JSON, pushed with `RPUSH` in one pipeline with an `LLEN` check. Over `OBS_BUFFER_MAX`, on a Redis error (including `OOM` from `noeviction` when `redis-obs` is full), or during back off, items are dropped. Drops are counted in a process local dict `{(minute, signal, reason): n}` (reasons `redis_down`, `buffer_full`, `undeclared`, `flush_error`) and pushed with `HINCRBY obs:dropped:<minute>` on the next successful call; counts older than 2 hours are discarded. A WARNING on `ordo.observability` at most once a minute. Exports run on the SDK's batch thread, never the request thread.

**Flush** (`flush_telemetry`, beat every 10 seconds, queue `observability`): takes `obs:flush:lock` (`SET NX EX 60`), skips if held. Opens the `observability` alias and runs `SET statement_timeout = '30s'` for its session (the alias defaults to 2 seconds). For each buffer kind, takes up to 20000 items atomically (`LRANGE` then `LTRIM` in a `MULTI`) and writes them with `COPY` into the parent table (Postgres routes rows to partitions). Then flushes metric minutes (child 0002) and drop counts into `obs.dropped`. On success sets `obs:flush:last_ok`. A failed COPY is logged at ERROR on `ordo.observability` (never on an app logger) and the batch discarded and counted as `flush_error`, so one bad item cannot jam the queue.

**Partitions** (`partitions.py`): names `<table>_pYYYYMMDD`, range `[day, day + 1)` UTC. `maintain_partitions` (beat daily at 00:15 UTC, at the end of `migrate_platform`, and in the first migration) creates today plus the next 3 days per partitioned table, and for each partition whose whole day is past retention runs `SET lock_timeout = '5s'`, `ALTER TABLE ... DETACH PARTITION ... CONCURRENTLY`, then `DROP TABLE`. On a lock timeout it retries at the next run. No default partition.

**Celery**: queue `observability`; task routes for every observability task. Locally, `python manage.py celery` listens on `celery,observability` by default. Production: `SERVICE_TYPE=worker-observability` runs `celery -A core worker -Q observability --concurrency=1` with `OBS_PROCESS_ROLE=worker-observability`; existing workers keep the default queue.

**Overhead check (AC-7)**: an ASGI level test drives a request through the Daphne application (via `channels.testing.HttpCommunicator` or an in process Daphne) and asserts one root with nested SQL spans and no context detach warnings. `obs_benchmark` sends N requests to the student list on a running Daphne URL with tracing on and off and prints p50 and p95.

**Tests**: buffer and flush tests use `fakeredis` (lists, Lua, `HINCRBYFLOAT`, HyperLogLog); spec 0004's `MemoryRedis` stays for its own counters.

## Build tasks

Umbrella build plan tasks 1 to 6, 8, 9, 23, 24.

## Rationale (short)

The per process segment rule gives near tail sampling (keep every interesting segment) without a collector service; storing one row per segment avoids a cross process merge that a partitioned table cannot support. A dedicated capped Redis keeps a telemetry burst from ever filling the Celery broker. `COPY` is the fastest bulk insert Postgres has, and parent table routing keeps the flush ignorant of partitions. Detaching concurrently before dropping avoids an exclusive lock on the parent that would stall the flush and readers.
