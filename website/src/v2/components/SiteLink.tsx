import type { ComponentPropsWithRef } from "react";
import { Link } from "@tanstack/react-router";
import type { DemoKind } from "@/lib/site-api";
import { sitePath } from "../config";

export interface SiteLinkProps extends Omit<ComponentPropsWithRef<"a">, "href"> {
  /** Site path without the base, such as "/pricing". */
  path: string;
  /** Which choice the demo page opens on. */
  kind?: DemoKind;
}

/** A link to a page of the new site, wherever it is served. */
export function SiteLink({ path, kind, ...props }: SiteLinkProps) {
  // The address depends on BASE, so it can't be checked against the route
  // tree; a plain string keeps the router's types out of the way.
  const to: string = sitePath(path);
  return <Link to={to} search={(kind ? { kind } : {}) as never} activeOptions={{ includeSearch: false }} {...props} />;
}
