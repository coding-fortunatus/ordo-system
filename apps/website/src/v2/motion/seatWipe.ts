/*
 * The page opens one seat at a time: Bone squares grow from the middle
 * column outwards until they cover the screen.
 */

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** A fixed pseudo-random value from 0 to 1, the same on every visit. */
function scatter(i: number): number {
  const x = Math.sin(i * 127.1 + 31.7) * 43758.5453;
  return x - Math.floor(x);
}

export function wipeColumns(width: number): number {
  return width >= 1024 ? 14 : width >= 640 ? 9 : 6;
}

/** The green seat the reveal starts from. */
export function firstSeat(width: number, height: number) {
  const columns = wipeColumns(width);
  const size = width / columns;
  return { size, left: Math.floor(columns / 2) * size, top: Math.floor((height * 0.45) / size) * size };
}

/** A clip path of squares for `progress` from 0 to 1. */
export function seatWipe(progress: number, width: number, height: number): string {
  if (progress >= 1) return "none";
  const columns = wipeColumns(width);
  const size = width / columns;
  const rows = Math.ceil(height / size);
  const middle = (columns - 1) / 2;
  let path = "";
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const start =
        (Math.abs(column - middle) / (middle + 0.5)) * 0.62 +
        scatter(row * columns + column) * 0.2 +
        (Math.abs(row - rows * 0.45) / rows) * 0.12;
      const t = clamp((progress * 1.06 - start) / 0.1);
      if (t === 0) continue;
      // A hair wider than its place, so no seam shows between neighbours.
      const side = (size + 0.6) * (t === 1 ? 1 : 1 - 2 ** (-10 * t));
      const x = (column + 0.5) * size - side / 2;
      const y = (row + 0.5) * size - side / 2;
      path += `M${x.toFixed(1)} ${y.toFixed(1)}h${side.toFixed(1)}v${side.toFixed(1)}h-${side.toFixed(1)}z`;
    }
  }
  return `path("${path || "M0 0"}")`;
}
