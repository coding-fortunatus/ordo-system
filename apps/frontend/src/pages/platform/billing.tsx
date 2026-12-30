import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  type BillingOverview,
  type ConsolePaymentRow,
  type InvoiceFilter,
  type Unbilled,
  naira,
  useBillingAction,
  useBillingHistory,
  useBillingOverview,
  useConsoleInvoices,
  usePaymentsToReview,
} from "@/api/billing";
import { FormDialog, TextField } from "@/components/billing/form-dialog";
import { INVOICE_LINK, InvoiceTable } from "@/components/billing/invoice-table";
import { EventList, FileButton } from "@/components/billing/invoice-view";
import { ListShell } from "@/components/data-table/list-shell";
import { PaginationFooter } from "@/components/data-table/pagination";
import { Stat, StatGrid } from "@/components/stat";
import { Alert, AlertDescription, AlertTitle } from "@ordo/ui/components/alert";
import { Button } from "@ordo/ui/components/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@ordo/ui/components/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@ordo/ui/components/select";
import { extractErrorEnvelope, platformApi } from "@/lib/api";
import { formatDate, formatDateTime } from "@/lib/format";
import { isPlatformOwner, usePlatformAuth } from "@/lib/platform-auth";

export interface BillingSearch {
  status?: InvoiceFilter;
  school?: number;
}

const ALL = "all";
const FILTERS: Array<[InvoiceFilter, string]> = [
  ["open", "Unpaid"],
  ["overdue", "Overdue"],
  ["paid", "Paid"],
  ["void", "Cancelled"],
];

/** Every school's invoices, and what needs a person. Support reads, Owners act. */
export default function ConsoleBillingPage({ search }: { search: BillingSearch }) {
  const { admin } = usePlatformAuth();
  const owner = isPlatformOwner(admin);
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const overview = useBillingOverview();
  const invoices = useConsoleInvoices({ ...search, q: q || undefined, page });
  const data = overview.data;
  const setSearch = (patch: BillingSearch) => {
    setPage(1);
    void navigate({ to: "/console/billing", search: { ...search, ...patch }, replace: true });
  };

  return (
    <div className="space-y-10">
      {data && !data.configured && (
        <Alert variant="destructive">
          <AlertTitle>Billing isn't set up on the server</AlertTitle>
          <AlertDescription>
            The seller's details or the Bachs keys are missing, so nothing is issued, reminded or suspended.
          </AlertDescription>
        </Alert>
      )}
      {data?.configured && !data.live && (
        <Alert>
          <AlertTitle>Bachs is in test mode</AlertTitle>
          <AlertDescription>Payments made now are not real money.</AlertDescription>
        </Alert>
      )}
      <ListShell
        section="Console · Manage"
        title="Invoices"
        description="Every school is invoiced by itself before each renewal. Turn one off, or issue a one off invoice, on the school's page."
        toolbar={
          <FileButton url="/billing/history/export/" filename="billing-history.csv" client={platformApi}>
            Export history
          </FileButton>
        }
        summary={
          data && (
            <StatGrid cols={4}>
              <Stat label="Owed to Ordo" value={naira(data.owed_kobo)} />
              <Stat label="Unpaid invoices" value={data.unpaid} />
              <Stat label="Overdue" value={data.overdue} tone={data.overdue ? "negative" : "default"} />
              <Stat label="To review" value={data.to_review} tone={data.to_review ? "warning" : "default"} />
            </StatGrid>
          )
        }
        filters={
          <>
            <Select
              value={search.status ?? ALL}
              onValueChange={(v) => setSearch({ status: v === ALL ? undefined : (v as InvoiceFilter) })}
            >
              <SelectTrigger className="h-9 w-[150px] text-[12px]" aria-label="Filter by status">
                <SelectValue>
                  {(value) => FILTERS.find(([key]) => key === value)?.[1] ?? "Any status"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Any status</SelectItem>
                {FILTERS.map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {search.school && (
              <Button variant="ghost" size="sm" onClick={() => setSearch({ school: undefined })}>
                Show every school
              </Button>
            )}
          </>
        }
        query={q}
        onQueryChange={(value) => {
          setQ(value);
          setPage(1);
        }}
        searchPlaceholder="Search invoice number or school"
        isLoading={invoices.isLoading}
        error={invoices.error}
        isEmpty={!invoices.data?.results.length}
        emptyMessage="No invoices here."
        pagination={
          invoices.data &&
          invoices.data.count > 15 && (
            <PaginationFooter page={page} pageSize={15} total={invoices.data.count} onPageChange={setPage} />
          )
        }
      >
        <InvoiceTable
          showSchool
          rows={invoices.data?.results ?? []}
          link={(row) => (
            <Link to="/console/billing/$number" params={{ number: row.number }} className={INVOICE_LINK}>
              {row.number}
            </Link>
          )}
        />
      </ListShell>
      {data && data.not_billed.length > 0 && <NotBilled schools={data.not_billed} />}
      <ReviewQueue owner={owner} />
      {data && data.stuck_events.length > 0 && <StuckEvents events={data.stuck_events} owner={owner} />}
      <HistoryCard />
    </div>
  );
}

const WHY: Record<Unbilled, string> = {
  no_date: "No renewal date",
  no_price: "No price for its plan",
  off: "Turned off",
};

/** Schools using Ordo that no invoice will ever go to, until someone acts. */
function NotBilled({ schools }: { schools: BillingOverview["not_billed"] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Schools not being billed</CardTitle>
        <CardDescription>
          These get no invoice. Add what's missing, or turn billing back on, on the school's page.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="divide-y divide-border">
          {schools.map((school) => (
            <li key={school.id} className="flex justify-between gap-4 py-2.5 text-[14px]">
              <Link
                to="/console/schools/$id"
                params={{ id: String(school.id) }}
                className="min-w-0 truncate font-medium underline-offset-4 hover:underline"
              >
                {school.name}
              </Link>
              <span className={school.why === "off" ? "text-muted-foreground" : "text-[color:var(--warning)]"}>
                {WHY[school.why]}
              </span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

/** Deposits we couldn't match and tax claims: they count for nothing until an Owner decides. */
function ReviewQueue({ owner }: { owner: boolean }) {
  const list = usePaymentsToReview();
  const action = useBillingAction();
  const [open, setOpen] = useState<{ payment: ConsolePaymentRow; approve: boolean } | null>(null);
  const rows = list.data?.results ?? [];
  return (
    <Card>
      <CardHeader>
        <CardTitle>To review</CardTitle>
        <CardDescription>
          Transfers that name no invoice, and tax credit notes. While one waits, the school it belongs to
          isn't suspended; a transfer from an unknown sender holds every suspension.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {list.error ? (
          <p className="text-[13px] text-destructive">{extractErrorEnvelope(list.error).detail}</p>
        ) : !rows.length ? (
          <p className="text-[13px] text-muted-foreground">{list.isLoading ? "Loading…" : "Nothing to review."}</p>
        ) : (
          <ul className="divide-y divide-border">
            {rows.map((payment) => (
              <li key={payment.id} className="flex flex-col gap-3 py-4 text-[14px] sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 space-y-1">
                  <p className="font-medium tabular-nums">
                    {naira(payment.amount_kobo)}
                    <span className="font-normal text-muted-foreground"> · {payment.kind_label}</span>
                  </p>
                  <p className="text-muted-foreground">
                    {[
                      payment.school?.name ?? payment.payer ?? "Unknown sender",
                      payment.invoice,
                      payment.sender_bank,
                      formatDate(payment.received_at),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  {(payment.narration || payment.reference) && (
                    <p className="break-words font-mono text-[12px]">{payment.narration || payment.reference}</p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {payment.document_id && (
                    <FileButton
                      size="sm"
                      url={`/billing/documents/${payment.document_id}/`}
                      filename="document"
                      client={platformApi}
                    >
                      Proof
                    </FileButton>
                  )}
                  {owner && (
                    <>
                      <Button size="sm" variant="outline" onClick={() => setOpen({ payment, approve: false })}>
                        Reject
                      </Button>
                      <Button size="sm" onClick={() => setOpen({ payment, approve: true })}>
                        Approve
                      </Button>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
      {open && (
        <FormDialog
          key={open.payment.id}
          title={`${open.approve ? "Approve" : "Reject"} ${naira(open.payment.amount_kobo)}?`}
          description={
            open.approve
              ? "It counts towards the invoice at once, and the school is emailed a receipt."
              : "It won't count towards any invoice. If it names one, the school is emailed your reason. Rejecting doesn't send money back: do that in Bachs."
          }
          submitLabel={open.approve ? "Approve" : "Reject"}
          success={open.approve ? "Payment approved" : "Payment rejected"}
          destructive={!open.approve}
          onClose={() => setOpen(null)}
          onSubmit={(form) =>
            action.mutateAsync({
              path: `payments/${open.payment.id}/${open.approve ? "approve" : "reject"}/`,
              body: Object.fromEntries(form),
            })
          }
        >
          {(errors) =>
            open.approve ? (
              <>
                <TextField
                  name="invoice"
                  label="Invoice"
                  placeholder="ORD-2026-000001"
                  defaultValue={open.payment.invoice ?? ""}
                  errors={errors.invoice}
                />
                <TextField name="note" label="Note" required={false} maxLength={1000} errors={errors.note} />
              </>
            ) : (
              <TextField name="reason" label="Reason" multiline maxLength={1000} errors={errors.reason} />
            )
          }
        </FormDialog>
      )}
    </Card>
  );
}

type StuckEvent = { id: number; event_id: string; type: string; error: string; received_at: string };

function StuckEvents({ events, owner }: { events: StuckEvent[]; owner: boolean }) {
  const action = useBillingAction();
  const [dismissing, setDismissing] = useState<StuckEvent | null>(null);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Messages from Bachs we couldn't use</CardTitle>
        <CardDescription>
          Tried again every 10 minutes. No school is suspended while one is here. Dismiss it only once
          you've checked it in Bachs.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="divide-y divide-border">
          {events.map((event) => (
            <li key={event.id} className="flex items-start justify-between gap-4 py-3 text-[14px]">
              <div className="min-w-0">
                <p className="font-mono text-[13px]">
                  {event.type} · {event.event_id}
                </p>
                <p className="mt-0.5 break-words text-[13px] text-muted-foreground">
                  {formatDateTime(event.received_at)} · {event.error || "Not tried yet"}
                </p>
              </div>
              {owner && (
                <Button size="sm" variant="outline" onClick={() => setDismissing(event)}>
                  Dismiss
                </Button>
              )}
            </li>
          ))}
        </ul>
      </CardContent>
      {dismissing && (
        <FormDialog
          title="Dismiss this message?"
          description="It is never tried again. Any money it told us about must be recorded by hand."
          submitLabel="Dismiss"
          success="Message dismissed"
          destructive
          onClose={() => setDismissing(null)}
          onSubmit={(form) =>
            action.mutateAsync({ path: `events/${dismissing.id}/dismiss/`, body: Object.fromEntries(form) })
          }
        >
          {(errors) => (
            <TextField name="reason" label="Reason" multiline maxLength={1000} errors={errors.reason} />
          )}
        </FormDialog>
      )}
    </Card>
  );
}

function HistoryCard() {
  const [page, setPage] = useState(1);
  const history = useBillingHistory(page);
  return (
    <Card>
      <CardHeader>
        <CardTitle>History</CardTitle>
        <CardDescription>
          Everything done to an invoice or a payment, and by whom. Nothing here can be edited or deleted.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <EventList events={history.data?.results ?? []} showInvoice />
        {history.data && history.data.count > 15 && (
          <PaginationFooter page={page} pageSize={15} total={history.data.count} onPageChange={setPage} />
        )}
      </CardContent>
    </Card>
  );
}
