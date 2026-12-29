import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@ordo/ui/components/dialog";
import { Button } from "@ordo/ui/components/button";
import { SeatProgress } from "@ordo/ui/components/seats";
import { AlertTriangle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@ordo/ui/components/alert";
import { type JobStatus, jobWarnings, useJobProgress } from "@/api/jobs";

const SHOW = 12;

const STATUS_WORDS: Record<JobStatus, string> = {
  pending: "Waiting to start",
  running: "Running",
  success: "Finished",
  failed: "Failed",
};

const SEAT_STATE = {
  pending: "waiting",
  running: "running",
  success: "done",
  failed: "failed",
} as const;

interface Props {
  jobId: string | null;
  title: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: (result: Record<string, unknown> | null) => void;
}

export function JobProgressDialog({
  jobId,
  title,
  open,
  onOpenChange,
  onSuccess,
}: Props) {
  const event = useJobProgress(open ? jobId : null);

  useEffect(() => {
    if (!event) return;
    if (event.status === "success") onSuccess?.(event.result);
  }, [event, onSuccess]);

  // A finished run moves the exam plan on, wherever it is shown.
  const finished = event?.status === "success";
  const qc = useQueryClient();
  useEffect(() => {
    if (!finished) return;
    for (const queryKey of [["system"], ["timetable"], ["distribution"], ["allocation"]]) {
      void qc.invalidateQueries({ queryKey });
    }
  }, [finished, qc]);

  const status = event?.status ?? "pending";
  const progress = event?.progress ?? 0;
  const isTerminal = status === "success" || status === "failed";
  const warnings = status === "success" ? jobWarnings(event?.result) : [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {isTerminal
              ? "This run has ended."
              : "You can close this and carry on. The job keeps running."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="flex items-end justify-between gap-4">
            <p role="status" className="text-[14px] text-muted-foreground">
              {warnings.length ? "Finished with warnings" : STATUS_WORDS[status]}
            </p>
            <span className="font-heading text-[2rem] leading-none font-medium tabular-nums">
              {status === "success" ? 100 : progress}%
            </span>
          </div>
          <SeatProgress value={progress} state={SEAT_STATE[status]} label={`${title} progress`} />

          {status === "failed" && event?.error_message && (
            <Alert variant="destructive">
              <AlertTitle>Job failed</AlertTitle>
              <AlertDescription>{event.error_message}</AlertDescription>
            </Alert>
          )}
          {status === "success" && (
            <Alert className="animate-page-in">
              <AlertTitle>
                {warnings.length ? "Job completed with warnings" : "Job completed"}
              </AlertTitle>
              <AlertDescription>
                {(event?.result as { message?: string } | null)?.message ??
                  "Generation completed."}
              </AlertDescription>
            </Alert>
          )}
          {warnings.map((w) => (
            <Alert key={w.title} variant="destructive">
              <AlertTriangle />
              <AlertTitle>{w.title}</AlertTitle>
              <AlertDescription>
                <p>{w.hint}</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-4">
                  {w.items.slice(0, SHOW).map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                  {w.items.length > SHOW && (
                    <li>and {w.items.length - SHOW} more</li>
                  )}
                </ul>
              </AlertDescription>
            </Alert>
          ))}
        </div>

        <DialogFooter>
          <Button
            variant={isTerminal ? "default" : "outline"}
            onClick={() => onOpenChange(false)}
          >
            {isTerminal ? "Close" : "Hide"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
