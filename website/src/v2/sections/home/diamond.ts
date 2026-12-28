/** A flat diamond, twice as wide as it is deep. `x` is its centre, `top` its highest point. */
export function diamond(x: number, top: number, half: number) {
  return `M${x} ${top}l${half} ${half / 2}-${half} ${half / 2}-${half}-${half / 2}z`;
}
