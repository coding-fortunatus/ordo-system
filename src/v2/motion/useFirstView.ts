import { useEffect, useRef } from "react";

/**
 * For pictures that play once, by CSS, the first time they are seen. In view
 * at load they simply play. Further down the page they are held empty until
 * they arrive; without scripts they have already finished.
 */
export function useFirstView<T extends Element>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || el.getBoundingClientRect().top < window.innerHeight) return;
    el.setAttribute("data-v2-held", "");
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        el.removeAttribute("data-v2-held");
        observer.disconnect();
      },
      { threshold: 0.2 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return ref;
}
