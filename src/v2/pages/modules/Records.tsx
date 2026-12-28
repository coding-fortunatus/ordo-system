import type { CSSProperties } from "react";
import { Eyebrow } from "../../components/Eyebrow";
import { Page } from "../../components/Page";
import { Reveal } from "../../components/Reveal";
import { Section } from "../../components/Section";
import { SectionHead } from "../../components/SectionHead";
import { PORTAL_SYNC, RECORD_LISTS, UPLOAD_LOCK } from "../../content/modules";
import { Picture } from "../../product/Picture";
import { RecordGate } from "../../product/RecordGate";
import { NextStage } from "../../sections/modules/NextStage";
import { StageStrip } from "../../sections/modules/StageStrip";
import { StageLead, StageTitle } from "../../sections/modules/StageWords";

/** Bone. The checking itself carries the page. */
export default function Records() {
  return (
    <Page tone="bone" signalAction>
      <Section className="v2-stage-top">
        <div className="v2-wrap">
          <StageStrip current="records" />
          <StageTitle slug="records" />
          <StageLead slug="records" />
          <RecordGate />
        </div>
      </Section>

      <Section tone="ink" seam grid>
        <div className="v2-wrap">
          <SectionHead label="Six lists" title="Each list leans on the one before it.">
            Every later stage reads from these six. Nobody types a class list twice.
          </SectionHead>
          <ol className="v2-stairs">
            {RECORD_LISTS.map(({ name, text }, i) => (
              <li key={name} style={{ "--step": i } as CSSProperties}>
                <Reveal order={i} className="v2-stair v2-tone-bone">
                  <span className="v2-label" aria-hidden="true">
                    {i + 1}
                  </span>
                  <h3 className="v2-subtitle">{name}</h3>
                  <p className="v2-small v2-soft">{text}</p>
                </Reveal>
              </li>
            ))}
          </ol>
        </div>
      </Section>

      <Section seam>
        <div className="v2-wrap v2-lock">
          <Reveal>
            <Picture className="v2-lock-picture v2-tone-ink" label="Illustration: a list of records held inside a closed frame">
              <svg viewBox="0 0 48 48" shapeRendering="crispEdges" focusable="false">
                <path d="M1 0v48M47 0v48" stroke="currentColor" />
                <path d="M0 0h48v3H0zM0 45h48v3H0zM8 10h32v4H8zM8 18h32v4H8zM8 26h32v4H8zM8 34h22v4H8z" fill="currentColor" />
                <path className="v2-seat-signal" d="M34 34h6v4h-6z" />
              </svg>
            </Picture>
          </Reveal>
          <Reveal order={1}>
            <Eyebrow>Upload lock</Eyebrow>
            <h2 className="v2-title">Fixed while it matters.</h2>
            <ol className="v2-moments">
              {UPLOAD_LOCK.map(({ when, text }, i) => (
                <li key={when} data-on={i === 1 || undefined}>
                  <h3>{when}</h3>
                  <p className="v2-soft">{text}</p>
                </li>
              ))}
            </ol>
          </Reveal>
        </div>
      </Section>

      <Section tone="mist" seam>
        <div className="v2-wrap">
          <SectionHead label="Portal sync" title="Bring records from your student portal, with a person in charge.">
            Included in the Enterprise plan. Every sync is started by a person.
          </SectionHead>
          <ol className="v2-sync">
            {PORTAL_SYNC.map(({ step, title, text }, i) => (
              <li key={step}>
                <Reveal order={i}>
                  <p className="v2-label">{step}</p>
                  <h3 className="v2-subtitle">{title}</h3>
                  <p className="v2-soft">{text}</p>
                </Reveal>
              </li>
            ))}
          </ol>
        </div>
      </Section>

      <NextStage after="records" tone="bone" />
    </Page>
  );
}
