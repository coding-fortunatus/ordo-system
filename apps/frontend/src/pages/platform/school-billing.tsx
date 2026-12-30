import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Plus, X } from "lucide-react";
import { type InvoiceDetail, type SchoolBilling, useBillingAction, useSchoolBilling } from "@/api/billing";
import { DateField, FormDialog, TextField } from "@/components/billing/form-dialog";
import { FileButton } from "@/components/billing/invoice-view";
import { DataList, DataRow } from "@/components/stat";
import { Badge } from "@ordo/ui/components/badge";
import { Button, buttonVariants } from "@ordo/ui/components/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@ordo/ui/components/card";
import { Label } from "@ordo/ui/components/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@ordo/ui/components/select";
import { Skeleton } from "@ordo/ui/components/skeleton";
import { Switch } from "@ordo/ui/components/switch";
import { extractErrorEnvelope, platformApi } from "@/lib/api";
import { formatDate, priceLabel } from "@/lib/format";

const CYCLES = { session: "Every session", semester: "Every semester" } as const;

/** Whether and how Ordo invoices this school by itself, and invoices raised by hand. */
export function SchoolBillingCard({ schoolId, owner }: { schoolId: number; owner: boolean }) {
  const billing = useSchoolBilling(schoolId);
  const [open, setOpen] = useState<"setup" | "invoice" | null>(null);
  const data = billing.data;
  const price = data && (data.agreed_price ?? (data.cycle === "semester" ? data.plan_semester_price : data.plan_price));
  return (
    <Card>
      <CardHeader>
        <CardTitle>Billing</CardTitle>
        {data && (
          <CardDescription>
            The school is invoiced {data.lead_days} days before it renews and suspended if the
            invoice is unpaid {data.grace_days} days after it is due.
          </CardDescription>
        )}
      </CardHeader>
      <CardContent className="space-y-5">
        {billing.error ? (
          <p className="text-[13px] text-destructive">{extractErrorEnvelope(billing.error).detail}</p>
        ) : !data ? (
          <Skeleton className="h-28" />
        ) : (
          <>
            <DataList>
              <DataRow label="Invoices itself">
                {data.missing ? (
                  <Badge variant="warning">
                    {data.missing === "no_date" ? "Waiting for a renewal date" : "Waiting for a price"}
                  </Badge>
                ) : (
                  <Badge variant={data.enabled ? "default" : "secondary"}>{data.enabled ? "On" : "Off"}</Badge>
                )}
              </DataRow>
              <DataRow label="Billed">{CYCLES[data.cycle]}</DataRow>
              <DataRow label="Price">
                {priceLabel(price ?? null)}
                <span className="text-muted-foreground">
                  {" "}
                  plus VAT{data.agreed_price !== null && ", agreed with the school"}
                </span>
              </DataRow>
              <DataRow label="Renews">{formatDate(data.renews_on, "Not set")}</DataRow>
            </DataList>
            <div className="flex flex-wrap gap-2">
              {owner && (
                <>
                  <Button variant="outline" onClick={() => setOpen("setup")}>
                    Change setup
                  </Button>
                  <Button variant="outline" onClick={() => setOpen("invoice")}>
                    New one off invoice
                  </Button>
                </>
              )}
              <Link
                to="/console/billing"
                search={{ school: schoolId }}
                className={buttonVariants({ variant: "outline" })}
              >
                Its invoices
              </Link>
              <FileButton url={`/billing/schools/${schoolId}/statement/`} filename="statement.pdf" client={platformApi}>
                Statement
              </FileButton>
            </div>
          </>
        )}
      </CardContent>
      {open === "setup" && data && <SetupDialog schoolId={schoolId} data={data} onClose={() => setOpen(null)} />}
      {open === "invoice" && <OneOffDialog schoolId={schoolId} onClose={() => setOpen(null)} />}
    </Card>
  );
}

function SetupDialog({ schoolId, data, onClose }: { schoolId: number; data: SchoolBilling; onClose: () => void }) {
  const action = useBillingAction();
  const [enabled, setEnabled] = useState(data.enabled);
  const [cycle, setCycle] = useState(data.cycle);
  return (
    <FormDialog
      title="Billing setup"
      description="Changes apply to the next invoice. One already issued keeps its price."
      submitLabel="Save"
      success="Billing setup saved"
      onClose={onClose}
      onSubmit={(form) => {
        const agreed = String(form.get("agreed_price")).replace(/[,\s₦]/g, "");
        return action.mutateAsync({
          path: `schools/${schoolId}/`,
          method: "patch",
          body: { enabled, cycle, agreed_price: agreed === "" ? null : agreed },
        });
      }}
    >
      {(errors) => (
        <>
          <div className="flex items-center justify-between gap-4 border-y border-border py-3">
            <div>
              <Label htmlFor="billing-enabled">Invoice this school by itself</Label>
              <p className="mt-1 text-[13px] text-muted-foreground">
                Turn off for a free pilot, or a school billed another way.
              </p>
            </div>
            <Switch id="billing-enabled" checked={enabled} onCheckedChange={setEnabled} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="billing-cycle">Billed</Label>
            <Select value={cycle} onValueChange={(v) => setCycle(v as SchoolBilling["cycle"])}>
              <SelectTrigger id="billing-cycle">
                <SelectValue>{(value) => CYCLES[value as SchoolBilling["cycle"]]}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="session">{CYCLES.session}</SelectItem>
                <SelectItem value="semester">{CYCLES.semester}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <TextField
            name="agreed_price"
            label="Agreed price (₦, before VAT)"
            hint={`Blank uses the plan's price: ${priceLabel(
              cycle === "semester" ? data.plan_semester_price : data.plan_price,
            )}.`}
            inputMode="numeric"
            required={false}
            defaultValue={data.agreed_price?.toString() ?? ""}
            errors={errors.agreed_price}
          />
        </>
      )}
    </FormDialog>
  );
}

function OneOffDialog({ schoolId, onClose }: { schoolId: number; onClose: () => void }) {
  const action = useBillingAction();
  const navigate = useNavigate();
  const [lines, setLines] = useState([0]);
  return (
    <FormDialog
      title="New one off invoice"
      description="For onboarding, exam day licences or extras. VAT is added. It is emailed to the school at once and can't be edited, only cancelled."
      submitLabel="Issue invoice"
      success="Invoice issued"
      onClose={onClose}
      onSubmit={async (form) => {
        const invoice = (await action.mutateAsync({
          path: `schools/${schoolId}/invoices/`,
          body: {
            due_on: form.get("due_on"),
            lines: lines.map((key) => ({
              description: form.get(`description-${key}`),
              quantity: form.get(`quantity-${key}`),
              unit_price: String(form.get(`unit-${key}`)).replace(/[,\s₦]/g, ""),
            })),
          },
        })) as InvoiceDetail;
        void navigate({ to: "/console/billing/$number", params: { number: invoice.number } });
      }}
    >
      {(errors) => (
        <>
          <DateField name="due_on" label="Due on" errors={errors.due_on} />
          {lines.map((key, i) => (
            <fieldset key={key} className="space-y-3 border-t border-border pt-4">
              <legend className="sr-only">Line {i + 1}</legend>
              <TextField
                name={`description-${key}`}
                label="Description"
                placeholder="Exam day licence"
                maxLength={255}
              />
              <div className="grid grid-cols-[5rem_minmax(0,1fr)_auto] items-end gap-4">
                <TextField name={`quantity-${key}`} label="Quantity" inputMode="numeric" defaultValue="1" />
                <TextField name={`unit-${key}`} label="Unit price (₦)" inputMode="decimal" />
                {lines.length > 1 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Remove line ${i + 1}`}
                    onClick={() => setLines(lines.filter((k) => k !== key))}
                  >
                    <X />
                  </Button>
                )}
              </div>
            </fieldset>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={lines.length >= 30}
            onClick={() => setLines([...lines, Math.max(...lines) + 1])}
          >
            <Plus data-icon="inline-start" />
            Add a line
          </Button>
        </>
      )}
    </FormDialog>
  );
}
