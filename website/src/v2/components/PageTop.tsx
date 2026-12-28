import type { ReactNode } from "react";
import { Eyebrow } from "./Eyebrow";
import { Section } from "./Section";

/** The plain opening shared by Modules, Pricing, Demo and the legal pages. */
export function PageTop({ label, title, lead, children }: { label: string; title: string; lead?: string; children?: ReactNode }) {
  return (
    <Section className="v2-pagetop">
      <div className="v2-wrap">
        <Eyebrow>{label}</Eyebrow>
        <h1 className="v2-display">{title}</h1>
        {lead && <p className="v2-lead v2-soft">{lead}</p>}
        {children}
      </div>
    </Section>
  );
}
