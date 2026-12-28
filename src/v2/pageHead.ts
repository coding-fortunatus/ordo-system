import share from "./assets/share.png";
import { SITE_URL } from "./config";
import type { Question } from "./content/questions";

/** Title, description and what a shared link shows, for one page's route. */
export function pageHead(title: string, description: string) {
  const full = title.includes("Ordo") ? title : `${title} | Ordo`;
  return {
    meta: [
      { title: full },
      { name: "description", content: description },
      { property: "og:title", content: full },
      { property: "og:description", content: description },
    ],
  };
}

/** The same on every page. */
export const SHARING_META = [
  { property: "og:type", content: "website" },
  { property: "og:site_name", content: "Ordo" },
  { property: "og:image", content: `${SITE_URL}${share}` },
  { property: "og:image:width", content: "1200" },
  { property: "og:image:height", content: "630" },
  { property: "og:image:alt", content: "Examination planning, from timetable to seat. A hall of seats with one marked in green." },
  { name: "twitter:card", content: "summary_large_image" },
];

/** Tells search engines about the questions on a page. Use it on one page only. */
export function questionsData(questions: Question[]) {
  return {
    type: "application/ld+json",
    children: JSON.stringify({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: questions.map(({ question, answer }) => ({
        "@type": "Question",
        name: question,
        acceptedAnswer: { "@type": "Answer", text: answer },
      })),
    }),
  };
}
