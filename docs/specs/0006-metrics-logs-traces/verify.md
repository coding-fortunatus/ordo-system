# Verify: Metrics, logs and traces per school · spec 0006 · updated 2026-10-20
_Steps derived from spec 0006 acceptance criteria. `/check verify` runs these; `/test` locks the durable ones. Each slice appends its own section._

## Slice 1: HTTP traces end to end

### Setup
- Run the API under Daphne with `OBS_PROCESS_ROLE=web` (tracing only starts in the `web` role; `runserver` without it traces nothing).
- Run Celery with `python manage.py celery all` so it listens on `celery,observability` and beat queues `flush_telemetry` every 10 seconds.
- Have one school with students and an API token for one of its users.

### UI / manual
- [ ] Call `GET /api/students/` on the school host → the response has `X-Trace-ID` (32 hex characters) and `X-Request-ID` → AC-14
- [ ] Within 20 seconds, `obs_segment` has a row with that trace id, `school_id` = that school, `route` = the student list route, `status_code` 200, `process_role` = `web`, and `request_id` = the `X-Request-ID` value → AC-1, AC-5
- [ ] Same request with `?search=<a student's name>` → no stored span attribute contains the name or the query string → AC-13
- [ ] Call `/healthz` and `POST /api/telemetry/errors/` → no `X-Trace-ID`, nothing stored → AC-1
- [ ] Send `traceparent: 00-<32 hex>-<16 hex>-01` → `X-Trace-ID` equals the sent trace id; with `OBS_TRACE_SAMPLE_PERCENT=0` a fast 200 is not stored → AC-3, AC-26
- [ ] With `OBS_TRACE_SAMPLE_PERCENT=0`: a 404 and a 400 are not stored; a 500 is stored with `is_error`; a request over `OBS_SLOW_HTTP_MS` is stored with `is_slow` → AC-3
- [ ] Console request signed in as a platform admin → its segment has `school_id` null, `user_id` null, and the root span has `ordo.platform_admin_id` → AC-1 (value sourcing: user id on the console host)
- [ ] Signed in school user calls an API route → the segment's `user_id` is that `ems.User` id → AC-1 (value sourcing: user id on a school host)
- [ ] Console, Observability, Traces: the request appears newest first; filter by school, Platform, kind, status class, errors only, minimum duration and route; Older and Newer page without repeating rows → AC-22
- [ ] Paste the first 8 characters of `X-Trace-ID` in "Find a trace by reference" → found, even when older than the selected range → AC-14
- [ ] Open a trace → each stored part is listed with school, kind, status, duration, release, user and request id; the waterfall nests spans by parent; a browser started trace shows a "Not sampled" row above the server span; selecting a step shows its attributes → AC-22
- [ ] Sign in as Support → the trace pages work; call `/api/platform/observability/traces/` with no token → 401; the same path on a school host → 404 → AC-20

### Commands
- [ ] Stop the telemetry Redis, call the API a few times → every call still succeeds, none waits more than about 0.5 s; start it again and make one more call → `HGETALL obs:dropped:<minute>` shows `segment:redis_down` and `span:redis_down` counts for those minutes, and spec 0004's `obs:m:*` keys are untouched → AC-4
- [ ] `redis-cli llen obs:buf:segment` stays near 0 while beat runs; `redis-cli get obs:flush:last_ok` advances every 10 seconds → AC-5
- [ ] `python manage.py shell -c "from tenancy.observability import partitions; print(partitions.maintain())"` → partitions exist for today and the next 3 days for `obs_segment` and `obs_span`; a partition older than `OBS_TRACE_KEEP_DAYS` is detached and dropped, and `SHOW statement_timeout` on the observability connection is back to 2s afterwards → AC-6
- [ ] Run two Daphne servers on the same database, one with tracing on and one with `OBSERVABILITY_TRACING_ENABLED=False`, then `python manage.py obs_benchmark http://localhost:8010/api/students/ --compare http://localhost:8011/api/students/ --host <slug>.localhost --token <token> -n 300` → p95 change under 5%. Record the numbers in spec 0006 → AC-7
- [ ] With `OBSERVABILITY_TRACING_ENABLED=False` → no `X-Trace-ID`, nothing buffered; with `OBSERVABILITY_ENABLED=False` → the same, and spec 0004 capture is off as before → AC-7
- [ ] `ORDO_TESTING=1 python manage.py test tenancy.test_telemetry` → all pass → AC-1 to AC-7, AC-13, AC-14, AC-20, AC-22

### Value sourcing checks (slice 1 rows)
- [ ] School: the same route on two schools' hosts stores two segments with the two school ids; a console call stores null → School row
- [ ] Process role: segments from a server started with `OBS_PROCESS_ROLE=web` say `web` → Process role row
- [ ] Route, method, status: an unknown path stores route `unmatched`; a parameterised route stores its pattern, not the raw path → HTTP segment row
- [ ] Request id: equals the response's `X-Request-ID`, including when the caller sent its own valid `X-Request-ID` → Request id row
- [ ] Release: equals `ORDO_RELEASE` of the serving process → Release row
- [ ] Reference code: the 8 characters a user would see are the first 8 of `X-Trace-ID` → Reference code row (the display itself lands in slice 2)

### Acceptance-criteria coverage (slice 1)
- AC-1: capture, school and user, exclusions · AC-3: keep rule, traceparent · AC-4: dead Redis, drop counts · AC-5: flush timing · AC-6: partitions · AC-7: benchmark, switches · AC-13: no query strings or bound values in attributes · AC-14: header and prefix search · AC-20: console access · AC-22: list and waterfall · AC-26: traceparent accepted
- Not in slice 1: AC-2, AC-8 to AC-12, AC-15 to AC-19, AC-21, AC-23 to AC-25, and the AC-14 on screen reference (slice 2)

## Slices 2 and 3: full trace coverage and logs · added 2026-10-21

### Setup
- As for slice 1: Daphne with `OBS_PROCESS_ROLE=web`, and Celery with `python manage.py celery all` started with `OBS_PROCESS_ROLE=worker` (the worker only traces in that role).
- One active school with students, an API token for one of its staff users, and a platform admin who can sign in to the console.
- Keep `OBS_TRACE_SAMPLE_PERCENT=100` for the coverage steps, so every trace is kept.

### UI / manual
- [ ] On the school host, open the student list → its trace in the console shows SQL steps (`Database`) and Redis steps nested under the request, with the same trace id → AC-1
- [ ] Search students for a name, open that trace, open each SQL step → `db.statement` shows `%s` where the name went, and the name appears nowhere on the page → AC-13
- [ ] Start a timetable generation from the school dashboard → the trace shows the request and the job as two parts with one trace id; the job part names the task, has the school, the request id of the request that queued it, and the generating user's id → AC-2, AC-1
- [ ] Open the job progress dialog while the job runs, then close it → the trace list has WebSocket parts named `ws.connect JobProgressConsumer` and `ws.disconnect JobProgressConsumer`, kind WebSocket, in the school, with the user id → AC-16
- [ ] With `OBS_TRACE_SAMPLE_PERCENT=0`: a timetable run that fails with a readiness message (`NotReady`) is not kept; one that crashes is kept as an error → AC-3
- [ ] Make an API call fail with a 500 on the school dashboard → the error toast ends with `Reference: <8 characters>`, matching the first 8 of the response's `X-Trace-ID`; a 400 toast and a request with the network off show no reference → AC-14
- [ ] Make a page's loader fail with a 500 → the "This page didn't load" screen shows the same reference; a page that crashes while rendering shows none → AC-14
- [ ] Paste that reference into "Find a trace by reference" in the console → the failed request opens → AC-14
- [ ] Console, Errors: open the group for that 500 → its event has "View trace" (opens the trace) and "View logs" (opens log search for that trace); an event older than 3 days says "Trace expired", older than 7 days "Logs expired" → AC-15
- [ ] Console, Observability, Logs: lines from the school appear newest first with level, school, logger and message; filter by school, Platform, level, logger prefix, request, user and range; Older and Newer page without repeating lines → AC-23
- [ ] Search "tutor" for a message containing "Distributing tutorials" → found (any case, part of a word); a search of 2 characters asks for 3 → AC-12, AC-23
- [ ] Turn on Live, cause a new log line on the school host → it appears at the top within about 25 seconds (flush plus poll), without reloading → AC-23
- [ ] A line whose trace was not kept shows "not sampled" instead of a link; "Lines from this trace" still filters to its lines → AC-12, AC-22
- [ ] Open a trace that logged lines → "Logs" under the waterfall lists them in time order with their level; "Search these logs" opens log search for the trace → AC-22
- [ ] Sign in as Support → Logs works; `GET /api/platform/observability/logs/` with no token → 401; the same path on a school host → 404 → AC-20

### Commands
- [ ] `ORDO_TESTING=1 python manage.py test tenancy.test_telemetry tenancy.test_observability` → all pass → AC-1, AC-2, AC-3, AC-6, AC-7, AC-12 to AC-16, AC-20, AC-22, AC-23
- [ ] `python manage.py shell -c "from tenancy.observability import partitions; print(partitions.maintain())"` → `obs_log` has partitions for today and the next 3 days; a log partition older than `OBS_LOG_KEEP_DAYS` (7) is dropped while trace partitions go after `OBS_TRACE_KEEP_DAYS` (3) → AC-6
- [ ] Set `OBSERVABILITY_LOGS_ENABLED=False` and restart → `redis-cli llen obs:buf:log` stays 0 while the API is used; traces still arrive → AC-7
- [ ] `redis-cli llen obs:buf:log` stays near 0 while beat runs, and no line from `ordo.observability` or from the `flush_telemetry` task is ever in `obs_log` (`SELECT count(*) FROM obs_log WHERE logger LIKE 'ordo.observability%'` → 0) → AC-12
- [ ] `SELECT trace_id FROM tenancy_errorevent ORDER BY id DESC LIMIT 1` after a server error → equals that response's `X-Trace-ID` → AC-15

### Value sourcing checks (slices 2 and 3 rows)
- [ ] School: a job queued from school A's host stores its job part and its log lines with A's id; a beat task with no school stores null → School row (Celery task's schema)
- [ ] School: a WebSocket on school B's host stores B's id on each `ws.*` part → School row (WebSocket scope)
- [ ] Job request id, user id: the job part's request id equals the queuing response's `X-Request-ID`; its user id is the `user_id` the task was queued with; a task with no `user_id` argument (portal sync) stores null → Job segment row
- [ ] Job root name, route, method, status: the task's name, with route and method blank and status empty → Job segment row
- [ ] WS root name, route, user id: `ws.receive <Consumer>.<type>` for a message whose JSON `type` is set, route is the consumer class, user id the socket's user, request id blank → WS segment row
- [ ] Log user id: a line logged inside a school request carries the signed in user's id; one logged in a console request carries null with `platform_admin_id` in its attributes → HTTP segment, log row
- [ ] Reference code: the 8 characters on the toast and error page are the first 8 of `X-Trace-ID` → Reference code row

### Acceptance-criteria coverage (slices 2 and 3)
- AC-1: SQL, Redis, outgoing calls, school on jobs and sockets · AC-2: job shares the request's trace and request id; beat starts its own · AC-3: job keep rule, expected failures and retries · AC-6: log partitions · AC-7: logs switch · AC-12: log capture, filtering, text search · AC-13: no bound values, scrubbed messages · AC-14: reference on toast and error page · AC-15: error event to trace and logs · AC-16: WebSocket parts · AC-20: log search access · AC-22: logs under the trace · AC-23: log search and live
- Not in these slices: AC-4, AC-5 beyond slice 1, AC-8 to AC-11, AC-17 to AC-19, AC-21, AC-24 to AC-26

## Slice 4: metrics · updated 2026-10-21
_Steps derived from spec 0006 AC-8 to AC-11 and AC-21, and the value sourcing rows the slice reads. `/check verify` runs these; `/test` locks the durable ones._

### UI / manual
- [ ] Sign in to the console, open Observability › Overview (`/console/observability`) with a worker on both queues and beat running → Requests, Error rate, Latency p95, Job wait, Jobs waiting, CPU, Memory, Disk and Database size charts fill in within about 3 minutes; the latest minute shows as a gap, quiet minutes as 0 → AC-11, AC-21
- [ ] Use a school's dashboard for a few minutes, then pick that school in the Overview school picker → Traffic charts show only that school; Server charts still show the platform → AC-21
- [ ] Switch the range through 1h, 6h, 24h, 7d, 30d, 90d → each loads; 7d and longer read hourly points → AC-11, AC-21
- [ ] Slowest routes lists routes by p95 with request counts; clicking one opens Traces filtered to that route. Busiest schools links to the school's Observability tab → AC-21
- [ ] Open a school's page, Observability tab → Traffic, Jobs, Usage and Storage charts, plus "Traces for this school" and "Logs for this school" links that open filtered → AC-21
- [ ] Run a timetable generation in a school → Generation runs shows one started and one succeeded for `timetable`; an allocation_all run counts once as `allocation_all`, not once per slot → AC-9
- [ ] Sign in to a school once with a wrong password and once correctly → Sign ins shows one failed and one succeeded → AC-9
- [ ] Toggle dark mode on the Overview → charts redraw with readable lines and axes → AC-21

### Commands
- [ ] `ORDO_TESTING=1 python manage.py test tenancy.test_metrics` → all pass → AC-7, AC-8 to AC-11, AC-20, AC-21
- [ ] `redis-cli smembers obs:mx:pending` while the app is used → only minutes from the last 2 to 3 minutes remain after each flush → AC-11
- [ ] `SELECT minute FROM tenancy_metricwatermark WHERE name = 'metrics'` → about 2 minutes behind now and moving → AC-11
- [ ] After minute 5 of an hour: `SELECT count(*) FROM tenancy_metricrollup WHERE hour = date_trunc('hour', now()) - interval '1 hour'` → greater than 0 → AC-11
- [ ] In `python manage.py shell` with `DEBUG=True`: `from tenancy.observability import metrics; metrics.LOGINS.add(1, outcome="maybe", via="api")` → raises `UndeclaredMetric`; with `DEBUG=False` it is dropped and `obs.dropped{signal=metric, reason=undeclared}` counts it after the next flush → AC-10
- [ ] Set `OBSERVABILITY_TRACING_ENABLED=False` and restart the web process → `db.query.duration` and `redis.duration` points keep arriving, no new `obs_segment` rows → AC-7
- [ ] Set `OBSERVABILITY_METRICS_ENABLED=False` → no new minutes in `obs:mx:pending` and the `metrics` watermark stops moving (charts show gaps, not zeros) → AC-7, AC-11
- [ ] `python manage.py shell -c "from tenancy.observability import partitions; print(partitions.maintain())"` → `obs_metric_point` has partitions for today and the next 3 days; one older than `OBS_POINT_KEEP_DAYS` (7) is dropped → AC-6, AC-11

### Value sourcing checks (slice 4 rows)
- [ ] School: a request on school A's host records `http.server.requests` with A's id; a console request records null; a job's `celery.task.duration` carries the school it ran in, even though its schema is switched back before it ends → School row
- [ ] Host metrics: on `worker-observability`, CPU and memory match `top` roughly; disk is reported for each path in `OBS_DISK_PATHS`, and an unreadable path is skipped with a warning → Host metrics row
- [ ] Postgres sizes: `db.database.bytes` equals `SELECT pg_database_size(current_database())`; a school's `db.schema.bytes` equals the sum of `pg_total_relation_size` over its schema's tables → Postgres sizes row
- [ ] Media bytes: equals `du -sb MEDIA_ROOT/<schema_name>` for that school → Media bytes row
- [ ] Daily active users: three users of one school use the API on day D (UTC) → after 00:10 UTC on D+1, the school's Daily active users shows 3 at 23:59 of D; a console admin is never counted → Daily active users row
- [ ] Queue depth, wait: with the worker stopped and jobs queued, Jobs waiting rises to the `LLEN` of the queue; after the worker starts, Job wait shows the time they sat queued → Queue depth, wait row
- [ ] Portal sync records: an applied sync with 2 created and 1 updated students adds 2 `created` and 1 `updated`; a preview adds a run with `preview=yes` and no records → Portal sync records row
- [ ] Upload, export bytes: uploading a 10 KB CSV adds 10 KB under its kind; a 200 KB export adds 200 KB → Upload, export bytes row
- [ ] Error rate: with 1 of 4 requests ending 5xx in a minute, Error rate reads 25% for that minute; a minute with no requests is a gap → Error rate row
- [ ] Time ranges: the console sends ISO UTC and shows times in the browser's zone → Time ranges row

### Acceptance-criteria coverage (slice 4)
- AC-7: tracing off keeps DB and Redis metrics, metrics switch · AC-8: built in metrics and samplers · AC-9: business metrics and daily actives · AC-10: registry refusal · AC-11: minute flush, watermark, zero vs missing, gauges, rollups, percentiles · AC-20: panel access · AC-21: overview and school tab
- Not in this slice: drop shading on the charts (AC-4, task 23), the metric explorer and dashboards (AC-24), alerts (AC-17 to AC-19), browser vitals (AC-26), purge (AC-25)

## Slice 5: explorer, dashboards and alerts · added 2026-10-21

### Setup
- Run Daphne, `python manage.py celery all` and beat as in slice 1, so the flush runs and `evaluate_alert_rules` runs every 60 seconds on the `observability` queue.
- Sign in to the console once as an Owner and once as a Support admin. Use a mail backend you can read (the console backend in local development).

### UI / manual
- [ ] Open `/console/observability/metrics` → pick `http.server.duration`, aggregation p95, group by school, range 24h → a chart with one line per school, named by school, and a legend table with latest, average and highest → AC-24
- [ ] Pick `host.cpu.percent` → the school picker is replaced by "The whole platform" and the aggregations offered are last, max, average → AC-24
- [ ] Set a label filter (method GET), reload the page → the same chart comes back from the address → AC-24
- [ ] As Support, choose "Save to dashboard", new dashboard "Traffic" → lands on the dashboard; the header says "Created by <Support admin>" → AC-24
- [ ] As the Owner, save a second chart with a school picked to "Traffic" → that chart shows the school's badge and ignores the dashboard's school picker; the first one follows it → AC-24
- [ ] As the Owner, Edit → rename, move a chart up, remove one, Save → the header says "last edited by <Owner>" → AC-24
- [ ] As Support, the dashboard has no Delete button; as the Owner, Delete asks to confirm, then the list no longer shows it, and `/console/audit` shows `observability.dashboard.delete` → AC-20
- [ ] As the Owner, open `/console/observability/alerts` → New rule: p95 of `http.server.duration` above 2000 ms for 10 minutes, each school → the preview draws the last 6 hours with a threshold line and says whether it would have fired → AC-17
- [ ] In the rule editor, pick `host.cpu.percent` → "Each school separately" is not offered; force it through the API and get 400 "This metric has no per school values." → AC-17
- [ ] As Support, the alerts page shows rules and incidents, with no New rule, Edit, Delete or on/off switch → AC-20
- [ ] Make one school slow (for example a debug view that sleeps 3 seconds, hit it every few seconds for 12 minutes) → within about 2 minutes after the 10th slow minute one "Alert: <rule> for <school>" email arrives; the rule shows "1 firing" with the school named; other schools stay OK; no second email while it stays slow → AC-18
- [ ] Stop the slow traffic → after 5 clear checks (about 5 minutes) one "Resolved: <rule> for <school>" email arrives and the incident shows "Resolved <time>" → AC-18
- [ ] While an incident is open, stop the observability worker for 10 minutes → the rule shows "no data" for that school, no email is sent, the incident stays open; after about 5 minutes without a flush one "Telemetry flush has stopped" email arrives, and only one within the hour → AC-19
- [ ] Edit an open rule's threshold → its incident closes with no email and its states reset; changing only the name keeps the incident open → AC-17, child 0004 *Rule edits*
- [ ] `/console/audit` lists `observability.rule.create`, `observability.rule.update` (with the changed fields) and `observability.rule.delete` → AC-20

### Commands
- [ ] `ORDO_TESTING=1 python manage.py test tenancy.test_alert_rules` → all pass (13 tests: evaluation, flush stalled, rule API, preview, incidents, explorer, dashboards) → AC-17 to AC-20, AC-24
- [ ] As a Support token: `POST /api/platform/observability/alert-rules/` → 403; `DELETE /api/platform/observability/dashboards/<id>/` → 403 → AC-20
- [ ] `resolve("/api/platform/observability/alert-rules/", urlconf="core.urls")` raises `Resolver404` (not routed on school hosts) → AC-20
- [ ] `POST /api/platform/observability/metrics/query/` with `aggregation: "p95"` on a counter, an undeclared label filter, or a 91 day range → 400 → AC-24
- [ ] `cd frontend && npx tsc -b` → no errors

### Value sourcing checks (slice 5 rows)
- [ ] Alert email recipients: with `PLATFORM_ALERT_EMAILS` set, alert and resolved emails go only there; unset, to every active Owner with a password → Alert email row
- [ ] Error rate on a dashboard comes from the same 5xx ratio as the overview (save the overview's numbers as a chart and compare) → Error rate row
- [ ] Time ranges: the explorer and dashboards send ISO UTC; incident times show in the browser's zone (change the OS zone and reload) → Time ranges row
- [ ] Zero vs missing in alerts: a school with no requests reads 0 for a `sum` rule (a "requests below 1" rule fires for it) but a p95 rule never fires on it; minutes past the flush watermark make the rule "no data" → AC-11 and AC-19

### Acceptance-criteria coverage (slice 5)
- AC-17: rule editor, validation, scope rules, preview · AC-18: evaluation, one email to open and one to resolve, 5 clear checks · AC-19: no data on gaps, flush stalled email · AC-20: Owner only rule writes and dashboard delete, audit entries, school hosts get nothing · AC-24: explorer, shared dashboards with created and edited by
- Not in this slice: browser vitals and traceparent (AC-26), purge (AC-25), drop shading (AC-4), production services (AC-5, AC-8)
