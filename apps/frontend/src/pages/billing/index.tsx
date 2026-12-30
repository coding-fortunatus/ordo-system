import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Pencil } from "lucide-react";
import {
  type BillingDetails,
  naira,
  useBillingSummary,
  useSaveBillingDetails,
  useSchoolInvoices,
} from "@/api/billing";
import { FormDialog, TextField } from "@/components/billing/form-dialog";
import { INVOICE_LINK, InvoiceTable } from "@/components/billing/invoice-table";
import { FileButton } from "@/components/billing/invoice-view";
import { ListShell } from "@/components/data-table/list-shell";
import { PaginationFooter } from "@/components/data-table/pagination";
import { DataList, DataRow, Stat, StatGrid } from "@/components/stat";
import { Alert, AlertDescription, AlertTitle } from "@ordo/ui/components/alert";
import { Button } from "@ordo/ui/components/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@ordo/ui/components/card";
import { api } from "@/lib/api";
import { formatDate, orEmpty } from "@/lib/format";

/** A school's own invoices, what it owes, and who they are made out to. */
export default function BillingPage() {
  const [page, setPage] = useState(1);
  const summary = useBillingSummary();
  const invoices = useSchoolInvoices(page);
  const data = summary.data;

  return (
    <div className="space-y-10">
      {data?.suspended && (
        <Alert variant="destructive">
          <AlertTitle>Ordo is suspended for your school</AlertTitle>
          <AlertDescription>
            Pay the overdue invoice below and Ordo opens again for everyone as soon as the payment is
            confirmed. No data has been deleted.
          </AlertDescription>
        </Alert>
      )}
      <ListShell
        section="Admin · Billing"
        title="Invoices"
        description="Your school's Ordo invoices. Open one to print it, pay it or get its receipts."
        toolbar={
          <FileButton url="/billing/statement/" filename="statement.pdf" client={api}>
            Statement of account
          </FileButton>
        }
        isLoading={invoices.isLoading}
        error={invoices.error ?? summary.error}
        isEmpty={!invoices.data?.results.length}
        emptyMessage="No invoices yet. We'll email you when the first one is issued."
        summary={
          data && (
            <StatGrid cols={3}>
              <Stat label="To pay" value={naira(data.owed_kobo)} />
              <Stat
                label="Next due"
                value={data.next_due ? formatDate(data.next_due.due_on) : "Nothing due"}
                tone={data.next_due?.is_overdue ? "negative" : "default"}
                hint={data.next_due?.number}
              />
              <Stat label="Plan renews" value={formatDate(data.renews_on, "Not set")} hint={data.plan} />
            </StatGrid>
          )
        }
        pagination={
          invoices.data &&
          invoices.data.count > 15 && (
            <PaginationFooter page={page} pageSize={15} total={invoices.data.count} onPageChange={setPage} />
          )
        }
      >
        <InvoiceTable
          rows={invoices.data?.results ?? []}
          link={(row) => (
            <Link to="/billing/$number" params={{ number: row.number }} className={INVOICE_LINK}>
              {row.number}
            </Link>
          )}
        />
      </ListShell>
      {data && <DetailsCard details={data.details} />}
    </div>
  );
}

function DetailsCard({ details }: { details: BillingDetails }) {
  const save = useSaveBillingDetails();
  const [editing, setEditing] = useState(false);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Billing details</CardTitle>
        <CardDescription>
          Printed on future invoices. An invoice already issued keeps the details it was issued with.
        </CardDescription>
        <CardAction>
          <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
            <Pencil data-icon="inline-start" />
            Edit
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        <DataList>
          <DataRow label="Made out to">{details.bill_to_name || "Your school's name"}</DataRow>
          <DataRow label="Address">
            <span className="whitespace-pre-line">{details.bill_to_address || orEmpty(null)}</span>
          </DataRow>
          <DataRow label="Tax number (TIN)">{orEmpty(details.tax_id)}</DataRow>
          <DataRow label="Also email">{orEmpty(details.billing_email)}</DataRow>
        </DataList>
      </CardContent>
      {editing && (
        <FormDialog
          title="Billing details"
          description="These go on every invoice issued from now on."
          submitLabel="Save"
          success="Billing details saved"
          onClose={() => setEditing(false)}
          onSubmit={(form) => save.mutateAsync(Object.fromEntries(form) as unknown as BillingDetails)}
        >
          {(errors) => (
            <>
              <TextField
                name="bill_to_name"
                label="Made out to"
                hint="Leave blank to use your school's name."
                required={false}
                maxLength={255}
                defaultValue={details.bill_to_name}
                errors={errors.bill_to_name}
              />
              <TextField
                name="bill_to_address"
                label="Address"
                multiline
                required={false}
                maxLength={500}
                defaultValue={details.bill_to_address}
                errors={errors.bill_to_address}
              />
              <TextField
                name="tax_id"
                label="Tax number (TIN)"
                required={false}
                maxLength={50}
                defaultValue={details.tax_id}
                errors={errors.tax_id}
              />
              <TextField
                name="billing_email"
                label="Also email"
                type="email"
                hint="Gets every invoice and receipt, as Super Admins and Bursars do."
                required={false}
                defaultValue={details.billing_email}
                errors={errors.billing_email}
              />
            </>
          )}
        </FormDialog>
      )}
    </Card>
  );
}
