import { PauseButton } from "../components/PauseButton";
import { appear, during, useLoop, type LoopTracks } from "../motion/useLoop";
import { Picture } from "./Picture";
import { WeekGrid } from "./WeekGrid";
import { SAMPLE_NOTE } from "./samples";

const JOBS = ["Check the records", "Place the courses", "Check for clashes", "List anything left over"];

const LOOP = 9;
const CLEAR = 8.6;

/** When each job starts, and when it is done. */
const JOB_TIMES = [
  [0.4, 1.8],
  [2.2, 3.6],
  [3.8, 5.2],
  [5, 5.4],
] as const;

const HIDDEN = { transform: "scaleX(0)" };
const FULL = { transform: "none" };

const TRACKS: LoopTracks = {
  paper: (i) => appear(LOOP, HIDDEN, FULL, { start: 0.5 + 0.32 * i, length: 0.4, clear: CLEAR }),
  progress: () => appear(LOOP, HIDDEN, FULL, { start: 0.4, length: 5, clear: CLEAR, easing: "linear" }),
  waiting: (i) => during(LOOP, 0, JOB_TIMES[i][0]),
  working: (i) => during(LOOP, JOB_TIMES[i][0], JOB_TIMES[i][1]),
  done: (i) => during(LOOP, JOB_TIMES[i][1], LOOP),
  note: () =>
    appear(LOOP, { opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }, {
      start: 5.5,
      length: 0.5,
      clear: CLEAR,
      clearing: 0.3,
    }),
};

/** A timetable drafting itself, with one course left for a person to decide. */
export function TimetableRun({ advice }: { advice?: string }) {
  const loop = useLoop<HTMLDivElement>(LOOP, TRACKS);
  return (
    <div ref={loop.ref} className="v2-run v2-tone-panel">
      <Picture
        className="v2-run-jobs"
        label="Illustration of a timetable run: records checked, courses placed, clashes checked. One course needs a decision."
      >
        <p className="v2-label">Timetable run</p>
        <div className="v2-progress">
          <b data-loop="progress" />
        </div>
        <ul>
          {JOBS.map((job) => (
            <li key={job}>
              {job}
              <span className="v2-run-state">
                <b data-loop="waiting">Waiting</b>
                <b data-loop="working">Working</b>
                <b data-loop="done">Done</b>
              </span>
            </li>
          ))}
        </ul>
        <p className="v2-run-note" data-loop="note">
          <strong>1 course needs a decision</strong>
          <br />
          GNS 112 does not fit these dates.{advice && ` ${advice}`}
        </p>
      </Picture>
      <div className="v2-run-week">
        <div className="v2-run-head">
          <p className="v2-small v2-soft">Draft, week 1. {SAMPLE_NOTE}.</p>
          <PauseButton paused={loop.paused} onToggle={loop.toggle} of="the timetable run" />
        </div>
        <Picture label="Illustration of a draft week with ten papers across mornings and afternoons. Saturday is left clear.">
          <WeekGrid />
        </Picture>
      </div>
    </div>
  );
}
