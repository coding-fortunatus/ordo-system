import type { SystemSettings } from "@/api/system";
import type { FeatureKey } from "@/api/school";
import type { AppPath } from "@/lib/paths";
import { formatCount, formatDate } from "@/lib/format";

/*
 * The exam plan as an ordered flow, from records to paperwork. Every state
 * comes from something the server says, so a stage is never shown as done on
 * a guess.
 */

export type StageKey = "records" | "timetable" | "distribution" | "allocation" | "exports";
export type StageState = "done" | "now" | "todo";

export interface PlanStage {
  key: StageKey;
  label: string;
  to: AppPath;
  state: StageState;
  /** What the server says about it, in a few words. */
  note: string;
}

export interface PlanFacts {
  counts: { classes: number; courses: number; students: number };
  settings: Pick<SystemSettings, "has_timetable" | "timetable_published_at">;
  /** Undefined while it isn't known, or this person may not see it. */
  distributionGenerated?: boolean;
  allocationGenerated?: boolean;
  /** Undefined until the plan has loaded, which counts as everything. */
  features?: readonly FeatureKey[];
  /** Exam committee members see how halls and seats are planned. */
  committee: boolean;
}

export function planStages(facts: PlanFacts): PlanStage[] {
  const { counts, settings, committee } = facts;
  const has = (key: FeatureKey) => !facts.features || facts.features.includes(key);

  const missing = (["classes", "courses", "students"] as const).filter((key) => !counts[key]);
  const stages: Array<Omit<PlanStage, "state"> & { done: boolean }> = [
    {
      key: "records",
      label: "Records",
      to: missing[0] ? `/${missing[0]}` : "/students",
      done: missing.length === 0,
      note: missing.length ? `No ${missing.join(" or ")} yet` : `${formatCount(counts.students)} students`,
    },
    {
      key: "timetable",
      label: "Timetable",
      to: "/timetable",
      done: settings.has_timetable,
      note: !settings.has_timetable
        ? "Not generated"
        : settings.timetable_published_at
          ? `Published ${formatDate(settings.timetable_published_at)}`
          : "Draft, not published",
    },
  ];
  if (committee && has("distribution")) {
    stages.push({
      key: "distribution",
      label: "Distribution",
      to: "/distribution",
      done: !!facts.distributionGenerated,
      note: facts.distributionGenerated ? "Classes have halls" : "Not generated",
    });
  }
  if (committee && has("seat_allocation")) {
    stages.push({
      key: "allocation",
      label: "Allocation",
      to: "/allocation",
      done: !!facts.allocationGenerated,
      note: facts.allocationGenerated ? "Students have seats" : "Not generated",
    });
  }

  // The first stage still to do is where the plan stands. Exports are never
  // "done", they are simply ready once everything before them is.
  const at = stages.findIndex((stage) => !stage.done);
  const ready = at === -1;
  return [
    ...stages.map(({ done, ...stage }, i) => ({
      ...stage,
      state: (done ? "done" : i === at ? "now" : "todo") as StageState,
    })),
    {
      key: "exports",
      label: "Exports",
      to: "/exports",
      state: ready ? "now" : "todo",
      note: ready ? "Ready to print" : "Not ready yet",
    },
  ];
}
