import { useEffect, useState, type CSSProperties } from "react";
import { LinkButton } from "../../components/Button";
import { GridBackground } from "../../components/Section";
import { HERO } from "../../content/home";
import { useOpening } from "../../motion/opening";
import { SCENE_QUERIES } from "../../motion/sceneQueries";
import { useScene } from "../../motion/useScene";
import { ProductWindow, STAGE_COUNT } from "../../product/ProductWindow";

/** How far off the grid each file floats before it settles, in pixels. */
const LOOSE = [
  [-31, 19],
  [23, -25],
  [37, -21],
  [-27, 29],
];

/** The opening, the five stages of the plan, then the statement. */
export function Hero() {
  const [stage, setStage] = useState(0);
  const section = useScene<HTMLElement>("hero", setStage);
  useOpening();

  // Standing still, the window shows the finished plan.
  useEffect(() => {
    if (!window.matchMedia(SCENE_QUERIES.hero).matches) setStage(STAGE_COUNT - 1);
  }, []);

  return (
    <section ref={section} className="v2-hero v2-tone-ink">
      <div className="v2-hero-stage">
        <GridBackground />
        {HERO.files.map((name, i) => (
          <div
            key={name}
            className="v2-hero-file"
            aria-hidden="true"
            style={{ "--order": i, "--off-x": `${LOOSE[i][0]}px`, "--off-y": `${LOOSE[i][1]}px` } as CSSProperties}
          >
            <div className="v2-file">
              {name}
              <i />
              <i />
              <i />
            </div>
          </div>
        ))}
        <ul className="v2-hero-status" aria-hidden="true">
          {HERO.status.map((line, i) => (
            <li key={line} style={{ "--order": i } as CSSProperties}>
              {line}
            </li>
          ))}
        </ul>
        <div className="v2-hero-copy">
          <div>
            <h1 className="v2-display">
              {HERO.title[0]} <br />
              {HERO.title[1]}
            </h1>
            <p className="v2-lead v2-soft">{HERO.lead}</p>
            <LinkButton path="/demo" look="signal">
              Book a demo
            </LinkButton>
          </div>
        </div>
        <div className="v2-hero-window">
          <div>
            <ProductWindow stage={stage} />
          </div>
        </div>
        <i className="v2-hero-seat" aria-hidden="true" />
        <div className="v2-hero-statement v2-tone-bone">
          <h2>
            Many lists. <br />
            One <br className="v2-phone-break" />
            examination.
          </h2>
        </div>
      </div>
    </section>
  );
}
