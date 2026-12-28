import type { ReactNode } from "react";
import { Eyebrow } from "./Eyebrow";
import { Reveal } from "./Reveal";

interface SectionHeadProps {
  label: string;
  title: ReactNode;
  /** One supporting line. */
  children?: ReactNode;
  action?: ReactNode;
}

/** Label and heading on the left, one line and one action on the right. */
export function SectionHead({ label, title, children, action }: SectionHeadProps) {
  return (
    <Reveal className="v2-head">
      <div>
        <Eyebrow>{label}</Eyebrow>
        <h2 className="v2-title">{title}</h2>
      </div>
      {(children || action) && (
        <div>
          {children && <p className="v2-lead v2-soft">{children}</p>}
          {action}
        </div>
      )}
    </Reveal>
  );
}
