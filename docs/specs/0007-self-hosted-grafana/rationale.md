# 0007. Rationale: self hosted Grafana

## Context

Spec 0006 built metrics, logs and traces inside Ordo: a telemetry Redis, a flush worker, daily partitioned Postgres tables, a query layer, alert rules and a set of console pages. The backend module is about 6,400 lines and the console pages about 4,500 more. A small team maintains all of it, next to the product.

Nothing recorded so far has to be kept. Telemetry can contain staff or student details, so where it is stored matters. Ordo runs on one VPS. The spec 0004 parts (error groups, per school health, their emails) are product features with their own workflow, and they work.

## Options considered

### Option 1: Self hosted Grafana stack on the same VPS

**Pros**:
- Mature search, charts and alerts, with little code of our own.
- Data stays on our server. No new processor and no monthly bill.
- Capture is already OpenTelemetry for traces, so the change is mostly at the export step.

**Cons**:
- Five containers to run, up to 2 GB of memory.
- Goes down with the VPS.

### Option 2: The same stack on a separate VPS

**Pros**:
- Still answers while Ordo is down, and cannot take memory from it.

**Cons**:
- A second server to pay for and secure, and a private link between the two.

### Option 3: Grafana Cloud

**Pros**:
- Nothing to run. Works while the VPS is down.

**Cons**:
- Telemetry leaves our server, so a new sub processor. Quotas on series and volume.

### Option 4: Keep spec 0006

**Pros**:
- Already built. School pages inside the console. A purge deletes telemetry at once.

**Cons**:
- We own a monitoring product. Its load sits on the product database.

## Rationale

The engineer ruled out Grafana Cloud and chose the same VPS over a second one. Spec 0006 rejected this option because it wanted a custom view inside the console and feared the weight on one VPS. The first reason no longer holds: links into Grafana are enough. The second is handled with single container modes, memory limits and short retention. If memory becomes a problem, Option 2 is a change of address.

Smaller choices, with the runner up:
- **Prometheus, not Mimir**: Mimir is made for many servers; one Prometheus is lighter and simpler (runner up: Mimir).
- **Alloy in front of the stores**: one address for the app, batching and retries, and it replaces our host samplers (runner up: the app sends to each store directly).
- **Scrub in the app, not in Alloy**: personal data should not leave the process, and those rules are already tested (runner up: Alloy processors).
- **Keep our own trace sampling**: it already keeps every error and slow request (runner up: tail sampling in Alloy, which holds all spans in memory).
- **Keep the metric registry as a front**: call sites and label checks stay (runner up: use OpenTelemetry metrics directly).
- **Grafana's own accounts**: few people need them (runner up: single sign on through Ordo, which would have to become a login provider).
- **Same retention as 0006**: short, which also limits how long a purged school's data stays.
