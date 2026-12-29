# Dashboard (TanStack Start on Node via Nitro), behind Traefik for every
# <slug>.<base> and console.<base> (deploy/traefik/dynamic.yml). Runtime env:
# API_URL (Django as this server reaches it), PLATFORM_BASE_DOMAIN, and
# optionally SITE_URL (the marketing site) and PUBLIC_API_URL (default: the
# request's own origin). See src/lib/origins.server.ts.

# Build from the repo root: docker build -f apps/frontend/Dockerfile .
#
# pnpm 11 needs Node >= 22.13; corepack installs the version pinned in the root
# package.json's "packageManager".
FROM node:22-slim AS build
WORKDIR /repo
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
COPY apps/frontend/package.json apps/frontend/
COPY apps/website/package.json apps/website/
COPY packages/typescript-config/package.json packages/typescript-config/
COPY packages/ui/package.json packages/ui/
# "frontend..." is the dashboard and the packages it uses.
RUN pnpm install --frozen-lockfile --filter frontend...
COPY packages packages
COPY apps/frontend apps/frontend
# The release id, stamped on browser error reports (spec 0004). Read at
# build time, so it must be a build argument.
ARG VITE_RELEASE=dev
ENV VITE_RELEASE=${VITE_RELEASE}
RUN pnpm --filter frontend run build

FROM node:22-slim AS runtime
WORKDIR /frontend
ENV NODE_ENV=production
# Nitro's node-server output is self-contained — no node_modules needed.
COPY --from=build /repo/apps/frontend/.output ./.output
ENV PORT=3000
EXPOSE 3000
CMD ["node", ".output/server/index.mjs"]
