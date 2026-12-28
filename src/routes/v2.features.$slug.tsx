import type { ComponentType } from "react";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { MODULES, isModuleSlug, type ModuleSlug } from "@/v2/content/modules";
import { pageHead } from "@/v2/pageHead";
import Documents from "@/v2/pages/modules/Documents";
import Halls from "@/v2/pages/modules/Halls";
import Records from "@/v2/pages/modules/Records";
import Seats from "@/v2/pages/modules/Seats";
import Timetable from "@/v2/pages/modules/Timetable";

/** Five pages, each its own design. */
const PAGES: Record<ModuleSlug, ComponentType> = {
  records: Records,
  timetable: Timetable,
  halls: Halls,
  seats: Seats,
  documents: Documents,
};

export const Route = createFileRoute("/v2/features/$slug")({
  loader: ({ params: { slug } }): ModuleSlug => {
    if (!isModuleSlug(slug)) throw notFound();
    return slug;
  },
  head: ({ loaderData }) =>
    loaderData ? pageHead(MODULES[loaderData].name, `${MODULES[loaderData].title} ${MODULES[loaderData].lead}`) : {},
  component: function Module() {
    const slug = Route.useLoaderData();
    const PageForSlug = PAGES[slug];
    return <PageForSlug key={slug} />;
  },
});
