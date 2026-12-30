# Ordo scope

**Approach:** Tracer Bullet (thin end to end slices first, then thicken)

## At a glance

| Feature | Status | Spec |
|---|---|---|
| Metrics, logs and traces per school | in-progress | [0006](../specs/0006-metrics-logs-traces/index.md) |
| Self hosted Grafana | in-progress | [0007](../specs/0007-self-hosted-grafana/index.md) |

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

### Self hosted Grafana · in-progress

Move metrics, logs and traces out of Ordo into a self hosted Grafana on the same VPS, then delete the in house pipeline and its console pages. Errors and Health stay.

Done when: all three signals, their dashboards and alerts are in Grafana, the console links to them, and the 0006 storage, query, alert and page code is gone.

Spec: [0007](../specs/0007-self-hosted-grafana/index.md)

Code: `tenancy/observability/otlp.py`, `tenancy/observability/grafana.py`, `deploy/compose.grafana.yml`, `deploy/grafana/`, `deploy/traefik/dynamic.yml`

- [x] Design it (spec)
- [ ] Build it: /develop self hosted Grafana
  - [x] Traces: stack, exporter, reference search, error links (AC-1 to AC-7, AC-13)
  - [x] Logs (AC-7, AC-8, AC-13)
  - [ ] Metrics, host and database numbers (AC-9, AC-10, AC-13)
  - [ ] Dashboards, alerts and school links (AC-11, AC-12)
  - [ ] Remove the old pipeline (AC-14)
- [ ] Verify it: /check verify self hosted Grafana
- [ ] Test it: /test self hosted Grafana

### School billing · in-progress

Invoice schools before they renew, let them print and pay through Bachs, chase what is unpaid, and keep a history nobody can edit.

Done when: a school can go from invoice to receipt without the Ordo team, an unpaid one is suspended and opens again on payment, and the Bachs sandbox run has passed.

Spec: [0008](../specs/0008-school-billing/index.md)

Code: `tenancy/billing/`, `apps/frontend/src/pages/billing/`, `apps/frontend/src/pages/platform/billing.tsx`

- [x] Design it (spec)
- [ ] Build it: /develop school billing
  - [x] Ledger, Bachs, emails, suspension, school and console pages (AC-1 to AC-13)
  - [ ] Bachs sandbox run, check dates and prices, then live keys
- [ ] Verify it: /check verify school billing
- [ ] Test it: /test school billing
