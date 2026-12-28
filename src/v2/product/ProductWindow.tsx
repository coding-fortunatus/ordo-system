import type { ReactNode } from "react";
import { Wordmark } from "../components/Wordmark";
import { HallBars } from "./HallBars";
import { Picture } from "./Picture";
import { AttendanceTable, RecordsTable } from "./SampleTable";
import { SeatGrid } from "./SeatGrid";
import { WeekGrid } from "./WeekGrid";
import { SAMPLE_NOTE } from "./samples";

const STAGES: Array<{ name: string; title: string; picture: ReactNode }> = [
  { name: "Records", title: "Prepare the records", picture: <RecordsTable /> },
  { name: "Timetable", title: "Generate the timetable", picture: <WeekGrid /> },
  { name: "Halls", title: "Assign classes to halls", picture: <HallBars /> },
  { name: "Seats", title: "Give each student a seat", picture: <SeatGrid columns={18} rows={11} signal={[11, 6]} /> },
  { name: "Documents", title: "Publish and print", picture: <AttendanceTable rows={9} /> },
];

export const STAGE_COUNT = STAGES.length;

/** The Ordo workspace. `stage` runs from 0 to 4. */
export function ProductWindow({ stage }: { stage: number }) {
  const state = (i: number) => (i < stage ? "done" : i === stage ? "now" : undefined);
  return (
    <Picture className="v2-window v2-tone-bone" label="Illustration of the Ordo workspace moving through five stages">
      <div className="v2-window-bar">
        <Wordmark />
        <span className="v2-small v2-soft">{SAMPLE_NOTE}</span>
      </div>
      <ul className="v2-window-side">
        {STAGES.map(({ name }, i) => (
          <li key={name} data-state={state(i)}>
            {name}
          </li>
        ))}
      </ul>
      <div className="v2-window-main">
        {STAGES.map(({ name, title, picture }, i) => (
          <div key={name} className="v2-window-pane" data-state={state(i)}>
            <p className="v2-subtitle">{title}</p>
            {picture}
          </div>
        ))}
      </div>
      <div className="v2-window-rail">
        <p className="v2-label">One plan</p>
        <div className="v2-progress">
          <b data-hero-progress />
        </div>
        <ol>
          {STAGES.map(({ name }, i) => (
            <li key={name} data-state={state(i)}>
              {name}
            </li>
          ))}
        </ol>
      </div>
    </Picture>
  );
}
