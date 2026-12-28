import { LinkButton } from "../components/Button";
import { Eyebrow } from "../components/Eyebrow";
import { Page } from "../components/Page";
import { Section } from "../components/Section";

export default function NotFound() {
  return (
    <Page tone="bone">
      <Section className="v2-message">
        <div className="v2-wrap">
          <Eyebrow>Not found</Eyebrow>
          <h1 className="v2-display">This page is not here.</h1>
          <p className="v2-lead v2-soft">The address may be wrong, or the page may have moved.</p>
          <LinkButton path="/">Go to the home page</LinkButton>
        </div>
      </Section>
    </Page>
  );
}
