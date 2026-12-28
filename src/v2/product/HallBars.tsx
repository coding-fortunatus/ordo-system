import { HALL_LOADS, type HallLoad } from "./samples";

/** How full each hall is. */
export function HallBars({ halls = HALL_LOADS }: { halls?: HallLoad[] }) {
  return (
    <ul className="v2-bars">
      {halls.map((hall) => (
        <li key={hall.name}>
          <span>{hall.name}</span>
          <i>
            <b style={{ width: `${hall.filled}%` }} />
          </i>
          <span className="v2-soft">{hall.note}</span>
        </li>
      ))}
    </ul>
  );
}
