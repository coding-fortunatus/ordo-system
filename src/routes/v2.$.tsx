import { createFileRoute, redirect } from "@tanstack/react-router";

/** The redesign was previewed under /v2. Links shared then still work. */
export const Route = createFileRoute("/v2/$")({
  beforeLoad: ({ params, location }) => {
    // One leading slash only, so the address can never point at another site.
    const path = `/${(params._splat ?? "").replace(/^[/\\]+/, "")}`;
    throw redirect({ href: `${path}${location.searchStr}`, statusCode: 308 });
  },
});
