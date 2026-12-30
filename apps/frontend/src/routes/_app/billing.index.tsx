import { createFileRoute } from "@tanstack/react-router";
import { RequireBilling } from "@/components/route-guards";
import BillingPage from "@/pages/billing";

export const Route = createFileRoute("/_app/billing/")({
  head: () => ({ meta: [{ title: "Billing | Ordo" }] }),
  component: () => (
    <RequireBilling>
      <BillingPage />
    </RequireBilling>
  ),
});
