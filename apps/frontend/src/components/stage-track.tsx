import type { CSSProperties } from "react";
import { Link } from "@tanstack/react-router";
import { SeatLoader } from "@ordo/ui/components/seats";
import type { AppPath } from "@/lib/paths";
import { cn } from "@ordo/ui/lib/utils";

export type TrackState = "done" | "now" | "todo" | "working" | "failed";

export interface TrackStep {
  key: string;
  label: string;
  note?: string;
  state: TrackState;
  to?: AppPath;
}

const SAID: Record<TrackState, string> = {
  done: "done",
  now: "next",
  todo: "not started",
  working: "in progress",
  failed: "failed",
};

/** The step's seat: taken when done, Signal where things stand, else empty. */
function StepSeat({ state, order }: { state: TrackState; order: number }) {
  if (state === "working") return <SeatLoader size="md" className="align-top" />;
  return (
    <span className={cn("relative block size-6 shrink-0 border", state === "todo" ? "hatch border-border" : "border-transparent")}>
      {state !== "todo" && (
        <span
          className={cn(
            "animate-seat-in absolute -inset-px",
            state === "done" && "bg-foreground",
            state === "now" && "bg-[color:var(--brand)]",
            state === "failed" && "bg-destructive",
          )}
          style={{ "--anim-delay": `${order * 110}ms` } as CSSProperties}
        />
      )}
    </span>
  );
}

/**
 * An ordered flow: one seat a step, joined by a line that is drawn as far as
 * the work has got. Steps side by side from `sm` up, stacked below it.
 */
export function StageTrack({ steps, label, current }: { steps: TrackStep[]; label: string; current?: string }) {
  return (
    <ol aria-label={label} className="grid sm:auto-cols-fr sm:grid-flow-col">
      {steps.map((step, i) => {
        const last = i === steps.length - 1;
        const words = (
          <span className="min-w-0">
            <span
              className={cn(
                "inline-block text-[14px]",
                step.to && "nav-curve",
                step.state === "todo" ? "text-muted-foreground" : "font-medium",
              )}
            >
              {step.label}
            </span>
            <span className="sr-only">, {SAID[step.state]}</span>
            {step.note && (
              <span className="mt-1 block text-[12px] leading-normal text-muted-foreground">{step.note}</span>
            )}
          </span>
        );
        return (
          <li
            key={step.key}
            className="relative grid grid-cols-[1.5rem_minmax(0,1fr)] gap-x-4 pb-5 last:pb-0 sm:block sm:pr-4 sm:pb-0"
          >
            {!last && (
              <span
                aria-hidden
                className="absolute top-7 bottom-1 left-[11px] w-0.5 bg-border sm:top-[11px] sm:right-1 sm:bottom-auto sm:left-7 sm:h-0.5 sm:w-auto"
              >
                {step.state === "done" && (
                  <span
                    className="animate-bar-in absolute inset-0 bg-foreground"
                    style={{ "--anim-delay": `${i * 110 + 60}ms` } as CSSProperties}
                  />
                )}
              </span>
            )}
            <StepSeat state={step.state} order={i} />
            <div className="sm:mt-3">
              {step.to ? (
                <Link
                  to={step.to}
                  aria-current={step.key === current ? "page" : undefined}
                  className="block outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                >
                  {words}
                </Link>
              ) : (
                words
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
