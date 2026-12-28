import type { ReactNode } from "react";
import { Page } from "../components/Page";
import { PageTop } from "../components/PageTop";
import { Reveal } from "../components/Reveal";
import { Section } from "../components/Section";
import { TextLink } from "../components/TextLink";
import { MODULES, MODULES_HEAD, MODULE_SLUGS, type ModuleSlug } from "../content/modules";
import { HallBars } from "../product/HallBars";
import { Picture } from "../product/Picture";
import { AttendanceTable, RecordsTable } from "../product/SampleTable";
import { SeatGrid } from "../product/SeatGrid";
import { WeekGrid } from "../product/WeekGrid";
import { SAMPLE_NOTE } from "../product/samples";

function Paper({ children }: { children: ReactNode }) {
  return <div className="v2-paper v2-tone-bone">{children}</div>;
}

const PICTURES: Record<ModuleSlug, { label: string; picture: ReactNode }> = {
  records: {
    label: "Illustration: six lists checked, with three rows to fix in the courses",
    picture: (
      <Paper>
        <RecordsTable />
      </Paper>
    ),
  },
  timetable: { label: "Illustration: a drafted week, with Saturday left clear", picture: <WeekGrid /> },
  halls: {
    label: "Illustration: three halls filling up and one closed",
    picture: (
      <Paper>
        <HallBars />
      </Paper>
    ),
  },
  seats: {
    label: "Illustration: a seat plan with one seat marked",
    picture: (
      <Paper>
        <SeatGrid columns={16} rows={7} signal={[9, 3]} />
      </Paper>
    ),
  },
  documents: {
    label: "Illustration: an attendance sheet in matric order",
    picture: (
      <Paper>
        <AttendanceTable rows={4} />
      </Paper>
    ),
  },
};

export default function Modules() {
  return (
    <Page tone="bone">
      <PageTop {...MODULES_HEAD} />
      <Section className="v2-pagebody">
        <ol className="v2-wrap v2-module-rows">
          {MODULE_SLUGS.map((slug, i) => {
            const { name, line } = MODULES[slug];
            const { label, picture } = PICTURES[slug];
            return (
              <li key={slug}>
                <Reveal className="v2-module-row v2-tone-mist">
                  <div>
                    <p className="v2-label">Stage {i + 1}</p>
                    <h2 className="v2-title">{name}</h2>
                    <p className="v2-lead v2-soft">{line}</p>
                    <TextLink path={`/features/${slug}`}>Open {name.toLowerCase()}</TextLink>
                  </div>
                  <div className="v2-tone-ink">
                    <Picture label={label}>{picture}</Picture>
                    <p className="v2-small v2-soft">{SAMPLE_NOTE}</p>
                  </div>
                </Reveal>
              </li>
            );
          })}
        </ol>
      </Section>
    </Page>
  );
}
