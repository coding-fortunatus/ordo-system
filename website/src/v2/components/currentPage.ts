import { sitePath } from "../config";

/** aria-current for a link to `path`: "page" on that page and on any page under it. */
export function currentPage(here: string, path: string): "page" | undefined {
  const to = sitePath(path);
  return here === to || (path !== "/" && here.startsWith(`${to}/`)) ? "page" : undefined;
}
