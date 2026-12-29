import { SiteLink, type SiteLinkProps } from "./SiteLink";
import { cx } from "./cx";

/** Weight 600 with a line that redraws from left to right on hover. */
export function TextLink({ className, ...props }: SiteLinkProps) {
  return <SiteLink {...props} className={cx("v2-textlink", className)} />;
}
