import { STATIC_PLANS } from "@/lib/static-plans";

/*
 * Prices and student bands come from the shared static plans. What each plan
 * includes lives here, matched by plan code.
 */

export type PlanCode = "starter" | "standard-10" | "standard-25" | "enterprise";

const HIGHLIGHTS: Record<PlanCode, string[]> = {
  starter: ["Timetable draft", "Hall distribution", "Basic exports"],
  "standard-10": ["Everything in Starter", "Seating and attendance sheets", "Broadsheet", "Publication"],
  "standard-25": ["Same features as Standard 10", "Sized for a larger institution"],
  enterprise: ["Everything in Standard", "Branding on documents", "Portal sync"],
};

const ALL: PlanCode[] = ["starter", "standard-10", "standard-25", "enterprise"];
const FROM_STANDARD = ALL.slice(1);

/** The comparison table, one row a feature. */
export const FEATURES: Array<{ name: string; plans: PlanCode[] }> = [
  { name: "Timetable draft", plans: ALL },
  { name: "Hall distribution", plans: ALL },
  { name: "Seating", plans: FROM_STANDARD },
  { name: "Attendance sheets", plans: FROM_STANDARD },
  { name: "Broadsheet", plans: FROM_STANDARD },
  { name: "Publication", plans: FROM_STANDARD },
  { name: "Branding on documents", plans: ["enterprise"] },
  { name: "Portal sync", plans: ["enterprise"] },
];

export const PERIODS = [
  { value: "session", label: "Session", unit: "per academic session" },
  { value: "semester", label: "Semester", unit: "per semester" },
  { value: "day", label: "Exam day", unit: "per exam day" },
] as const;

export type Period = (typeof PERIODS)[number]["value"];

export interface PlanOffer {
  code: PlanCode;
  name: string;
  students: string;
  /** Largest institution the plan covers. Infinity for the last one. */
  upTo: number;
  prices: Record<Period, number | null>;
  onboarding: string;
  highlights: string[];
}

export function formatNumber(value: number): string {
  return Math.round(value).toLocaleString("en-NG");
}

export function formatNaira(value: number): string {
  return `₦${formatNumber(value)}`;
}

function studentBand(min: number | undefined, max: number | null): string {
  if (max === null) return `Over ${formatNumber((min ?? 1) - 1)} students`;
  if (min === undefined) return `Up to ${formatNumber(max)} students`;
  return `${formatNumber(min)} to ${formatNumber(max)} students`;
}

export const PLAN_OFFERS: PlanOffer[] = STATIC_PLANS.map((plan) => {
  const code = plan.code as PlanCode;
  return {
    code,
    name: plan.name,
    students: studentBand(plan.min_students, plan.max_students),
    upTo: plan.max_students ?? Infinity,
    prices: { session: plan.price, semester: plan.semester_price ?? null, day: plan.day_rate ?? null },
    onboarding: plan.onboarding_fee
      ? `${formatNaira(plan.onboarding_fee)} onboarding, once`
      : "Onboarding by quotation",
    highlights: HIGHLIGHTS[code],
  };
});

/** Student ranges for the demo form, with the same breaks as the prices. */
export const STUDENT_RANGES = PLAN_OFFERS.map((plan, i) => {
  if (i === 0) return `Up to ${formatNumber(plan.upTo)}`;
  const from = PLAN_OFFERS[i - 1].upTo;
  return plan.upTo === Infinity
    ? `Over ${formatNumber(from)}`
    : `${formatNumber(from + 1)} to ${formatNumber(plan.upTo)}`;
});

export const PRICING_TITLE = "One price, set by the size of your institution.";

/** Setup is what the onboarding fee pays for, so the page never calls it included. */
export const PRICING_LEAD =
  "Pay by session, by semester or by the exam day. The one-time onboarding fee covers setup with our team.";

export const PRICING_SMALL_PRINT =
  "Prices exclude 7.5% VAT. Day-by-day licences have a minimum of 10 days per period. The signed order form sets what each school receives.";
