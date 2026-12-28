import { Page } from "../../components/Page";
import { Reveal } from "../../components/Reveal";
import { Section } from "../../components/Section";
import { SectionHead } from "../../components/SectionHead";
import { useFirstView } from "../../motion/useFirstView";
import { Hatch } from "../../product/Hatch";
import { NumberedHall } from "../../product/NumberedHall";
import { Picture } from "../../product/Picture";
import { RoomPlan } from "../../product/RoomPlan";
import { SeatGrid } from "../../product/SeatGrid";
import { SAMPLE_NOTE } from "../../product/samples";
import { NextStage } from "../../sections/modules/NextStage";
import { StageStrip } from "../../sections/modules/StageStrip";
import { StageLead, StageTitle } from "../../sections/modules/StageWords";

/* See RoomPlan for what each letter means. */

const ROOMS = [
  {
    name: "Lecture Hall 01",
    note: "Two aisles",
    plan: [
      "... .... ...",
      "... .... ...",
      "... .... ...",
      "... ..*. ...",
      "... .... ...",
      "... .... ...",
    ],
  },
  {
    name: "Auditorium",
    note: "Short rows at the front",
    plan: [
      "   ......   ",
      "  ........  ",
      " .......... ",
      "............",
      "............",
      "....    ....",
    ],
  },
  {
    name: "Lecture Hall 02",
    note: "Four pillars",
    plan: ["..........", "..P....P..", "..........", "..........", "..P....P..", ".........."],
  },
];

const FULL = Array<string>(6).fill("..........");
const GROUP = [
  { name: "BE 1", note: "Full", plan: FULL },
  { name: "BE 2", note: "Full", plan: FULL },
  {
    name: "BE 3",
    note: "Shared",
    plan: ["..........", "..........", "....bbbbbb", "bbbbbbbbbb", "bbbb------", "----------"],
  },
];

function Rooms() {
  const ref = useFirstView<HTMLUListElement>();
  return (
    <>
      <ul ref={ref} className="v2-rooms">
        {ROOMS.map(({ name, note, plan }, i) => (
          <li key={name}>
            <div className="v2-walls" aria-hidden="true">
              <RoomPlan plan={plan} from={0.5 + 0.35 * i} />
            </div>
            <p>
              <strong>{name}</strong>
              <span className="v2-soft">{note}</span>
            </p>
          </li>
        ))}
      </ul>
      <p className="v2-small v2-soft v2-sample-note">{SAMPLE_NOTE}</p>
    </>
  );
}

/** Forest. Floor plans, because halls are never neat rectangles. */
export default function Halls() {
  return (
    <Page tone="forest" signalAction>
      <Section tone="forest" grid className="v2-stage-top">
        <div className="v2-wrap">
          <StageStrip current="halls" />
          <div className="v2-halls-top">
            <div>
              <StageTitle slug="halls" />
            </div>
            <div>
              <StageLead slug="halls" />
            </div>
          </div>
          <Rooms />
        </div>
      </Section>

      <Section seam>
        <div className="v2-wrap">
          <SectionHead label="Seat numbers" title="Six ways to count a room.">
            Pick the order your invigilators already use. Change it and the hall renumbers itself.
          </SectionHead>
          <Reveal>
            <NumberedHall />
          </Reveal>
        </div>
      </Section>

      <Section tone="ink" seam grid>
        <div className="v2-wrap">
          <SectionHead label="Hall groups" title="A large class stays together.">
            Neighbouring halls form a group. When one fills, the class carries on next door, not across the campus.
          </SectionHead>
          <Reveal>
            <Picture
              className="v2-group"
              label="Illustration: one class fills BE 1 and BE 2 and carries on into BE 3, which it shares with another course"
            >
              {GROUP.map(({ name, note, plan }) => (
                <div key={name}>
                  <div className="v2-walls">
                    <RoomPlan plan={plan} />
                  </div>
                  <p>
                    <strong>{name}</strong>
                    <span className="v2-soft">{note}</span>
                  </p>
                </div>
              ))}
            </Picture>
            <p className="v2-small v2-soft v2-sample-note">
              {SAMPLE_NOTE}. Light seats are one class. The grey seats in BE 3 are another course.
            </p>
          </Reveal>
        </div>
      </Section>

      <Section seam>
        <div className="v2-wrap v2-duo">
          <Reveal className="v2-tone-ink">
            <div className="v2-shut" aria-hidden="true">
              <Hatch size={10} />
              <span>Closed</span>
            </div>
            <h2 className="v2-title">Shut a hall. Keep its details.</h2>
            <p className="v2-lead v2-soft">
              Under repair, or needed for something else. A closed hall takes no new plan, and is ready when you reopen
              it.
            </p>
          </Reveal>
          <Reveal order={1} className="v2-tone-mist">
            <div className="v2-shared" aria-hidden="true">
              <SeatGrid columns={12} rows={5} />
            </div>
            <h2 className="v2-title">Small courses share.</h2>
            <p className="v2-lead v2-soft">
              A course with only a few students joins a hall already in use, so you do not open and staff another one.
            </p>
          </Reveal>
        </div>
      </Section>

      <NextStage after="halls" />
    </Page>
  );
}
