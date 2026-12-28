import { Button } from "../components/Button";
import { Eyebrow } from "../components/Eyebrow";
import { Page } from "../components/Page";
import { Section } from "../components/Section";
import { TextLink } from "../components/TextLink";

/** Shown when a page of the site fails to open. */
export default function Problem({ onRetry }: { onRetry: () => void }) {
  return (
    <Page tone="bone">
      <Section className="v2-message">
        <div className="v2-wrap">
          <Eyebrow>Something went wrong</Eyebrow>
          <h1 className="v2-display">This page did not open.</h1>
          <p className="v2-lead v2-soft">Try again in a moment. If it keeps happening, please tell us.</p>
          <div className="v2-message-actions">
            <Button onClick={onRetry}>Try again</Button>
            <TextLink path="/">Go to the home page</TextLink>
          </div>
        </div>
      </Section>
    </Page>
  );
}
