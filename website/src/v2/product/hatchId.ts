let made = 0;

/** A new id each time, so no picture borrows its lines from a hidden one. */
export const hatchId = () => `v2-hatch-${++made}`;
