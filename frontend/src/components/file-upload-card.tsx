import { useRef, useState } from "react";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { extractErrorEnvelope } from "@/lib/api";

export interface FileUploadCardProps {
  title: string;
  description: string;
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
  accept = ".csv,text/csv",
  disabled,
  isPending,
  result,
  error,
  onUpload,
}: FileUploadCardProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);

  const handleSubmit = async () => {
    if (!file) return;
    try {
      await onUpload(file);
    } catch {
      // The failure is shown through the `error` prop; keep the file chosen.
      return;
    }
    setFile(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <Input
          ref={inputRef}
          type="file"
          accept={accept}
          disabled={disabled || isPending}
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
        {/* A failed retry hides the last success so the two never show together. */}
        {result && !error && (
          <Alert>
            <AlertTitle>Upload complete</AlertTitle>
            <AlertDescription>
              Created {result.created} record{result.created === 1 ? "" : "s"},
              updated {result.updated}.
            </AlertDescription>
          </Alert>
        )}
        {error ? <UploadErrorAlert error={error} /> : null}
      </CardContent>
      <CardFooter className="justify-end">
        <Button
          onClick={handleSubmit}
          disabled={!file || disabled || isPending}
        >
          <Upload data-icon="inline-start" />
          {isPending ? "Uploading…" : "Upload"}
        </Button>
      </CardFooter>
    </Card>
  );
}

function UploadErrorAlert({ error }: { error: unknown }) {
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
