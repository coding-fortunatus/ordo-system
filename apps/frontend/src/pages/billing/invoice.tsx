import { useEffect, useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, CreditCard, Loader2 } from "lucide-react";
import {
  checkoutLanded,
  type InvoiceDetail,
  naira,
  nairaInput,
  useClaimWithholding,
  usePayInvoice,
  useSchoolInvoice,
} from "@/api/billing";
import { FormDialog, TextField } from "@/components/billing/form-dialog";
import { FileButton, InvoiceStatusBadge, InvoiceView } from "@/components/billing/invoice-view";
import { PageHeader } from "@/components/layout/page-header";
import { DataList, DataRow } from "@/components/stat";
import { Alert, AlertDescription, AlertTitle } from "@ordo/ui/components/alert";
import { Button } from "@ordo/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@ordo/ui/components/card";
import { Input } from "@ordo/ui/components/input";
import { Label } from "@ordo/ui/components/label";
import { Skeleton } from "@ordo/ui/components/skeleton";
import { api, extractErrorEnvelope } from "@/lib/api";
import { useSchoolPlan } from "@/api/school";

/** After this long unconfirmed, say it can be left: the receipt comes by email. */
const SLOW_AFTER = 2 * 60_000;

/** One of the school's invoices: read, print, pay. ``checkoutId`` is set on the way back from Bachs. */
export default function InvoicePage({ number, checkoutId }: { number: string; checkoutId?: string }) {
  const query = useSchoolInvoice(number, checkoutId);
  const invoice = query.data;
  // Ordo support can look at a school's billing but never act on it.
  const support = Boolean(useSchoolPlan().data?.support);

  return (
    <div className="space-y-8">
      <Link
        to="/billing"
        className="inline-flex items-center gap-1.5 text-[12px] text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" aria-hidden />
        Invoices
      </Link>
      {query.error && !invoice ? (
        <Alert variant="destructive">
          <AlertDescription>{extractErrorEnvelope(query.error).detail}</AlertDescription>
        </Alert>
      ) : !invoice ? (
        <div className="space-y-6">
          <Skeleton className="h-12 w-1/2" />
          <Skeleton className="h-96" />
        </div>
      ) : (
        <>
          <PageHeader
            section="Admin · Billing"
            title={`Invoice ${invoice.number}`}
            meta={<InvoiceStatusBadge invoice={invoice} />}
            actions={
              <>
                <FileButton print url={`/billing/invoices/${number}/pdf/`} filename="" client={api}>
                  Print
                </FileButton>
                <FileButton url={`/billing/invoices/${number}/pdf/`} filename={`${number}.pdf`} client={api}>
                  Download PDF
                </FileButton>
              </>
            }
          />
          {checkoutId && <CheckoutReturn landed={checkoutLanded(invoice, checkoutId)} />}
          <InvoiceView
            invoice={invoice}
            client={api}
            aside={
              invoice.status === "open" && !support ? (
                // A new balance is a new amount to start from.
                <PayCard key={`${invoice.balance_kobo} ${invoice.awaiting_review}`} invoice={invoice} />
              ) : undefined
            }
          />
        </>
      )}
    </div>
  );
}

/** Coming back from the payment page proves nothing: only Bachs's word to our server does. */
function CheckoutReturn({ landed }: { landed: boolean }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_AFTER);
    return () => clearTimeout(timer);
  }, []);
  if (landed) {
    return (
      <Alert role="status">
        <AlertTitle>Payment confirmed</AlertTitle>
        <AlertDescription>The receipt is under Payments, and we've emailed it too.</AlertDescription>
      </Alert>
    );
  }
  return (
    <Alert role="status">
      <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden />
      <AlertTitle>Waiting for the payment to be confirmed</AlertTitle>
      <AlertDescription>
        {slow
          ? "This is taking longer than usual. If you paid, you can leave this page: we'll email the receipt. Please don't pay again."
          : "If you finished paying, it shows here in a moment. If you left without paying, you can pay below."}
      </AlertDescription>
    </Alert>
  );
}

function PayCard({ invoice }: { invoice: InvoiceDetail }) {
  const pay = usePayInvoice(invoice.number);
  const claim = useClaimWithholding(invoice.number);
  // Tax they have already claimed isn't theirs to pay unless we refuse it.
  const claimed = invoice.payments
    .filter((p) => p.kind === "withholding" && p.status === "pending")
    .reduce((sum, p) => sum + p.amount_kobo, 0);
  const [amount, setAmount] = useState(nairaInput(invoice.balance_kobo - claimed));
  const [error, setError] = useState<string | null>(null);
  const [claiming, setClaiming] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const onPay = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    try {
      const { checkout_url } = await pay.mutateAsync(amount.replace(/[,\s₦]/g, ""));
      setLeaving(true);
      window.location.assign(checkout_url);
    } catch (err) {
      const envelope = extractErrorEnvelope(err);
      setError(envelope.errors?.amount?.join(" ") ?? envelope.detail);
    }
  };

  const busy = pay.isPending || leaving;
  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Pay online</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={onPay} className="space-y-4" noValidate>
            <div className="space-y-2">
              <Label htmlFor="pay-amount">Amount (₦)</Label>
              <Input
                id="pay-amount"
                inputMode="decimal"
                className="tabular-nums"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                aria-invalid={error ? true : undefined}
                aria-describedby="pay-hint"
              />
              {error ? (
                <p id="pay-hint" role="alert" className="text-[13px] text-destructive">
                  {error}
                </p>
              ) : (
                <p id="pay-hint" className="text-[13px] text-muted-foreground">
                  The balance is {naira(invoice.balance_kobo)}
                  {claimed > 0 && `, of which ${naira(claimed)} is the tax you claimed`}. You can pay it in
                  parts, and each part gets a receipt.
                </p>
              )}
            </div>
            <Button type="submit" variant="brand" className="w-full" busy={busy} disabled={busy}>
              {!busy && <CreditCard data-icon="inline-start" />}
              {busy ? "Opening the payment page…" : "Pay now"}
            </Button>
          </form>
        </CardContent>
      </Card>
      {invoice.bank.account_number && (
        <Card>
          <CardHeader>
            <CardTitle>Pay by bank transfer</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <DataList>
              <DataRow label="Bank">{invoice.bank.bank_name}</DataRow>
              <DataRow label="Account" mono>{invoice.bank.account_number}</DataRow>
              <DataRow label="Name">{invoice.bank.account_name}</DataRow>
              <DataRow label="Narration" mono>{invoice.number}</DataRow>
            </DataList>
            <p className="text-[13px] text-muted-foreground">
              Put the invoice number in the narration so we can match the payment to this invoice.
            </p>
          </CardContent>
        </Card>
      )}
      <Card>
        <CardHeader>
          <CardTitle>Withheld tax?</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {claimed > 0 ? (
            <p className="text-[13px] text-muted-foreground">
              We're checking your credit note for {naira(claimed)}. We'll email you when it's done.
            </p>
          ) : (
            <>
              <p className="text-[13px] text-muted-foreground">
                If your school deducts withholding tax, pay the rest and send us the credit note for the
                tax. It counts towards the invoice once we've checked it.
              </p>
              <Button variant="outline" className="w-full" onClick={() => setClaiming(true)}>
                Send a credit note
              </Button>
            </>
          )}
        </CardContent>
      </Card>
      {claiming && (
        <FormDialog
          title="Withholding tax credit note"
          description={`For invoice ${invoice.number}. While we check it, your school won't be suspended over this invoice.`}
          submitLabel="Send"
          success="Credit note sent. We'll email you once it's checked."
          onClose={() => setClaiming(false)}
          onSubmit={(form) => claim.mutateAsync(form)}
        >
          {(errors) => (
            <>
              <TextField name="amount" label="Tax withheld (₦)" inputMode="decimal" errors={errors.amount} />
              <TextField
                name="reference"
                label="Credit note number"
                maxLength={128}
                errors={errors.reference}
              />
              <TextField
                name="file"
                label="Credit note"
                type="file"
                accept="application/pdf,image/png,image/jpeg"
                hint="PDF, PNG or JPEG, up to 5 MB."
                errors={errors.file}
              />
            </>
          )}
        </FormDialog>
      )}
    </>
  );
}
