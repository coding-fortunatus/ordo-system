# Ordo marketing site (TanStack Start on Node via Nitro).
# Runtime env: API_URL (Django as this server reaches it). See
# src/lib/site-api.ts.

# Build from the repo root: docker build -f website/Dockerfile .
#
# pnpm 11 needs Node >= 22.13; corepack installs the version pinned in the root
# package.json's "packageManager".
FROM node:22-slim AS build
WORKDIR /repo
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY frontend/package.json frontend/
COPY website/package.json website/
RUN pnpm install --frozen-lockfile --filter website
COPY website website
RUN pnpm --filter website run build

FROM node:22-slim AS runtime
WORKDIR /site
ENV NODE_ENV=production
# Nitro's node-server output is self-contained — no node_modules needed.
COPY --from=build /repo/website/.output ./.output
ENV PORT=3000
EXPOSE 3000
CMD ["node", ".output/server/index.mjs"]
