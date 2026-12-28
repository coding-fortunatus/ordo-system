import { useId, useState } from "react";
import type { Question } from "../content/questions";

/** Numbered questions, one answer open at a time. */
export function Accordion({ items }: { items: Question[] }) {
  const id = useId();
  const [open, setOpen] = useState<number | null>(0);
  return (
    <div className="v2-accordion">
      {items.map((item, i) => {
        const isOpen = open === i;
        return (
          <div key={item.question} className="v2-tone-mist" data-open={isOpen || undefined}>
            <h3>
              <button
                type="button"
                id={`${id}-q${i}`}
                aria-expanded={isOpen}
                aria-controls={`${id}-a${i}`}
                onClick={() => setOpen(isOpen ? null : i)}
              >
                <span className="v2-soft" aria-hidden="true">
                  {String(i + 1).padStart(2, "0")}
                </span>
                {item.question}
                <i aria-hidden="true" />
              </button>
            </h3>
            <div id={`${id}-a${i}`} role="region" aria-labelledby={`${id}-q${i}`} className="v2-answer">
              <div>
                <p className="v2-soft">{item.answer}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
