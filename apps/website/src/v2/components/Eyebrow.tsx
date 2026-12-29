import type { ReactNode } from "react";
import { cx } from "./cx";

/** Section label: small capitals with a small square, coloured by the section's tone. */
export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cx("v2-label v2-eyebrow", className)}>{children}</p>;
}
