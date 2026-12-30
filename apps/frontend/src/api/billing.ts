import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, platformApi } from "@/lib/api";
import type { PaginatedResponse } from "./types";

/*
 * Billing (spec 0008). A school reads its own at /api/billing/, the console
 * every school's at /api/platform/billing/, in the same shapes. Money is
 * always whole kobo; amounts typed by people are sent as naira text.
 */

export type InvoiceStatus = "open" | "paid" | "void";

export interface InvoiceRow {
  number: string;
  school: { id: number; name: string };
  kind: "renewal" | "one_off";
  status: InvoiceStatus;
  total_kobo: number;
  balance_kobo: number;
  issued_on: string;
  due_on: string;
  suspend_on: string;
  is_overdue: boolean;
}

export interface PaymentRow {
  id: number;
  school: { id: number; name: string } | null;
  invoice: string | null;
  kind: "checkout" | "transfer" | "manual" | "withholding" | "reversal";
  kind_label: string;
  status: "pending" | "confirmed" | "rejected";
  amount_kobo: number;
  receipt_number: string | null;
  reference: string;
  payer: string;
  note: string;
  received_at: string;
  document_id: number | null;
  /** The payment this one undoes. */
  reversal_of: number | null;
  checkout_id: string | null;
}

/** In the console's list a deposit also shows what the sender's bank told us. */
export interface ConsolePaymentRow extends PaymentRow {
  narration: string | null;
  sender_bank: string | null;
}

export interface BillingEventRow {
  id: number;
  action: string;
  actor_type: string;
  actor_name: string;
  detail: Record<string, unknown>;
  invoice: string | null;
  school: { id: number; name: string } | null;
  created_at: string;
}

export interface Party {
  name: string;
  address?: string;
  rc_number?: string;
  tax_id?: string;
  email?: string;
}

export interface InvoiceDetail extends InvoiceRow {
  seller: Party;
  buyer: Party;
  bank: { bank_name?: string; account_number?: string; account_name?: string };
  lines: Array<{ description: string; quantity: number; unit_kobo: number; amount_kobo: number }>;
  subtotal_kobo: number;
  vat_basis_points: number;
  vat_kobo: number;
  period_start: string | null;
  period_end: string | null;
  paid_at: string | null;
  void_reason: string;
  payments: PaymentRow[];
  awaiting_review: boolean;
  events: BillingEventRow[];
}

export interface BillingDetails {
  bill_to_name: string;
  bill_to_address: string;
  tax_id: string;
  billing_email: string;
}

export interface BillingSummary {
  owed_kobo: number;
  next_due: InvoiceRow | null;
  suspended: boolean;
  plan: string;
  renews_on: string | null;
  details: BillingDetails;
}

const nairaFormat = new Intl.NumberFormat("en-NG", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Kobo as "₦774,000.00", or "-₦1.00". */
export function naira(kobo: number): string {
  return `${kobo < 0 ? "-" : ""}₦${nairaFormat.format(Math.abs(kobo) / 100)}`;
}

/** Kobo as the plain amount a form starts from: "774000.00". */
export const nairaInput = (kobo: number) => (kobo / 100).toFixed(2);

const multipart = { headers: { "Content-Type": "multipart/form-data" } };

/* ---------------------------------------------------------------- a school */

const SCHOOL = ["billing"] as const;

export function useBillingSummary() {
  return useQuery({
    queryKey: [...SCHOOL, "summary"],
    queryFn: async () => (await api.get<BillingSummary>("/billing/")).data,
  });
}

export function useSchoolInvoices(page: number) {
  return useQuery({
    queryKey: [...SCHOOL, "invoices", page],
    queryFn: async () =>
      (await api.get<PaginatedResponse<InvoiceRow>>("/billing/invoices/", { params: { page } })).data,
    placeholderData: keepPreviousData,
  });
}

/** Whether the payment made on this checkout page has reached the invoice. */
export function checkoutLanded(invoice: InvoiceDetail, checkoutId: string): boolean {
  return invoice.status !== "open" || invoice.payments.some((p) => p.checkout_id === checkoutId);
}

/** One invoice. While a checkout is unconfirmed it is asked for again every 4 seconds. */
export function useSchoolInvoice(number: string, waitingFor?: string) {
  return useQuery({
    queryKey: [...SCHOOL, "invoice", number],
    queryFn: async () => (await api.get<InvoiceDetail>(`/billing/invoices/${number}/`)).data,
    refetchInterval: ({ state }) =>
      waitingFor && state.data && !checkoutLanded(state.data, waitingFor) ? 4_000 : false,
  });
}

function useSchoolBillingMutation<Input, Output>(send: (input: Input) => Promise<{ data: Output }>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: Input) => (await send(input)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: SCHOOL }),
  });
}

export const useSaveBillingDetails = () =>
  useSchoolBillingMutation((details: BillingDetails) => api.patch<BillingDetails>("/billing/", details));

export const usePayInvoice = (number: string) =>
  useSchoolBillingMutation((amount: string) =>
    api.post<{ checkout_url: string }>(`/billing/invoices/${number}/pay/`, { amount }),
  );

export const useClaimWithholding = (number: string) =>
  useSchoolBillingMutation((form: FormData) =>
    api.post<PaymentRow>(`/billing/invoices/${number}/withholding/`, form, multipart),
  );

/* -------------------------------------------------------------- the console */

const CONSOLE = ["platform", "billing"] as const;

export type Unbilled = "off" | "no_date" | "no_price";

export interface BillingOverview {
  configured: boolean;
  live: boolean;
  owed_kobo: number;
  unpaid: number;
  overdue: number;
  to_review: number;
  /** Schools that will not be invoiced: turned off, or something is missing. */
  not_billed: Array<{ id: number; name: string; why: Unbilled }>;
  stuck_events: Array<{ id: number; event_id: string; type: string; error: string; received_at: string }>;
}

export type InvoiceFilter = InvoiceStatus | "overdue";

export interface InvoiceListParams {
  page?: number;
  status?: InvoiceFilter;
  school?: number;
  q?: string;
}

export interface SchoolBilling {
  enabled: boolean;
  /** What stops it from being invoiced though it is on. */
  missing: "no_date" | "no_price" | null;
  cycle: "session" | "semester";
  agreed_price: number | null;
  plan_price: number | null;
  plan_semester_price: number | null;
  renews_on: string | null;
  lead_days: number;
  grace_days: number;
  suspended_for_invoice: string | null;
}

export function useBillingOverview() {
  return useQuery({
    queryKey: [...CONSOLE, "overview"],
    queryFn: async () => (await platformApi.get<BillingOverview>("/billing/")).data,
  });
}

export type AnalyticsMonths = 6 | 12 | 24;
export type Ageing = "not_due" | "days_30" | "days_60" | "older";

export interface PaymentAnalytics {
  /** Oldest first; ``month`` is its first day. */
  months: Array<{ month: string; invoiced_kobo: number; received_kobo: number; tax_kobo: number }>;
  invoiced_kobo: number;
  /** Money that arrived, less what was reversed. Tax credit is apart. */
  received_kobo: number;
  tax_kobo: number;
  /** Paid by now, tax credit included, of what was invoiced in these months. */
  settled_kobo: number;
  paid_invoices: number;
  paid_on_time: number;
  average_days_to_pay: number | null;
  methods: Array<{ kind: "checkout" | "transfer" | "manual" | "withholding"; total_kobo: number }>;
  owed_kobo: number;
  ageing: Record<Ageing, number>;
  schools: Array<{ id: number; name: string; received_kobo: number; owed_kobo: number }>;
  school_count: number;
}

export function usePaymentAnalytics(months: AnalyticsMonths) {
  return useQuery({
    queryKey: [...CONSOLE, "analytics", months],
    queryFn: async () =>
      (await platformApi.get<PaymentAnalytics>("/billing/analytics/", { params: { months } })).data,
    placeholderData: keepPreviousData,
  });
}

export function useConsoleInvoices(params: InvoiceListParams) {
  return useQuery({
    queryKey: [...CONSOLE, "invoices", params],
    queryFn: async () =>
      (await platformApi.get<PaginatedResponse<InvoiceRow>>("/billing/invoices/", { params })).data,
    placeholderData: keepPreviousData,
  });
}

export function useConsoleInvoice(number: string) {
  return useQuery({
    queryKey: [...CONSOLE, "invoice", number],
    queryFn: async () => (await platformApi.get<InvoiceDetail>(`/billing/invoices/${number}/`)).data,
  });
}

export function usePaymentsToReview() {
  return useQuery({
    queryKey: [...CONSOLE, "review"],
    queryFn: async () =>
      (
        await platformApi.get<PaginatedResponse<ConsolePaymentRow>>("/billing/payments/", {
          params: { status: "pending" },
        })
      ).data,
  });
}

export function useBillingHistory(page: number) {
  return useQuery({
    queryKey: [...CONSOLE, "history", page],
    queryFn: async () =>
      (await platformApi.get<PaginatedResponse<BillingEventRow>>("/billing/history/", { params: { page } }))
        .data,
    placeholderData: keepPreviousData,
  });
}

export function useSchoolBilling(schoolId: number) {
  return useQuery({
    queryKey: [...CONSOLE, "school", schoolId],
    queryFn: async () => (await platformApi.get<SchoolBilling>(`/billing/schools/${schoolId}/`)).data,
  });
}

/** Every change an Owner makes to billing. Paying can reopen a school, so its page refreshes too. */
export function useBillingAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ path, body, method = "post" }: {
      path: string;
      body?: unknown;
      method?: "post" | "patch";
    }) =>
      (
        await platformApi.request({
          url: `/billing/${path}`,
          method,
          data: body,
          ...(body instanceof FormData ? multipart : {}),
        })
      ).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["platform"] }),
  });
}
