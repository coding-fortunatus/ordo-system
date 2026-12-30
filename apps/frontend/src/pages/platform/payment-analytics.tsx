import { type ReactNode, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  type Ageing,
  type AnalyticsMonths,
  type PaymentAnalytics,
  naira,
  useBillingOverview,
  usePaymentAnalytics,
} from "@/api/billing";
import { PaymentsChart, longMonth } from "@/components/billing/payments-chart";
import { PageHeader } from "@/components/layout/page-header";
import { Stat, StatGrid } from "@/components/stat";
import { Alert, AlertDescription, AlertTitle } from "@ordo/ui/components/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@ordo/ui/components/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@ordo/ui/components/select";
import { Skeleton } from "@ordo/ui/components/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@ordo/ui/components/table";
import { extractErrorEnvelope } from "@/lib/api";

const RANGES: AnalyticsMonths[] = [6, 12, 24];
const NUMBER = "text-right font-mono tabular-nums";

const METHODS: Record<PaymentAnalytics["methods"][number]["kind"], string> = {
  checkout: "Paid online",
  transfer: "Bank transfer",
  manual: "Recorded by Ordo",
  withholding: "Withholding tax credit",
};

const AGES: Array<[Ageing, string]> = [
  ["not_due", "Not due yet"],
  ["days_30", "1 to 30 days late"],
  ["days_60", "31 to 60 days late"],
  ["older", "More than 60 days late"],
];

/** Invoiced, received and owed across every school. Any platform admin may read it. */
export default function PaymentAnalyticsPage() {
  const [months, setMonths] = useState<AnalyticsMonths>(12);
  const { data, error } = usePaymentAnalytics(months);
  const overview = useBillingOverview();

  return (
    <div className="space-y-8">
      <PageHeader
        section="Console · Manage"
        title="Payment analytics"
        description="What schools were invoiced, what they paid and what they still owe."
        actions={
          <Select value={String(months)} onValueChange={(v) => setMonths(Number(v) as AnalyticsMonths)}>
            <SelectTrigger className="h-9 w-[160px]" aria-label="Period">
              <SelectValue>{(value) => `Last ${value} months`}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {RANGES.map((range) => (
                <SelectItem key={range} value={String(range)}>
                  Last {range} months
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
      />
      {overview.data?.configured && !overview.data.live && (
        <Alert>
          <AlertTitle>Bachs is in test mode</AlertTitle>
          <AlertDescription>Online payments and transfers shown here may be tests, not real money.</AlertDescription>
        </Alert>
      )}
      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{extractErrorEnvelope(error).detail}</AlertDescription>
        </Alert>
      ) : data ? (
        <Report data={data} />
      ) : (
        <div className="space-y-6">
          <Skeleton className="h-24" />
          <Skeleton className="h-80" />
        </div>
      )}
    </div>
  );
}

function Report({ data }: { data: PaymentAnalytics }) {
  const overdue = data.owed_kobo - data.ageing.not_due;
  const share = data.invoiced_kobo ? Math.round((data.settled_kobo / data.invoiced_kobo) * 100) : null;
  const days = data.average_days_to_pay;
  const quiet = data.months.every((m) => !m.invoiced_kobo && !m.received_kobo && !m.tax_kobo);
  return (
    <>
      <StatGrid cols={4}>
        <Stat
          label="Received"
          value={naira(data.received_kobo)}
          hint={data.tax_kobo ? `Plus ${naira(data.tax_kobo)} tax credit` : "Refunds taken off"}
        />
        <Stat
          label="Invoiced"
          value={naira(data.invoiced_kobo)}
          hint={share === null ? "Nothing invoiced" : `${share}% settled so far`}
        />
        <Stat
          label="Owed now"
          value={naira(data.owed_kobo)}
          hint={overdue ? `${naira(overdue)} is late` : "Nothing is late"}
          tone={overdue ? "negative" : "default"}
        />
        <Stat
          label="Average time to pay"
          value={days === null ? "No data yet" : `${days} ${days === 1 ? "day" : "days"}`}
          hint={data.paid_invoices ? `${data.paid_on_time} of ${data.paid_invoices} paid on time` : "No invoice paid"}
        />
      </StatGrid>

      <Card>
        <CardHeader>
          <CardTitle>Invoiced and received</CardTitle>
          <CardDescription>
            By month, VAT included. A refund or a bounced payment comes off the month it happened in.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {quiet ? (
            <p className="py-8 text-center text-[13px] text-muted-foreground">
              No invoices or payments in this period.
            </p>
          ) : (
            <>
              <PaymentsChart months={data.months} />
              <details className="mt-4 text-[13px]">
                <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
                  Show the figures
                </summary>
                <Table className="mt-2">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Month</TableHead>
                      <TableHead className="text-right">Invoiced</TableHead>
                      <TableHead className="text-right">Received</TableHead>
                      <TableHead className="text-right">Tax credit</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {[...data.months].reverse().map((m) => (
                      <TableRow key={m.month}>
                        <TableCell>{longMonth(m.month)}</TableCell>
                        <TableCell className={NUMBER}>{naira(m.invoiced_kobo)}</TableCell>
                        <TableCell className={NUMBER}>{naira(m.received_kobo)}</TableCell>
                        <TableCell className={NUMBER}>{naira(m.tax_kobo)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </details>
            </>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Breakdown
          title="How schools paid"
          description="In this period, less refunds."
          rows={data.methods.map((m) => [METHODS[m.kind], m.total_kobo])}
        />
        <Breakdown
          title="What is owed now"
          description="Every unpaid invoice, by how late it is."
          rows={AGES.map(([key, label]) => [label, data.ageing[key]])}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>By school</CardTitle>
          <CardDescription>
            {data.school_count > data.schools.length
              ? `The ${data.schools.length} that paid most in this period, of ${data.school_count}.`
              : "Received in this period, and owed today."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {data.schools.length ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>School</TableHead>
                  <TableHead className="text-right">Received</TableHead>
                  <TableHead className="text-right">Owed now</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.schools.map((school) => (
                  <TableRow key={school.id}>
                    <TableCell>
                      <Link
                        to="/console/billing"
                        search={{ school: school.id }}
                        className="font-medium underline-offset-4 hover:underline"
                      >
                        {school.name}
                      </Link>
                    </TableCell>
                    <TableCell className={NUMBER}>{naira(school.received_kobo)}</TableCell>
                    <TableCell className={NUMBER}>{naira(school.owed_kobo)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <Empty>No school has paid or owes anything.</Empty>
          )}
        </CardContent>
      </Card>
    </>
  );
}

const Empty = ({ children }: { children: ReactNode }) => (
  <p className="py-8 text-center text-[13px] text-muted-foreground">{children}</p>
);

/** Parts of one total: a labelled amount each, with a bar for its share. */
function Breakdown({
  title,
  description,
  rows,
}: {
  title: string;
  description: string;
  rows: Array<[string, number]>;
}) {
  const total = rows.reduce((sum, [, kobo]) => sum + Math.max(kobo, 0), 0);
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="space-y-4">
          {rows.map(([label, kobo]) => (
            <li key={label}>
              <div className="flex justify-between gap-4 text-[14px]">
                <span>{label}</span>
                <span className="font-mono text-[13px] tabular-nums">{naira(kobo)}</span>
              </div>
              <div aria-hidden className="mt-1.5 h-1.5 bg-muted">
                <div
                  className="h-full rounded-r-[4px] bg-[color:var(--brand-strong)]"
                  style={{ width: `${total ? (Math.max(kobo, 0) / total) * 100 : 0}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
