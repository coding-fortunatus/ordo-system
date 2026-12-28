import { LinkButton } from "../../components/Button";
import { Eyebrow } from "../../components/Eyebrow";
import { Reveal } from "../../components/Reveal";
import { Section } from "../../components/Section";
import { Tile } from "../../components/Tile";
import { WHY } from "../../content/home";
import { HallBars } from "../../product/HallBars";
import { Picture } from "../../product/Picture";
import { AttendanceTable } from "../../product/SampleTable";
import { SeatGrid } from "../../product/SeatGrid";
import { WeekGrid } from "../../product/WeekGrid";
import { HALL_LOADS_SHORT, SAMPLE_NOTE } from "../../product/samples";

export function Why() {
  return (
    <Section>
      <div className="v2-wrap">
        <Reveal className="v2-statement-head">
          <Eyebrow>{WHY.label}</Eyebrow>
          <h2 className="v2-title">
            {WHY.title} <span className="v2-soft">{WHY.lead}</span>
          </h2>
          <LinkButton path="/why">See how it works</LinkButton>
        </Reveal>
        <div className="v2-tiles">
          <Tile order={0} title="No clashes" text="No class sits two papers at once.">
            <Picture label="Illustration: a clashing paper is moved to the afternoon">
              <div className="v2-clash">
                <p>
                  BIO 101
                  <br />
                  <span className="v2-soft">ND1 Biology</span>
                </p>
                <p className="v2-tone-ink">Moved to PM</p>
              </div>
            </Picture>
          </Tile>
          <Tile
            wide
            order={1}
            title="A timetable across your dates"
            text="Morning and afternoon sittings, with excluded days left clear."
          >
            <Picture label="Illustration: a week of morning and afternoon papers, with Saturday left clear">
              <WeekGrid />
            </Picture>
          </Tile>
          <Tile order={0} title="Halls as they are built" text="Rows, aisles and pillars respected.">
            <Picture label="Illustration: two open halls filling up and one closed">
              <HallBars halls={HALL_LOADS_SHORT} />
            </Picture>
          </Tile>
          <Tile order={1} tone="ink" title="A clear place each" text="Same-course students are kept apart.">
            <Picture label="Illustration: a seat plan with four courses kept apart and one seat marked">
              <SeatGrid columns={12} rows={5} signal={[7, 2]} />
            </Picture>
          </Tile>
          <Tile order={2} title="Paperwork that agrees" text="Sheets drawn from the approved plan.">
            <Picture label="Illustration: a seat list in matric order">
              <AttendanceTable rows={3} signing={false} />
            </Picture>
          </Tile>
        </div>
        <p className="v2-small v2-soft v2-sample-note">{SAMPLE_NOTE}</p>
      </div>
    </Section>
  );
}
