import { useEffect, useRef, useState } from "react";

const LENGTH = 420;

/** Counts from the last value to the new one. Jumps straight there under reduced motion. */
export function useCountTo(target: number): number {
  const [shown, setShown] = useState(target);
  const current = useRef(target);

  useEffect(() => {
    const from = current.current;
    if (from === target) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const t = still ? 1 : Math.min(1, Math.max(0, (now - start) / LENGTH));
      const eased = t === 1 ? 1 : 1 - 2 ** (-10 * t);
      current.current = from + (target - from) * eased;
      setShown(current.current);
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [target]);

  return shown;
}
