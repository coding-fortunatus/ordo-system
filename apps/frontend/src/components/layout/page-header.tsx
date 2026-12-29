import type { ReactNode } from "react";

type Tone = "iris" | "amber" | "coral" | "teal" | "lime" | "plum";

interface Props {
  /** Where the page lives, shown as a quiet line above the title. */
  section: string;
  title: string;
  description?: string;
  meta?: ReactNode;
  actions?: ReactNode;
  /** Kept for existing call sites; the header no longer tints by section. */
  tone?: Tone;
  /** Reserved — currently only "editorial" is rendered. */
  variant?: "editorial";
}

export function PageHeader({ section, title, description, meta, actions }: Props) {
  return (
    <header className="flex flex-col gap-4 border-b border-[color:var(--border)] pb-6 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <p className="text-[13px] text-muted-foreground">{section}</p>
        <h1 className="mt-1 font-heading text-[1.75rem] font-medium leading-[1.15] tracking-[-0.01em] text-balance sm:text-[2rem]">
          {title}
        </h1>
        {description && (
          <p className="mt-2 max-w-2xl text-[14px] leading-[1.6] text-muted-foreground">{description}</p>
        )}
        {meta && <div className="mt-3">{meta}</div>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
