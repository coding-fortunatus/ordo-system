/*
 * The one home for the contact email, social addresses and shared links.
 * Nothing else in src/v2 may repeat them, except the legal files.
 */

export const CONTACT_EMAIL = "inboxordo@gmail.com";

export const SOCIAL_LINKS = [
  { label: "LinkedIn", href: "https://www.linkedin.com/company/ordo-ems" },
  { label: "Instagram", href: "https://www.instagram.com/ordoems" },
  { label: "Facebook", href: "https://www.facebook.com/profile.php?id=61595403505151" },
  { label: "X", href: "https://x.com/ordoems" },
] as const;

/** The same name on Instagram and X. */
export const SOCIAL_NAME = "@ordoems";

export interface PageLink {
  label: string;
  path: string;
}

export const MAIN_LINKS: PageLink[] = [
  { label: "Why Ordo", path: "/why" },
  { label: "Modules", path: "/features" },
  { label: "Pricing", path: "/pricing" },
  { label: "Demo", path: "/demo" },
];

export const FOOTER_GROUPS: Array<{ label: string; links: PageLink[] }> = [
  {
    label: "Product",
    links: [
      { label: "Modules", path: "/features" },
      { label: "Pricing", path: "/pricing" },
    ],
  },
  {
    label: "Company",
    links: [
      { label: "Why Ordo", path: "/why" },
      { label: "Demo", path: "/demo" },
    ],
  },
];

export const LEGAL_LINKS: PageLink[] = [
  { label: "Privacy", path: "/legal/privacy" },
  { label: "Terms of use", path: "/legal/terms" },
  { label: "Cookies", path: "/legal/cookies" },
  { label: "Security", path: "/legal/security" },
  { label: "Acceptable use", path: "/legal/acceptable-use" },
  { label: "Sub-processors", path: "/legal/sub-processors" },
  { label: "Fees and refunds", path: "/legal/fees" },
  { label: "Data retention", path: "/legal/data-retention" },
];

export const FOOTER_LINE =
  "Examination planning, from timetable to seat. One coordinated plan for institutions and their examination offices.";

/** Bracketed items stay until the owner supplies them. */
export const LEGAL_LINE = "© 2026 [Ordo legal entity name], RC [number], [registered address]";

export const CLOSING = {
  label: "Next step",
  title: ["Plan with clarity.", "Act with confidence."],
  listTitle: "Send us four things.",
  list: [
    "A sample examination calendar",
    "Rough student and course numbers",
    "Your list of venues",
    "Where your records come from today",
  ],
} as const;
