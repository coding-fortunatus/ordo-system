import { useEffect, useState } from "react";
import { Layers } from "lucide-react";
import {
  useDistribution,
  useDistributionStatistics,
  useReadiness,
  useClearDistributionSlot,
} from "@/api/scheduling";
import { useTimetableDates } from "@/api/scheduling";
import { useGenerateDistributionAll } from "@/api/jobs";
import { Button } from "@ordo/ui/components/button";
import { Card, CardContent } from "@ordo/ui/components/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@ordo/ui/components/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@ordo/ui/components/table";
import { Skeleton } from "@ordo/ui/components/skeleton";
import { Alert, AlertDescription } from "@ordo/ui/components/alert";
import { JobProgressDialog } from "@/components/job-progress-dialog";
import { PlanTrack } from "@/components/plan-track";
import { EmptyState } from "@ordo/ui/components/seats";
import { ReadinessPanel } from "@/components/readiness-panel";
import { PageHeader } from "@/components/layout/page-header";
import { isSuperAdmin, useAuth } from "@/lib/auth";
import { extractErrorEnvelope } from "@/lib/api";
import { toast } from "@/lib/use-toast";
import { useConfirm } from "@/lib/confirm";
import { EMPTY, formatExamDate } from "@/lib/format";
import { Stat, StatGrid } from "@/components/stat";

export default function DistributionPage() {
  const { user } = useAuth();
  // Only super admins may trigger generation; committee members view/export only.
  const isAdmin = isSuperAdmin(user);

  const dates = useTimetableDates();
  const [date, setDate] = useState<string | undefined>();
  const [period, setPeriod] = useState<"AM" | "PM">("AM");
  useEffect(() => {
    if (!date && dates.data?.dates.length) setDate(dates.data.dates[0]);
  }, [date, dates.data]);

  const list = useDistribution({ date, period });
  const stats = useDistributionStatistics(date, period);
  const generate = useGenerateDistributionAll();
  // Generate covers every slot, so check every slot.
  const readiness = useReadiness("distribution", undefined, isAdmin);
  const blocked = readiness.data?.ready === false;
  const [jobId, setJobId] = useState<string | null>(null);
  const [progressOpen, setProgressOpen] = useState(false);
  const confirm = useConfirm();
  const clearSlot = useClearDistributionSlot();
  const slotHasData = !!list.data?.results.length;

  const onClearSlot = async () => {
    if (!date) return;
    const ok = await confirm({
      title: `Clear distribution for ${formatExamDate(date)} ${period}?`,
      description: "Its halls and any seats allocated from them are removed. Generate for all slots afterwards to distribute it again.",
      confirmLabel: "Clear slot",
      destructive: true,
    });
    if (!ok) return;
    try {
      await clearSlot.mutateAsync({ date, period });
      toast({ title: "Slot cleared" });
    } catch (err) {
      toast({
        title: "Could not clear",
        description: extractErrorEnvelope(err).detail,
        variant: "destructive",
      });
    }
  };

  const onGenerate = async () => {
    try {
      const out = await generate.mutateAsync();
      setJobId(out.job_id);
      setProgressOpen(true);
      toast({ title: "Distribution generation started for all slots" });
    } catch (err) {
      toast({
        title: "Could not start",
        description: extractErrorEnvelope(err).detail,
        variant: "destructive",
      });
    }
  };

  return (
    <div className="space-y-10">
      <PageHeader
        section="Operations · Distribution"
        title="Distribution"
        description="Decide which classes sit in which hall, based on how many seats each hall has. Generate once to cover the whole timetable, then pick a slot below to see it."
        actions={
          isAdmin && (
            <Button
              busy={generate.isPending}
              onClick={onGenerate}
              disabled={generate.isPending || blocked}
            >
              <Layers data-icon="inline-start" strokeWidth={2.25} />
              {generate.isPending ? "Starting…" : "Generate for all slots"}
            </Button>
          )
        }
      />

      <PlanTrack current="distribution" />

      {isAdmin && <ReadinessPanel report={readiness.data} />}

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[12px] text-muted-foreground">
          Filter
        </span>
        <Select
          value={date ?? ""}
          onValueChange={(v) => setDate(v ?? undefined)}
          disabled={!dates.data?.dates.length}
        >
          <SelectTrigger>
            <SelectValue placeholder="Pick a date" />
          </SelectTrigger>
          <SelectContent>
            {dates.data?.dates.map((d) => (
              <SelectItem key={d} value={d}>
                {formatExamDate(d)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={period}
          onValueChange={(v) => setPeriod(v as "AM" | "PM")}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="AM">AM</SelectItem>
            <SelectItem value="PM">PM</SelectItem>
          </SelectContent>
        </Select>
        {isAdmin && slotHasData && (
          <Button
            busy={clearSlot.isPending}
            variant="outline"
            className="ml-auto"
            onClick={onClearSlot}
            disabled={clearSlot.isPending}
          >
            {clearSlot.isPending ? "Clearing…" : "Clear this slot"}
          </Button>
        )}
      </div>

      {stats.data && (
        <StatGrid cols={4}>
          <Stat label="Halls used" value={stats.data.halls_used} />
          <Stat label="Students seated" value={stats.data.students_seated} />
          <Stat label="Date" value={date ? formatExamDate(date) : EMPTY} />
          <Stat label="Period" value={period} />
        </StatGrid>
      )}

      <Card>
        <CardContent className="pt-6">
          {list.error ? (
            <Alert variant="destructive">
              <AlertDescription>
                {extractErrorEnvelope(list.error).detail}
              </AlertDescription>
            </Alert>
          ) : null}
          {list.isLoading ? (
            <Skeleton className="h-40" />
          ) : list.data?.generated ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[200px]">Hall</TableHead>
                  <TableHead className="w-[140px] text-right">
                    Capacity
                  </TableHead>
                  <TableHead className="w-[140px] text-right">Used</TableHead>
                  <TableHead>Classes assigned</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.data.results.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={4}
                      className="text-[14px] py-12 text-center text-muted-foreground"
                    >
                      No distribution for this slot.
                    </TableCell>
                  </TableRow>
                ) : (
                  list.data.results.map((row) => {
                    const used = row.items.reduce(
                      (n, it) => n + it.no_of_students,
                      0,
                    );
                    const ratio =
                      row.hall.capacity > 0 ? used / row.hall.capacity : 0;
                    return (
                      <TableRow key={row.id} className="align-top">
                        <TableCell className="font-heading font-medium text-[1.0625rem] tracking-[-0.005em]">
                          {row.hall.name}
                        </TableCell>
                        <TableCell className="text-right font-mono tabular-nums text-muted-foreground">
                          {row.hall.capacity.toLocaleString()}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="inline-flex flex-col items-end gap-1.5">
                            <span className="font-mono tabular-nums">
                              {used.toLocaleString()}
                            </span>
                            <span className="relative h-1 w-20 overflow-hidden bg-[color:var(--border)]">
                              <span
                                className={
                                  "animate-bar-in absolute inset-y-0 left-0 " +
                                  (ratio > 1
                                    ? "bg-[color:var(--accent-red-fg)]"
                                    : ratio > 0.85
                                      ? "bg-[color:var(--accent-yellow-fg)]"
                                      : "bg-foreground")
                                }
                                style={{
                                  width: `${Math.min(100, Math.round(ratio * 100))}%`,
                                }}
                              />
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="whitespace-normal">
                          <ul className="space-y-1.5">
                            {row.items.map((item) => (
                              <li
                                key={item.id}
                                className="flex flex-wrap items-baseline gap-2"
                              >
                                <kbd className="rounded-[4px] border border-[color:var(--border)] bg-[color:var(--muted)] px-1.5 py-0.5 font-mono text-[10px] tracking-wide">
                                  {item.schedule.department_slug}
                                </kbd>
                                <span className="font-heading font-medium text-[14px] tracking-[-0.005em]">
                                  {item.schedule.class_name}
                                </span>
                                <span className="font-mono text-[11px] text-muted-foreground">
                                  · {item.schedule.course_code}
                                </span>
                                <span className="ml-auto font-mono text-[11px] tabular-nums text-muted-foreground">
                                  {item.no_of_students}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          ) : (
            <EmptyState title="No distribution yet" className="py-8">
              Classes and their halls show here once it has been generated.
            </EmptyState>
          )}
        </CardContent>
      </Card>

      <JobProgressDialog
        jobId={jobId}
        title="Distribution generation"
        open={progressOpen}
        onOpenChange={(o) => {
          setProgressOpen(o);
          // A refused job fails, so check again whatever the outcome.
          if (!o) readiness.refetch();
        }}
        onSuccess={() => {
          list.refetch();
          stats.refetch();
          readiness.refetch();
        }}
      />
    </div>
  );
}
