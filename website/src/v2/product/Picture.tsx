import type { ReactNode } from "react";

/**
 * A product picture: one short spoken description, with the small parts
 * inside hidden from screen readers.
 */
export function Picture({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <div role="img" aria-label={label} className={className}>
      <div aria-hidden="true">{children}</div>
    </div>
  );
}
