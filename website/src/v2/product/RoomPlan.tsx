import type { CSSProperties } from "react";

/*
 * Halls are written as they look from above, one letter a place:
 *   .  a seat          *  the one green seat     (space)  no seat
 *   b  another course  -  an empty seat          P        a pillar
 */
const PLACES: Record<string, string> = {
  ".": "v2-room-seat",
  "*": "v2-room-signal",
  b: "v2-room-other",
  "-": "v2-room-empty",
  P: "v2-room-pillar",
};

const SIZE = 20;
const STEP = 23;

interface RoomPlanProps {
  plan: readonly string[];
  /** Seconds before the first seat appears. Without it, nothing moves. */
  from?: number;
}

/** Seats grow row by row, front to back, over a second and a half. */
export function RoomPlan({ plan, from }: RoomPlanProps) {
  const columns = plan[0].length;
  const places = plan
    .flatMap((line, row) => [...line].map((letter, column) => ({ letter, row, column })))
    .filter(({ letter }) => letter !== " ");
  const seats = places.filter(({ letter }) => letter !== "P").length;
  let seat = 0;
  return (
    <svg
      className={from === undefined ? "v2-room" : "v2-room v2-room-fills"}
      viewBox={`0 0 ${columns * STEP - (STEP - SIZE)} ${plan.length * STEP - (STEP - SIZE)}`}
      aria-hidden="true"
      focusable="false"
    >
      {places.map(({ letter, row, column }) => {
        const outlined = letter === "P" || letter === "-";
        const at = letter === "*" ? 2.9 : (from ?? 0) + (1.5 * seat) / seats;
        if (letter !== "P") seat += 1;
        return (
          <rect
            key={`${row}-${column}`}
            className={PLACES[letter]}
            x={column * STEP + (outlined ? 0.5 : 0)}
            y={row * STEP + (outlined ? 0.5 : 0)}
            width={outlined ? SIZE - 1 : SIZE}
            height={outlined ? SIZE - 1 : SIZE}
            style={from === undefined || letter === "P" ? undefined : ({ "--at": `${at.toFixed(2)}s` } as CSSProperties)}
          />
        );
      })}
    </svg>
  );
}
