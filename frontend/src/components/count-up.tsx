import { useEffect, useRef } from "react";
import { formatCount } from "@/lib/format";

const DURATION_MS = 700;

/**
 * A count that runs up to its value the first time it shows. The real value
 * is what is rendered; only the text on screen moves, and not at all when
 * reduced motion is on.
 */
export function CountUp({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const ran = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || ran.current) return;
    if (value < 10) {
      ran.current = true;
      return;
    }
    if (!window.matchMedia?.("(prefers-reduced-motion: no-preference)").matches) return;
    const start = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const t = Math.min(1, Math.max(0, (now - start) / DURATION_MS));
      el.textContent = formatCount(Math.round(value * (1 - (1 - t) ** 4)));
      if (t < 1) frame = requestAnimationFrame(step);
      else ran.current = true;
    });
    return () => {
      cancelAnimationFrame(frame);
      el.textContent = formatCount(value);
    };
  }, [value]);

  return <span ref={ref}>{formatCount(value)}</span>;
}
