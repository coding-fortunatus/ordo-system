import { Accordion } from "../components/Accordion";
import { Eyebrow } from "../components/Eyebrow";
import { Reveal } from "../components/Reveal";
import { Section } from "../components/Section";
import { TextLink } from "../components/TextLink";
import { QUESTIONS } from "../content/questions";

/** Shared by Home and Pricing. */
export function Questions({ className }: { className?: string }) {
  return (
    <Section seam className={className}>
      <div className="v2-wrap v2-questions">
        <Reveal>
          <Eyebrow>Questions</Eyebrow>
          <h2 className="v2-title">Common questions.</h2>
          <TextLink path="/demo" kind="question">
            Ask us something else
          </TextLink>
        </Reveal>
        <Reveal order={1}>
          <Accordion items={QUESTIONS} />
        </Reveal>
      </div>
    </Section>
  );
}
