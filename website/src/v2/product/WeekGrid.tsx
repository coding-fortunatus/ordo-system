import { Fragment } from "react";
import { cx } from "../components/cx";
import { Hatch } from "./Hatch";
import { WEEK, WEEK_DAYS } from "./samples";

/** One week, two sittings a day. Phones show Monday to Thursday. */
export function WeekGrid({ className }: { className?: string }) {
  return (
    <div className={cx("v2-week", className)}>
      <span />
      {WEEK_DAYS.map((day) => (
        <b key={day}>{day}</b>
      ))}
      {WEEK.map(({ sitting, papers }) => (
        <Fragment key={sitting}>
          <b>{sitting}</b>
          {papers.map((paper, i) => (
            <div key={i} className="v2-week-cell">
              {paper ? (
                <span className={cx("v2-week-paper", paper.type === "CBE" && "v2-week-cbe")} data-loop="paper">
                  {paper.course}
                  <br />
                  {paper.type}
                </span>
              ) : (
                <Hatch />
              )}
            </div>
          ))}
        </Fragment>
      ))}
    </div>
  );
}
