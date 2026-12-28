import { useEffect, useRef } from "react";
import { SiteLink } from "../../components/SiteLink";
import { MODULES, MODULE_SLUGS, type ModuleSlug } from "../../content/modules";

/** Five small squares, one a stage, with the current one filled. */
export function StageStrip({ current }: { current: ModuleSlug }) {
  const list = useRef<HTMLUListElement>(null);

  // On phones the strip scrolls sideways: bring the current stage into view
  // when it starts out of sight.
  useEffect(() => {
    const el = list.current;
    const now = el?.querySelector<HTMLElement>("[aria-current]");
    if (!el || !now) return;
    const hidden = now.getBoundingClientRect().right - el.getBoundingClientRect().right;
    if (hidden > 0) el.scrollLeft += hidden;
  }, [current]);

  return (
    <nav className="v2-strip" aria-label="Stages">
      <ul ref={list}>
        {MODULE_SLUGS.map((slug) => (
          <li key={slug}>
            <SiteLink path={`/features/${slug}`} aria-current={slug === current ? "page" : undefined}>
              <i aria-hidden="true" />
              {MODULES[slug].name}
            </SiteLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
