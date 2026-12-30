import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { type PaymentRow, naira, nairaInput, useBillingAction, useConsoleInvoice } from "@/api/billing";
import { DateField, FormDialog, TextField } from "@/components/billing/form-dialog";
import { FileButton, InvoiceStatusBadge, InvoiceView } from "@/components/billing/invoice-view";
import { PageHeader } from "@/components/layout/page-header";
import { DataList, DataRow } from "@/components/stat";
import { Alert, AlertDescription } from "@ordo/ui/components/alert";
import { Button } from "@ordo/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@ordo/ui/components/card";
import { Skeleton } from "@ordo/ui/components/skeleton";
import { extractErrorEnvelope, platformApi } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { isPlatformOwner, usePlatformAuth } from "@/lib/platform-auth";

type Open = "pay" | "extend" | "void" | PaymentRow | null;

/** One invoice in the console. Owners record payments, give time, cancel and reverse. */
export default function ConsoleInvoicePage({ number }: { number: string }) {
  const { admin } = usePlatformAuth();
  const owner = isPlatformOwner(admin);
  const query = useConsoleInvoice(number);
  const action = useBillingAction();
  const [open, setOpen] = useState<Open>(null);
  const close = () => setOpen(null);
  const invoice = query.data;
  const path = `invoices/${number}`;

  if (!invoice) {
    return query.error ? (
      <Alert variant="destructive">
        <AlertDescription>{extractErrorEnvelope(query.error).detail}</AlertDescription>
      </Alert>
    ) : (
      <div className="space-y-6">
        <Skeleton className="h-12 w-1/2" />
        <Skeleton className="h-96" />
      </div>
    );
  }

  const reversed = new Set(invoice.payments.map((p) => p.reversal_of));

  return (
    <div className="space-y-8">
      <Link
        to="/console/billing"
        className="inline-flex items-center gap-1.5 text-[12px] text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" aria-hidden />
        Invoices
      </Link>
      <PageHeader
        section="Console · Billing"
        title={`Invoice ${number}`}
        meta={<InvoiceStatusBadge invoice={invoice} />}
        actions={
          <>
            <FileButton print url={`/billing/${path}/pdf/`} filename="" client={platformApi}>
              Print
            </FileButton>
            <FileButton url={`/billing/${path}/pdf/`} filename={`${number}.pdf`} client={platformApi}>
              Download PDF
            </FileButton>
          </>
        }
      />
      <InvoiceView
        invoice={invoice}
        client={platformApi}
        paymentActions={(payment) =>
          owner &&
          payment.status === "confirmed" &&
          (payment.kind === "manual" || payment.kind === "withholding") &&
          !reversed.has(payment.id) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setOpen(payment)}
              aria-label={`Reverse ${payment.receipt_number}`}
            >
              Reverse
            </Button>
          )
        }
        aside={
          <Card>
            <CardHeader>
              <CardTitle>
                <Link
                  to="/console/schools/$id"
                  params={{ id: String(invoice.school.id) }}
                  className="underline-offset-4 hover:underline"
                >
                  {invoice.school.name}
                </Link>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <DataList>
                <DataRow label="Balance">{naira(invoice.balance_kobo)}</DataRow>
                {invoice.status === "open" && (
                  <DataRow label="Suspends on">{formatDate(invoice.suspend_on)}</DataRow>
                )}
              </DataList>
              {owner && invoice.status === "open" && (
                <div className="flex flex-col gap-2">
                  <Button variant="brand" onClick={() => setOpen("pay")}>
                    Record a payment
                  </Button>
                  <Button variant="outline" onClick={() => setOpen("extend")}>
                    Give more time
                  </Button>
                  {invoice.balance_kobo === invoice.total_kobo && (
                    <Button variant="outline" onClick={() => setOpen("void")}>
                      Cancel invoice
                    </Button>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        }
      />

      {open === "pay" && (
        <FormDialog
          title="Record a payment"
          description="For money that didn't come through Bachs, such as a cheque. It counts at once, under your name. Don't enter a Bachs payment here: it records itself."
          submitLabel="Record"
          success="Payment recorded"
          onClose={close}
          onSubmit={(form) => {
            const file = form.get("file");
            if (file instanceof File && !file.size) form.delete("file");
            return action.mutateAsync({ path: `${path}/payments/`, body: form });
          }}
        >
          {(errors) => (
            <>
              <TextField
                name="amount"
                label="Amount (₦)"
                inputMode="decimal"
                defaultValue={nairaInput(invoice.balance_kobo)}
                errors={errors.amount}
              />
              <DateField name="received_on" label="Received on" errors={errors.received_on} />
              <TextField
                name="reference"
                label="Reference"
                placeholder="Cheque or transfer number"
                maxLength={128}
                errors={errors.reference}
              />
              <TextField name="note" label="Note" multiline maxLength={1000} errors={errors.note} />
              <TextField
                name="file"
                label="Proof (optional)"
                type="file"
                accept="application/pdf,image/png,image/jpeg"
                required={false}
                hint="PDF, PNG or JPEG, up to 5 MB."
                errors={errors.file}
              />
            </>
          )}
        </FormDialog>
      )}
      {open === "extend" && (
        <FormDialog
          title="Give more time to pay"
          description="The school stays open, or opens again, until the new date. It is emailed the date, not the reason."
          submitLabel="Give more time"
          success="Deadline moved"
          onClose={close}
          onSubmit={(form) => action.mutateAsync({ path: `${path}/extend/`, body: Object.fromEntries(form) })}
        >
          {(errors) => (
            <>
              <DateField name="suspend_on" label="Suspend on" min={invoice.suspend_on} errors={errors.suspend_on} />
              <TextField name="reason" label="Reason" multiline maxLength={1000} errors={errors.reason} />
            </>
          )}
        </FormDialog>
      )}
      {open === "void" && (
        <FormDialog
          title={`Cancel invoice ${number}?`}
          description={
            invoice.kind === "renewal"
              ? "The school is told, with your reason. A new invoice for the same period is issued on the next daily run unless you switch off billing for the school first."
              : "The school is told, with your reason. The number stays on record and is never used again."
          }
          submitLabel="Cancel invoice"
          success="Invoice cancelled"
          destructive
          onClose={close}
          onSubmit={(form) => action.mutateAsync({ path: `${path}/void/`, body: Object.fromEntries(form) })}
        >
          {(errors) => (
            <TextField name="reason" label="Reason" multiline maxLength={1000} errors={errors.reason} />
          )}
        </FormDialog>
      )}
      {open && typeof open === "object" && (
        <FormDialog
          title={`Reverse ${naira(open.amount_kobo)}?`}
          description="For a bounced cheque or a wrong entry. The payment stays on record with a reversal beside it, the balance goes back up, and the school is told your reason."
          submitLabel="Reverse"
          success="Payment reversed"
          destructive
          onClose={close}
          onSubmit={(form) =>
            action.mutateAsync({ path: `payments/${open.id}/reverse/`, body: Object.fromEntries(form) })
          }
        >
          {(errors) => (
            <TextField name="reason" label="Reason" multiline maxLength={1000} errors={errors.reason} />
          )}
        </FormDialog>
      )}
    </div>
  );
}
