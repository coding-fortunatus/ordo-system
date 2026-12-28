import { createFileRoute } from "@tanstack/react-router";
import { PRICING_LEAD, PRICING_TITLE } from "@/v2/content/plans";
import { pageHead } from "@/v2/pageHead";
import Pricing from "@/v2/pages/Pricing";

export const Route = createFileRoute("/v2/pricing")({
  head: () => pageHead("Pricing", `${PRICING_TITLE} ${PRICING_LEAD}`),
  component: Pricing,
});
