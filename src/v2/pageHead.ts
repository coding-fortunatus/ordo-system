import share from "./assets/share.png";
import { BASE, SITE_URL } from "./config";
import type { Question } from "./content/questions";
import { SEARCH, type SearchPath } from "./content/search";
import { CONTACT_EMAIL, FOOTER_LINE, SOCIAL_LINKS } from "./content/site";

/** Full public address of a site path. */
export const publicAddress = (path: string) => `${SITE_URL}${path}`;

/**
 * Title, description and what a shared link shows. With a path it also names
 * the page's one official address, but only once the site is at its real
 * address: the preview must not vouch for pages that are not there yet.
 */
export function pageHead(title: string, description: string, path?: string) {
  const full = title.includes("Ordo") ? title : `${title} | Ordo`;
  const official = path && BASE === "" ? publicAddress(path) : undefined;
  return {
    meta: [
      { title: full },
      { name: "description", content: description },
      { property: "og:title", content: full },
      { property: "og:description", content: description },
      ...(official ? [{ property: "og:url", content: official }] : []),
    ],
    links: official ? [{ rel: "canonical", href: official }] : [],
  };
}

/** The same, from the list in content/search.ts. */
export function searchHead(path: SearchPath) {
  return pageHead(SEARCH[path].title, SEARCH[path].description, path);
}

/** The same on every page. */
export const SHARING_META = [
  { property: "og:type", content: "website" },
  { property: "og:site_name", content: "Ordo" },
  { property: "og:image", content: publicAddress(share) },
  { property: "og:image:width", content: "1200" },
  { property: "og:image:height", content: "630" },
  { property: "og:image:alt", content: "Examination planning, from timetable to seat. A hall of seats with one marked in green." },
  { name: "twitter:card", content: "summary_large_image" },
];

const dataFor = (data: object) => ({
  type: "application/ld+json",
  children: JSON.stringify({ "@context": "https://schema.org", ...data }),
});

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
