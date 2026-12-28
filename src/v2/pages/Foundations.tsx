import { Button, LinkButton } from "../components/Button";
import { Eyebrow } from "../components/Eyebrow";
import { Page } from "../components/Page";
import { Section, type Tone } from "../components/Section";
import { SectionHead } from "../components/SectionHead";
import { TextLink } from "../components/TextLink";

const TONES: Array<{ tone: Tone; label: string }> = [
  { tone: "bone", label: "Bone" },
  { tone: "mist", label: "Mist" },
  { tone: "forest", label: "Forest" },
  { tone: "ink", label: "Ink" },
];

/** Temporary page at /v2 for checking the building blocks. Home replaces it in phase 3. */
export default function Foundations() {
  return (
    <Page tone="ink" signalAction>
      <Section tone="ink" grid className="v2-foundations-top">
        <div className="v2-wrap">
          <Eyebrow>Foundations preview</Eyebrow>
          <h1 className="v2-display">Examination planning, from timetable to seat.</h1>
          <p className="v2-lead v2-soft">
            One coordinated plan for the timetable, the halls, the seats and the paperwork.
          </p>
          <LinkButton path="/demo" look="signal">
            Book a demo
          </LinkButton>
        </div>
      </Section>
      {TONES.map(({ tone, label }) => (
        <Section key={tone} tone={tone} seam grid={tone === "ink" || tone === "forest"}>
          <div className="v2-wrap">
            <SectionHead
              label={label}
              title="Change one thing. The rest keeps up."
              action={<LinkButton path="/why">See how it works</LinkButton>}
            >
              Timetable, halls, seats and paperwork come from the same records, so a late change shows up where it
              matters.
            </SectionHead>
            <div className="v2-foundations-row">
              <Button>Solid</Button>
              <Button look="outline">Outline</Button>
              <Button sending>Send</Button>
              <TextLink path="/pricing">Compare every feature</TextLink>
            </div>
          </div>
        </Section>
      ))}
    </Page>
  );
}
