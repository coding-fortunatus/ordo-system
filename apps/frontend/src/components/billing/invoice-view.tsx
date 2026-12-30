import { useState, type ReactNode } from "react";
import type { AxiosInstance } from "axios";
import { Download, Printer } from "lucide-react";
import {
  type BillingEventRow,
  type InvoiceDetail,
  type InvoiceRow,
  naira,
  type Party,
  type PaymentRow,
} from "@/api/billing";
import { DataList, DataRow } from "@/components/stat";
import { ACTIONS_HEAD_CLASS, RowActions } from "@/components/data-table/row-actions";
import { Badge } from "@ordo/ui/components/badge";
import { Button } from "@ordo/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@ordo/ui/components/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@ordo/ui/components/table";
import { extractErrorEnvelope } from "@/lib/api";
import { downloadAuthenticatedFile, printAuthenticatedPdf } from "@/lib/download";
import { formatDate, formatDateTime, orEmpty } from "@/lib/format";
import { toast } from "@/lib/use-toast";

/** What a school's page and the console's both show of an invoice (spec 0008). */

export function InvoiceStatusBadge({ invoice }: { invoice: InvoiceRow }) {
  if (invoice.status === "paid") return <Badge>Paid</Badge>;
  if (invoice.status === "void") return <Badge variant="secondary">Cancelled</Badge>;
  if (invoice.is_overdue) return <Badge variant="destructive">Overdue</Badge>;
  return <Badge variant="warning">{invoice.balance_kobo < invoice.total_kobo ? "Part paid" : "Unpaid"}</Badge>;
}

/** A button that fetches a file, busy until it arrives. */
export function FileButton({
  url,
  filename,
  client,
  print,
  children,
  size = "default",
  label,
}: {
  url: string;
  filename: string;
  client: AxiosInstance;
  print?: boolean;
  children: ReactNode;
  size?: "default" | "sm";
  label?: string;
}) {
  const [busy, setBusy] = useState(false);
  const Icon = print ? Printer : Download;
  const run = async () => {
    setBusy(true);
    try {
      if (print) await printAuthenticatedPdf(url, client);
      else await downloadAuthenticatedFile(url, filename, undefined, client);
    } catch (err) {
      toast({
        title: "Couldn't get the file",
        description: extractErrorEnvelope(err).detail,
        variant: "destructive",
      });
    } finally {
      setBusy(false);
    }
  };
  return (
    <Button
      variant={size === "sm" ? "ghost" : "outline"}
      size={size}
      onClick={() => void run()}
      busy={busy}
      disabled={busy}
      aria-label={label}
    >
      {!busy && <Icon data-icon="inline-start" />}
      {children}
    </Button>
  );
}

function PartyBlock({ title, party }: { title: string; party: Party }) {
  return (
    <div className="space-y-1 text-[14px]">
      <p className="text-[13px] text-muted-foreground">{title}</p>
      <p className="font-medium">{party.name}</p>
      {party.address && <p className="whitespace-pre-line text-muted-foreground">{party.address}</p>}
      {party.rc_number && <p className="text-muted-foreground">RC {party.rc_number}</p>}
      {party.tax_id && <p className="text-muted-foreground">TIN {party.tax_id}</p>}
      {party.email && <p className="break-words text-muted-foreground">{party.email}</p>}
    </div>
  );
}

function Total({ label, children, strong }: { label: string; children: ReactNode; strong?: boolean }) {
  return (
    <div className={strong ? "flex justify-between gap-6 font-medium" : "flex justify-between gap-6 text-muted-foreground"}>
      <dt>{label}</dt>
      <dd className="tabular-nums">{children}</dd>
    </div>
  );
}

export function InvoiceView({
  invoice,
  client,
  paymentActions,
  aside,
}: {
  invoice: InvoiceDetail;
  client: AxiosInstance;
  /** Extra buttons on a payment's row (the console's). */
  paymentActions?: (payment: PaymentRow) => ReactNode;
  /** Beside the invoice on wide screens: paying it, or the console's facts. */
  aside?: ReactNode;
}) {
  const paid = invoice.total_kobo - invoice.balance_kobo;
  return (
    <div className="space-y-8">
      <div className={aside ? "grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]" : undefined}>
        <Card className={aside ? "order-2 lg:order-1" : undefined}>
          <CardContent className="space-y-8">
            <div className="grid gap-6 sm:grid-cols-2">
              <PartyBlock title="From" party={invoice.seller} />
              <PartyBlock title="To" party={invoice.buyer} />
            </div>
            <DataList className="border-y border-border">
              <DataRow label="Issued">{formatDate(invoice.issued_on)}</DataRow>
              <DataRow label="Due">{formatDate(invoice.due_on)}</DataRow>
              {invoice.period_start && (
                <DataRow label="Covers">
                  {formatDate(invoice.period_start)} to {formatDate(invoice.period_end)}
                </DataRow>
              )}
              {invoice.void_reason && <DataRow label="Cancelled because">{invoice.void_reason}</DataRow>}
            </DataList>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Description</TableHead>
                    <TableHead className="text-right">Qty</TableHead>
                    <TableHead className="text-right">Unit price</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invoice.lines.map((line, i) => (
                    <TableRow key={i}>
                      <TableCell className="min-w-[180px] whitespace-normal">{line.description}</TableCell>
                      <TableCell className="text-right tabular-nums">{line.quantity}</TableCell>
                      <TableCell className="text-right tabular-nums">{naira(line.unit_kobo)}</TableCell>
                      <TableCell className="text-right tabular-nums">{naira(line.amount_kobo)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <dl className="ml-auto max-w-sm space-y-2 text-[14px]">
              <Total label="Subtotal">{naira(invoice.subtotal_kobo)}</Total>
              <Total label={`VAT (${invoice.vat_basis_points / 100}%)`}>{naira(invoice.vat_kobo)}</Total>
              <Total label="Total" strong>{naira(invoice.total_kobo)}</Total>
              {paid !== 0 && <Total label="Paid">{naira(paid)}</Total>}
              {paid !== 0 && <Total label="Balance" strong>{naira(invoice.balance_kobo)}</Total>}
            </dl>
          </CardContent>
        </Card>
        {aside && <div className="order-1 space-y-6 lg:order-2">{aside}</div>}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Payments</CardTitle>
        </CardHeader>
        <CardContent className="px-0">
          {invoice.payments.length === 0 ? (
            <p className="px-5 text-[13px] text-muted-foreground">Nothing received yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Received</TableHead>
                    <TableHead>Payment</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className={ACTIONS_HEAD_CLASS}>
                      <span className="sr-only">Files and actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invoice.payments.map((payment) => (
                    <TableRow key={payment.id}>
                      <TableCell>{formatDate(payment.received_at)}</TableCell>
                      <TableCell className="min-w-[180px] whitespace-normal">
                        <span className="block">{payment.kind_label}</span>
                        <span className="block text-[12px] text-muted-foreground">
                          {[payment.reference, payment.note].filter(Boolean).join(" · ") || orEmpty(payment.payer)}
                        </span>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{naira(payment.amount_kobo)}</TableCell>
                      <TableCell>
                        <PaymentStatus payment={payment} />
                      </TableCell>
                      <TableCell>
                        <RowActions>
                          {payment.receipt_number && (
                            <FileButton
                              size="sm"
                              url={`/billing/receipts/${payment.receipt_number}/pdf/`}
                              filename={`${payment.receipt_number}.pdf`}
                              client={client}
                              label={`Download receipt ${payment.receipt_number}`}
                            >
                              Receipt
                            </FileButton>
                          )}
                          {payment.document_id && (
                            <FileButton
                              size="sm"
                              url={`/billing/documents/${payment.document_id}/`}
                              filename="document"
                              client={client}
                              label={`Download the proof for ${payment.reference || payment.kind_label}`}
                            >
                              Proof
                            </FileButton>
                          )}
                          {paymentActions?.(payment)}
                        </RowActions>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>History</CardTitle>
        </CardHeader>
        <CardContent>
          <EventList events={invoice.events} />
        </CardContent>
      </Card>
    </div>
  );
}

function PaymentStatus({ payment }: { payment: PaymentRow }) {
  if (payment.status === "pending") return <Badge variant="warning">Being checked</Badge>;
  if (payment.status === "rejected") return <Badge variant="destructive">Not accepted</Badge>;
  return <Badge>{payment.kind === "reversal" ? "Reversed" : "Confirmed"}</Badge>;
}

const EVENT_LABELS: Record<string, string> = {
  invoice_issued: "Invoice issued",
  reminder_sent: "Reminder sent",
  checkout_opened: "Payment page opened",
  checkout_failed: "Payment page could not be opened",
  payment_received: "Payment received",
  payment_awaiting_review: "Payment waiting for a check",
  payment_approved: "Payment approved",
  payment_rejected: "Payment not accepted",
  payment_reversed: "Payment reversed",
  invoice_paid: "Invoice paid in full",
  invoice_reopened: "Invoice reopened",
  invoice_voided: "Invoice cancelled",
  plan_renewed: "Plan renewed",
  deadline_extended: "More time given to pay",
  suspension_notice: "Owners told of the coming suspension",
  suspension_held: "Suspension put on hold",
  school_suspended: "School suspended",
  school_reopened: "School reopened",
  billing_details_changed: "Billing details changed",
  billing_setup_changed: "Billing setup changed",
  bachs_event_dismissed: "Bachs event dismissed",
};

const DETAIL_LABELS: Record<string, string> = { suspend_on: "suspends on", due_on: "due" };

/** "NGN 100.00 · receipt RCT-2026-000001": the plain facts kept with an entry. */
function eventFacts(detail: Record<string, unknown>): string {
  return Object.entries(detail)
    .filter(([key, value]) => key !== "kind" && (typeof value === "string" || typeof value === "number") && value !== "")
    .map(([key, value]) => `${DETAIL_LABELS[key] ?? key.replace(/_/g, " ")}: ${value}`)
    .join(" · ");
}

export function EventList({ events, showInvoice }: { events: BillingEventRow[]; showInvoice?: boolean }) {
  if (!events.length) return <p className="text-[13px] text-muted-foreground">Nothing yet.</p>;
  return (
    <ol className="divide-y divide-border">
      {events.map((event) => {
        const facts = eventFacts(event.detail);
        return (
          <li key={event.id} className="grid gap-x-6 gap-y-1 py-3 text-[14px] sm:grid-cols-[11rem_minmax(0,1fr)]">
            <time dateTime={event.created_at} className="text-[13px] tabular-nums text-muted-foreground">
              {formatDateTime(event.created_at)}
            </time>
            <div className="min-w-0">
              <p>
                {EVENT_LABELS[event.action] ?? event.action}
                <span className="text-muted-foreground"> by {event.actor_name}</span>
              </p>
              {(facts || showInvoice) && (
                <p className="mt-0.5 break-words text-[13px] text-muted-foreground">
                  {[showInvoice && event.school?.name, showInvoice && event.invoice, facts].filter(Boolean).join(" · ")}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
