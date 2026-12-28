import { Figures } from "../../components/Figures";
import { Page } from "../../components/Page";
import { Reveal } from "../../components/Reveal";
import { Section } from "../../components/Section";
import { SectionHead } from "../../components/SectionHead";
import { LEFT_OVER, PUBLICATION, RULES } from "../../content/modules";
import { Hatch } from "../../product/Hatch";
import { TimetableRun } from "../../product/TimetableRun";
import { SAMPLE_NOTE } from "../../product/samples";
import { NextStage } from "../../sections/modules/NextStage";
import { StageStrip } from "../../sections/modules/StageStrip";
import { StageLead, StageTitle } from "../../sections/modules/StageWords";

/** Ink. A plan that explains itself. */
export default function Timetable() {
  return (
    <Page tone="ink" signalAction>
      <Section tone="ink" grid className="v2-stage-top">
        <div className="v2-wrap">
          <StageStrip current="timetable" />
          <StageTitle slug="timetable" />
          <StageLead slug="timetable" />
          <div className="v2-stage-run">
            <TimetableRun />
          </div>
        </div>
      </Section>

      <Section seam>
        <div className="v2-wrap">
          <SectionHead label="Your rules" title="It plans the way your office already thinks.">
            Set the rules once. Every draft follows them.
          </SectionHead>
          <ol className="v2-rules">
            {RULES.map(({ title, text, marks }, i) => (
              <li key={title}>
                <Reveal className="v2-rule">
                  <span className="v2-label" aria-hidden="true">
                    {i + 1}
                  </span>
                  <h3 className="v2-title">{title}</h3>
                  <p className="v2-soft">{text}</p>
                  <div className="v2-rule-marks" aria-hidden="true">
                    {marks.map((mark, m) => (
                      <i key={m} data-mark={mark}>
                        {mark === "off" && <Hatch size={6} />}
                      </i>
                    ))}
                  </div>
                </Reveal>
              </li>
            ))}
          </ol>
        </div>
      </Section>

      <Section tone="mist" seam>
        <div className="v2-wrap">
          <SectionHead label="What is left" title="Left out is never left unsaid.">
            When the dates are too short or too few halls are open, each course is named with the reason and a way
            forward.
          </SectionHead>
          <Reveal className="v2-left-over">
            <div className="v2-label v2-soft" aria-hidden="true">
              <span>Course</span>
              <span>Why</span>
              <span>What you can do</span>
            </div>
            <ul>
              {LEFT_OVER.map(({ course, why, options }) => (
                <li key={course} className="v2-tone-bone">
                  <h3 className="v2-subtitle">{course}</h3>
                  <p>{why}</p>
                  <ul aria-label="What you can do">
                    {options.map((option) => (
                      <li key={option}>{option}</li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
            <p className="v2-small v2-soft v2-sample-note">{SAMPLE_NOTE}</p>
          </Reveal>
        </div>
      </Section>

      <Section tone="ink" seam>
        <div className="v2-wrap">
          <SectionHead label="Publication" title="Nothing goes out until you say so.">
            Three states, and a person moves the plan between them.
          </SectionHead>
          <ol className="v2-states">
            {PUBLICATION.map(({ state, text }, i) => (
              <li key={state}>
                <Reveal order={i} className={state === "Published" ? "v2-state v2-tone-signal" : "v2-state"}>
                  <h3 className="v2-subtitle">{state}</h3>
                  <p className="v2-soft">{text}</p>
                </Reveal>
              </li>
            ))}
          </ol>
          <Figures names={["courses", "time"]} className="v2-figures-pair" />
        </div>
      </Section>

      <NextStage after="timetable" />
    </Page>
  );
}
