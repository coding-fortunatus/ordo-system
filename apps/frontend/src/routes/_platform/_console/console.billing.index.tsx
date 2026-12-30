import { createFileRoute } from "@tanstack/react-router";
import type { InvoiceFilter } from "@/api/billing";
import { str } from "@/lib/search";
import ConsoleBillingPage, { type BillingSearch } from "@/pages/platform/billing";

const FILTERS = ["open", "paid", "void", "overdue"];

export const Route = createFileRoute("/_platform/_console/console/billing/")({
  head: () => ({ meta: [{ title: "Billing | Ordo console" }] }),
  validateSearch: (search: Record<string, unknown>): BillingSearch => {
    const status = str(search.status);
    const school = Number(search.school);
    return {
      status: status && FILTERS.includes(status) ? (status as InvoiceFilter) : undefined,
      school: Number.isInteger(school) && school > 0 ? school : undefined,
    };
  },
  component: function BillingRoute() {
    return <ConsoleBillingPage search={Route.useSearch()} />;
  },
});
