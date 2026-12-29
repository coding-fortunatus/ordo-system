# Ordo scope

**Approach:** Tracer Bullet (thin end to end slices first, then thicken)

## At a glance

| Feature | Status | Spec |
|---|---|---|
| Metrics, logs and traces per school | in-progress | [0006](../specs/0006-metrics-logs-traces/index.md) |

## Features

### Metrics, logs and traces per school · in-progress

Ordo's own observability: metrics, logs and traces captured with OpenTelemetry and a declared metric registry, stored in partitioned Postgres, shown in the console overall and per school, with threshold alerts.

Done when: platform admins can see each school's metrics, follow any slow or failed request or job as a trace with its logs, search logs, and get alert emails, within the overhead budget in spec 0006.

Spec: [0006](../specs/0006-metrics-logs-traces/index.md)

Code: `tenancy/observability/` (capture, jobs, log handler, flush, partitions, console API, metric registry, store, query, samplers, panels, explorer, dashboards, alert rules), `tenancy/ws.py` (WebSocket spans), `apps/frontend/src/pages/platform/traces.tsx`, `trace-detail.tsx`, `logs.tsx`, `observability.tsx`, `metrics.tsx`, `dashboards.tsx` and `alerts.tsx`, `apps/frontend/src/components/time-series-chart.tsx`, `apps/frontend/src/lib/api.ts` (reference code, traceparent), `apps/frontend/src/lib/vitals.ts`, `deploy/compose.prod.yml` (`redis-obs`, `worker-observability`)

- [x] Design it (spec)
- [x] Build it: /develop metrics, logs and traces
  - [x] HTTP traces end to end: capture, telemetry Redis, flush, partitions, trace explorer (AC-1 to AC-7, AC-14, AC-20, AC-22)
  - [x] Full trace coverage and logs: DB, Redis, httpx, Celery, WebSockets, error links, reference code, log search (AC-1, AC-2, AC-12 to AC-16, AC-22, AC-23)
  - [x] Metrics: registry, built in and business metrics, rollups, overview and school tab (AC-8 to AC-11, AC-21)
  - [x] Explorer, dashboards and alerts (AC-17 to AC-20, AC-24)
  - [x] Browser, purge and production rollout (AC-4, AC-5, AC-8, AC-25, AC-26)
- [ ] Verify it: /check verify metrics, logs and traces
- [ ] Test it: /test metrics, logs and traces
