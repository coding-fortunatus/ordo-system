import {
  useId,
  useRef,
  useState,
  type DragEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { Check, ChevronRight, Download, FileText, Upload, X } from "lucide-react";
import { Button } from "@ordo/ui/components/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@ordo/ui/components/card";
import { Alert, AlertDescription, AlertTitle } from "@ordo/ui/components/alert";
import { extractErrorEnvelope } from "@/lib/api";
import { cn } from "@ordo/ui/lib/utils";

/** One column the CSV is expected to carry. */
export interface UploadColumn {
  name: string;
  /** `true` required, `false` optional, or a short condition ("If no ROW_SEATS"). */
  required: boolean | string;
  example?: string;
  note?: ReactNode;
  /** Advanced columns are folded away under a disclosure. */
  advanced?: boolean;
}

export interface UploadTemplate {
  filename: string;
  /** Header row first, then example rows. */
  rows: string[][];
}

export interface FileUploadCardProps {
  title: string;
  description: ReactNode;
  /** Shown as a numbered badge when the uploads have an order. */
  step?: number;
  columns?: UploadColumn[];
  /** Short facts about what an upload does (matching, updates, all-or-nothing). */
  notes?: ReactNode[];
  template?: UploadTemplate;
  accept?: string;
  disabled?: boolean;
  isPending: boolean;
  result?: { created: number; updated: number } | null;
  error?: unknown;
  onUpload: (file: File) => Promise<void>;
}

export function FileUploadCard({
  title,
  description,
  step,
  columns,
  notes,
  template,
  accept = ".csv,text/csv",
  disabled,
  isPending,
  result,
  error,
  onUpload,
}: FileUploadCardProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const blocked = disabled || isPending;

  const clearFile = () => {
    setFile(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  const handleSubmit = async () => {
    if (!file) return;
    try {
      await onUpload(file);
    } catch {
      // The failure is shown through the `error` prop; keep the file chosen.
      return;
    }
    clearFile();
  };

  const mainColumns = columns?.filter((c) => !c.advanced) ?? [];
  const advancedColumns = columns?.filter((c) => c.advanced) ?? [];
  const hasGuide = mainColumns.length > 0 || (notes && notes.length > 0);

  return (
    <Card className={cn("[--card-spacing:--spacing(6)]", disabled && "opacity-80")}>
      <CardHeader className="border-b">
        <div className="flex items-center gap-3">
          {step !== undefined && <StepMarker step={step} />}
          <CardTitle>
            {step !== undefined && <span className="sr-only">Step {step}: </span>}
            {title}
          </CardTitle>
        </div>
        <CardDescription className="max-w-prose">{description}</CardDescription>
        {template && (
          <CardAction>
            <Button
              size="sm"
              variant="outline"
              onClick={() => downloadTemplate(template)}
            >
              <Download data-icon="inline-start" />
              Template
            </Button>
          </CardAction>
        )}
      </CardHeader>

      <CardContent
        className={cn(
          "grid gap-8",
          hasGuide && "lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]",
        )}
      >
        {hasGuide && (
          <div className="space-y-5">
            {mainColumns.length > 0 && <ColumnTable columns={mainColumns} />}
            {advancedColumns.length > 0 && (
              <details className="group/adv">
                <summary className="flex cursor-pointer list-none items-center gap-1.5 text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground [&::-webkit-details-marker]:hidden">
                  <ChevronRight className="size-4 transition-transform group-open/adv:rotate-90" strokeWidth={1.5} />
                  Optional layout columns ({advancedColumns.length})
                </summary>
                <div className="mt-3">
                  <ColumnTable columns={advancedColumns} />
                </div>
              </details>
            )}
            {notes && notes.length > 0 && (
              <ul className="space-y-1.5 text-[13px] leading-relaxed text-muted-foreground">
                {notes.map((n, i) => (
                  <li key={i} className="flex gap-2">
                    <span aria-hidden className="mt-[0.6em] size-1 shrink-0 bg-muted-foreground/60" />
                    <span>{n}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="flex flex-col gap-3">
          <FileDropzone
            file={file}
            onFile={setFile}
            inputRef={inputRef}
            accept={accept}
            disabled={disabled}
            busy={isPending}
          />

          <div className="flex items-center justify-end gap-2">
            {file && !isPending && (
              <Button size="sm" variant="ghost" onClick={clearFile}>
                <X data-icon="inline-start" />
                Clear
              </Button>
            )}
            <Button onClick={handleSubmit} disabled={!file || blocked}>
              <Upload data-icon="inline-start" />
              {isPending ? "Uploading…" : "Upload"}
            </Button>
          </div>

          {/* A failed retry hides the last success so the two never show together. */}
          {result && !error && (
            <Alert>
              <Check />
              <AlertTitle>Upload complete</AlertTitle>
              <AlertDescription>
                Created {result.created} record{result.created === 1 ? "" : "s"},
                updated {result.updated}.
              </AlertDescription>
            </Alert>
          )}
          {error ? <UploadErrorAlert error={error} /> : null}
        </div>
      </CardContent>
    </Card>
  );
}

/** The upload order as a square seat number, matching the Ordo mark. */
export function StepMarker({ step }: { step: number }) {
  return (
    <span
      aria-hidden
      className="inline-flex size-7 shrink-0 items-center justify-center border border-foreground/15 font-mono text-[12px] tabular-nums"
    >
      {step}
    </span>
  );
}

export function ColumnTable({ columns }: { columns: UploadColumn[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-[13px]">
        <thead>
          <tr className="border-b border-foreground/10 text-[12px] text-muted-foreground">
            <th scope="col" className="py-2 pr-4 font-normal">Column</th>
            <th scope="col" className="py-2 pr-4 font-normal">Required</th>
            <th scope="col" className="py-2 font-normal">Example and notes</th>
          </tr>
        </thead>
        <tbody>
          {columns.map((c) => (
            <tr key={c.name} className="border-b border-foreground/5 align-top last:border-0">
              <td className="py-2 pr-4 font-mono text-[12px] whitespace-nowrap">{c.name}</td>
              <td className="py-2 pr-4 text-[12px] whitespace-nowrap">
                {c.required === true ? (
                  <span className="font-medium">Yes</span>
                ) : c.required === false ? (
                  <span className="text-muted-foreground">Optional</span>
                ) : (
                  <span className="text-muted-foreground">{c.required}</span>
                )}
              </td>
              <td className="py-2 text-muted-foreground">
                {c.example && (
                  <code className="mr-1.5 bg-muted px-1 py-0.5 font-mono text-[11px] text-foreground">
                    {c.example}
                  </code>
                )}
                {c.note}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function UploadErrorAlert({ error }: { error: unknown }) {
  const { detail, rows } = extractErrorEnvelope(error);
  return (
    <Alert variant="destructive">
      <AlertDescription className="space-y-2">
        <p>{detail}</p>
        {rows && rows.length > 0 && (
          <ul
            aria-label="Problems by row"
            className="max-h-48 space-y-1 overflow-y-auto text-sm"
          >
            {rows.map((r, i) => (
              <li key={i} className="flex gap-2">
                <span className="shrink-0 font-mono tabular-nums">
                  Row {r.row}
                </span>
                <span>{r.message}</span>
              </li>
            ))}
          </ul>
        )}
      </AlertDescription>
    </Alert>
  );
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function csvCell(value: string): string {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export function downloadTemplate({ filename, rows }: UploadTemplate) {
  const text = rows.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export interface FileDropzoneProps {
  file: File | null;
  onFile: (file: File | null) => void;
  inputRef?: RefObject<HTMLInputElement | null>;
  accept?: string;
  /** Uploads are locked: the zone says so and refuses files. */
  disabled?: boolean;
  /** An upload is running: the zone refuses files. */
  busy?: boolean;
}

/** A click-or-drop target for one file, showing the file once chosen. */
export function FileDropzone({
  file,
  onFile,
  inputRef,
  accept = ".csv,text/csv",
  disabled,
  busy,
}: FileDropzoneProps) {
  const inputId = useId();
  const [dragging, setDragging] = useState(false);
  const blocked = disabled || busy;

  const onDrop = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setDragging(false);
    if (blocked) return;
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) onFile(dropped);
  };

  return (
    <label
      htmlFor={inputId}
      onDragOver={(e) => {
        e.preventDefault();
        if (!blocked) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
      className={cn(
        "flex min-h-36 flex-col items-center justify-center gap-2 border border-dashed border-foreground/20 px-4 py-6 text-center transition-colors",
        blocked
          ? "cursor-not-allowed bg-muted/30"
          : "cursor-pointer hover:border-foreground/40 hover:bg-muted/40",
        dragging && "border-foreground/60 bg-muted/60",
        file && "border-solid",
      )}
    >
      <input
        id={inputId}
        ref={inputRef}
        type="file"
        accept={accept}
        disabled={blocked}
        className="sr-only"
        onChange={(e) => onFile(e.target.files?.[0] ?? null)}
      />
      {file ? (
        <>
          <FileText className="size-6 text-foreground" strokeWidth={1.5} />
          <span className="max-w-full truncate text-sm font-medium">{file.name}</span>
          <span className="text-xs text-muted-foreground">
            {formatSize(file.size)} · click to choose another
          </span>
        </>
      ) : (
        <>
          <Upload className="size-6 text-muted-foreground" strokeWidth={1.5} />
          <span className="text-sm font-medium">
            {disabled ? "Uploads are locked" : "Drop a CSV here"}
          </span>
          {!disabled && (
            <span className="text-xs text-muted-foreground">or click to choose a file</span>
          )}
        </>
      )}
    </label>
  );
}
