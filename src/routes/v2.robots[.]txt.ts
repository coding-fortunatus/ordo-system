import { createFileRoute } from "@tanstack/react-router";
import { ROBOTS } from "@/v2/searchFiles";

/** Moves to /robots.txt at the switch-over. */
export const Route = createFileRoute("/v2/robots.txt")({
  server: {
    handlers: {
      GET: () => new Response(ROBOTS, { headers: { "Content-Type": "text/plain; charset=utf-8" } }),
    },
  },
});
