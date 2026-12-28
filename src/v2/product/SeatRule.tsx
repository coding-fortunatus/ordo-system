import type { SeatRuleName } from "../content/modules";
import { Picture } from "./Picture";

const SIDE = 5;
const MIDDLE = 2;

/** Which seats around the middle one cannot hold the same course. */
function isKeptClear(column: number, row: number, rule: SeatRuleName): boolean {
  const across = Math.abs(column - MIDDLE);
  const down = Math.abs(row - MIDDLE);
  if (across > 1 || down > 1) return false;
  return rule === "strict" || across + down === 1;
}

/** One green seat in a five by five square. Strict lights eight seats around it, relaxed four. */
export function SeatRule({ rule }: { rule: SeatRuleName }) {
  return (
    <Picture
      className="v2-rule-seats v2-tone-ink"
      label={`Illustration: the ${rule === "strict" ? "eight" : "four"} seats around one BIO 101 student that cannot hold the same course`}
    >
      {Array.from({ length: SIDE * SIDE }, (_, i) => {
        const column = i % SIDE;
        const row = Math.floor(i / SIDE);
        if (column === MIDDLE && row === MIDDLE) {
          return (
            <b key={i}>
              BIO
              <br />
              101
            </b>
          );
        }
        return <i key={i} data-clear={isKeptClear(column, row, rule) || undefined} />;
      })}
    </Picture>
  );
}
