import react from "@astrojs/react";
import { satteri } from "@astrojs/markdown-satteri";
import vercel from "@astrojs/vercel";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, envField } from "astro/config";
import { legalMarkdown } from "./src/v2/content/legal/markdown";
import { SITE_URL } from "./src/v2/config";

// Every page is built ahead of time. Only the files in src/pages that say
// `prerender = false` run on Vercel when they are asked for.
// Dev: http://localhost:3001 (the dashboard runs on :3000).
export default defineConfig({
  site: SITE_URL,
  adapter: vercel(),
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
