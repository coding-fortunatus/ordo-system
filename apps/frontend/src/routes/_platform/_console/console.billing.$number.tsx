import { createFileRoute } from "@tanstack/react-router";
import ConsoleInvoicePage from "@/pages/platform/billing-invoice";

export const Route = createFileRoute("/_platform/_console/console/billing/$number")({
  head: ({ params }) => ({ meta: [{ title: `${params.number} | Ordo console` }] }),
  component: function InvoiceRoute() {
    const { number } = Route.useParams();
    return <ConsoleInvoicePage key={number} number={number} />;
  },
});
