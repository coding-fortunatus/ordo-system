import react from "@astrojs/react";
import { satteri } from "@astrojs/markdown-satteri";
import node from "@astrojs/node";
import vercel from "@astrojs/vercel";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, envField } from "astro/config";
import { legalMarkdown } from "./src/v2/content/legal/markdown";
import { SITE_URL } from "./src/v2/config";

// Every page is built ahead of time. Only the files in src/pages that say
// `prerender = false` run on Vercel when they are asked for. With SITE_SERVER=node
// the build is a Node server instead, for a VPS (apps/website/Dockerfile).
// Dev: http://localhost:3001 (the dashboard runs on :3000).
const onNode = process.env.SITE_SERVER === "node";

export default defineConfig({
  site: SITE_URL,
  adapter: onNode ? node({ mode: "standalone" }) : vercel(),
  // Behind Traefik: believe the visitor's address it passes on, for this site's host only.
  security: onNode ? { allowedDomains: [{ hostname: new URL(SITE_URL).hostname }] } : {},
  integrations: [react()],
  trailingSlash: "never",
  prefetch: { prefetchAll: true },
  server: { port: 3001 },
  env: {
    schema: {
      // Django as this server reaches it, possibly an internal address.
      API_URL: envField.string({ context: "server", access: "secret", default: "http://api.localhost:8000" }),
    },
  },
  markdown: {
    // The legal pages must show their words exactly as written, so straight
    // quotes stay straight.
    processor: satteri({ features: { smartPunctuation: false }, hastPlugins: [legalMarkdown] }),
  },
  vite: { plugins: [tailwindcss()] },
});
