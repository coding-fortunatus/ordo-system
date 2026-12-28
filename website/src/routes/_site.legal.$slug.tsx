import { createFileRoute, notFound } from "@tanstack/react-router";
import { loadLegalPage } from "@/v2/content/legal";
import { pageHead } from "@/v2/pageHead";
import Legal from "@/v2/pages/Legal";

export const Route = createFileRoute("/_site/legal/$slug")({
  // Reads a file that ships with the site; nothing is requested elsewhere.
  loader: async ({ params }) => {
    const page = await loadLegalPage(params.slug);
    if (!page) throw notFound();
    return page;
  },
  head: ({ loaderData, params }) => {
    if (!loaderData) return {};
    const { title, version, status } = loaderData;
    const { meta, links } = pageHead(title, `${title} for Ordo. Version ${version}. ${status}.`, `/legal/${params.slug}`);
    // Drafts stay out of search results, as they stay out of the sitemap.
    return { meta: status === "Approved" ? meta : [...meta, { name: "robots", content: "noindex" }], links };
  },
  component: function LegalRoute() {
    return <Legal page={Route.useLoaderData()} />;
  },
});
