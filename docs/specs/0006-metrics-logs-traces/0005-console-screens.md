# 0006.5 Console screens, browser vitals and purge

## Summary

This part is what platform admins see:
- an Observability overview with a school picker;
- an Observability tab on each school;
- a trace explorer with a waterfall;
- log search with live polling;
- a metric explorer with shared dashboards;
- the alert rule pages.

It also covers the browser sending its trace context and Web Vitals, and removing a school's telemetry when the school is purged. Covers **AC-20** to **AC-26**.

## Design

**Pages**: in `apps/frontend/src/pages/platform/`, built with React, TanStack Query and the existing design system components. Charts use shadcn charts (Recharts), wrapped in a `TimeSeriesChart` component that reads the theme tokens and draws missing points as gaps and zeros as zeros.

- **Overview**, `observability.tsx`, route `/observability`.
  - Controls: a time range picker (1h, 6h, 24h, 7d, 30d, 90d, plus custom) and a school picker ("All schools" by default).
  - Panels: requests per second, error rate (ratio mode, 5xx over all), p95 latency, Celery queue depth and wait, host CPU, memory and disk, and Postgres database size.
  - Minutes with drops (`obs.dropped`) are shaded on every time chart, with the note "Some telemetry was dropped here".
  - Below the charts: a slowest routes table (totals mode: p95 and count per route) and top schools by requests (totals mode).
- **School Observability tab**: added to the school detail page.
  - The same panels for that school, plus business metrics: runs and duration by kind and outcome, portal syncs, logins, daily active users, uploads and exports.
  - Postgres schema size and media size trends.
  - Links "Traces for this school" and "Logs for this school".
- **Trace list**, `traces.tsx`, `/observability/traces`.
  - Filters from the trace list endpoint.
  - A table: time, school, kind, name or route, status, duration, spans, and error and slow badges. Cursor paging.
- **Trace detail**, `traces/:traceId`.
  - A header with the trace id (copyable) and, for each segment: school, kind, root name, status, duration, release, user and request id.
  - The waterfall: one row per span, indented by parent, the bar placed by start offset and sized by duration, coloured by kind, error spans marked. Each segment starts a labelled group. Clicking a row shows its attributes.
  - A "Not sampled" placeholder row where a parent span is missing.
  - The trace's logs below the waterfall.
- **Log search**, `logs.tsx`, `/observability/logs`.
  - Filters, and a dense table: time, level badge, school, logger, message, trace link. Cursor paging.
  - A "Live" toggle polls with `after=` every 5 seconds and adds new rows at the top. At most 1000 rows are kept in view, and polling pauses while the tab is hidden.
- **Metric explorer**, `metrics.tsx`, `/observability/metrics`.
  - Controls: a metric picker (from the registry endpoint, with description and unit), aggregation, group by, filters, school and range.
  - The chart and a legend table.
  - "Save to dashboard", to a new or existing dashboard. The chart keeps its school only when one was picked explicitly; otherwise it follows the dashboard page's school picker.
- **Dashboards**, `dashboards.tsx` and `dashboards/:id`.
  - A grid of saved charts. All charts use the page's time range. Charts with a fixed school show it as a label and ignore the page's school picker; the others follow it.
  - An edit mode to rename, reorder and remove charts.
  - Deleting a dashboard is Owner only.
- **Alerts**, `alerts.tsx`, `/observability/alerts`.
  - Rules with their state per target, and open incidents.
  - Owners can create and edit rules, with a live preview chart.
- **Navigation**: one "Observability" sidebar entry with sub links Overview, Traces, Logs, Metrics, Dashboards and Alerts. The existing Errors and Health pages stay, and gain links to traces.

Every page has loading (skeletons), empty ("No traces in this range" with a hint to widen it) and error (the existing error envelope toast) states. Tables are keyboard navigable. Badges use a label plus an icon, not colour alone, as the existing `HealthBadge` does.

**Fixed panel endpoints** (staff, console host; all take `school`, `start` and `end`):
- `/api/platform/observability/overview/`: the platform panels in one response.
- `/api/platform/observability/schools/<id>/overview/`: the school panels and business metrics.
- `/api/platform/observability/routes/`: slowest routes.
- `/api/platform/observability/top-schools/`: top schools by requests.

Each calls `metric_series()` with fixed arguments. Responses are cached in the spec 0004 counters Redis for 30 seconds per argument set.

**Explorer endpoints**:
- `GET /api/platform/observability/metrics/registry/`: the declared metrics with type, unit, scope, labels, allowed values and description.
- `POST /api/platform/observability/metrics/query/` (staff).
  - Body: `metric`, `aggregation`, `group_by`, `filters`, `school`, `start`, `end`, `mode` (`series` or `totals`).
  - Validated against the registry. The range is at most 90 days.
  - Returns the `metric_series()` shape.

**Dashboard endpoints**:
- `GET` and `POST /dashboards/`, `GET` and `PATCH /dashboards/<id>/`: staff. `PATCH` sets `updated_by`.
- `DELETE /dashboards/<id>/`: Owner only, audited as `observability.dashboard.delete`.
- Charts are nested in the dashboard body and replaced as a list on `PATCH`.

**Browser**:
- **Trace context**: both frontends' API clients add `traceparent: 00-<32 hex>-<16 hex>-01` to every call (random ids from `crypto.getRandomValues`). The Django instrumentation continues that trace, so the server trace id equals the browser's. The sampled flag is ignored server side (child 0001). No browser spans are stored.
- **Web Vitals**: `web-vitals` reports LCP, INP and CLS once per page view, through `navigator.sendBeacon` with a `text/plain` body of JSON `{"name", "value", "page"}`.
  - `page` is the matched React Router route pattern (for example `/students/:id`), never the raw URL.
  - The beacon goes to `POST /api/telemetry/vitals/`, routed in both `core/urls.py` (school hosts) and `core/urls_public.py` (console host).
- **Vitals ingest**: the endpoint sits next to the spec 0004 JS error ingest in `views.py`.
  - Parses the body as JSON whatever the content type.
  - Checks size (4 KB) and the name. Value ranges: 0 to 60000 for LCP and INP, 0 to 10 for CLS.
  - Throttles with `OBS_VITALS_IP_PER_MIN` and `OBS_VITALS_SCHOOL_PER_MIN`, and applies the 100 pages per school per day cap.
  - Records `browser.vitals` for the host's school (null on the console host).
  - Responses: 204 when accepted or throttled, 400 malformed, 413 too large.

**Purge** (`tenancy.tasks.purge_schools`, next to the spec 0004 error deletion):
- Delete the school's rows from `obs_segment`, `obs_span` (using the `school_id` index) and `obs_log`, batched per partition.
- Delete its `obs_metric_point` rows by `series_id` (the partitioned table has no foreign key), then its `MetricSeries` (cascading to rollups).
- Delete its `AlertState` and `AlertIncident` rows.
- Charts fixed to that school are kept, but show "school purged".

## Build tasks

Umbrella build plan tasks 7, 12, 14, 18, 19, 20 (UI), 21, 22, 23.

## Rationale (short)

Charts were first drawn with uPlot for speed with thousands of points; they moved to shadcn charts (Recharts) so every chart in the app shares one library and the design system's chart component, with animation off and no dots on time series to keep large series responsive. Caching fixed panels for 30 seconds keeps several admins on the overview from repeating the same aggregate queries against the product database. A chart's school is fixed only when chosen explicitly, so a dashboard can serve as either a per school view or a template for any school.
