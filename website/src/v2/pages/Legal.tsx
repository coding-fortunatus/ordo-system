import { EmailLink } from "../components/ContactLinks";
import { Page } from "../components/Page";
import { PageTop } from "../components/PageTop";
import type { LegalPage } from "../content/legal";

const OPEN = /^\[.+\]$/;

/** Plain text, with the headings kept in view on the left. Nothing moves here. */
export default function Legal({ page }: { page: LegalPage }) {
  return (
    <Page tone="bone">
      <PageTop label="Legal" title={page.title}>
        <dl className="v2-legal-facts">
          <div>
            <dt className="v2-label">Version</dt>
            <dd>{page.version}</dd>
          </div>
          <div>
            <dt className="v2-label">Status</dt>
            <dd>{page.status}</dd>
          </div>
          <div>
            <dt className="v2-label">Effective</dt>
            <dd>{OPEN.test(page.effective) ? <mark>{page.effective}</mark> : page.effective}</dd>
          </div>
          <div>
            <dt className="v2-label">Questions</dt>
            <dd>
              <EmailLink className="v2-inline-link" />
            </dd>
          </div>
        </dl>
      </PageTop>
      <section className="v2-tone-bone v2-legal">
        <div className="v2-wrap">
          <nav aria-labelledby="v2-on-this-page">
            <h2 id="v2-on-this-page" className="v2-label">
              On this page
            </h2>
            <ul>
              {page.headings.map(({ id, text }) => (
                <li key={id}>
                  <a href={`#${id}`} dangerouslySetInnerHTML={{ __html: text }} />
                </li>
              ))}
            </ul>
          </nav>
          {/* Our own files, turned into HTML by content/legal/build.mjs. */}
          <div className="v2-prose" dangerouslySetInnerHTML={{ __html: page.html }} />
        </div>
      </section>
    </Page>
  );
}
