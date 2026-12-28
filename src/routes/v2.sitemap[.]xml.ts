import { createFileRoute } from "@tanstack/react-router";
import { sitemap } from "@/v2/searchFiles";

/** Moves to /sitemap.xml at the switch-over. */
export const Route = createFileRoute("/v2/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => new Response(await sitemap(), { headers: { "Content-Type": "application/xml; charset=utf-8" } }),
    },
  },
});
