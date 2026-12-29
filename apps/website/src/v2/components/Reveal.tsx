import type { CSSProperties, ReactNode } from "react";
import { cx } from "./cx";

interface RevealProps {
  children?: ReactNode;
  className?: string;
  /** Staggers neighbours, 70 ms apart. */
  order?: number;
}

/** Rises into place when it is scrolled to. motion/reveal.ts does the moving. */
export function Reveal({ children, className, order = 0 }: RevealProps) {
  return (
    // The script may mark it before React takes over.
    <div className={cx("v2-reveal", className)} style={{ "--order": order } as CSSProperties} suppressHydrationWarning>
      {children}
    </div>
  );
}
