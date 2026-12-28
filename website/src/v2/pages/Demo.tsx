import type { DemoKind } from "@/lib/site-api";
import { EmailLink, SocialLinks } from "../components/ContactLinks";
import { Page } from "../components/Page";
import { PageTop } from "../components/PageTop";
import { Section } from "../components/Section";
import { DEMO_CHOICES, DEMO_HEAD } from "../content/demo";
import { SOCIAL_NAME } from "../content/site";
import { DemoForm } from "../sections/demo/DemoForm";

interface DemoProps {
  kind: DemoKind;
  onKindChange: (kind: DemoKind) => void;
}

/** The address holds the choice, so a link can open the page on any of them. */
export default function Demo({ kind, onKindChange }: DemoProps) {
  const choice = DEMO_CHOICES.find((item) => item.kind === kind) ?? DEMO_CHOICES[0];
  return (
    <Page tone="bone">
      <PageTop {...DEMO_HEAD} />
      <Section className="v2-pagebody">
        <div className="v2-wrap">
          <fieldset className="v2-choices">
            <legend className="v2-sr-only">What would you like to do?</legend>
            {DEMO_CHOICES.map((item) => (
              <label key={item.kind}>
                <input
                  type="radio"
                  name="kind"
                  value={item.kind}
                  checked={item === choice}
                  onChange={() => onKindChange(item.kind)}
                />
                <span className={item === choice ? "v2-tone-ink" : "v2-tone-mist"}>
                  <span className="v2-subtitle">{item.title}</span>
                  <span className="v2-soft">{item.text}</span>
                </span>
              </label>
            ))}
          </fieldset>
          <div className="v2-contact">
            <div>
              <h2 className="v2-subtitle">What happens next</h2>
              <ol className="v2-next-steps">
                {choice.next.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
              <h2 className="v2-subtitle">Other ways to reach us</h2>
              <p>
                <EmailLink className="v2-textlink" />
              </p>
              <SocialLinks className="v2-social" />
              <p className="v2-small v2-soft">On Instagram and X we are {SOCIAL_NAME}.</p>
            </div>
            <DemoForm choice={choice} />
          </div>
        </div>
      </Section>
    </Page>
  );
}
