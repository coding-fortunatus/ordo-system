# 0006.2 Metrics: registry, built in and business metrics, rollups, query

## Summary

Metrics are numbers over time, recorded per school. Every metric is declared once in a code registry so nobody can create a typo metric or a label that explodes the table. Each process adds up values in memory and merges them into Redis every 15 seconds, the flush writes finished minutes to Postgres, and an hourly task rolls them into hourly points kept 90 days. One query function serves every chart and alert. Covers **AC-8** to **AC-11**.

## Design

**Registry** (`tenancy/observability/metrics.py`), Ordo's own code, not the OpenTelemetry metrics SDK:

```python
TIMETABLE_RUNS = counter(
    "ordo.timetable.runs", unit="1", scope="school",
    labels={"kind": KINDS, "outcome": ("started", "succeeded", "failed")},
    description="Generation runs",
)
TIMETABLE_DURATION = histogram("ordo.timetable.duration", unit="ms", scope="school", labels={"kind": KINDS, "outcome": None})
DB_SCHEMA_BYTES = gauge("db.schema.bytes", unit="By", scope="school", interval=timedelta(hours=1))
...
TIMETABLE_RUNS.add(1, kind="timetable", outcome="started")
```

- Types: `counter` (sum of increments), `histogram` (count, sum, min, max, buckets with the shared bounds), `gauge` (last value; also min and max within the minute).
- `scope`: `school` (recorded with the current school, null allowed for platform work) or `platform` (always null school).
- `labels`: a dict of label name to allowed values (`None` means any string, cut to 64 chars).
- `interval` (gauges only): how often it is sampled; queries carry the last value forward within it.
- Calling with an undeclared label name, a missing one, or a value outside the allowed set raises `UndeclaredMetric` when `DEBUG` or under tests, else drops and counts `undeclared`.
- The school comes from `context.school_id()` (child 0001).

**Capture path**: each process keeps an in memory aggregate per (minute, series key), where the minute is the UTC minute of the observation and the series key is `metric|school_id|canonical_labels_json`. A background thread every 15 seconds (and at exit, `atexit` and Celery `worker_process_shutdown`) sends all aggregates in one Lua script call per minute that merges each into one packed field of `obs:mx:<minute>` (count, sum, min, max, last, buckets as a compact array), and adds the minute to `obs:mx:pending`. Hash keys expire after 2 hours as a backstop. Observations are stamped at record time, so late merges land in the right minute.

**Flush** (inside `flush_telemetry`): flushes every pending minute that is at least 2 minutes old (`minute <= now - 2 min`), so the 15 second merges and a slow process have landed. For each: read the hash, map series keys to `MetricSeries` ids through a per run cache (get or create missing ones; bump `last_seen` at most hourly), upsert into `obs_metric_point` with `INSERT ... ON CONFLICT (series_id, minute) DO UPDATE` (adding counts, sums and buckets, min of mins, max of maxes, latest `last`), `DEL` the hash, remove the minute from the pending set, and advance `MetricWatermark('metrics')` to the newest minute M such that every minute up to M has been flushed.

**Zero and missing** (AC-11): for counters and histograms, a minute at or before the watermark with no point reads as 0, unless `obs.dropped` has data for that minute, in which case it reads as missing. Minutes after the watermark are missing. For gauges, a minute with no point within `interval` after the last point is missing.

**Rollups**: `rollup_metrics` (beat at minute 5 of every hour) recomputes the previous full hour from points into `MetricRollup` (upsert on (`series`, `hour`)). `prune_observability` deletes rollups older than `OBS_ROLLUP_KEEP_DAYS` in batches.

**Built in metrics** (scope school unless marked platform):

| Metric | Type | Labels | Recorded by |
|---|---|---|---|
| `http.server.requests` | counter | route, method, status_class (`2xx`, `3xx`, `4xx`, `5xx`) | `RequestObservabilityMiddleware` |
| `http.server.duration` | histogram | route, method, status_class | same |
| `db.queries` | histogram (queries per request) | route | psycopg2 hook count, recorded at response |
| `db.query.duration` | histogram | operation (`select`, `insert`, `update`, `delete`, `other`) | psycopg2 hook |
| `db.slow_queries` | counter | operation | queries over 500 ms |
| `redis.duration` | histogram | command | redis hook |
| `celery.task.duration` | histogram | task, outcome (`succeeded`, `failed`, `retried`, `expected`) | Celery signals |
| `celery.task.failures` | counter | task | final non expected failures |
| `celery.queue.depth` | gauge, platform, 1 min | queue | `observe_queues` every minute, `LLEN` on the broker |
| `celery.queue.wait` | histogram | queue, task | task start minus `ordo_sent_at` |
| `host.cpu.percent`, `host.memory.percent` | gauge, platform, 1 min | none | `observe_host` on `worker-observability` |
| `host.disk.used_bytes`, `host.disk.free_bytes` | gauge, platform, 1 min | path (allowed: the configured `OBS_DISK_PATHS`) | `observe_host` |
| `db.database.bytes` | gauge, platform, 1 h | none | `observe_db_size` hourly, `pg_database_size` |
| `db.schema.bytes` | gauge, 1 h | none | `observe_db_size`, per live school |
| `media.bytes` | gauge, 24 h | none | `observe_media` daily at 02:00 UTC, walking `MEDIA_ROOT/<schema_name>` per live school |
| `obs.dropped` | counter, platform | signal, reason | flush, from `obs:dropped:*` |
| `browser.vitals` | histogram | name (`LCP`, `INP`, `CLS`), page | vitals ingest (child 0005) |

CLS is unitless; it is stored multiplied by 1000 so it fits the millisecond buckets, and the UI divides back. `page` is capped: the registry allows any value, but the ingest replaces a page with `other` once a school has 100 distinct pages that day (a Redis set per school per day).

**Business metrics**:

| Metric | Type | Labels | Call site |
|---|---|---|---|
| `ordo.timetable.runs` | counter | kind (`timetable`, `distribution`, `allocation`, `distribution_all`, `allocation_all`), outcome (`started`, `succeeded`, `failed`) | `generate_timetable_task`, `generate_distribution_task`, `generate_allocation_task`, `generate_distribution_all_task`, `generate_allocation_all_task` in `ems/tasks.py`; skipped when `self.request.is_eager` is True, so inner tasks run with `.apply()` by an `*_all` task are not counted twice |
| `ordo.timetable.duration` | histogram | kind, outcome | same |
| `ordo.portal_sync.runs` | counter | outcome (`succeeded`, `failed`), preview (`yes`, `no`) | `portal_sync_task`, from the finished `SyncRun.status` and `is_preview` |
| `ordo.portal_sync.records` | counter | outcome (allowed: the keys the sync code writes into `SyncRun.counts`) | `portal_sync_task`, one add per key with its value |
| `ordo.auth.logins` | counter | outcome (`succeeded`, `failed`), via (`api`, `session`) | `LoginView` in `ems/api/views/auth.py` (`api`) and `login_view` in `ems/views.py` (`session`) |
| `ordo.users.daily_active` | gauge, 24 h | none | `record_daily_active` at 00:10 UTC: `PFCOUNT obs:dau:<school>:<yesterday>`, written for minute 23:59 of yesterday, then the key expires after 3 days |
| `ordo.uploads`, `ordo.uploads.bytes` | counter | kind (the upload view's name: `department`, `hall`, `course`, `classes`, and the other `_BaseUploadView` subclasses) | `_BaseUploadView` in `ems/api/views/uploads.py`, after a successful upload |
| `ordo.exports`, `ordo.exports.bytes` | counter | kind (`timetable`, `distribution`, `arrangement`, `directory`, `users`) | `TimetableExportView`, `DistributionExportView`, `ArrangementExportView` in `ems/api/views/exports.py`, `DirectoryExportView` in `ems/api/views/directory.py`, the `export` action in `ems/api/views/user.py`, bytes from the response content length |

**Query** (`tenancy/observability/query.py`):

```python
metric_series(metric, aggregation, *, group_by=None, filters=None,
              school_id=None, scope="school", start, end, mode="series",
              denominator_filters=None)
```

- Source: points when `end - start <= 48h`, else rollups.
- Step: 1 minute up to 6 hours, 5 minutes up to 48 hours, 1 hour beyond.
- Aggregations: `rate` (count per second over the step), `sum`, `avg` (sum / count), `p50`, `p95`, `p99` (linear interpolation inside the merged bucket; the first bucket's lower edge is the merged min and the overflow bucket's upper edge is the merged max), `last` and `max` (gauges, and `max` also for histograms).
- `group_by`: one declared label or `school`.
- Filters: exact matches on declared labels.
- `scope="platform"`: sums all schools for counters and histograms, and sums each school's last value for gauges. A `school_id` restricts to one school.

Modes:
- `series` returns `{"step": seconds, "series": [{"labels": {...}, "points": [[t, value or null], ...]}]}`, at most 20 series (top by total, the rest summed into `other`), with zero and missing as above.
- `ratio` returns the same shape, where each point is the numerator (with `filters`) over the denominator (with `denominator_filters`), null when the denominator is 0.
- `totals` returns one value per group over the whole range (`[{"labels": {...}, "value": v}]`), sorted descending, for tables such as slowest routes and top schools.

## Build tasks

Umbrella build plan tasks 15 to 18, and the drop counter part of 23.

## Rationale (short)

The registry aggregates in process instead of using the OpenTelemetry metrics SDK. The SDK's views, delta readers and bucket configuration would add moving parts for no gain, since metrics never leave Ordo and the registry already has to wrap them. A declared registry with allowed values is the cheapest guard against unbounded labels filling the series table. Fixed buckets make percentiles mergeable across processes and schools at the cost of one bucket width of accuracy. A watermark separates "nothing happened" (0) from "we don't know" (missing), which both charts and alerts depend on.
