import { prefersStill } from "./onScroll";

/**
 * Rises 16 and fades in, once. Pages arrive with everything visible; only
 * elements still below the screen are hidden after load, so nothing flashes
 * and the page reads in full without JavaScript.
 */
export function revealOnScroll() {
  if (prefersStill()) return;
  const observer = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting, boundingClientRect } of entries) {
        // Also shows anything jumped past, e.g. by an in-page link.
        if (!isIntersecting && boundingClientRect.top > 0) continue;
        (target as HTMLElement).dataset.v2Reveal = "shown";
        observer.unobserve(target);
      }
    },
    { rootMargin: "0px 0px -8% 0px" },
  );
  const below = [...document.querySelectorAll<HTMLElement>(".v2-reveal")].filter(
    (el) => el.getBoundingClientRect().top >= window.innerHeight,
  );
  for (const el of below) {
    el.dataset.v2Reveal = "waiting";
    observer.observe(el);
  }
}
