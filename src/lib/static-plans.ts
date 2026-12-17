import type { Plan } from "@/lib/site-api";

/*
 * Plans from the pricing proposal (v1.0, 27 Nov), shown when the site runs
 * without API_URL. Each band has one flat day rate: a session licence is 30
 * exam days at 80% of it, a semester licence 15 days at 90%.
 */

const SESSION_DAYS = 30;
const SESSION_RATE = 0.8;
const SEMESTER_DAYS = 15;
const SEMESTER_RATE = 0.9;

function band(
  code: string,
  name: string,
  students: { min?: number; max: number | null },
  dayRate: number,
  onboardingFee: number | null,
): Plan {
  return {
    code,
    name,
    min_students: students.min,
    max_students: students.max,
    price: Math.round(dayRate * SESSION_DAYS * SESSION_RATE),
    semester_price: Math.round(dayRate * SEMESTER_DAYS * SEMESTER_RATE),
    day_rate: dayRate,
    onboarding_fee: onboardingFee,
    features: [],
  };
}

export const STATIC_PLANS: Plan[] = [
  band("starter", "Starter", { max: 3_000 }, 30_000, 250_000),
  band("standard-10", "Standard 10", { max: 10_000 }, 50_000, 600_000),
  band("standard-25", "Standard 25", { min: 10_001, max: 25_000 }, 70_000, 800_000),
  band("enterprise", "Enterprise", { min: 25_001, max: null }, 90_000, null),
];

export const STATIC_PRICING_NOTES: string[] = [
  "Prices exclude 7.5% VAT.",
  "Day-by-day licences are also available for short or trial use, with a minimum of 10 days per period.",
];
