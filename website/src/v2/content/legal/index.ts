import { getCollection, render, type CollectionEntry } from "astro:content";

/*
 * The legal pages, made from the drafts beside this file. The words are
 * never changed. Anything in square brackets is an open item and is marked
 * so it can be found and settled before sign-off.
 */

export interface LegalPage {
  slug: string;
  title: string;
  version: string;
  approved: boolean;
  status: string;
  /** Null until the date is set. */
  effective: string | null;
  headings: Array<{ id: string; text: string }>;
  html: string;
}

/** An open item may hold a smaller one, which is marked along with it. */
const OPEN_ITEM = /\[(?:[^[\]]|\[[^[\]]*\])+\]/g;

async function toPage(entry: CollectionEntry<"legal">): Promise<LegalPage> {
  const { slug, title, version, status, effective_date, open_items } = entry.data;
  const html = entry.rendered?.html ?? "";
  const found = html.split("[").length - 1;
  if (found !== open_items) {
    throw new Error(`${entry.id}.md says ${open_items} open items, but ${found} were found.`);
  }
  const { headings } = await render(entry);
  return {
    slug,
    title,
    version,
    approved: status === "approved",
    status: status === "approved" ? "Approved" : "Draft, awaiting sign-off",
    effective: effective_date,
    headings: headings.filter(({ depth }) => depth === 2).map(({ slug: id, text }) => ({ id, text })),
    html: html.replace(OPEN_ITEM, (item) => `<mark>${item}</mark>`),
  };
}

export async function legalPages(): Promise<LegalPage[]> {
  return Promise.all((await getCollection("legal")).map(toPage));
}
