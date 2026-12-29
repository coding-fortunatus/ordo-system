import type { ReactNode } from "react";
import { cn } from "@ordo/ui/lib/utils";
import { CountUp } from "@/components/count-up";

/**
 * How a card shows its data. Two shapes cover every card:
 *
 *  - `StatGrid` + `Stat`: a row of figures in hairline-divided cells. A count
 *    is set large with thousands separators; a word or date (a period, a
 *    grid size) is set smaller so it never competes with the counts.
 *  - `DataList` + `DataRow`: label on the left, value on the right, one row
 *    per fact, for details like a school's plan or a request's contact.
 */

type Tone = "default" | "positive" | "negative" | "warning";

const TONES: Record<Tone, string> = {
  default: "",
  positive: "text-[color:var(--brand-strong)]",
  negative: "text-destructive",
  warning: "text-[color:var(--warning)]",
};

const COLS: Record<number, string> = {
  2: "grid-cols-2",
  3: "grid-cols-2 sm:grid-cols-3",
  4: "grid-cols-2 sm:grid-cols-4",
  5: "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5",
  6: "grid-cols-2 sm:grid-cols-3 lg:grid-cols-6",
};

/** Cells share one hairline border, so a row of figures reads as one object. */
export function StatGrid({
  cols = 4,
  className,
  children,
}: {
  cols?: 2 | 3 | 4 | 5 | 6;
  className?: string;
  children: ReactNode;
}) {
  return (
    <dl className={cn("grid gap-px border border-border bg-border", COLS[cols], className)}>{children}</dl>
  );
}

export function Stat({
  label,
  value,
  hint,
  tone = "default",
  className,
}: {
  label: ReactNode;
  /** Numbers get thousands separators; anything else is shown as given. */
  value: ReactNode;
  hint?: ReactNode;
  tone?: Tone;
  className?: string;
}) {
  const isCount = typeof value === "number";
  return (
    <div className={cn("flex min-w-0 flex-col gap-2 bg-card px-5 py-4", className)}>
      <dt className="truncate text-[13px] text-muted-foreground">{label}</dt>
      <dd
        className={cn(
          "font-heading font-medium leading-none tabular-nums",
          isCount ? "text-[1.75rem]" : "truncate text-[1.125rem] leading-[1.75rem]",
          TONES[tone],
        )}
      >
        {isCount ? <CountUp value={value} /> : value}
      </dd>
      {hint && <p className="truncate text-[12px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** Label-value rows divided by hairlines. */
export function DataList({ className, children }: { className?: string; children: ReactNode }) {
  return <dl className={cn("divide-y divide-border", className)}>{children}</dl>;
}

export function DataRow({
  label,
  mono,
  children,
}: {
  label: ReactNode;
  /** Codes, hosts and ids: set in mono so characters line up. */
  mono?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)] gap-4 py-2.5 text-[14px]">
      <dt className="text-[13px] text-muted-foreground">{label}</dt>
      <dd className={cn("min-w-0 break-words", mono && "font-mono text-[13px]")}>{children}</dd>
    </div>
  );
}
