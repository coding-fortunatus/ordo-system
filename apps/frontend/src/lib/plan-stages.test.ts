import { expect, test } from "vitest";
import { planStages, type PlanFacts } from "./plan-stages";

const facts = (over: Partial<PlanFacts> = {}): PlanFacts => ({
  counts: { classes: 4, courses: 12, students: 1200 },
  settings: { has_timetable: false, timetable_published_at: null },
  committee: true,
  ...over,
});
const states = (f: PlanFacts) => planStages(f).map((s) => `${s.key}:${s.state}`);

test("an empty school starts at its records and points to what is missing", () => {
  const [records, ...rest] = planStages(facts({ counts: { classes: 4, courses: 0, students: 0 } }));
  expect(records).toMatchObject({ state: "now", to: "/courses", note: "No courses or students yet" });
  expect(rest.every((s) => s.state === "todo")).toBe(true);
});

test("the first unfinished stage is the current one", () => {
  expect(
    states(facts({ settings: { has_timetable: true, timetable_published_at: null }, distributionGenerated: false })),
  ).toEqual(["records:done", "timetable:done", "distribution:now", "allocation:todo", "exports:todo"]);
});

test("exports are ready only once every stage before them is done", () => {
  const done = facts({
    settings: { has_timetable: true, timetable_published_at: "2026-06-01T09:00:00Z" },
    distributionGenerated: true,
    allocationGenerated: true,
  });
  expect(planStages(done).at(-1)).toMatchObject({ state: "now", note: "Ready to print" });
});

test("a stage whose state isn't known is never shown as done", () => {
  const known = facts({ settings: { has_timetable: true, timetable_published_at: null } });
  expect(states(known)).toContain("distribution:now");
});

test("stages the plan or the person doesn't have are left out", () => {
  expect(planStages(facts({ features: ["distribution"] })).map((s) => s.key)).not.toContain("allocation");
  expect(planStages(facts({ committee: false })).map((s) => s.key)).toEqual(["records", "timetable", "exports"]);
});
