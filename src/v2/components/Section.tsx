import type { ComponentPropsWithRef, ReactNode } from "react";
import { useSeam } from "../motion/useSeam";
import { cx } from "./cx";

export type Tone = "bone" | "mist" | "ink" | "forest" | "signal";

/** The square tab and loose square that announce a section, in its own colour. */
export function Seam() {
  const square = useSeam();
  return (
    <div className="v2-seam v2-wrap" aria-hidden="true">
      <i />
      <i ref={square} />
    </div>
  );
}

/** The faint 48 pixel hall-plan grid. Sits behind a positioned section's content. */
export function GridBackground({ size = 48 }: { size?: number }) {
  const id = `v2-grid-${size}`;
  return (
    <svg className="v2-gridbg" aria-hidden="true" focusable="false">
      <defs>
        <pattern id={id} width={size} height={size} patternUnits="userSpaceOnUse">
          <path d={`M${size} .5H.5V${size}`} fill="none" stroke="currentColor" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}

interface SectionProps extends ComponentPropsWithRef<"section"> {
  tone?: Tone;
  /** Announce the section with a tab. Off for the first section of a page. */
  seam?: boolean;
  grid?: boolean;
  children: ReactNode;
}

export function Section({ tone = "bone", seam = false, grid = false, className, children, ...props }: SectionProps) {
  return (
    <section {...props} className={cx("v2-section", `v2-tone-${tone}`, className)}>
      {seam && <Seam />}
      {grid && <GridBackground />}
      {children}
    </section>
  );
}
