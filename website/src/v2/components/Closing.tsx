import { CLOSING } from "../content/site";
import { LinkButton } from "./Button";
import { Eyebrow } from "./Eyebrow";
import { Reveal } from "./Reveal";
import { GridBackground, Seam } from "./Section";
import { TextLink } from "./TextLink";

/** The Signal panel that ends every page. The footer rises over its lower edge. */
export function Closing() {
  return (
    <section className="v2-section v2-tone-signal v2-closing">
      <Seam />
      <GridBackground size={96} />
      <Reveal className="v2-wrap v2-closing-panel">
        <div className="v2-tone-ink">
          <Eyebrow>{CLOSING.label}</Eyebrow>
          <h2 className="v2-title">
            {CLOSING.title[0]}
            <br />
            {CLOSING.title[1]}
          </h2>
          <div className="v2-closing-actions">
            <LinkButton path="/demo">Book a demo</LinkButton>
            <TextLink path="/demo" kind="question">
              Ask a question
            </TextLink>
          </div>
        </div>
        <div className="v2-tone-bone">
          <h3 className="v2-subtitle">{CLOSING.listTitle}</h3>
          <ol>
            {CLOSING.list.map((item, i) => (
              <li key={item}>
                <span className="v2-soft" aria-hidden="true">
                  {i + 1}
                </span>
                {item}
              </li>
            ))}
          </ol>
        </div>
      </Reveal>
    </section>
  );
}
