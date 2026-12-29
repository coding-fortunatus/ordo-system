# Ordo

**Examination operations, ordered from planning to paperwork.**

Ordo is an examination-management platform for educational institutions. It brings academic data preparation, examination timetabling, venue distribution, candidate seating, operational monitoring, and examination documents into one coordinated workflow.

## What Ordo covers

- Academic structures, courses, classes, students, venues, and examination sessions
- Examination timetable generation and review
- Candidate distribution across halls
- Individual seat allocation and adjustment
- Progress monitoring for long-running planning work
- Operational exports, including schedules, seating plans, attendance materials, and related documents
- Role-based workflows for central administrators, department teams, faculty officers, and examination coordinators

## Who it is for

Ordo is designed for institutions that coordinate examinations across multiple departments, courses, venues, and administrative teams. It supports both institution-wide planning and delegated preparation by authorized staff.

## Product status

The documentation reflects the behavior and configuration found in the current repository. Capabilities are identified as verified, partially implemented, planned, inferred, referenced only, or unknown where appropriate. See the product intelligence summary and technical specification before making production, security, or commercial commitments.

## Repository guide

| Path | Purpose |
| --- | --- |
| `apps/frontend/` | Dashboard web application (apex domain). |
| `apps/website/` | Marketing site, deployed on Vercel. See `apps/website/README.md`. |
| `apps/api/` | Django API: `ems/` (examination management), `tenancy/` (schools, console, observability) and `core/` (configuration). `apps/api/scripts/` holds the benchmarks and load tests. |
| `packages/ui/` | `@ordo/ui`: the shared React components, theme and logo. The dashboard uses it. |
| `packages/typescript-config/` | `@ordo/typescript-config`: the TypeScript settings every web app and package starts from. |
| `deploy/` | Production on the VPS. Start with `deploy/README.md`. |
| `design-system/` | Ordo's visual language, taken from the dashboard. |
| `docs/` | `docs/guides/` explains features, `docs/specs/` holds the build specs and `docs/scope/` what is planned. |
| `apps/api/.env.example` | Local development settings. Copy to `apps/api/.env`. Production uses `deploy/.env.prod.example`. |

## Local development

Use Python 3.11, the version used by CI and the runtime image. Copy
`apps/api/.env.example` to `apps/api/.env` and configure your local PostgreSQL and Redis connections.
Then install the dependencies and initialize the platform:

```sh
cd apps/api
python3.11 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python manage.py migrate_platform
python manage.py create_platform_admin --email you@example.com --name "Your Name"
```

`migrate_platform` applies shared and school migrations and registers
`console.localhost` and `api.localhost` against the public schema. Running
`migrate_schemas` alone creates the public tenant but does not register these
domains. If console login returns `School not found.` on an existing database,
run `python manage.py ensure_public_domains`. Run it again after changing
`PLATFORM_BASE_DOMAIN` or `PLATFORM_CONSOLE_SUBDOMAIN`, keeping frontend and
backend host settings consistent.

Run `pnpm install` once at the repo root. [Turborepo](https://turborepo.com) runs
the three apps from there:

```sh
pnpm dev         # Django, Celery, the dashboard and the website
pnpm build       # the dashboard and the website
pnpm typecheck
pnpm test        # Django (needs Postgres) and the dashboard
```

Add `--filter` for one app, such as `pnpm dev --filter website` or
`pnpm test --filter frontend`. Builds, type checks and dashboard tests that have
nothing new to check are answered from a cache in `.turbo/`. The Django commands
use the environment in `apps/api/.venv`.

Shared code goes in `packages/`. Import it by name, such as
`import { Button } from "@ordo/ui/components/button"`; the apps build it from
source, so it has no build step of its own. To add a shadcn component, run
`pnpm dlx shadcn@latest add <name>` in `apps/frontend/` and it lands in
`packages/ui/`. Versions used in more than one place are set once, under
`catalog` in `pnpm-workspace.yaml`.

Open `http://console.localhost:3000` for platform administration
and `http://localhost:3001` for the website. Platform admins
are separate from school user accounts.

The local Celery command uses `solo` on macOS and Windows because Celery 5.3's
default process pool can fail under `spawn` with
`ValueError: not enough values to unpack (expected 3, got 0)` before task code
runs. Solo processes one task at a time, ignores `--concurrency`, and does not
provide prefork task time limits. Linux keeps `prefork`. You can override the
pool with `python manage.py celery all --pool threads -c 4`. When invoking
Celery directly on macOS or Windows, use
`celery -A core worker -l info --pool solo -Q celery,observability` and run beat
separately.

