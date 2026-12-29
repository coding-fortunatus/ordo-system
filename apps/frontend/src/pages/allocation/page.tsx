import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Armchair } from "lucide-react";
import {
  useAllocation,
  useReadiness,
  useTimetableDates,
  useClearAllocationSlot,
} from "@/api/scheduling";
import { useGenerateAllocationAll } from "@/api/jobs";
import { Button } from "@ordo/ui/components/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@ordo/ui/components/card";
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
import { formatExamDate } from "@/lib/format";

export default function AllocationPage() {
  const { user } = useAuth();
  // Only super admins may trigger generation; committee members view/export only.
  const isAdmin = isSuperAdmin(user);

  const dates = useTimetableDates();
  const [date, setDate] = useState<string | undefined>();
  const [period, setPeriod] = useState<"AM" | "PM">("AM");
  useEffect(() => {
    if (!date && dates.data?.dates.length) setDate(dates.data.dates[0]);
  }, [date, dates.data]);

  const list = useAllocation({ date, period });
  const generate = useGenerateAllocationAll();
  // Generate covers every slot, so check every slot.
  const readiness = useReadiness("allocation", undefined, isAdmin);
  const blocked = readiness.data?.ready === false;
  const [jobId, setJobId] = useState<string | null>(null);
  const [progressOpen, setProgressOpen] = useState(false);
  const confirm = useConfirm();
  const clearSlot = useClearAllocationSlot();
  const slotHasData = !!list.data?.results.length;

  const onClearSlot = async () => {
    if (!date) return;
    const ok = await confirm({
      title: `Clear seat allocation for ${formatExamDate(date)} ${period}?`,
      description: "Every seat in this slot is removed, including seats assigned by hand. Generate for all slots afterwards to seat it again.",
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
      toast({ title: "Seat allocation started for all slots" });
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
        section="Operations · Allocation"
        title="Seat allocation"
        description="Give every student a seat, hall by hall, keeping students of the same course apart. Generate once to cover the whole timetable, then pick a slot below to see its halls."
        actions={
          isAdmin && (
            <Button
              busy={generate.isPending}
              onClick={onGenerate}
              disabled={generate.isPending || blocked}
            >
              <Armchair data-icon="inline-start" strokeWidth={1.5} />
              {generate.isPending ? "Starting…" : "Generate for all slots"}
            </Button>
          )
        }
      />

      <PlanTrack current="allocation" />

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

      <Card>
        <CardHeader className="border-b border-[color:var(--border)]">
          <CardTitle>
            {date ? `${formatExamDate(date)} · ${period}` : "Pick a slot"}
          </CardTitle>
          <CardDescription className="text-[12px]">
            Open a hall to see who sits where
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-6">
          {list.error ? (
            <Alert variant="destructive">
              <AlertDescription>
                {extractErrorEnvelope(list.error).detail}
              </AlertDescription>
            </Alert>
          ) : null}
          {list.isLoading || (!date && dates.isLoading) ? (
            <Skeleton className="h-40" />
          ) : list.data?.generated ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Hall</TableHead>
                  <TableHead className="w-[120px] text-right">Placed</TableHead>
                  <TableHead className="w-[120px] text-right">
                    Unplaced
                  </TableHead>
                  <TableHead className="w-[180px]">Status</TableHead>
                  <TableHead className="w-[120px]" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.data.results.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={5}
                      className="text-[14px] py-12 text-center text-muted-foreground"
                    >
                      No allocations for this slot.
                    </TableCell>
                  </TableRow>
                ) : (
                  list.data.results.map((row) => {
                    const total = row.placed + row.not_placed;
                    const ratio = total > 0 ? row.placed / total : 0;
                    const fullyPlaced = row.not_placed === 0;
                    return (
                      <TableRow key={row.hall_id}>
                        <TableCell className="font-heading font-medium text-[1.0625rem] tracking-[-0.005em]">
                          {row.hall__name}
                        </TableCell>
                        <TableCell className="text-right font-mono tabular-nums text-foreground">
                          {row.placed.toLocaleString()}
                        </TableCell>
                        <TableCell
                          className={
                            "text-right font-mono tabular-nums " +
                            (row.not_placed > 0
                              ? "text-[color:var(--accent-red-fg)]"
                              : "text-muted-foreground")
                          }
                        >
                          {row.not_placed.toLocaleString()}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <span className="relative h-1 w-20 overflow-hidden bg-[color:var(--border)]">
                              <span
                                className={
                                  "animate-bar-in absolute inset-y-0 left-0 " +
                                  (fullyPlaced
                                    ? "bg-[color:var(--accent-green-fg)]"
                                    : "bg-foreground")
                                }
                                style={{ width: `${Math.round(ratio * 100)}%` }}
                              />
                            </span>
                            <span className="text-[12px] tabular-nums text-muted-foreground">
                              {Math.round(ratio * 100)}%
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            render={
                              date ? (
                                <Link
                                  to="/allocation/hall"
                                  search={{ date, period, hall_id: String(row.hall_id) }}
                                />
                              ) : (
                                <span />
                              )
                            }
                            size="sm"
                            variant="outline"
                            disabled={!date}
                          >
                            Open
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          ) : (
            <EmptyState title="No seats allocated yet" className="py-8">
              Halls and their seats show here once allocation has been generated.
            </EmptyState>
          )}
        </CardContent>
      </Card>

      <JobProgressDialog
        jobId={jobId}
        title="Seat allocation"
        open={progressOpen}
        onOpenChange={(o) => {
          setProgressOpen(o);
          // A refused job fails, so check again whatever the outcome.
          if (!o) readiness.refetch();
        }}
        onSuccess={() => {
          list.refetch();
          readiness.refetch();
        }}
      />
    </div>
  );
}
