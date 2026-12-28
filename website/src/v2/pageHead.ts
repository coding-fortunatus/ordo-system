import share from "./assets/share.png";
import { SITE_URL } from "./config";
import type { Question } from "./content/questions";
import { CONTACT_EMAIL, FOOTER_LINE, SOCIAL_LINKS } from "./content/site";

/** Full public address of a site path. */
export const publicAddress = (path: string) => `${SITE_URL}${path}`;

/** The picture a shared link shows, the same on every page. */
export const SHARING_PICTURE = {
  address: publicAddress(share.src),
  width: 1200,
  height: 630,
  alt: "Examination planning, from timetable to seat. A hall of seats with one marked in green.",
};

const dataFor = (data: object) => JSON.stringify({ "@context": "https://schema.org", ...data });

/** Tells search engines who runs the site. Use it on Home only. */
export function companyData() {
  const id = `${SITE_URL}/#ordo`;
  return dataFor({
    "@graph": [
      {
        "@type": "Organization",
        "@id": id,
        name: "Ordo",
        url: publicAddress("/"),
        logo: publicAddress("/apple-touch-icon.png"),
        description: FOOTER_LINE,
        email: CONTACT_EMAIL,
        sameAs: SOCIAL_LINKS.map(({ href }) => href),
      },
      { "@type": "WebSite", name: "Ordo", url: publicAddress("/"), publisher: { "@id": id } },
    ],
  });
}

/** Tells search engines about the questions on a page. Use it on one page only. */
export function questionsData(questions: Question[]) {
  return dataFor({
    "@type": "FAQPage",
    mainEntity: questions.map(({ question, answer }) => ({
      "@type": "Question",
      name: question,
      acceptedAnswer: { "@type": "Answer", text: answer },
    })),
  });
}
