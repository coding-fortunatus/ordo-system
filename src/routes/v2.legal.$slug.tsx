import { createFileRoute, notFound } from "@tanstack/react-router";
import { loadLegalPage } from "@/v2/content/legal";
import { pageHead } from "@/v2/pageHead";
import Legal from "@/v2/pages/Legal";

export const Route = createFileRoute("/v2/legal/$slug")({
  // Reads a file that ships with the site; nothing is requested elsewhere.
  loader: async ({ params }) => {
    const page = await loadLegalPage(params.slug);
    if (!page) throw notFound();
    return page;
  },
  head: ({ loaderData, params }) =>
    loaderData
      ? pageHead(
          loaderData.title,
          `${loaderData.title} for Ordo. Version ${loaderData.version}. ${loaderData.status}.`,
          `/legal/${params.slug}`,
        )
      : {},
  component: function LegalRoute() {
    return <Legal page={Route.useLoaderData()} />;
  },
});
