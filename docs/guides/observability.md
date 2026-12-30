# Observability panel

> **The console's Observability pages are gone.** Use Grafana at `https://grafana.<base>` for traces and logs. Metrics, saved dashboards and alert rules have not moved to Grafana yet ([spec 0007](../specs/0007-self-hosted-grafana/index.md), slices 3 and 4). Until they do, Ordo still records metrics and still emails alerts, but there is no page to see a chart or change a rule. The sections below describe the removed pages and are kept for the metric list, the alert rule checks and the settings. Remove them with the old pipeline (slice 5).

> Ordo is moving to a self hosted Grafana ([spec 0007](../specs/0007-self-hosted-grafana/index.md)). In production, traces and logs are already there: see [Grafana in deploy/README.md](../../deploy/README.md#grafana-traces-and-logs). The Traces and Logs pages below only fill where `OBS_OTLP_ENDPOINT` is not set, such as local development.

The **Observability** section of the console shows what Ordo is doing while it runs, for the whole platform and for each school. It brings together three signals:

- **Metrics**: numbers over time, such as requests per second, p95 latency, jobs waiting or disk used.
- **Traces**: the timed steps of one request, job or WebSocket message, including the database, Redis and outgoing calls inside it.
- **Logs**: Ordo's own log lines, tagged with the school, request and trace each one came from.

All three are stored in Ordo's own Postgres. Nothing is sent to an outside service. This guide explains how to use each page. The design is in [spec 0006](../specs/0006-metrics-logs-traces/index.md), and running it in production is covered in [deploy/README.md](../../deploy/README.md#metrics-logs-and-traces).

## Who can use it

| Action | Who |
|---|---|
| View every Observability page | Any platform admin |
| Create and edit dashboards | Any platform admin |
| Delete a dashboard | Owners only |
| Create, edit, turn on or off, or delete alert rules | Owners only |

Rule changes and dashboard deletes are written to the **Audit log**. School users can't see any of this. When a request fails for them, the only thing they see is a short **Reference** code (see [Finding a user's error](#finding-a-users-error)).

## Where to find it

In the console sidebar, under **Observability**:

| Page | Path | Use it to |
|---|---|---|
| Overview | `/console/observability` | Check overall health: traffic, errors, latency, queues and the server |
| Traces | `/console/observability/traces` | Find a slow or failed request or job, then follow it step by step |
| Logs | `/console/observability/logs` | Search log lines by school, level, logger, text or trace |
| Metrics | `/console/observability/metrics` | Chart any recorded metric and save the chart |
| Dashboards | `/console/observability/dashboards` | Open charts saved by any admin |
| Alerts | `/console/observability/alerts` | Manage threshold rules and see incidents |

Each school's detail page also has an **Observability** tab (see [School tab](#school-observability-tab)).

## Overview

The Overview page answers "is Ordo healthy right now?".

**Controls**
- **Range**: last hour, 6 hours, 24 hours, 7 days, 30 days or 90 days.
- **School**: "All schools" (the default) or a single school.

**Traffic**
- **Requests**: API requests per second.
- **Error rate**: the share of requests that ended in a server error (5xx). 4xx responses don't count.
- **Latency, p95**: 95% of requests finished faster than this.
- **Job wait, p95**: how long a background job waited in its queue before it started.

**Server** (platform wide; the school picker doesn't change these)
- **Jobs waiting**: Celery queue depth.
- **CPU** and **Memory**: host use, in percent.
- **Disk free** and **Disk used**: for each monitored path.
- **Database size**: the whole Postgres database.

**Tables**
- **Slowest routes**: p95 latency and request count for each API route. Click a route to open its traces.
- **Busiest schools**: the schools with the most requests in the range.

**Shaded minutes**: a shaded band on a chart means some telemetry was dropped during those minutes, usually because the telemetry Redis was down or full. Treat the numbers there as incomplete.

## School Observability tab

On a school's detail page, the **Observability** tab shows the same kind of charts for that school only, plus its business numbers:

| Section | Charts |
|---|---|
| Traffic | Requests, Error rate, Latency p95, Daily active users (counted each night for the day before) |
| Jobs | Generation runs (timetable, distribution, allocation), Generation time p95, Job time p95, Failed jobs, Portal syncs, Portal records synced |
| Usage | Sign ins, Uploads, Uploaded bytes, Exports, Exported bytes |
| Storage | Database schema size, Uploaded files size (logos on Cloudinary aren't counted) |

Links on the tab open **Traces** and **Logs** already filtered to the school.

## Traces

A trace is the full journey of one request. If that request started a background job, the job's steps are in the same trace. Each part that ran in one process (the API request, the job, a WebSocket message) is called a *segment*.

### Which traces are kept

Not every trace is stored. The rules are:
- **Always kept**: errors (a 5xx response, an unhandled exception, a job that failed for good, an exception in a WebSocket handler).
- **Always kept**: slow work. That means requests over `OBS_SLOW_HTTP_MS` (1 second by default) and jobs over `OBS_SLOW_JOB_MS` (30 seconds by default).
- **Sometimes kept**: everything else is sampled. By default 10% is kept (`OBS_TRACE_SAMPLE_PERCENT`).

4xx responses, job retries and expected failures don't count as errors. Traces are kept for 3 days.

### The trace list

**Filters**: school, range (last hour, 6 hours, 24 hours, or everything kept), kind (Request, Job, WebSocket), status (2xx, 4xx, 5xx), errors only, minimum duration in milliseconds, and route (click a route in the table to filter by it).

**Columns**: time, school (or Platform), kind, name or route, status, duration, number of spans, and flags (error, slow, truncated).

Results are newest first. Scroll or page to load older ones.

**Find a trace by reference**: paste a user's reference code, or any trace id prefix of 8 or more characters. This search covers all retained days.

### Trace detail

Opening a trace shows:
- **Header**: the trace id (with a copy button) and, for each segment, its school, kind, name, status, duration, release, user id and request id.
- **Waterfall**: one row per step (span). Rows are indented under the step that started them. Each bar is placed by start time and sized by duration, and coloured by kind (Request, Database, Redis, Job, WebSocket, Outgoing call). Failed steps are marked. Each segment starts its own labelled group, so you can see where the API request ends and the job begins.
- **Step details**: click a row to see what that step recorded. For a database step this is the SQL statement. Bound values such as names are never stored, only `%s` placeholders.
- **Logs**: the log lines written during this trace, listed under the waterfall.

A "Not sampled" row means a parent step wasn't stored. This usually happens when a sampled job ran under a request that wasn't kept.

## Logs

Log lines are kept for 7 days. A line is stored even when its trace isn't. What gets stored:
- INFO and above from Ordo's own code (`ems`, `tenancy`, `core`).
- ERROR and above from Django request handling and Celery.

**Filters**
- **School**.
- **Range**: last hour, 6 hours, 24 hours, or everything kept.
- **Level**: Info and above, Warnings and above, Errors and above, or Critical only.
- **Logger**: a prefix such as `ems.tasks`. You can also click a logger in the table to filter by it.
- **Search messages**: part of a word or an id.
- **Trace**, **request id** and **user id** filters are available too, and are set for you when you follow a link.

**Columns**: time, level, school, logger, message, and a link to the trace when one was stored.

**Live**: turn this on to check for new lines every 5 seconds. New lines are added at the top. Up to 1000 lines stay on screen, and checking pauses while the browser tab is hidden.

## Metrics

The metric explorer can chart anything Ordo records.

1. Pick a **Metric**. Each one shows its description and unit.
2. Pick an **Aggregation**: Rate per second, Sum, Average, p50, p95, p99, Max or Last value. Only the ones that make sense for that metric are offered.
3. Optionally pick a **Group** (for example *By route*, *By status class* or *By task*) to draw one line per value. You can also filter on a label's value.
4. Pick a **School** (or all schools) and a **Range** (up to 90 days).

Under the chart, a table lists each line's **Latest**, **Average** and **Highest** values.

Ranges up to 48 hours use minute data, which is kept 7 days. Longer ranges use hourly data, which is kept 90 days. Percentiles are approximate, accurate to within one histogram bucket.

**Gaps and zeros**: a zero means nothing happened in that minute. A gap means there's no data, either because the minute hasn't been stored yet or because telemetry was dropped.

### Available metrics

**Built in**

| Metric | Type | What it measures |
|---|---|---|
| `http.server.requests` | counter | API requests, by route, method, status class |
| `http.server.duration` | histogram | Request duration, by route, method, status class |
| `db.queries` | histogram | Database queries per request, by route |
| `db.query.duration` | histogram | Query duration, by operation |
| `db.slow_queries` | counter | Queries over 500 ms, by operation |
| `redis.duration` | histogram | Redis call duration, by command |
| `celery.task.duration` | histogram | Job duration, by task and outcome |
| `celery.task.failures` | counter | Jobs that failed for good, by task |
| `celery.queue.depth` | gauge (platform) | Jobs waiting, by queue |
| `celery.queue.wait` | histogram | Time a job waited to start, by queue and task |
| `host.cpu.percent` | gauge (platform) | Host CPU use |
| `host.memory.percent` | gauge (platform) | Host memory use |
| `host.disk.used_bytes`, `host.disk.free_bytes` | gauge (platform) | Disk space, by path |
| `db.database.bytes` | gauge (platform) | Postgres database size |
| `db.schema.bytes` | gauge | A school's Postgres schema size |
| `media.bytes` | gauge | A school's uploaded files |
| `browser.vitals` | histogram | Web Vitals (LCP, INP, CLS × 1000), by page |
| `obs.dropped` | counter (platform) | Telemetry dropped before storage, by signal and reason |

**Business**

| Metric | Type | What it measures |
|---|---|---|
| `ordo.timetable.runs` | counter | Generation runs, by kind and outcome |
| `ordo.timetable.duration` | histogram | Generation run duration, by kind and outcome |
| `ordo.portal_sync.runs` | counter | Portal sync runs, by outcome and preview |
| `ordo.portal_sync.records` | counter | Portal records synced, by outcome |
| `ordo.auth.logins` | counter | Sign ins, by outcome and channel |
| `ordo.users.daily_active` | gauge | Users active in the day |
| `ordo.uploads`, `ordo.uploads.bytes` | counter | Uploads and bytes, by kind |
| `ordo.exports`, `ordo.exports.bytes` | counter | Exports and bytes, by kind |

"Platform" metrics have no per school values, so picking a school doesn't change them. The full list, with allowed label values, lives in [`tenancy/observability/metrics.py`](../../tenancy/observability/metrics.py). To add a metric, declare it there. A metric or label that isn't declared there is refused.

## Dashboards

A dashboard is a shared set of charts saved from the metric explorer.

- **Save a chart**: in Metrics, click **Save to dashboard**, give the chart a title, and pick an existing dashboard or name a new one.
- **School behaviour**: if you picked a school in the explorer, the chart stays fixed to that school and shows its name as a label. Otherwise it follows the dashboard's own school picker. That means one dashboard can serve as a template for any school.
- **Time range**: every chart uses the dashboard's range.
- **Edit mode**: rename, reorder or remove charts.
- The list shows who created each dashboard and who last edited it.
- Only Owners can delete a dashboard.

## Alerts

Alert rules send an email when a metric crosses a threshold and stays there.

### Rule fields

| Field | Meaning |
|---|---|
| Name | Shown in emails and the list, for example "Slow school" |
| Metric | Any declared metric |
| Aggregation | Counters: rate, sum. Histograms: rate, sum, avg, p95, max. Gauges: last, max, avg |
| Only count | Optional label filters, for example `status_class = 5xx` |
| Fires when the value is | Above or Below the threshold |
| For every minute of the last | 1 to 120 minutes |
| Scope | **Each school separately** (one target per school) or **Platform total**. Platform only metrics allow Platform total only |
| On | Turns the rule on or off without deleting it |

While you edit a rule, a preview chart shows how the rule would have looked against recent data.

### How rules are checked

- Rules are checked every minute, against complete minutes up to two minutes ago.
- An incident opens when the condition holds for **every** minute of the window. One email goes to `PLATFORM_ALERT_EMAILS`, or to the active Owners if that isn't set.
- The incident resolves after **5 clear checks in a row**, with one more email. No repeat emails are sent while an incident is open.
- **Missing data never fires or resolves a rule.** The target shows "no data" instead.
- Changing a rule's metric, aggregation, filters, comparison, threshold, window or scope quietly resolves its open incidents.
- A built in alert emails the Owners if telemetry hasn't been moved into Postgres for 5 minutes.

The Alerts page lists each rule with its state per target (OK, firing, no data, or waiting for the first check) and its latest and worst values. A separate **Incidents** list shows open and recent incidents.

### Example rules

| Goal | Metric | Aggregation | Filter | Condition | Scope |
|---|---|---|---|---|---|
| A school is slow | `http.server.duration` | p95 | none | Above 2000 for 10 min | Each school |
| Server errors spike | `http.server.requests` | rate | `status_class = 5xx` | Above 0.5 for 5 min | Each school |
| Jobs piling up | `celery.queue.depth` | last | none | Above 50 for 10 min | Platform total |
| Disk filling | `host.disk.free_bytes` | last | `path = /` | Below 5 GB for 15 min | Platform total |

## Common tasks

### Finding a user's error

1. The school user sees **Reference: `ab12cd34`** on the error toast or error page. Ask them for it.
2. Open **Traces** and paste it into **Find a trace by reference**.
3. Open the trace. The failed step is marked in the waterfall, and the logs are listed under it.
4. The matching entry on the **Errors** page links to the same trace.

### "Why is this school slow?"

1. Open the school's **Observability** tab. Check Latency p95 and Job time p95 over the last 24 hours.
2. Go to the **Overview**, pick the school, and look at **Slowest routes**. Click the worst route.
3. In **Traces**, set a minimum duration and open one of the results. Look for many repeated database steps or one long step.

### "What happened at 10:42?"

Open **Logs**, filter by school, set the range to cover the time, and search for an id or keyword. Click a trace link to see the whole request.

## Troubleshooting

| Symptom | Likely cause | What to do |
|---|---|---|
| Charts are empty or end a few minutes ago | The flush isn't running | Check that `worker-observability` (production) or a Celery worker on the `observability` queue (local) is running. A stall over 5 minutes sends an alert email |
| Shaded minutes on charts | The telemetry Redis was down or full | Check `redis-obs` memory. Drops are counted in `obs.dropped` by reason |
| A trace you expect is missing | It was fast and wasn't in the 10% sample, or it's older than 3 days | Look in Logs instead (lines are always kept), or raise `OBS_TRACE_SAMPLE_PERCENT` |
| No traces, logs or metrics at all | A signal is switched off | Check `OBSERVABILITY_TRACING_ENABLED`, `OBSERVABILITY_LOGS_ENABLED`, `OBSERVABILITY_METRICS_ENABLED` and `OBSERVABILITY_ENABLED` |
| Uploaded files chart is empty | No media volume is mounted in this setup | Expected in production today; logos are on Cloudinary |

## Settings reference

| Setting | Default | Effect |
|---|---|---|
| `OBSERVABILITY_ENABLED` | True | Turns all observability on or off |
| `OBSERVABILITY_TRACING_ENABLED`, `_LOGS_ENABLED`, `_METRICS_ENABLED` | True | Turns one signal on or off |
| `OBSERVABILITY_BUFFER_REDIS_URL` | `OBSERVABILITY_REDIS_URL` | The telemetry Redis (`redis-obs` in production) |
| `OBS_PROCESS_ROLE` | unset | `web`, `worker`, `worker-observability` or `beat`, set per service |
| `OBS_TRACE_SAMPLE_PERCENT` | 10 | Share of normal traces kept |
| `OBS_SLOW_HTTP_MS`, `OBS_SLOW_JOB_MS` | 1000, 30000 | Slow thresholds. Slow work is always kept |
| `OBS_TRACE_KEEP_DAYS` | 3 | Trace retention |
| `OBS_LOG_KEEP_DAYS` | 7 | Log retention |
| `OBS_POINT_KEEP_DAYS` | 7 | Minute metric retention |
| `OBS_ROLLUP_KEEP_DAYS` | 90 | Hourly metric retention |
| `OBS_BUFFER_MAX` | 50000 | Items per buffer before new ones are dropped |
| `OBS_DISK_PATHS` | `/` | Paths sampled for disk use |
| `PLATFORM_ALERT_EMAILS` | active Owners | Alert email recipients |

Old data is removed every night at 00:15 UTC by dropping whole daily partitions. Purging a school deletes all of its telemetry straight away.
