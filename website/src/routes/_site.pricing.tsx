import { createFileRoute } from "@tanstack/react-router";
import { searchHead } from "@/v2/pageHead";
import Pricing from "@/v2/pages/Pricing";

export const Route = createFileRoute("/_site/pricing")({
  head: () => searchHead("/pricing"),
  component: Pricing,
});
