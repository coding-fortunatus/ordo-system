import type { APIRoute } from "astro";
import { publicAddress } from "@/v2/pageHead";

export const GET: APIRoute = () =>
  new Response(`User-agent: *
Allow: /

Sitemap: ${publicAddress("/sitemap.xml")}
`);
