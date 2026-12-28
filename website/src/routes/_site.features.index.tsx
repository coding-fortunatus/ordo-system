import { createFileRoute } from "@tanstack/react-router";
import { searchHead } from "@/v2/pageHead";
import Modules from "@/v2/pages/Modules";

export const Route = createFileRoute("/_site/features/")({
  head: () => searchHead("/features"),
  component: Modules,
});
