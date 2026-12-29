# The marketing site as a Node server, for a VPS (deploy/compose.website.yml).
# Production uses Vercel instead and doesn't need this file.
#
# Build from the repo root: docker build -f apps/website/Dockerfile .
# Runtime env: API_URL (Django as this server reaches it, for the demo form).
FROM node:22-slim AS build
WORKDIR /repo
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
COPY apps/frontend/package.json apps/frontend/
COPY apps/website/package.json apps/website/
COPY packages/typescript-config/package.json packages/typescript-config/
COPY packages/ui/package.json packages/ui/
RUN pnpm install --frozen-lockfile --filter website...
COPY packages packages
COPY apps/website apps/website
# The site's public address, written into its pages.
ARG SITE_URL
ENV SITE_URL=${SITE_URL} SITE_SERVER=node
RUN pnpm --filter website run build

# The server needs its node_modules, so the whole workspace comes along.
FROM node:22-slim AS runtime
WORKDIR /repo/apps/website
ENV NODE_ENV=production HOST=0.0.0.0 PORT=4321
COPY --from=build /repo /repo
USER node
EXPOSE 4321
CMD ["node", "dist/server/entry.mjs"]
