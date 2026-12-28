import { LinkButton } from "../../components/Button";
import { Reveal } from "../../components/Reveal";
import { Section } from "../../components/Section";
import { SectionHead } from "../../components/SectionHead";
import { TIMETABLE } from "../../content/home";
import { TimetableRun } from "../../product/TimetableRun";

export function Timetable() {
  return (
    <Section tone="ink" seam grid>
      <div className="v2-wrap">
        <SectionHead
          label={TIMETABLE.label}
          title={TIMETABLE.title}
          action={<LinkButton path="/features/timetable">See the timetable module</LinkButton>}
        >
          {TIMETABLE.lead}
        </SectionHead>
        <Reveal>
          <TimetableRun advice="Add a day or open another hall." />
        </Reveal>
      </div>
    </Section>
  );
}
