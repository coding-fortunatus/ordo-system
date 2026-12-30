import { createFileRoute } from "@tanstack/react-router";
import PaymentAnalyticsPage from "@/pages/platform/payment-analytics";

export const Route = createFileRoute("/_platform/_console/console/billing/analytics")({
  head: () => ({ meta: [{ title: "Payment analytics | Ordo console" }] }),
  component: PaymentAnalyticsPage,
});
