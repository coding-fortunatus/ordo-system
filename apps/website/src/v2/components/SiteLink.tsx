import type { ComponentPropsWithRef } from "react";
import type { DemoKind } from "@/lib/demo-request";
import { sitePath } from "../config";

export interface SiteLinkProps extends Omit<ComponentPropsWithRef<"a">, "href"> {
  /** Site path without the base, such as "/pricing". */
  path: string;
  /** Which choice the demo page opens on. */
  kind?: DemoKind;
}

/** A link to a page of the site, wherever it is served. */
export function SiteLink({ path, kind, ...props }: SiteLinkProps) {
  return <a href={sitePath(path) + (kind ? `?kind=${kind}` : "")} {...props} />;
}
