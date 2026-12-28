import { useEffect, useRef } from "react";

/**
 * Rises 16 and fades in, once. The server sends everything visible; only
 * elements still below the screen are hidden after load, so nothing flashes
 * and the page reads in full without JavaScript. The attribute is
 * data-v2-reveal because the old stylesheet hides anything with data-reveal
 * (and data-draw, data-grow and data-fill): don't use those names in v2.
 */
export function useReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !("IntersectionObserver" in window)) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (el.getBoundingClientRect().top < window.innerHeight) return;

    el.dataset.v2Reveal = "waiting";
    const observer = new IntersectionObserver(
      ([entry]) => {
        // Also shows anything jumped past, e.g. by an in-page link.
        if (!entry.isIntersecting && entry.boundingClientRect.top > 0) return;
        el.dataset.v2Reveal = "shown";
        observer.disconnect();
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      delete el.dataset.v2Reveal;
    };
  }, []);

  return ref;
}
