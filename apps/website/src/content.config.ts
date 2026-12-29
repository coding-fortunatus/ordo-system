import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

/** The legal drafts. src/v2/content/legal/index.ts turns them into pages. */
const legal = defineCollection({
  loader: glob({ pattern: "*.md", base: "./src/v2/content/legal" }),
  schema: z.object({
    title: z.string(),
    slug: z.string(),
    version: z.string(),
    status: z.enum(["draft", "approved"]),
    reviewed_by_counsel: z.boolean(),
    effective_date: z.coerce.string().nullable(),
    open_items: z.number(),
  }),
});

export const collections = { legal };
