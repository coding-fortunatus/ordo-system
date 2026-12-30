import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AxiosError, type AxiosResponse } from "axios";
import { type InvoiceDetail, naira, nairaInput, type PaymentRow } from "@/api/billing";
import { api, platformApi } from "@/lib/api";
import { usePlatformAuth } from "@/lib/platform-auth";
import { ok, renderWithQuery } from "@/test/render";
import ConsoleInvoicePage from "@/pages/platform/billing-invoice";
import InvoicePage from "./invoice";

vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-router")>()),
  Link: ({ children }: { children: React.ReactNode }) => <a href="/">{children}</a>,
}));
vi.mock("@/lib/platform-auth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/platform-auth")>()),
  usePlatformAuth: vi.fn(),
}));

const INVOICE: InvoiceDetail = {
  number: "ORD-2026-000001",
  school: { id: 1, name: "Unilag" },
  kind: "renewal",
  status: "open",
  total_kobo: 77_400_000,
  balance_kobo: 77_400_000,
  issued_on: "2026-08-02",
  due_on: "2026-09-01",
  suspend_on: "2026-09-15",
  is_overdue: false,
  seller: { name: "Ordo Ltd" },
  buyer: { name: "Unilag" },
  bank: { bank_name: "Nombank", account_number: "9902847361", account_name: "Ordo Ltd" },
  lines: [{ description: "Standard plan", quantity: 1, unit_kobo: 72_000_000, amount_kobo: 72_000_000 }],
  subtotal_kobo: 72_000_000,
  vat_basis_points: 750,
  vat_kobo: 5_400_000,
  period_start: "2026-09-01",
  period_end: "2027-08-31",
  paid_at: null,
  void_reason: "",
  payments: [],
  awaiting_review: false,
  events: [],
};

const PAYMENT: PaymentRow = {
  id: 7,
  school: null,
  invoice: INVOICE.number,
  kind: "manual",
  kind_label: "Recorded by hand",
  status: "confirmed",
  amount_kobo: 10_000_000,
  receipt_number: "RCT-2026-000001",
  reference: "CHQ 1",
  payer: "",
  note: "",
  received_at: "2026-08-04T12:00:00Z",
  document_id: null,
  reversal_of: null,
  checkout_id: null,
};

function serve(client: typeof api, invoice: InvoiceDetail) {
  return vi.spyOn(client, "get").mockImplementation(async (url) =>
    String(url).includes("/invoices/") ? ok(invoice) : Promise.reject(new Error("not needed")),
  );
}

const refused = (data: object) =>
  new AxiosError("no", "400", undefined, undefined, { status: 400, data, headers: {} } as AxiosResponse);

describe("money", () => {
  it("is shown to the kobo", () => {
    expect(naira(77_400_001)).toBe("₦774,000.01");
    expect(naira(-100)).toBe("-₦1.00");
    expect(nairaInput(77_400_050)).toBe("774000.50");
  });
});

describe("a school's invoice", () => {
  beforeEach(() => vi.restoreAllMocks());

  it("starts from the whole balance and shows how to pay by transfer", async () => {
    serve(api, INVOICE);
    renderWithQuery(<InvoicePage number={INVOICE.number} />);
    expect(await screen.findByLabelText("Amount (₦)")).toHaveValue("774000.00");
    expect(screen.getByText("9902847361")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Print" })).toBeInTheDocument();
  });

  it("leaves tax already claimed out of the amount, and takes no second claim", async () => {
    const claim = { ...PAYMENT, kind: "withholding" as const, status: "pending" as const, amount_kobo: 3_600_000 };
    serve(api, { ...INVOICE, awaiting_review: true, payments: [claim] });
    renderWithQuery(<InvoicePage number={INVOICE.number} />);
    expect(await screen.findByLabelText("Amount (₦)")).toHaveValue("738000.00");
    expect(screen.queryByRole("button", { name: "Send a credit note" })).not.toBeInTheDocument();
  });

  it("sends part of the balance and shows the server's refusal by the amount", async () => {
    serve(api, INVOICE);
    const post = vi
      .spyOn(api, "post")
      .mockRejectedValue(refused({ detail: "Invalid", errors: { amount: ["Over your limit."] } }));
    const user = userEvent.setup();
    renderWithQuery(<InvoicePage number={INVOICE.number} />);
    const amount = await screen.findByLabelText("Amount (₦)");
    await user.clear(amount);
    await user.type(amount, "100,000");
    await user.click(screen.getByRole("button", { name: "Pay now" }));
    expect(await screen.findByText("Over your limit.")).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith("/billing/invoices/ORD-2026-000001/pay/", { amount: "100000" });
  });

  it("never calls a payment confirmed just because the payer came back", async () => {
    serve(api, INVOICE);
    renderWithQuery(<InvoicePage number={INVOICE.number} checkoutId="chk_1" />);
    expect(await screen.findByText("Waiting for the payment to be confirmed")).toBeInTheDocument();
    expect(screen.queryByText("Payment confirmed")).not.toBeInTheDocument();
  });

  it("says so once the server has that payment, even a part payment", async () => {
    serve(api, { ...INVOICE, balance_kobo: 67_400_000, payments: [{ ...PAYMENT, checkout_id: "chk_1" }] });
    renderWithQuery(<InvoicePage number={INVOICE.number} checkoutId="chk_1" />);
    expect(await screen.findByText("Payment confirmed")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Download receipt RCT-2026-000001" })).toBeInTheDocument();
  });

  it("offers no payment once it is paid", async () => {
    serve(api, { ...INVOICE, status: "paid", balance_kobo: 0 });
    renderWithQuery(<InvoicePage number={INVOICE.number} />);
    expect(await screen.findByRole("heading", { name: /ORD-2026-000001/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Pay now" })).not.toBeInTheDocument();
  });
});

describe("the console's invoice", () => {
  beforeEach(() => vi.restoreAllMocks());
  const signedInAs = (role: "owner" | "support") =>
    vi.mocked(usePlatformAuth).mockReturnValue({
      admin: { id: 1, email: "a@ordo.app", name: "A", role },
    } as ReturnType<typeof usePlatformAuth>);

  it("gives Support nothing to change", async () => {
    signedInAs("support");
    serve(platformApi, { ...INVOICE, payments: [PAYMENT] });
    renderWithQuery(<ConsoleInvoicePage number={INVOICE.number} />);
    await screen.findByRole("heading", { name: /ORD-2026-000001/ });
    for (const name of ["Record a payment", "Give more time", "Cancel invoice", /^Reverse/]) {
      expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
    }
  });

  it("reverses with a reason, and only once", async () => {
    signedInAs("owner");
    serve(platformApi, { ...INVOICE, payments: [PAYMENT] });
    const request = vi.spyOn(platformApi, "request").mockResolvedValue(ok({}));
    const user = userEvent.setup();
    const page = renderWithQuery(<ConsoleInvoicePage number={INVOICE.number} />);
    await user.click(await screen.findByRole("button", { name: "Reverse RCT-2026-000001" }));
    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByLabelText("Reason"), "Bounced");
    await user.click(within(dialog).getByRole("button", { name: "Reverse" }));
    await vi.waitFor(() =>
      expect(request).toHaveBeenCalledWith({
        url: "/billing/payments/7/reverse/",
        method: "post",
        data: { reason: "Bounced" },
      }),
    );
    page.unmount();

    const reversal = { ...PAYMENT, id: 8, kind: "reversal" as const, receipt_number: null, reversal_of: 7 };
    serve(platformApi, { ...INVOICE, payments: [PAYMENT, reversal] });
    renderWithQuery(<ConsoleInvoicePage number={INVOICE.number} />);
    await screen.findByRole("heading", { name: /ORD-2026-000001/ });
    expect(screen.queryByRole("button", { name: /^Reverse RCT/ })).not.toBeInTheDocument();
  });
});
