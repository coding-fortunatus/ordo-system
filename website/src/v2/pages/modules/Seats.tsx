import { useState } from "react";
import { Eyebrow } from "../../components/Eyebrow";
import { Page } from "../../components/Page";
import { Reveal } from "../../components/Reveal";
import { Section } from "../../components/Section";
import { SectionHead } from "../../components/SectionHead";
import { Segmented } from "../../components/Segmented";
import { FIGURES, FIGURES_BASIS } from "../../content/figures";
import { SEAT_RULES, type SeatRuleName } from "../../content/modules";
import { Picture } from "../../product/Picture";
import { SeatField } from "../../product/SeatField";
import { SeatRule } from "../../product/SeatRule";
import { SAMPLE_NOTE } from "../../product/samples";
import { NextStage } from "../../sections/modules/NextStage";
import { StageStrip } from "../../sections/modules/StageStrip";
import { StageLead, StageTitle } from "../../sections/modules/StageWords";

/** Last digits of the matric numbers in the odd seats of one row. */
const ROW = ["014", "020", "026", "032", "038", "044"];

function RuleSection() {
  const [rule, setRule] = useState<SeatRuleName>("strict");
  return (
    <Section seam>
      <div className="v2-wrap v2-seat-rule">
        <Reveal>
          <Eyebrow>The rule</Eyebrow>
          <h2 className="v2-title">Look around any seat.</h2>
          <Segmented
            label="Seating rule"
            options={[
              { value: "strict", label: "Strict" },
              { value: "relaxed", label: "Relaxed" },
            ]}
            value={rule}
            onChange={setRule}
          />
          <p className="v2-lead v2-soft" aria-live="polite">
            {SEAT_RULES[rule]}
          </p>
        </Reveal>
        <Reveal order={1}>
          <SeatRule rule={rule} />
          <p className="v2-small v2-soft v2-sample-note">{SAMPLE_NOTE}</p>
        </Reveal>
      </div>
    </Section>
  );
}

/** Ink, edge to edge. Scale first, then one seat up close. */
export default function Seats() {
  return (
    <Page tone="ink" signalAction>
      <Section tone="ink" className="v2-stage-top v2-seats-top">
        <SeatField clear=".v2-seats-words" />
        <div className="v2-wrap">
          <StageStrip current="seats" />
          <div className="v2-seats-words">
            <StageTitle slug="seats" />
            <StageLead slug="seats" />
          </div>
        </div>
      </Section>

      <RuleSection />

      <Section tone="mist" seam>
        <div className="v2-wrap">
          <SectionHead label="Matric order" title="Walk the row. Read the list.">
            Students are seated in matric number order, so the invigilator and the register move at the same pace.
          </SectionHead>
          <Reveal>
            <Picture
              className="v2-seat-row"
              label="Illustration: one row of twelve numbered seats. Every other seat holds a student from the same class, in matric order."
            >
              {ROW.flatMap((matric, i) => [
                <div key={matric} className="v2-tone-ink">
                  <b>{2 * i + 1}</b>
                  <span>{matric}</span>
                </div>,
                <div key={`${matric}-next`}>
                  <b>{2 * i + 2}</b>
                </div>,
              ])}
            </Picture>
            <p className="v2-small v2-soft v2-sample-note">
              Row 1, BIO 101 in every other seat. Last digits of the matric number shown. {SAMPLE_NOTE}.
            </p>
          </Reveal>
        </div>
      </Section>

      <Section tone="ink" seam grid>
        <div className="v2-wrap">
          <SectionHead label="Nobody lost" title="Anyone without a seat is on a list.">
            A super administrator can seat them by hand, and Ordo checks that seat against the same rule.
          </SectionHead>
          <Reveal>
            <div className="v2-by-hand">
              <div>
                <h3 className="v2-label">Not yet seated</h3>
                <ul>
                  <li>BIO/25/0112</li>
                  <li>BIO/25/0117</li>
                  <li className="v2-tone-bone">BIO/25/0121</li>
                </ul>
              </div>
              <ul className="v2-checks">
                <li>The seat is free</li>
                <li>The hall has room</li>
                <li>No one from BIO 101 beside it</li>
              </ul>
              <div className="v2-tone-signal">
                <h3 className="v2-label">Seated by hand</h3>
                <p>
                  Lecture Hall 02
                  <br />
                  Seat 48
                </p>
              </div>
            </div>
            <p className="v2-small v2-soft v2-sample-note">{SAMPLE_NOTE}</p>
          </Reveal>
        </div>
      </Section>

      <Section seam>
        <Reveal className="v2-wrap v2-one-figure">
          <Eyebrow>Internal testing</Eyebrow>
          <p>
            <strong>{FIGURES.students.value}</strong>
            <span className="v2-lead">{FIGURES.students.what} in testing.</span>
          </p>
          <p className="v2-soft">{FIGURES_BASIS}</p>
        </Reveal>
      </Section>

      <NextStage after="seats" />
    </Page>
  );
}
