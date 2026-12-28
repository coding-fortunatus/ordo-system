import { Eyebrow } from "../../components/Eyebrow";
import { Figures } from "../../components/Figures";
import { Reveal } from "../../components/Reveal";
import { Section } from "../../components/Section";
import { QUOTE, QUOTE_STAMP, SHOW_QUOTE } from "../../content/quote";

export function Proof() {
  return (
    <Section tone="mist" seam>
      <div className="v2-wrap">
        <Reveal className="v2-statement-head">
          <Eyebrow>Internal testing</Eyebrow>
          <h2 className="v2-title">From a month to an afternoon.</h2>
        </Reveal>
        <Figures names={["students", "courses", "time"]} />
        {SHOW_QUOTE && <Quote />}
      </div>
    </Section>
  );
}

function Quote() {
  return (
    <Reveal>
      <figure className="v2-quote v2-tone-ink">
        {!QUOTE.approved && <p className="v2-stamp">{QUOTE_STAMP}</p>}
        <blockquote>“{QUOTE.words}”</blockquote>
        <figcaption>
          {QUOTE.logo ? (
            <img src={QUOTE.logo} alt="" width="72" height="72" />
          ) : (
            <span className="v2-logo-space">
              Logo
              <br />
              pending
            </span>
          )}
          <span>
            <strong>
              {QUOTE.name}, {QUOTE.role}
            </strong>
            <br />
            {QUOTE.institution}
          </span>
        </figcaption>
      </figure>
    </Reveal>
  );
}
