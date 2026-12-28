import type { ReactNode } from "react";
import { Page } from "../components/Page";
import { Section } from "../components/Section";
import { HERO } from "../content/home";
import { WHY_PAGE } from "../content/why";
import { useMidChapter } from "../motion/useMidChapter";
import { HallBars } from "../product/HallBars";
import { Picture } from "../product/Picture";
import { SeatGrid } from "../product/SeatGrid";
import { WeekGrid } from "../product/WeekGrid";
import { SAMPLE_NOTE } from "../product/samples";

/** One picture a chapter, in the same order as the words. */
const PICTURES: Array<{ label: string; picture: ReactNode }> = [
  {
    label: "Illustration: four separate files, for the timetable, the halls, the seats and the attendance sheets",
    picture: (
      <ul className="v2-files">
        {HERO.files.map((file) => (
          <li key={file}>{file}</li>
        ))}
      </ul>
    ),
  },
  { label: "Illustration: one week of a timetable", picture: <WeekGrid /> },
  {
    label: "Illustration: three halls filling up and one closed",
    picture: (
      <div className="v2-paper v2-tone-bone">
        <HallBars />
      </div>
    ),
  },
  {
    label: "Illustration: a seat plan with one seat marked",
    picture: (
      <div className="v2-paper v2-tone-bone">
        <SeatGrid columns={16} rows={7} signal={[9, 3]} />
      </div>
    ),
  },
];

function ChapterPicture({ index }: { index: number }) {
  const { label, picture } = PICTURES[index];
  return <Picture label={label}>{picture}</Picture>;
}

/**
 * The words scroll on the left while one picture holds still on the right.
 * On phones each chapter carries its own picture.
 */
export default function Why() {
  const { ref, current } = useMidChapter<HTMLDivElement>();
  return (
    <Page tone="bone">
      <Section className="v2-story-section">
        <div className="v2-wrap v2-story">
          <div ref={ref}>
            {WHY_PAGE.chapters.map(({ title, text }, i) => {
              const Heading = i === 0 ? "h1" : "h2";
              return (
                <article key={title} className="v2-chapter">
                  <Heading className="v2-title">{title}</Heading>
                  <p className="v2-lead v2-soft">{text}</p>
                  <figure className="v2-chapter-picture v2-tone-ink">
                    <ChapterPicture index={i} />
                    <figcaption className="v2-small v2-soft">{SAMPLE_NOTE}</figcaption>
                  </figure>
                </article>
              );
            })}
          </div>
          <div>
            <figure className="v2-story-stage v2-tone-ink">
              {PICTURES.map(({ label }, i) => (
                <div key={label} data-state={i === current ? "now" : undefined}>
                  <ChapterPicture index={i} />
                </div>
              ))}
              <figcaption className="v2-small v2-soft">{SAMPLE_NOTE}</figcaption>
            </figure>
          </div>
        </div>
      </Section>
    </Page>
  );
}
