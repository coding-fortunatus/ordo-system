import { createFileRoute } from "@tanstack/react-router";
import { RequireBilling } from "@/components/route-guards";
import { str } from "@/lib/search";
import InvoicePage from "@/pages/billing/invoice";

export const Route = createFileRoute("/_app/billing/$number")({
  head: ({ params }) => ({ meta: [{ title: `${params.number} | Ordo` }] }),
  // Bachs adds ?checkout_id= when it sends a payer back here.
  validateSearch: (search: Record<string, unknown>): { checkout_id?: string } => ({
    checkout_id: str(search.checkout_id),
  }),
  component: InvoiceRoute,
});

function InvoiceRoute() {
  const { number } = Route.useParams();
  const { checkout_id } = Route.useSearch();
  return (
    <RequireBilling>
      <InvoicePage key={number} number={number} checkoutId={checkout_id} />
    </RequireBilling>
  );
}
