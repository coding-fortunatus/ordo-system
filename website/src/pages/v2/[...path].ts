import type { APIRoute } from "astro";

export const prerender = false;

/** The redesign was previewed under /v2. Links shared then still work. */
export const ALL: APIRoute = ({ params, url }) => {
  // One leading slash only, so the address can never point at another site.
  const path = `/${(params.path ?? "").replace(/^[/\\]+/, "")}`;
  return new Response(null, { status: 308, headers: { Location: `${encodeURI(path)}${url.search}` } });
};
