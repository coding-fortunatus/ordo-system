import { createFileRoute } from "@tanstack/react-router";
import { WHY_PAGE } from "@/v2/content/why";
import { pageHead } from "@/v2/pageHead";
import Why from "@/v2/pages/Why";

export const Route = createFileRoute("/v2/why")({
  head: () => pageHead("Why Ordo", WHY_PAGE.description),
  component: Why,
});
