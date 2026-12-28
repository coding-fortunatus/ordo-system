/*
 * Turns the legal drafts beside this file into the pages the site shows.
 * Run it after changing any of them, then commit what it writes:
 *
 *   node src/v2/content/legal/build.mjs
 *
 * The words are never changed. Anything in square brackets is an open item
 * and is marked so it can be found and settled before sign-off.
 */

import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { Marked } from "marked";

const here = new URL("./", import.meta.url);
const STATUS = { draft: "Draft, awaiting sign-off", approved: "Approved" };
/** An open item may hold a smaller one, which is marked along with it. */
const OPEN_ITEM = /\[(?:[^[\]]|\[[^[\]]*\])+\]/g;

const plain = (html) => html.replace(/<[^>]+>/g, "");

function slugify(html) {
  return plain(html)
    .replace(/&[a-z0-9#]+;/gi, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** The drafts only use plain `key: value` lines at the top. */
function readDraft(name) {
  const [, top, body] = readFileSync(new URL(name, here), "utf8").match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  const facts = Object.fromEntries(
    top.split("\n").map((line) => {
      const [key, ...rest] = line.split(":");
      return [key.trim(), rest.join(":").trim().replace(/^"(.*)"$/, "$1")];
    }),
  );
  return { facts, body };
}

function render(body) {
  const headings = [];
  const marked = new Marked({
    renderer: {
      heading({ tokens, depth }) {
        const text = this.parser.parseInline(tokens);
        const id = slugify(text);
        if (depth === 2) headings.push({ id, text: plain(text) });
        return `<h${depth} id="${id}">${text}</h${depth}>\n`;
      },
      table(token) {
        const label = plain(token.header.map((cell) => this.parser.parseInline(cell.tokens)).join(", "));
        const row = (cells, tag) =>
          `<tr>${cells.map((cell) => `<${tag}>${this.parser.parseInline(cell.tokens)}</${tag}>`).join("")}</tr>`;
        // The box is a keyboard stop because wide tables scroll inside it.
        return `<div class="v2-scroll" role="region" tabindex="0" aria-label="Table: ${label}"><table><thead>${row(token.header, "th")}</thead><tbody>${token.rows.map((cells) => row(cells, "td")).join("")}</tbody></table></div>\n`;
      },
    },
  });
  const html = marked.parse(body);
  const openItems = html.split("[").length - 1;
  return { html: html.replace(OPEN_ITEM, (item) => `<mark>${item}</mark>`), headings, openItems };
}

mkdirSync(new URL("pages/", here), { recursive: true });

for (const name of readdirSync(here).filter((file) => file.endsWith(".md"))) {
  const { facts, body } = readDraft(name);
  const { html, headings, openItems } = render(body);
  if (openItems !== Number(facts.open_items)) {
    throw new Error(`${name} says ${facts.open_items} open items, but ${openItems} were found.`);
  }
  if (!STATUS[facts.status]) throw new Error(`${name} has an unknown status: ${facts.status}`);
  const page = {
    title: facts.title,
    version: facts.version,
    status: STATUS[facts.status],
    effective: facts.effective_date === "null" ? "[Effective date]" : facts.effective_date,
    headings,
    html,
  };
  writeFileSync(
    new URL(`pages/${facts.slug}.ts`, here),
    `// Written by ../build.mjs from ../${name}. Change that file, not this one.\nimport type { LegalPage } from "../index";\n\nexport default ${JSON.stringify(page, null, 2)} satisfies LegalPage;\n`,
  );
  console.log(`${facts.slug}: ${headings.length} headings, ${openItems} open items`);
}
