import type { CSSProperties, ReactNode } from "react";
import { cn } from "@ordo/ui/lib/utils";

/*
 * The seat motif from the Ordo website, as working parts of the dashboard:
 * a loader, a progress picture, an empty state and a decorative room. The
 * motion itself lives in styles/globals.css, with its reduced motion version.
 */

const delay = (ms: number) => ({ "--anim-delay": `${ms}ms` }) as CSSProperties;

/** The order the loader lights its nine seats: along each row and back. */
const WALK = [0, 1, 2, 5, 4, 3, 6, 7, 8];

const LOADER_SIZES = {
  sm: "size-3.5 gap-px",
  md: "size-6 gap-0.5",
  lg: "size-12 gap-1",
} as const;

/**
 * Nine seats, one lit at a time. Beside words that already say what is
 * happening ("Starting…") leave `label` out and it stays silent.
 */
export function SeatLoader({
  size = "md",
  label,
  className,
}: {
  size?: keyof typeof LOADER_SIZES;
  label?: string;
  className?: string;
}) {
  return (
    <span
      role={label ? "status" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn("seat-loader inline-grid shrink-0 grid-cols-3", LOADER_SIZES[size], className)}
    >
      {WALK.map((_, cell) => (
        <i key={cell} style={{ "--seat": WALK.indexOf(cell) } as CSSProperties} />
      ))}
    </span>
  );
}

/** A whole page or a large area on its way. */
export function PageLoader({ label = "Loading", className }: { label?: string; className?: string }) {
  return (
    <div role="status" className={cn("grid place-items-center gap-5 p-8 text-center", className)}>
      <div className="grid justify-items-center gap-5">
        <SeatLoader size="lg" />
        <p className="text-[13px] text-muted-foreground">{label}</p>
      </div>
    </div>
  );
}

const SEATS = 60;

/** How many of the seats are taken at this progress. Full only at 100%. */
export function seatsFilled(progress: number, total = SEATS): number {
  const share = Math.min(100, Math.max(0, progress)) / 100;
  return share === 1 ? total : Math.min(total - 1, Math.floor(share * total));
}

/** A run's progress as a hall filling up. The next seat to go is lit. */
export function SeatProgress({
  value,
  state = "running",
  label,
}: {
  value: number;
  state?: "waiting" | "running" | "done" | "failed";
  label: string;
}) {
  const progress = state === "done" ? 100 : Math.min(100, Math.max(0, Math.round(value)));
  const filled = seatsFilled(progress);
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={progress}
      className="grid grid-cols-[repeat(20,minmax(0,1fr))] gap-1"
    >
      {Array.from({ length: SEATS }, (_, i) => {
        const taken = i < filled;
        const next = i === filled && state === "running";
        return (
          <span key={i} className="relative aspect-square bg-muted">
            {(taken || next) && (
              <span
                data-seat={next ? "next" : "taken"}
                className={cn(
                  "animate-seat-in absolute inset-0",
                  next
                    ? "bg-[color:var(--brand)]"
                    : state === "failed"
                      ? "bg-destructive"
                      : state === "done"
                        ? "bg-[color:var(--brand-strong)]"
                        : "bg-foreground",
                )}
                style={delay((i % 20) * 12)}
              />
            )}
          </span>
        );
      })}
    </div>
  );
}

/** Nothing here yet: a short row of empty seats, then what to do about it. */
export function EmptyState({
  title,
  children,
  action,
  className,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("grid justify-items-center px-6 py-16 text-center", className)}>
      <div aria-hidden className="flex gap-1.5">
        {[0, 1, 2, 3, 4].map((i) => (
          <span
            key={i}
            className={cn("animate-seat-in size-6 border border-border", i === 2 ? "border-dashed border-muted-foreground" : "hatch")}
            style={delay(i * 50)}
          />
        ))}
      </div>
      <p className="mt-5 text-[14px] font-medium">{title}</p>
      {children && <p className="mt-1.5 max-w-md text-[14px] leading-normal text-muted-foreground">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/** Decoration for the sign in pages: a room that fills, then the last seat. */
export function SeatRoom({ columns, rows, className }: { columns: number; rows: number; className?: string }) {
  const last = Math.floor(rows / 2) * columns + Math.floor(columns * 0.7);
  return (
    <div
      aria-hidden
      className={cn("grid gap-1.5", className)}
      style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
    >
      {Array.from({ length: columns * rows }, (_, i) => {
        const col = i % columns;
        const row = Math.floor(i / columns);
        return (
          <span
            key={i}
            className="animate-seat-in aspect-square"
            style={{
              ...delay(i === last ? 1500 : 200 + col * 40 + row * 70),
              backgroundColor:
                i === last ? "var(--brand)" : "color-mix(in oklch, var(--brand-strong) 16%, transparent)",
            }}
          />
        );
      })}
    </div>
  );
}
