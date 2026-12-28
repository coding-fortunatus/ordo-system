import { Picture } from "./Picture";
import { WeekGrid } from "./WeekGrid";
import { SAMPLE_NOTE } from "./samples";

const JOBS = ["Check the records", "Place the courses", "Check for clashes", "List anything left over"];

/** A timetable drafting itself, with one course left for a person to decide. */
export function TimetableRun({ advice }: { advice?: string }) {
  return (
    <div className="v2-run v2-tone-panel">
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
        </div>
        <Picture label="Illustration of a draft week with ten papers across mornings and afternoons. Saturday is left clear.">
          <WeekGrid />
        </Picture>
      </div>
    </div>
  );
}
