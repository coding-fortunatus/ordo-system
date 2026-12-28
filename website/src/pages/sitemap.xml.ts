import type { APIRoute } from "astro";
import { legalPages } from "@/v2/content/legal";
import { SEARCH } from "@/v2/content/search";
import { publicAddress } from "@/v2/pageHead";

/** Every page, and each legal page once it is signed off. */
export const GET: APIRoute = async () => {
  const signedOff = (await legalPages()).filter((page) => page.approved);
  const paths = [...Object.keys(SEARCH), ...signedOff.map((page) => `/legal/${page.slug}`)];
  const rows = paths.map((path) => `  <url><loc>${publicAddress(path)}</loc></url>`);
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${rows.join("\n")}
</urlset>
`);
};
