import { defineHastPlugin } from "satteri";

/** Headings and tables as the legal pages need them. Used by astro.config.ts. */
export const legalMarkdown = defineHastPlugin({
  name: "legal-pages",
  element: [
    {
      filter: ["h1", "h2", "h3", "h4", "h5", "h6"],
      visit(node, ctx) {
        ctx.setProperty(
          node,
          "id",
          ctx
            .textContent(node)
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, ""),
        );
      },
    },
    {
      // The box is a keyboard stop because wide tables scroll inside it.
      filter: ["table"],
      visit(node, ctx) {
        const [head] = node.children.filter((child) => child.type === "element" && child.tagName === "thead");
        const names = head && ctx.textContent(head).trim().split(/\s*\n\s*/).join(", ");
        ctx.wrapNode(node, {
          type: "element",
          tagName: "div",
          properties: { className: ["v2-scroll"], role: "region", tabIndex: 0, ariaLabel: `Table: ${names}` },
          children: [],
        });
      },
    },
  ],
});
