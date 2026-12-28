import { Page } from "../components/Page";
import { PageTop } from "../components/PageTop";
import { PlanPicker } from "../components/PlanPicker";
import { Reveal } from "../components/Reveal";
import { ScrollArea } from "../components/ScrollArea";
import { Section } from "../components/Section";
import { FEATURES, PLAN_OFFERS, PRICING_LEAD, PRICING_TITLE } from "../content/plans";
import { Questions } from "../sections/Questions";

function Mark({ included }: { included: boolean }) {
  return (
    <>
      <i className="v2-mark" data-included={included || undefined} aria-hidden="true" />
      <span className="v2-sr-only">{included ? "Included" : "Not included"}</span>
    </>
  );
}

function Comparison() {
  return (
    <ScrollArea label="Features by plan">
      <table className="v2-table v2-compare">
        <caption className="v2-sr-only">What each plan includes</caption>
        <thead>
          <tr>
            <th scope="col">Feature</th>
            {PLAN_OFFERS.map((plan) => (
              <th key={plan.code} scope="col">
                {plan.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {FEATURES.map((feature) => (
            <tr key={feature.name}>
              <th scope="row">{feature.name}</th>
              {PLAN_OFFERS.map((plan) => (
                <td key={plan.code}>
                  <Mark included={feature.plans.includes(plan.code)} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="v2-small v2-soft v2-compare-key" aria-hidden="true">
        <span>
          <i className="v2-mark" data-included /> Included
        </span>
        <span>
          <i className="v2-mark" /> Not included
        </span>
      </p>
    </ScrollArea>
  );
}

export default function Pricing() {
  return (
    <Page tone="bone">
      <PageTop label="Pricing" title={PRICING_TITLE} lead={PRICING_LEAD} />
      <Section className="v2-pagebody">
        <div className="v2-wrap">
          <h2 className="v2-sr-only">Plans</h2>
          <PlanPicker />
        </div>
      </Section>
      <Section tone="mist" seam>
        <div className="v2-wrap">
          <Reveal>
            <h2 className="v2-title v2-compare-title">Compare every feature</h2>
          </Reveal>
          <Comparison />
        </div>
      </Section>
      <Questions />
    </Page>
  );
}
