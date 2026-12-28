import { useEffect, useRef } from "react";
import { onScroll, prefersStill } from "./onScroll";

/** Scrolling past this adds nothing more. */
const FURTHEST = 900;

/** Lifts each child by its own share of the distance scrolled. */
export function useRise<T extends HTMLElement>(shares: readonly number[]) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const columns = [...(ref.current?.children ?? [])] as HTMLElement[];
    if (prefersStill()) return;
    return onScroll(() => {
      const scrolled = Math.min(Math.max(window.scrollY, 0), FURTHEST);
      columns.forEach((column, i) => {
        column.style.transform = `translateY(${-scrolled * shares[i]}px)`;
      });
    });
  }, [shares]);
  return ref;
}
