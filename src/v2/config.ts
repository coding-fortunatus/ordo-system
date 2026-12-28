/** Where the new site is served. Becomes "" at the switch-over. */
export const BASE = "/v2";

/** Turns a site path such as "/pricing" into its served address. */
export function sitePath(path: string): string {
  return `${BASE}${path === "/" ? "" : path}` || "/";
}

/**
 * The public address of the site, such as "https://example.com", with no
 * slash at the end. Shared links need it to show their picture. It is empty
 * until the owner confirms the domain.
 */
export const SITE_URL = "";
