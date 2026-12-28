import { useEffect, useState } from "react";
import type { DemoKind } from "@/lib/demo-request";
import { EmailLink, SocialLinks } from "../../components/ContactLinks";
import { DEMO_CHOICES, readDemoKind } from "../../content/demo";
import { SOCIAL_NAME } from "../../content/site";
import { DemoForm } from "./DemoForm";

/**
 * The three choices, what happens next and the form. The address holds the
 * choice, so ?kind=setup or ?kind=question opens the page on it.
 */
export function DemoPanel() {
  const [kind, setKind] = useState<DemoKind>("demo");
  const choice = DEMO_CHOICES.find((item) => item.kind === kind) ?? DEMO_CHOICES[0];

  useEffect(() => {
    const asked = readDemoKind(new URLSearchParams(window.location.search).get("kind"));
    if (asked) setKind(asked);
  }, []);

  const choose = (next: DemoKind) => {
    setKind(next);
    window.history.replaceState(window.history.state, "", next === "demo" ? window.location.pathname : `?kind=${next}`);
  };

  return (
    <>
      <fieldset className="v2-choices">
        <legend className="v2-sr-only">What would you like to do?</legend>
        {DEMO_CHOICES.map((item) => (
          <label key={item.kind}>
            <input
              type="radio"
              name="kind"
              value={item.kind}
              checked={item === choice}
              onChange={() => choose(item.kind)}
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
    </>
  );
}
