import { LinkButton } from "../../components/Button";
import { GridBackground } from "../../components/Section";
import { HERO } from "../../content/home";
import { ProductWindow } from "../../product/ProductWindow";

/** The opening, the five stages of the plan, then the statement. */
export function Hero() {
  return (
    <section className="v2-hero v2-tone-ink">
      <div className="v2-hero-stage">
        <GridBackground />
        {HERO.files.map((name) => (
          <div key={name} className="v2-hero-file" aria-hidden="true">
            <div className="v2-file">
              {name}
              <i />
              <i />
              <i />
            </div>
          </div>
        ))}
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
            <ProductWindow stage={0} />
          </div>
        </div>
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
