const SEAT = 22;
const STEP = 27;

interface SeatGridProps {
  columns: number;
  rows: number;
  /** The one green seat, as column and row counted from 0. */
  signal?: [column: number, row: number];
}

/**
 * A seat plan in four courses. Neighbours, diagonals included, never share
 * a course, so the picture is true to the strict seating rule.
 */
export function SeatGrid({ columns, rows, signal }: SeatGridProps) {
  const seats = Array.from({ length: columns * rows }, (_, i) => {
    const column = i % columns;
    const row = Math.floor(i / columns);
    const isSignal = signal?.[0] === column && signal[1] === row;
    const course = (column % 2) + 2 * (row % 2);
    // The fourth course is an outline, drawn half a pixel in.
    const inset = course === 3 && !isSignal ? 0.5 : 0;
    return (
      <rect
        key={i}
        className={isSignal ? "v2-seat-signal" : `v2-seat-${course}`}
        x={column * STEP + inset}
        y={row * STEP + inset}
        width={SEAT - 2 * inset}
        height={SEAT - 2 * inset}
      />
    );
  });
  return (
    <svg
      className="v2-seats"
      viewBox={`0 0 ${columns * STEP - (STEP - SEAT)} ${rows * STEP - (STEP - SEAT)}`}
      aria-hidden="true"
      focusable="false"
    >
      {seats}
    </svg>
  );
}
