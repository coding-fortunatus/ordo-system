import { Fragment, useId } from "react";
import { cx } from "../components/cx";
import { WEEK, WEEK_DAYS } from "./samples";

/** Diagonal lines for a day that is left out. */
function Hatch() {
  const id = useId();
  return (
    <svg className="v2-hatch" aria-hidden="true" focusable="false">
      <pattern id={id} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <path d="M.5 0V7" stroke="currentColor" />
      </pattern>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}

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
