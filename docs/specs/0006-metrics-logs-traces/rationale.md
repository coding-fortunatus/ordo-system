# 0006. Rationale: in house metrics, logs and traces per school

## Context

Ordo is a multi tenant school system: one Django process group serves every school, each school in its own Postgres schema (django-tenants), with Celery workers for long jobs (timetable, distribution and allocation runs, portal sync) and Channels for WebSockets, all on one VPS behind Traefik. A small team runs it.

Spec 0004 gave Ordo error tracking (`ErrorGroup`, `ErrorEvent`), per school counters in Redis, hourly `HealthBucket` rows and a health status per school, shown in the console. That answers "is something broken" but not "why is this slow", "what happened just before this error", or "how is this school using the system over time". When a school reports a slow timetable run or an odd failure, there is no record of the request's steps, no searchable logs beyond the container's stdout, and no history of latency, job durations, queue backlog or storage per school.

The forces: every view must work per school, because problems and growth are per school; data must stay on infrastructure Ordo already runs, since the team is small and the VPS has one Postgres and one Redis; telemetry must never slow down or break the product; logs and traces can contain personal data about students and staff, so retention and scrubbing matter; and the engineer wants a custom, in house experience inside the console rather than a separate tool.

Not deciding means each incident stays a guessing exercise across stdout logs and the error list, and capacity decisions for the VPS stay blind.

## Options considered

### Option 1: In house on OpenTelemetry, Postgres storage, console UI

The OpenTelemetry SDK and official instrumentation capture spans; Ordo's own registry and log handler capture metrics and logs; everything goes through a telemetry Redis buffer, a Celery task flushes it into daily partitioned Postgres tables, and Ordo's console reads and shows them.

**Pros**:
- No new database; reuses Postgres, Celery and the console, adding only a small capped Redis and one worker.
- Standard capture: instrumentation for Django, Celery, psycopg2, redis and httpx already exists and is maintained upstream.
- Per school is native: the tenant is attached at capture, and the console already has school pages.
- A later move to a hosted backend means swapping the exporter.

**Cons**:
- Ordo owns the storage, flush, retention, query and UI code.
- Telemetry load lands on the product database.
- Search and aggregation are slower than in a store built for this data.

### Option 2: Fully hand rolled

Ordo's own middleware, Celery signals and database wrappers record timings and logs with no OpenTelemetry.

**Pros**:
- No new dependencies; complete control over every field.
- Simplest mental model for anyone reading the code.

**Cons**:
- Reinvents instrumentation for five libraries, including context passing into Celery and nested spans.
- No standard ids or formats, so nothing can be exported later without a rewrite.

### Option 3: OpenTelemetry into a self hosted open source backend

Run SigNoz, or Grafana with Loki, Tempo and Mimir, on the VPS; the console links or embeds per school views.

**Pros**:
- Mature query engines and UIs for all three signals, almost no UI code.
- Column stores made for this volume.

**Cons**:
- Several heavy services (or a ClickHouse cluster) to run, upgrade, back up and secure on one VPS, competing for its memory.
- Not the custom, per school, inside the console experience the engineer asked for; tenancy is a label in someone else's UI.

### Option 4: Option 1 but with ClickHouse for storage

Same capture, but logs, spans and points go to a ClickHouse container.

**Pros**:
- Fast aggregation and text search at large volume; cheap compression.

**Cons**:
- A second database to operate, back up and restore; another failure point for a team of this size, before any volume problem has been measured.

## Rationale

Option 1 fits the forces best. The engineer asked for something custom and per school inside the console, which rules out Option 3 as the main path: its strength is a ready made UI, and the requirement is Ordo's own UI with schools as a first class concept. Between building on OpenTelemetry and hand rolling, OpenTelemetry wins because context passing into Celery tasks, nested SQL spans and W3C trace ids are exactly the parts that are easy to get subtly wrong, and maintained instrumentation does them for free; it also keeps the exit to a hosted backend open.

Storage in Postgres rather than ClickHouse follows from the operational reality of one VPS and a small team: no volume problem has been measured, and Postgres with daily partitions handles the expected volume when retention is short and sampling keeps 10% of normal traces. Partitions make retention a metadata operation (drop a table) instead of millions of deletes, which is what would otherwise bloat the database. The Redis buffer with a 10 second flush keeps Postgres out of the request path and lets telemetry fail soft, the same way spec 0004 counters already behave.

Choices settled by the architect, with the runner up:
- **Logs use Ordo's own `logging.Handler`** that reads the current span context, not the OpenTelemetry logs SDK, whose Python logs API is still marked experimental upstream (runner up: OpenTelemetry `LoggingHandler`, adopt when it is stable).
- **Sampling decides per segment from an HMAC of the trace id** keyed by `SECRET_KEY`. A request and the task it queued then agree without talking to each other, and a client sending its own `traceparent` cannot force storage. Errors and slow segments are always kept (runner up: a collector doing true tail sampling, which needs a new service).
- **Metrics use Ordo's own registry, not the OpenTelemetry metrics SDK.** Each process aggregates in memory, and a Lua script merges the totals into one packed Redis field per series per minute every 15 seconds. The flush then writes them as points (runner up: the OpenTelemetry MeterProvider with delta temporality). The SDK's views, readers and gauge quirks add moving parts for no gain when metrics never leave Ordo. OpenTelemetry stays the standard for traces.
- **One stored row per trace segment**, grouped by trace id when read. Merging segments from different processes into one trace row would need a unique key on `trace_id` alone, which a table partitioned by time cannot have (runner up: a single flusher doing update then insert, which is fragile).
- **A separate, memory capped Redis for telemetry buffers** in production. Redis is also the Celery broker and Channels layer, with no memory limit, so a telemetry burst must never be able to fill it (runner up: a byte budget check on the shared Redis, which is easier to get wrong).
- **Fixed histogram buckets** shared by all duration metrics so percentiles merge across processes and schools (runner up: per metric buckets, more accurate but harder to merge and render).
- **Hybrid query API**: fixed endpoints for the overview and school tab, one restricted query endpoint for the explorer, dashboards and alert previews. The engineer first chose per panel endpoints; the explorer, dashboards and alert rules they also chose need any metric with any grouping, which fixed endpoints cannot serve, so the engineer settled on the hybrid. Both call one internal query function.
- **Partitioned tables via raw SQL and unmanaged models**, because Django 5.0 cannot express a partitioned table or composite key (runner up: upgrade to Django 5.2 for composite keys, still no partitioning).

The tradeoff accepted: Ordo writes and maintains more code than a hosted or self hosted backend would need, and telemetry shares the product database. Short retention, sampling, a dedicated queue, per signal switches and drop rather than block keep that load bounded and easy to turn off.
