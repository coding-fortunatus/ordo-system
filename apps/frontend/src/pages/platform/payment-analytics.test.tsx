import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import type { PaymentAnalytics } from "@/api/billing";
import { platformApi } from "@/lib/api";
import { ok, renderWithQuery } from "@/test/render";
import PaymentAnalyticsPage from "./payment-analytics";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: ReactNode }) => <a href="#">{children}</a>,
}));

const DATA: PaymentAnalytics = {
  months: [
    { month: "2026-08-01", invoiced_kobo: 100_000_00, received_kobo: 0, tax_kobo: 0 },
    { month: "2026-09-01", invoiced_kobo: 0, received_kobo: 70_000_00, tax_kobo: 5_000_00 },
  ],
  invoiced_kobo: 100_000_00, received_kobo: 70_000_00, tax_kobo: 5_000_00, settled_kobo: 75_000_00,
  paid_invoices: 4, paid_on_time: 3, average_days_to_pay: 12,
  methods: [
    { kind: "checkout", total_kobo: 70_000_00 }, { kind: "transfer", total_kobo: 0 },
    { kind: "manual", total_kobo: 0 }, { kind: "withholding", total_kobo: 5_000_00 },
  ],
  owed_kobo: 25_000_00,
  ageing: { not_due: 10_000_00, days_30: 15_000_00, days_60: 0, older: 0 },
  schools: [{ id: 1, name: "Unilag", received_kobo: 70_000_00, owed_kobo: 25_000_00 }],
  school_count: 1,
};

function serve(data: PaymentAnalytics) {
  return vi.spyOn(platformApi, "get").mockImplementation(async (url: string) =>
    ok(url === "/billing/analytics/" ? data : { configured: true, live: true, not_billed: [], stuck_events: [] }),
  );
}

describe("PaymentAnalyticsPage", () => {
  it("shows the totals, what is late and each school", async () => {
    const get = serve(DATA);
    renderWithQuery(<PaymentAnalyticsPage />);

    expect(await screen.findByText("75% settled so far")).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith("/billing/analytics/", { params: { months: 12 } });
    expect(screen.getByText("3 of 4 paid on time")).toBeInTheDocument();
    expect(screen.getByText(/15,000.* is late/)).toBeInTheDocument();
    expect(screen.getByText("September 2026").closest("tr")).toHaveTextContent("70,000");
    expect(screen.getByText("Unilag").closest("tr")).toHaveTextContent("25,000");
  });

  it("says so when there is nothing yet", async () => {
    serve({
      ...DATA,
      months: DATA.months.map((m) => ({ ...m, invoiced_kobo: 0, received_kobo: 0, tax_kobo: 0 })),
      invoiced_kobo: 0, schools: [], school_count: 0, paid_invoices: 0, average_days_to_pay: null,
    });
    renderWithQuery(<PaymentAnalyticsPage />);

    expect(await screen.findByText("No invoices or payments in this period.")).toBeInTheDocument();
    expect(screen.getByText("No data yet")).toBeInTheDocument();
    expect(screen.getByText("No school has paid or owes anything.")).toBeInTheDocument();
  });
});
