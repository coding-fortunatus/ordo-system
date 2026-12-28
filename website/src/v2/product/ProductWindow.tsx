import { Picture } from "./Picture";
import { SAMPLE_NOTE } from "./samples";

/*
 * Pictures of the real Ordo dashboard, taken with made-up data. A picture's
 * file name is its stage and its width in pixels. Take them again whenever
 * those pages of the dashboard change.
 */
const FILES = import.meta.glob<string>("../assets/screens/*.webp", { eager: true, query: "?url", import: "default" });
const file = (screen: string, width: number) => FILES[`../assets/screens/${screen}-${width}.webp`];

const STAGES = [
  { name: "Records", screen: "records" },
  { name: "Timetable", screen: "timetable" },
  { name: "Halls", screen: "halls" },
  { name: "Seats", screen: "seats" },
  { name: "Documents", screen: "documents" },
];

export const STAGE_COUNT = STAGES.length;

/** The Ordo dashboard. `stage` runs from 0 to 4; each screen wipes over the last. */
export function ProductWindow({ stage }: { stage: number }) {
  const state = (i: number) => (i < stage ? "done" : i === stage ? "now" : undefined);
  return (
    <Picture
      className="v2-window v2-tone-bone"
      label="The Ordo dashboard with sample data, moving through five stages: records, timetable, halls, seats and documents"
    >
      <p className="v2-window-note v2-small v2-soft">{SAMPLE_NOTE}</p>
      <ol className="v2-window-stages">
        {STAGES.map(({ name }, i) => (
          <li key={name} data-state={state(i)}>
            {name}
          </li>
        ))}
      </ol>
      <div className="v2-window-main">
        <div className="v2-window-progress">
          <b data-hero-progress />
        </div>
        {STAGES.map(({ name, screen }, i) => (
          <picture key={name} data-state={state(i)}>
            <source media="(max-width: 639px)" srcSet={file(screen, 780)} />
            <img
              src={file(screen, 1280)}
              srcSet={`${file(screen, 1280)} 1280w, ${file(screen, 2240)} 2240w`}
              sizes="(max-width: 1200px) 100vw, 1120px"
              width={1280}
              height={760}
              alt=""
              decoding="async"
              fetchPriority={i === 0 ? undefined : "low"}
            />
          </picture>
        ))}
      </div>
    </Picture>
  );
}
