# 0006.4 Alert rules: thresholds on any metric, per school

## Summary

Owners write rules such as "p95 of `http.server.duration` over 2000 ms for 10 minutes, for each school". A task checks every rule each minute. When a rule holds for its whole window, an incident opens and one email goes out. When it stays clear for 5 checks in a row, a resolved email follows. Missing data never fires or resolves anything. Covers **AC-17** to **AC-19**.

## Design

**Rule fields**: see `AlertRule` in the umbrella data model.

**Validation** (400 on failure):
- `metric_name` must be in the registry. Filter keys must be declared labels, and filter values must be allowed values.
- `for_minutes` must be 1 to 120.
- Aggregation by metric type:

| Metric type | Allowed aggregations |
|---|---|
| counter | `rate`, `sum` |
| histogram | `rate`, `sum`, `avg`, `p95`, `max` |
| gauge | `last`, `max`, `avg` |

- Scope by metric scope:

| Metric scope | `per_school` rule | `platform` rule |
|---|---|---|
| `school` | allowed: evaluated for each live school | allowed: counters and histograms summed over schools; gauges summed over each school's last value |
| `platform` | refused ("this metric has no per school values") | allowed |

**Evaluation** (`evaluate_alert_rules`, beat every 60 seconds, queue `observability`, under a Redis lock):
1. Let M be the newest minute at least 2 minutes old (the same lag as the metric flush).
2. For each enabled rule, call `metric_series()` over the `for_minutes` closed minutes ending at M, with step 1 minute. Group by school for `per_school` (live schools only), or use the platform scope.
3. For each target (a school, or the platform), using the zero and missing rules of child 0002:
   - **no data**: any minute in the window is missing. Set `AlertState.state = no_data`. Do not touch an open incident or the clear streak.
   - **holds**: every minute in the window breaks the threshold.
   - **clear**: minute M does not break the threshold.
   - Otherwise (M breaks the threshold but not the whole window): neither holds nor clear. Reset `clear_streak` to 0.
4. Write `AlertState` for every evaluated target: `state`, `last_value` (the value at M), `evaluated_at`.

**Incident state machine** per (rule, target):
- **No open incident and holds**: create `AlertIncident` with `peak_value` and `last_value`. Email "Alert: <rule> for <school or Platform>" with the value, threshold, window and a console link. Set `notified_at` and `AlertState.state = firing`.
- **Open incident and holds**: update `last_value` and `peak_value`. Reset `clear_streak` to 0. No email.
- **Open incident and clear**: add 1 to `clear_streak`. At 5, set `resolved_at`, email "Resolved: ...", set `resolved_notified_at`, `state = ok`, and reset `clear_streak` to 0.
- **No open incident and clear**: `state = ok`.

**Rule edits**:
- Changing `metric_name`, `aggregation`, `filters`, `comparison`, `threshold`, `for_minutes` or `scope`, disabling the rule or deleting it resolves its open incidents silently: `resolved_at` is set and no email is sent. It also deletes the rule's `AlertState` rows (state is rebuilt on the next evaluation).
- Changing only `name` changes nothing else.

The partial unique index on open incidents stops duplicates if two evaluations ever overlap.

**Emails** go through `tenancy.alerts.send()`, with recipients from `tenancy.alerts.recipients()`.

**Built in flush stalled alert**: each evaluation checks `obs:flush:last_ok`. If it is older than 5 minutes, one email goes out ("Telemetry flush has stopped"), with a 1 hour cooldown key in the style of spec 0004's `_may_email`. If the telemetry Redis itself is unreachable, the same email is sent, keyed on the failure.

**Endpoints** (console host):

| Endpoint | Method | Auth | Notes |
|---|---|---|---|
| `/api/platform/observability/alert-rules/` | GET | staff | rules with `AlertState` per target (ok, firing, no data) |
| `/api/platform/observability/alert-rules/` | POST | owner | 400 on validation errors; audit `observability.rule.create` |
| `/api/platform/observability/alert-rules/<id>/` | GET | staff | rule, states and last 50 incidents |
| `/api/platform/observability/alert-rules/<id>/` | PATCH, DELETE | owner | 404 unknown; audit `observability.rule.update` (changed fields) or `observability.rule.delete` |
| `/api/platform/observability/alert-rules/preview/` | POST | owner | the rule body; returns the last 6 hours of the aggregated series and the minutes it would have fired, without saving |
| `/api/platform/observability/incidents/` | GET | staff | open first, then recent; filter by school and rule; cursor paging |

## Build tasks

Umbrella build plan task 20.

## Rationale (short)

Requiring every minute in the window to break the threshold, and treating gaps as "no data", avoids the two classic alert failures: firing on one spike, and false resolves during an outage. Clearing on the latest minute, held for 5 evaluations, resolves quickly once things recover without flapping. Per school evaluation stops one struggling school hiding inside a platform average. Keeping state in a table rather than Redis means a Redis restart cannot send duplicate emails.
