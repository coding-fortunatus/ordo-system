import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { type PaymentAnalytics, naira } from "@/api/billing";
import {
  type ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@ordo/ui/components/chart";

// Received is what the page is about, so only it wears the brand colour.
const CONFIG = {
  invoiced_kobo: { label: "Invoiced", color: "var(--chart-2)" },
  received_kobo: { label: "Received", color: "var(--brand-strong)" },
} satisfies ChartConfig;

const compact = new Intl.NumberFormat("en-NG", { notation: "compact", maximumFractionDigits: 1 });
const axis = (kobo: number) => `${kobo < 0 ? "-" : ""}₦${compact.format(Math.abs(kobo) / 100)}`;

const inUtc = (options: Intl.DateTimeFormatOptions) => {
  const format = new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "UTC" });
  return (iso: string) => format.format(new Date(`${iso}T00:00:00Z`));
};
const shortMonth = inUtc({ month: "short", year: "2-digit" });
export const longMonth = inUtc({ month: "long", year: "numeric" });

/** Invoiced beside received, month by month. The page's table has the figures. */
export function PaymentsChart({ months }: { months: PaymentAnalytics["months"] }) {
  return (
    <ChartContainer
      config={CONFIG}
      className="aspect-auto h-[280px] w-full [&_.recharts-cartesian-axis-tick_text]:font-mono [&_.recharts-cartesian-axis-tick_text]:text-[11px]"
      role="img"
      aria-label={`Invoiced and received each month, ${longMonth(months[0].month)} to ${longMonth(months[months.length - 1].month)}`}
    >
      <BarChart data={months} barGap={2} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis
          dataKey="month"
          tickFormatter={shortMonth}
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          minTickGap={16}
        />
        <YAxis tickFormatter={axis} tickLine={false} axisLine={false} width={64} />
        <ChartTooltip
          cursor={{ fill: "var(--muted)", opacity: 0.5 }}
          content={
            <ChartTooltipContent
              className="min-w-[200px]"
              labelFormatter={(_, payload) => longMonth(String(payload[0]?.payload?.month))}
              formatter={(value, name, item) => (
                <div className="flex w-full items-center gap-2">
                  <span aria-hidden className="size-2.5 rounded-[2px]" style={{ background: item.color }} />
                  <span className="text-muted-foreground">{CONFIG[name as keyof typeof CONFIG].label}</span>
                  <span className="ml-auto font-mono font-medium tabular-nums">{naira(Number(value))}</span>
                </div>
              )}
            />
          }
        />
        <ChartLegend content={<ChartLegendContent />} />
        {(Object.keys(CONFIG) as Array<keyof typeof CONFIG>).map((key) => (
          <Bar
            key={key}
            dataKey={key}
            fill={`var(--color-${key})`}
            radius={[4, 4, 0, 0]}
            maxBarSize={24}
            isAnimationActive={false}
          />
        ))}
      </BarChart>
    </ChartContainer>
  );
}
