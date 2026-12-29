# Ordo site

The Ordo marketing site: `/`, `/why`, `/features`, `/features/:slug`,
`/pricing`, `/demo` and `/legal/:slug`. Built with Astro and deployed on Vercel.
Every page is built ahead of time, so it arrives complete and crawlable.

| Where | What |
| ----- | ---- |
| `src/pages/` | One file per address |
| `src/v2/` | The parts the pages are made of, with their words (`content/`) and styles (`styles/`) |
| `src/pages/api/demo-request.ts` | Passes on the demo form. Runs on the server |
| `src/pages/v2/` | Sends old `/v2` addresses to the same page without the prefix. Runs on the server |

`.astro` files are plain HTML by the time they reach a visitor. A `.tsx` file is
either a part that needs React in the browser (the plan picker, the demo form,
the role tabs, the seating rule and the numbered hall, each placed with a
`client:` instruction) or a small piece those parts share with the pages.
Everything else that moves is a small `<script>` in the component it belongs to,
or in `src/v2/motion/`.

It's one of three services in this repo:

| Service   | Folder           | Example host     |
| --------- | ---------------- | ---------------- |
| Site      | `apps/website/`  | your site domain |
| Dashboard | `apps/frontend/` | `ordo.app`       |
| API       | `apps/api/`      | `api.ordo.app`   |

The site only talks to Django from the server, to pass on demo requests
(`/api/public/demo-requests/`). The browser never calls the API, so the site doesn't need a CORS entry.

## Environment

| Var       | Required | What |
| --------- | -------- | ---- |
| `API_URL` | no       | Django as this server reaches it (can be an internal address). Default `http://api.localhost:8000` (Django picks the public schema by host). The demo form needs it |

Set it in the Vercel project too.

## Development

```sh
pnpm install    # once, for the whole repo
pnpm dev        # http://localhost:3001 — reads .env.development
```

Run the dashboard on `:3000` and Django on `:8000` alongside it.

```sh
pnpm build      # checks types, then writes .vercel/output
```

Needs Node 22.23 or newer.

## Production

Vercel builds the site from this repo with `apps/website` as the project's root
directory and Astro as its framework.

It can also run as a Node server, such as on a test VPS: `apps/website/Dockerfile`
builds it with `SITE_SERVER=node`, and `deploy/compose.website.yml` serves it at
`www.<base>`. `SITE_URL` sets the public address written into the pages while building.

## Shared design

The site follows the Ordo design system (`design-system/`): Outfit, Signal green, square uppercase controls and
underlined fields. Its own version of those styles is in `src/v2/styles/`.
`public/favicon.svg` is a copy of the dashboard's; change both together.

## Demo requests

`/demo` (`?kind=setup` or `?kind=question` to preselect) goes to
`/api/demo-request` on this site, which posts it to Django's
`/api/public/demo-requests/`, forwarding the visitor's IP.
Requests show up in the console under **Requests**, and the platform Owners
get an email for each one.

## Pricing

`/pricing` shows the plans in `src/lib/static-plans.ts`. What each plan includes
is in `src/v2/content/plans.ts`. It does not read the console's plans.

## Legal pages

Write them in `src/v2/content/legal/*.md`. Anything in square brackets is an
open item and shows up marked; the build stops if their number doesn't match
`open_items` at the top of the file. A page stays out of search results until
its `status` is `approved`.
