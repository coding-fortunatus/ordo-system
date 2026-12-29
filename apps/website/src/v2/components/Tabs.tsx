import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

interface TabsProps {
  label: string;
  names: string[];
  /** Words for the back and next buttons, such as "role". */
  item: string;
  children: (index: number) => ReactNode;
}

/** Square tabs joined to one panel, with back and next buttons and a count. */
export function Tabs({ label, names, item, children }: TabsProps) {
  const id = useId();
  const tabs = useRef<Array<HTMLButtonElement | null>>([]);
  const [active, setActive] = useState(0);
  // Nothing slides in until the visitor changes something.
  const [moved, setMoved] = useState(false);

  const go = (index: number, focus = false) => {
    const next = (index + names.length) % names.length;
    setActive(next);
    setMoved(true);
    const tab = tabs.current[next];
    const list = tab?.parentElement;
    if (focus) tab?.focus({ preventScroll: true });
    // Bring the tab into view sideways without moving the page.
    if (tab && list) list.scrollTo({ left: tab.offsetLeft - list.offsetLeft - 24 });
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const target = { ArrowRight: active + 1, ArrowLeft: active - 1, Home: 0, End: names.length - 1 }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    go(target, true);
  };

  return (
    <div className="v2-tabs">
      <div role="tablist" aria-label={label} className="v2-tablist" onKeyDown={onKeyDown}>
        {names.map((name, i) => (
          <button
            key={name}
            ref={(el) => {
              tabs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`${id}-tab-${i}`}
            aria-selected={i === active}
            aria-controls={`${id}-panel`}
            tabIndex={i === active ? 0 : -1}
            onClick={() => go(i)}
          >
            {name}
          </button>
        ))}
      </div>
      <div
        role="tabpanel"
        id={`${id}-panel`}
        aria-labelledby={`${id}-tab-${active}`}
        tabIndex={0}
        className="v2-tabpanel v2-tone-ink"
        data-moved={moved || undefined}
      >
        {children(active)}
      </div>
      <div className="v2-tabs-end">
        <span aria-hidden="true">
          {active + 1} / {names.length}
        </span>
        <div>
          <button type="button" className="v2-square" aria-label={`Previous ${item}`} onClick={() => go(active - 1)}>
            <Arrow back />
          </button>
          <button type="button" className="v2-square" aria-label={`Next ${item}`} onClick={() => go(active + 1)}>
            <Arrow />
          </button>
        </div>
      </div>
    </div>
  );
}

function Arrow({ back = false }: { back?: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <path d={back ? "M15 8H2M7 3 2 8l5 5" : "M1 8h13M9 3l5 5-5 5"} />
    </svg>
  );
}
