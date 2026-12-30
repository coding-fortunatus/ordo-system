# 0007. Self hosted Grafana for metrics, logs and traces

**Date**: 2026-12-29
**Status**: In Progress

## Summary

Ordo stops storing and showing its own metrics (numbers over time), logs and traces (the timed steps of one request or job). A self hosted Grafana stack on the same VPS takes over: Tempo stores traces, Loki stores logs, Prometheus stores metrics, and Grafana shows them and sends alerts. Ordo keeps what it is good at: capturing the data, attaching the school, and removing personal details before anything is sent. The Errors and Health pages (spec 0004) stay in the console. There is no old data to keep, so each signal moves in one step and the old pipeline is then deleted.

This replaces the storage, query, alert and console parts of [0006](../0006-metrics-logs-traces/index.md). Its capture rules still apply where this spec says so.

## Requirements

**User stories**:
- As the person running Ordo, I want mature tools for charts, search and alerts so that I stop maintaining my own.
- As a platform admin, I want to go from an error or a school straight to its traces, logs and charts so that I find the cause quickly.
- As a school user, I want the short reference code to keep working so that support can find what went wrong.

**Acceptance criteria**:
- **AC-1**: The stack runs from the production Compose project on the same VPS. Only Traefik publishes ports. Every new container has a memory limit, and their sum is 2 GB or less.
- **AC-2**: Grafana answers at `https://grafana.<base>`. Anonymous access and sign up are off. Accounts are named Grafana accounts created by its admin. No school can take the `grafana` address.
- **AC-3**: A segment (the spans of one request, job or WebSocket message in one process) kept by the 0006 rule (errors, slow ones, and `OBS_TRACE_SAMPLE_PERCENT` of the rest) reaches Tempo within 30 seconds, with its school, route, status, request id and user id.
- **AC-4**: What leaves the process has passed the same allowlist and scrubber as in 0006: no bound SQL values, no query strings, no exception text that was not scrubbed, no attribute off the allowlist.
- **AC-5**: Telemetry never blocks or fails a request or job. When Alloy is down, sending happens off the caller's thread, the queue is bounded, and what does not fit is dropped.
- **AC-6**: The 8 character reference shown to school users finds its trace in Grafana.
- **AC-7**: An error in the console links to its trace and its logs in Grafana, and says so when they have expired.
- **AC-8**: Log records covered by 0006 AC-12 reach Loki, scrubbed, with level, logger, school, trace id, request id and user id. Grafana goes from a trace to its logs and back.
- **AC-9**: Every metric declared in the registry reaches Prometheus with its declared labels plus the school. Call sites in `ems` and `tenancy` do not change. The registry still refuses undeclared metrics and labels.
- **AC-10**: Host, Postgres, Redis and Celery queue numbers are visible in Grafana.
- **AC-11**: Dashboards (platform overview, one school) and alert rules live in the repo and load when Grafana starts. A school page in the console links to the school dashboard filtered to that school.
- **AC-12**: Alerts go by email through the existing SMTP relay. An outside monitor emails when the whole VPS or the alerting itself stops.
- **AC-13**: Retention: traces 3 days, logs 7 days, metrics 90 days or 5 GB, whichever comes first.
- **AC-14**: At the end, `redis-obs`, `worker-observability`, the `obs_*` and metric, dashboard and alert tables, their code, tests and console pages are gone. Errors, Health, their counters and their emails still work.

## Decision

**Chosen option**: Option 1: Grafana, Alloy, Tempo, Loki and Prometheus as single containers on the Ordo VPS.

Ordo sends OTLP (the standard OpenTelemetry format) over HTTP to Alloy (Grafana's collector) inside the Compose network. Alloy passes each signal to its store.

**Implementation skills**: `opentelemetry` (`grafana/skills`, `.agents/skills/opentelemetry/`) · `python-observability` (`wshobson/agents`, `.agents/skills/python-observability/`)

## Rationale

Reasoning and options: see [rationale.md](rationale.md).

## Feature design

**Services** (`deploy/compose.grafana.yml`, pulled into `compose.prod.yml` with `include`, so the runbook's commands stay the same):

| Service | Job | Memory limit | Arrives in |
|---|---|---|---|
| `alloy` | Receives OTLP on 4318; later reads host, Postgres and Redis numbers | 192 MB | Slice 1 |
| `tempo` | Traces on a local volume | 448 MB | Slice 1 |
| `grafana` | Charts, search, alerts | 512 MB | Slice 1 |
| `loki` | Logs on a local volume | 384 MB | Slice 2 |
| `prometheus` | Metrics on a local volume | 512 MB | Slice 3 |

Image versions are pinned, and Grafana downloads no plugins on its own. Telemetry volumes are not backed up: they are short lived, and dashboards, data sources and rules come from the repo. Grafana accounts are few and can be made again.

**Data model**: no new tables. Slice 5 drops the 0006 tables. `ErrorEvent.trace_id` stays.

**Capture**:
- **Traces**: `SegmentProcessor` and its keep rule stay. A new exporter takes each kept segment, rebuilds every span from the allowlisted and scrubbed attributes (`span_attributes`, as today), and sends it with the OTLP HTTP exporter on the existing background thread. The rebuilt span carries no events, no links and no status text, since those can hold text that was not scrubbed.
- **Logs**: the `TelemetryLogHandler` rules and scrubber stay; its background thread sends OTLP logs instead of filling a Redis list.
- **Metrics**: the registry's API, declarations and checks stay. Behind them, each process records into an OpenTelemetry meter and sends totals every 60 seconds, tagged with a `service.instance.id` of host and process id. Durations use exponential histograms (Prometheus native histograms: one series per label set instead of one per bucket), which keeps the series count small enough for 512 MB.

**Attributes on a trace's root span**: `ordo.school_id`, `ordo.school` (schema name), `ordo.request_id`, `ordo.user_id`, `ordo.ref`, `ordo.segment_kind`, `ordo.is_error`, `ordo.is_slow`, `ordo.truncated`. Every other span carries `ordo.school_id`. In Loki only `service_name` and `level` are index labels; the rest is structured metadata, so the number of streams stays small.

**API surface**:

| Endpoint | Change | Auth |
|---|---|---|
| Error event in the console API | gains `trace_url` and `logs_url`, null when `GRAFANA_URL` is blank or the data expired | platform admin, as today |
| School detail in the console API | gains `grafana_url` (slice 4) | platform admin, as today |
| `/api/telemetry/vitals/` | unchanged; records into the registry | public, throttled, as today |
| All `/api/platform/observability/` trace, log, metric, dashboard, alert rule and incident endpoints | removed in slice 5 | |

**Value sourcing**:

| Action | Value | Source |
|---|---|---|
| Any signal | school id | `observability.context.school_id()` (0006, School attribution) |
| Trace root | school name | `connection.schema_name` is unsafe on the export thread, so the root's hook sets it where it sets the school id |
| Trace root | reference | first 8 characters of the trace id. Tempo finds a trace by its full id only, so the short code must be stored |
| Error links | address | `GRAFANA_URL` plus the event's `trace_id` |
| Error links | expired or not | `occurred_at` against `OBS_TRACE_KEEP_DAYS` and `OBS_LOG_KEEP_DAYS`, which must match Tempo's and Loki's retention |
| School dashboard | school picker names | a gauge `ordo_school_info{school_id, school}` set by `observe_health` for each live school |
| Metrics | process identity | `service.instance.id` from host name and process id |
| Alert email | recipients | `GRAFANA_ALERT_EMAILS` |

**Key invariants**:
- No span, log or metric is sent without passing the allowlist and scrubber.
- With `OBS_OTLP_ENDPOINT` blank, nothing is sent. Until slice 5 that means the old pipeline is used; after it, telemetry is simply off (local development).
- Metric labels never hold a user id, request id or trace id.

**Security model**: only Grafana is reachable from outside, over HTTPS, behind its own login. Alloy, Tempo, Loki and Prometheus have no login, so they must never publish a port. Anyone with a Grafana account sees every school's telemetry, so accounts are for the people who run Ordo. Personal data scope: the Nigeria Data Protection Act 2023. Data stays on the VPS, so there is no new sub processor.

**Configuration required**:
- `OBS_OTLP_ENDPOINT` (Django; set in Compose): Alloy's address
- `GRAFANA_URL` (Django; set in Compose): the public address, for console links
- `GRAFANA_ADMIN_PASSWORD` (`deploy/.env`): the first admin account
- `GRAFANA_ALERT_EMAILS`, `GRAFANA_HEARTBEAT_URL` and the SMTP values (`deploy/.env`, slice 4)

**Critical test scenarios**:
- A request with SQL, Redis and an outgoing call is sent as one trace with its school and none of the bound values, verifies **AC-3**, **AC-4**
- An exception holding an email address leaves the process scrubbed, verifies **AC-4**
- A dead collector does not slow or fail a request, verifies **AC-5**
- A trace sent to the real stack is found in Grafana by its short reference, verifies **AC-3**, **AC-6**
- A school cannot be created as `grafana`; an anonymous visitor is refused, verifies **AC-2**

## Build plan

Tasks 1 to 3 are slice 1 (traces), 4 is slice 2 (logs), 5 and 6 are slice 3 (metrics), 7 is slice 4 and 8 is slice 5. Each slice is one signal end to end (Tracer Bullet, the project's approach).

1. **Traces.** Alloy, Tempo and Grafana in Compose with limits, volumes and retention; the `grafana.<base>` route; reserve `grafana` as a school address; satisfies **AC-1**, **AC-2**, **AC-13**
2. The OTLP segment exporter behind `OBS_OTLP_ENDPOINT`, with `ordo.ref`; satisfies **AC-3**, **AC-4**, **AC-5**, **AC-6**
3. `trace_url` on error events and the console button; satisfies **AC-7**
4. **Logs.** Loki, the OTLP log sender, trace to logs links both ways, `logs_url`; satisfies **AC-7**, **AC-8**, **AC-13**
5. **Metrics.** Prometheus, the registry on an OpenTelemetry meter; satisfies **AC-9**, **AC-13**
6. Host, Postgres and Redis numbers from Alloy, queue depth from the existing sampler moved to the main worker; satisfies **AC-10**
7. **Dashboards and alerts** as files, email, the outside heartbeat, the school link; satisfies **AC-11**, **AC-12**
8. **Removal** of the old pipeline, tables, pages (the console pages went early, on 2026-12-30, so until task 7 metrics and alert rules have no screen), tests and settings, and the docs that describe them; satisfies **AC-14**

## Consequences

**Positive**:
- Several thousand lines of storage, query, alert and chart code go away.
- Telemetry writes leave the product database.
- Better search, charts and alerting than we would build.

**Negative / tradeoffs**:
- Five containers to upgrade, using up to 2 GB of the VPS's memory.
- Same server, so Grafana is down when the VPS is. The outside heartbeat covers that case only by telling you.
- Purging a school no longer removes its telemetry at once. Traces go within 3 days, logs within 7, and metrics (numbers by school id, no personal data) within 90.
- A second login, and access is all schools or none.
- Built in dashboards and alert rules must be made again.

**Neutral**:
- A later move to a second VPS or Grafana Cloud means changing where Alloy sends.

## Follow-up

- [ ] Check the VPS has at least 2 GB of free memory and 15 GB of free disk before slice 1 is deployed.
- [ ] Say in the privacy policy that telemetry of a purged school expires within 7 days, rather than being deleted at once.

## Migration plan

**Strategy**: replace directly, one signal at a time, behind `OBS_OTLP_ENDPOINT`.
**Phases**: slices 1 to 3 (traces), 4 (logs), 5 and 6 (metrics), 7 (dashboards and alerts), 8 (removal). Each can be deployed alone.
**Rollback**: until task 8, unset `OBS_OTLP_ENDPOINT` and the old pipeline is used again. Task 8 drops tables and cannot be undone without a backup, so deploy it last.
**Risks**: memory pressure on the VPS. The limits make a telemetry container restart before the app suffers.
