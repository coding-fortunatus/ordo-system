import { useEffect, useRef, useState } from "react";
import { onScroll } from "./onScroll";

/** Which child of the referenced element the middle of the screen is on. */
export function useMidChapter<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [current, setCurrent] = useState(0);
  useEffect(
    () =>
      onScroll(() => {
        const chapters = [...(ref.current?.children ?? [])];
        const middle = window.innerHeight / 2;
        const passed = chapters.filter((el) => el.getBoundingClientRect().top <= middle).length;
        setCurrent(Math.max(0, passed - 1));
      }),
    [],
  );
  return { ref, current };
}
