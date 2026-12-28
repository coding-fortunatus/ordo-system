import type { ReactNode } from "react";
import { Eyebrow } from "../../components/Eyebrow";
import { Reveal } from "../../components/Reveal";
import { Section } from "../../components/Section";
import { HOW_WE_WORK } from "../../content/home";

/** A flat diamond, twice as wide as it is deep. `x` is its centre, `top` its highest point. */
function diamond(x: number, top: number, half: number) {
  return `M${x} ${top}l${half} ${half / 2}-${half} ${half / 2}-${half}-${half / 2}z`;
}

function Line({ d }: { d: string }) {
  return <path d={d} pathLength={1} />;
}

/** A slab: its top face, then the edge below it. */
function Slab({ x, top, half, depth }: { x: number; top: number; half: number; depth: number }) {
  return (
    <>
      <Line d={`M${x - half} ${top + half / 2}v${depth}l${half} ${half / 2} ${half}-${half / 2}v-${depth}`} />
      <Line d={diamond(x, top, half)} />
    </>
  );
}

const TILES = Array.from({ length: 16 }, (_, i) => ({ column: i % 4, row: Math.floor(i / 4) }));

const DRAWINGS: Record<(typeof HOW_WE_WORK.traits)[number]["name"], ReactNode> = {
  // A stack of plans with the open item on top.
  Clear: (
    <svg viewBox="0 0 300 270" aria-hidden="true" focusable="false">
      {[130, 95, 60, 18].map((top) => (
        <Slab key={top} x={150} top={top} half={110} depth={8} />
      ))}
      <path className="v2-drawing-seat" d={diamond(150, 66, 24)} />
    </svg>
  ),
  // Steps locked in place, one after another.
  Dependable: (
    <svg viewBox="0 0 300 220" aria-hidden="true" focusable="false">
      {[0, 1, 2, 3].map((i) => (
        <Slab key={i} x={60 + 52 * i} top={30 + 30 * i} half={42} depth={14} />
      ))}
      {[0, 1, 2, 3].map((i) => (
        <Line key={i} d={`M${60 + 52 * i} ${26 + 30 * i}v-20`} />
      ))}
      <path className="v2-drawing-seat" d={diamond(216, 122, 18)} />
    </svg>
  ),
  // A plan with every place accounted for.
  Deliberate: (
    <svg viewBox="0 0 300 220" aria-hidden="true" focusable="false">
      <Slab x={150} top={40} half={130} depth={12} />
      {TILES.map(({ column, row }) => {
        const d = diamond(150 + 28 * (row - column), 60 + 14 * (row + column), 22);
        return row === 2 && column === 1 ? (
          <path key={d} className="v2-drawing-seat" d={d} />
        ) : (
          <Line key={d} d={d} />
        );
      })}
    </svg>
  ),
};

export function HowWeWork() {
  return (
    <Section seam>
      <div className="v2-wrap">
        <Reveal className="v2-statement-head">
          <Eyebrow>{HOW_WE_WORK.label}</Eyebrow>
          <h2 className="v2-title">
            {HOW_WE_WORK.title} <span className="v2-soft">{HOW_WE_WORK.lead}</span>
          </h2>
        </Reveal>
        <div className="v2-traits">
          {HOW_WE_WORK.traits.map((trait, i) => (
            <Reveal key={trait.name} order={i}>
              <div className="v2-drawing v2-tone-ink">{DRAWINGS[trait.name]}</div>
              <h3 className="v2-subtitle">{trait.name}</h3>
              <p className="v2-soft">{trait.text}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </Section>
  );
}
