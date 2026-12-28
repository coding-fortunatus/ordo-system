import { createFileRoute } from "@tanstack/react-router";
import { ROBOTS } from "@/v2/searchFiles";

export const Route = createFileRoute("/robots.txt")({
  server: {
    handlers: {
      GET: () => new Response(ROBOTS, { headers: { "Content-Type": "text/plain; charset=utf-8" } }),
    },
  },
});
