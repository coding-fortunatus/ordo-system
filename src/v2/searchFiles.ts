import { LEGAL_LINKS } from "./content/site";
import { SEARCH } from "./content/search";
import { loadLegalPage } from "./content/legal";
import { publicAddress } from "./pageHead";

/*
 * The two files search engines ask for. They only count at the top of the
 * site, so they do nothing until the switch-over.
 */

/** Every page, and each legal page once it is signed off. */
export async function sitemap(): Promise<string> {
  const paths: string[] = Object.keys(SEARCH);
  for (const { path } of LEGAL_LINKS) {
    const page = await loadLegalPage(path.replace("/legal/", ""));
    if (page?.status === "Approved") paths.push(path);
  }
  const rows = paths.map((path) => `  <url><loc>${publicAddress(path)}</loc></url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${rows.join("\n")}
</urlset>
`;
}

export const ROBOTS = `User-agent: *
Allow: /

Sitemap: ${publicAddress("/sitemap.xml")}
`;
