import { cx } from "../components/cx";
import { Picture } from "./Picture";

const COLUMNS = 14;
const ROWS = 10;
const SIGNAL = { column: 8, row: 6 };

/** Four gaps where the hall has pillars. */
const isPillar = (column: number, row: number) => (column === 5 || column === 10) && (row === 4 || row === 8);

/**
 * A hall of 140 places in four shades. Two seats of one shade never touch,
 * so the picture is true to the words beside it.
 */
export function HallPlan({ seat, note }: { seat: string; note: string }) {
  return (
    <Picture
      className="v2-hallplan"
      label={`Illustration of a hall seen from above, seats in four courses that never touch. One seat is marked: ${seat}. ${note}.`}
    >
      <div className="v2-hallplan-floor">
        {Array.from({ length: COLUMNS * ROWS }, (_, i) => {
          const column = (i % COLUMNS) + 1;
          const row = Math.floor(i / COLUMNS) + 1;
          if (isPillar(column, row)) return <i key={i} />;
          const signal = column === SIGNAL.column && row === SIGNAL.row;
          const course = ((column - 1) % 2) + 2 * ((row - 1) % 2);
          return (
            <i key={i} className="v2-place">
              <b className={cx(signal ? "v2-place-signal" : `v2-place-${course}`)} />
            </i>
          );
        })}
      </div>
      <p className="v2-hallplan-tag v2-tone-bone">
        <strong>{seat}</strong>
        <br />
        <span className="v2-soft">{note}</span>
      </p>
    </Picture>
  );
}
