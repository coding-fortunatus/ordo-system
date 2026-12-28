/** Where the site is served: "" is the top of the domain. */
export const BASE: string = "";

/** Turns a site path such as "/pricing" into its served address. */
export function sitePath(path: string): string {
  return `${BASE}${path === "/" ? "" : path}` || "/";
}

/**
 * The public address of the site, with no slash at the end. Shared links need
 * it to show their picture.
 */
export const SITE_URL = "https://ordoems.com";
