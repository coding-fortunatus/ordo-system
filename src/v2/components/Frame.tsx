import type { ReactNode } from "react";
import { cx } from "./cx";

/** An Ink frame with corner marks at two opposite corners, holding a sheet of paper. */
export function Frame({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cx("v2-frame", className)}>
      <div className="v2-tone-ink">
        <div className="v2-paper v2-tone-bone">{children}</div>
      </div>
    </div>
  );
}
