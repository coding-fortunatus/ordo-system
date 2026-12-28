import { useEffect, useRef } from "react";
import { onScroll, prefersStill } from "./onScroll";

const TRAVEL = 220;

/**
 * The loose square of a section's tab slides in from the right and docks as
 * the section climbs from 5% to 45% of the way up the screen.
 */
export function useSeam() {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const square = ref.current;
    const seam = square?.parentElement;
    if (!square || !seam || prefersStill()) return;
    return onScroll(() => {
      const climbed = 1 - seam.getBoundingClientRect().bottom / window.innerHeight;
      const t = Math.min(1, Math.max(0, (climbed - 0.05) / 0.4));
      const eased = t === 1 ? 1 : 1 - 2 ** (-10 * t);
      square.style.transform = eased === 1 ? "" : `translateX(${TRAVEL * (1 - eased)}px)`;
    });
  }, []);
  return ref;
}
