import type { CSSProperties, ReactNode } from "react";
import { useReveal } from "../motion/useReveal";
import { cx } from "./cx";

/** `order` staggers neighbours, 70 ms apart. */
export function Reveal({
  children,
  className,
  order = 0,
}: {
  children: ReactNode;
  className?: string;
  order?: number;
}) {
  const ref = useReveal<HTMLDivElement>();
  return (
    <div ref={ref} className={cx("v2-reveal", className)} style={{ "--order": order } as CSSProperties}>
      {children}
    </div>
  );
}
