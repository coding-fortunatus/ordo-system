/** Where the site is served: "" is the top of the domain. */
export const BASE: string = "";

/** Turns a site path such as "/pricing" into its served address. */
export function sitePath(path: string): string {
  return `${BASE}${path === "/" ? "" : path}` || "/";
}

/**
 * The public address of the site, with no slash at the end. Shared links need
 * it to show their picture. Read while building: set SITE_URL to build the site
 * for another address, such as a test server.
 */
export const SITE_URL = (globalThis.process?.env.SITE_URL || "https://ordoems.com").replace(/\/+$/, "");
