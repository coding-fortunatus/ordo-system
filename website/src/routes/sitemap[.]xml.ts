import { createFileRoute } from "@tanstack/react-router";
import { sitemap } from "@/v2/searchFiles";

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => new Response(await sitemap(), { headers: { "Content-Type": "application/xml; charset=utf-8" } }),
    },
  },
});
