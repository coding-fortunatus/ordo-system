import type { ReactNode } from "react";
import { LinkButton } from "../../components/Button";
import { Frame } from "../../components/Frame";
import { Reveal } from "../../components/Reveal";
import { Section } from "../../components/Section";
import { SectionHead } from "../../components/SectionHead";
import { DOCUMENTS } from "../../content/home";
import { Picture } from "../../product/Picture";
import { AttendanceTable, Broadsheet } from "../../product/SampleTable";
import { SAMPLE_NOTE } from "../../product/samples";

function Sheet({ name, text, label, children }: { name: string; text: string; label: string; children: ReactNode }) {
  return (
    <Reveal>
      <figure>
        <Frame>
          <Picture label={label}>{children}</Picture>
        </Frame>
        <figcaption className="v2-lead">
          <strong>{name}</strong> <span className="v2-soft">{text}</span>
        </figcaption>
      </figure>
    </Reveal>
  );
}

export function Documents() {
  return (
    <Section tone="mist" seam>
      <div className="v2-wrap">
        <SectionHead
          label={DOCUMENTS.label}
          title={DOCUMENTS.title}
          action={<LinkButton path="/features/documents">See every document</LinkButton>}
        >
          {DOCUMENTS.lead}
        </SectionHead>
        <div className="v2-sheets">
          <Sheet
            name="Attendance sheets."
            text="One per course and class in each hall, with sign-in and sign-out columns. Word."
            label="Illustration of an attendance sheet for one course in one hall"
          >
            <p className="v2-subtitle">Attendance sheet</p>
            <p className="v2-small v2-soft">BIO 101, Lecture Hall 01, morning sitting. {SAMPLE_NOTE}.</p>
            <AttendanceTable rows={6} />
          </Sheet>
          <Sheet
            name="Broadsheet."
            text="The whole timetable, by department and by day. Excel."
            label="Illustration of a broadsheet, one row a department and one column a day"
          >
            <p className="v2-subtitle">Broadsheet</p>
            <p className="v2-small v2-soft">{SAMPLE_NOTE}</p>
            <Broadsheet />
          </Sheet>
          <Sheet
            name="Seat arrangement."
            text="Seat lists by course for one sitting. Word."
            label="Illustration of a seat list in matric order"
          >
            <p className="v2-subtitle">Seat arrangement</p>
            <p className="v2-small v2-soft">{SAMPLE_NOTE}</p>
            <AttendanceTable rows={5} signing={false} />
          </Sheet>
        </div>
      </div>
    </Section>
  );
}
