import { useState } from "react";
import {
  PERIODS,
  PLAN_OFFERS,
  PRICING_SMALL_PRINT,
  formatNaira,
  formatNumber,
  type Period,
  type PlanOffer,
} from "../content/plans";
import { useCountTo } from "../motion/useCountTo";
import { LinkButton } from "./Button";
import { Reveal } from "./Reveal";
import { Segmented } from "./Segmented";
import { SiteLink } from "./SiteLink";
import { Slider } from "./Slider";
import { cx } from "./cx";

const MOST_STUDENTS = 30_000;

/** The student slider, the period switch and the four plans. */
export function PlanPicker() {
  const [students, setStudents] = useState(8_000);
  const [period, setPeriod] = useState<Period>("session");
  const match = PLAN_OFFERS.find((plan) => students <= plan.upTo);

  return (
    <>
      <Reveal className="v2-plan-controls">
        <Slider
          label="How many students?"
          min={500}
          max={MOST_STUDENTS}
          step={500}
          value={students}
          text={students === MOST_STUDENTS ? `${formatNumber(students)} or more` : formatNumber(students)}
          onChange={setStudents}
        />
        <Segmented label="Billing period" options={PERIODS} value={period} onChange={setPeriod} />
      </Reveal>
      <p className="v2-sr-only" role="status">
        {match && `Matching plan: ${match.name}`}
      </p>
      <ul className="v2-plans">
        {PLAN_OFFERS.map((plan, i) => (
          <li key={plan.code}>
            <Reveal order={i}>
              <PlanCard plan={plan} period={period} match={plan === match} />
            </Reveal>
          </li>
        ))}
      </ul>
      <p className="v2-small v2-soft v2-small-print">
        {PRICING_SMALL_PRINT} See our <SiteLink path="/legal/fees">Fees, Billing and Refund Policy</SiteLink>.
      </p>
    </>
  );
}

function PlanCard({ plan, period, match }: { plan: PlanOffer; period: Period; match: boolean }) {
  const price = plan.prices[period];
  const shown = useCountTo(price ?? 0);
  return (
    <article className={cx("v2-plan", match && "v2-plan-match")}>
      <header className={match ? "v2-tone-ink" : "v2-tone-mist"}>
        <h3 className="v2-subtitle">{plan.name}</h3>
        <p className="v2-small v2-soft">{plan.students}</p>
        {match && <p className="v2-sr-only">Matches your number of students</p>}
      </header>
      <div>
        <p>
          <strong>{price === null ? "By quotation" : formatNaira(shown)}</strong>
          <span className="v2-small v2-soft">{PERIODS.find((p) => p.value === period)?.unit}</span>
        </p>
        <p className="v2-small">{plan.onboarding}</p>
        <LinkButton path="/demo" look="outline">
          Book a demo
        </LinkButton>
        <ul className="v2-small">
          {plan.highlights.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>
    </article>
  );
}
