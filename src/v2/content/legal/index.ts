export interface LegalPage {
  title: string;
  version: string;
  status: string;
  effective: string;
  headings: Array<{ id: string; text: string }>;
  html: string;
}

/** Each page is its own small file, loaded only when it is opened. */
const PAGES: Record<string, () => Promise<{ default: LegalPage }>> = {
  privacy: () => import("./pages/privacy"),
  terms: () => import("./pages/terms"),
  cookies: () => import("./pages/cookies"),
  security: () => import("./pages/security"),
  "acceptable-use": () => import("./pages/acceptable-use"),
  "sub-processors": () => import("./pages/sub-processors"),
  fees: () => import("./pages/fees"),
  "data-retention": () => import("./pages/data-retention"),
};

/** The page, or undefined when there is none by that name. */
export async function loadLegalPage(slug: string): Promise<LegalPage | undefined> {
  if (!Object.hasOwn(PAGES, slug)) return undefined;
  return (await PAGES[slug]()).default;
}
