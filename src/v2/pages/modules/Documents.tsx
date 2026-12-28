import { Eyebrow } from "../../components/Eyebrow";
import { Frame } from "../../components/Frame";
import { Page } from "../../components/Page";
import { Reveal } from "../../components/Reveal";
import { ScrollArea } from "../../components/ScrollArea";
import { Section } from "../../components/Section";
import { SectionHead } from "../../components/SectionHead";
import { DOCUMENT_SET, REGISTER_COLUMNS } from "../../content/modules";
import { Picture } from "../../product/Picture";
import { SampleTable } from "../../product/SampleTable";
import { SheetWall } from "../../product/SheetWall";
import { SAMPLE_NOTE, SEATED } from "../../product/samples";
import { NextStage } from "../../sections/modules/NextStage";
import { StageStrip } from "../../sections/modules/StageStrip";
import { StageLead, StageTitle } from "../../sections/modules/StageWords";

function Register() {
  return (
    <Frame className="v2-register">
      <p className="v2-subtitle">Attendance sheet</p>
      <p className="v2-small v2-soft">
        BIO 101, Lecture Hall 01, ND1 Biology, morning sitting. {SAMPLE_NOTE}.
      </p>
      <ScrollArea label="Attendance sheet">
        <Picture label="Illustration: an attendance sheet with seven numbered columns, and blank rows for late registrations">
          <SampleTable
            head={REGISTER_COLUMNS.map(({ name }, i) => (
              <>
                <span className="v2-column-number v2-tone-ink">{i + 1}</span>
                {name}
              </>
            ))}
            rows={SEATED.slice(0, 4).map(([matric, seat], i) => [
              i + 1,
              matric,
              `Sample Student ${"ABCD"[i]}`,
              seat,
              "",
              "",
              "",
            ])}
            foot="Blank rows for late registrations"
          />
        </Picture>
      </ScrollArea>
    </Frame>
  );
}

/** Mist. Paper is the product here, so the page shows the paper. */
export default function Documents() {
  return (
    <Page tone="mist" signalAction>
      <Section tone="mist" className="v2-stage-top v2-documents-top">
        <div className="v2-wrap">
          <StageStrip current="documents" />
          <StageTitle slug="documents" />
          <StageLead slug="documents" />
          <p className="v2-small v2-soft v2-wall-note">{SAMPLE_NOTE}</p>
        </div>
        <SheetWall />
      </Section>

      <Section seam>
        <div className="v2-wrap">
          <SectionHead label="The register" title="Seven columns an invigilator can trust.">
            One sheet per course and class in each hall, headed with the course, hall, date and sitting.
          </SectionHead>
          <Reveal>
            <Register />
          </Reveal>
          <ol className="v2-columns-explained">
            {REGISTER_COLUMNS.map(({ name, text }, i) => (
              <li key={name}>
                <Reveal order={i}>
                  <span className="v2-label" aria-hidden="true">
                    {i + 1}
                  </span>
                  <h3>{name}</h3>
                  <p className="v2-soft">{text}</p>
                </Reveal>
              </li>
            ))}
          </ol>
        </div>
      </Section>

      <Section tone="ink" seam>
        <div className="v2-wrap">
          <SectionHead label="The full set" title="Seven documents. One source.">
            Download them when the plan is ready. Each person gets only what their role allows.
          </SectionHead>
          <ul className="v2-document-set">
            {DOCUMENT_SET.map(({ name, who, format }) => (
              <li key={name}>
                <Reveal>
                  <h3>{name}</h3>
                  <p className="v2-soft">{who}</p>
                  <p className="v2-soft">{format}</p>
                </Reveal>
              </li>
            ))}
          </ul>
        </div>
      </Section>

      <Section tone="forest" seam>
        <div className="v2-wrap v2-branding">
          <Reveal>
            <Eyebrow>Branding</Eyebrow>
            <h2 className="v2-title">Your name at the top.</h2>
            <p className="v2-lead v2-soft">
              With the Enterprise plan, your logo, institution name and examination heading print on the documents.
            </p>
          </Reveal>
          <Reveal order={1}>
            <Picture
              className="v2-letterhead v2-tone-bone"
              label="Illustration: the top of a document, with your logo, your institution and your examination heading"
            >
              <p className="v2-soft">
                Your
                <br />
                logo
              </p>
              <div>
                <p className="v2-subtitle">Your institution</p>
                <p>Your examination heading</p>
                <p>2025/26, first semester</p>
              </div>
            </Picture>
          </Reveal>
        </div>
      </Section>

      <NextStage after="documents" />
    </Page>
  );
}
