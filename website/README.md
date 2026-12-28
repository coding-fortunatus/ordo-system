# Ordo site

The Ordo marketing site: `/`, `/why`, `/features`,
`/features/:slug`, `/pricing`, `/demo` and `/legal/:slug`. TanStack Start on Node (Nitro), server-rendered so pages
arrive complete and crawlable.

Routes are in `src/routes/_site.*`, the pages themselves in `src/v2/`. Old `/v2`
addresses redirect to the same page without the prefix.

It's one of three services in this repo:

| Service   | Folder      | Example host     |
| --------- | ----------- | ---------------- |
| Site      | `website/`  | your site domain |
| Dashboard | `frontend/` | `ordo.app`       |
| API       | `api/`      | `api.ordo.app`   |

The site only talks to Django from the server, to pass on demo requests
(`/api/public/demo-requests/`). The browser never calls the API, so the site doesn't need a CORS entry.

## Environment

| Var       | Required | What |
| --------- | -------- | ---- |
| `API_URL` | no       | Django as this server reaches it (can be an internal address). Default `http://api.localhost:8000` (Django picks the public schema by host). The demo form needs it |
| `PORT`    | no       | Default `3000` in the Docker image |

## Development

```sh
pnpm install    # once, for the whole repo
pnpm dev        # http://localhost:3001 — reads .env.development
```

Run the dashboard on `:3000` and Django on `:8000` alongside it.

## Production

```sh
# From the repo root
docker build -f website/Dockerfile -t ordo-website .
docker run -p 3000:3000 -e API_URL=http://api.internal:8000 ordo-website
```

The live site deploys on Vercel. The image above is for running it elsewhere;
CI builds the site but doesn't publish an image.

## Shared design

The site follows the Ordo design system (`design-system/`): Outfit, Signal green, square uppercase controls and
underlined fields. Its own version of those styles is in `src/v2/styles/`.
`public/favicon.svg` is a copy of the dashboard's; change both together.

## Demo requests

`/demo` (`?kind=setup` or `?kind=question` to preselect) posts to Django's
`/api/public/demo-requests/` from this server, forwarding the visitor's IP.
Requests show up in the console under **Requests**, and the platform Owners
get an email for each one.

## Pricing

`/pricing` shows the plans in `src/lib/static-plans.ts`. What each plan includes
is in `src/v2/content/plans.ts`. It does not read the console's plans.
