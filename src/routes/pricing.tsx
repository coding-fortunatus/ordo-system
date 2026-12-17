import { createFileRoute } from "@tanstack/react-router";
import { getPlans } from "@/lib/site-api";
import PricingPage from "@/pages/pricing";

export const Route = createFileRoute("/pricing")({
  loader: () => getPlans(),
  staleTime: 5 * 60 * 1000,
  head: () => ({
    meta: [
      { title: "Pricing | Ordo" },
      {
        name: "description",
        content: "Ordo plans for your institution, priced per academic session.",
      },
    ],
  }),
  component: function Pricing() {
    const { plans, notes } = Route.useLoaderData();
    return <PricingPage plans={plans} notes={notes} />;
  },
});
