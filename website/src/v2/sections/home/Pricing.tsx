import { Eyebrow } from "../../components/Eyebrow";
import { PlanPicker } from "../../components/PlanPicker";
import { Reveal } from "../../components/Reveal";
import { Section } from "../../components/Section";
import { TextLink } from "../../components/TextLink";
import { PRICING_TITLE } from "../../content/plans";

export function Pricing() {
  return (
    <Section seam>
      <div className="v2-wrap">
        <Reveal className="v2-centred-head">
          <Eyebrow>Pricing</Eyebrow>
          <h2 className="v2-title">{PRICING_TITLE}</h2>
        </Reveal>
        <PlanPicker />
        <p className="v2-plans-more">
          <TextLink path="/pricing">Compare every feature</TextLink>
        </p>
      </div>
    </Section>
  );
}
