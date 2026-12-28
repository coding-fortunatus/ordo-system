/** Where the new site is served. Becomes "" at the switch-over. */
export const BASE = "/v2";

/** Turns a site path such as "/pricing" into its served address. */
export function sitePath(path: string): string {
  return `${BASE}${path === "/" ? "" : path}` || "/";
}
