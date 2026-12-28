import { useEffect, useState } from "react";

/** True once the page has moved more than 24 pixels. */
export function useScrolled(): boolean {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 24);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  return scrolled;
}

/**
 * True while a green button in the page is on screen, so the header can keep
 * its own outlined: only one Signal action shows at a time. `initial` is
 * what the server renders.
 */
export function useSignalActionVisible(initial: boolean): boolean {
  const [visible, setVisible] = useState(initial);
  useEffect(() => {
    const actions = document.querySelectorAll("main [data-signal-action]");
    if (!actions.length) {
      setVisible(false);
      return;
    }
    const onScreen = new Set<Element>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) onScreen.add(entry.target);
          else onScreen.delete(entry.target);
        }
        setVisible(onScreen.size > 0);
      },
      // A button under the 72 pixel header counts as gone.
      { rootMargin: "-72px 0px 0px 0px" },
    );
    actions.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);
  return visible;
}
