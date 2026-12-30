import { useId, useState, type FormEvent, type ReactNode } from "react";
import { Alert, AlertDescription } from "@ordo/ui/components/alert";
import { Button } from "@ordo/ui/components/button";
import { DatePicker } from "@ordo/ui/components/date-picker";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@ordo/ui/components/dialog";
import { Input } from "@ordo/ui/components/input";
import { Label } from "@ordo/ui/components/label";
import { extractErrorEnvelope } from "@/lib/api";
import { toast } from "@/lib/use-toast";

const TEXTAREA =
  "flex min-h-[72px] w-full border border-transparent border-b-input bg-transparent px-0 py-2 text-base outline-none transition-[color,border-color] placeholder:text-muted-foreground focus-visible:border-b-ring aria-invalid:border-b-destructive md:text-sm";

export type FieldErrors = Record<string, string[] | undefined>;

/**
 * A dialog around one small form. The server is the judge of every value: its
 * answer about a field is shown beside that field, anything else at the top.
 */
export function FormDialog({
  title,
  description,
  submitLabel,
  success,
  destructive,
  onSubmit,
  onClose,
  children,
}: {
  title: string;
  description: string;
  submitLabel: string;
  /** Shown as a toast once it worked. */
  success: string;
  destructive?: boolean;
  onSubmit: (form: FormData) => Promise<unknown>;
  onClose: () => void;
  children?: (errors: FieldErrors) => ReactNode;
}) {
  const [errors, setErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    setError(null);
    // The browser checks every other field; it can't see into the date picker.
    const undated = [...form.querySelectorAll<HTMLInputElement>("input[data-date]")].filter((d) => !d.value);
    setErrors(Object.fromEntries(undated.map((d) => [d.name, ["Pick a date."]])));
    if (undated.length) return;
    setBusy(true);
    try {
      await onSubmit(new FormData(form));
      toast({ title: success });
      onClose();
    } catch (err) {
      const envelope = extractErrorEnvelope(err);
      const known = Object.keys(envelope.errors ?? {}).filter((name) => form.elements.namedItem(name));
      setErrors(Object.fromEntries(known.map((name) => [name, envelope.errors?.[name]])));
      if (!known.length) setError(envelope.detail);
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <form onSubmit={submit} className="space-y-4">
          {children?.(errors)}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={busy}>
              Close
            </Button>
            <Button type="submit" variant={destructive ? "destructive" : "brand"} busy={busy} disabled={busy}>
              {submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface FieldProps {
  name: string;
  label: string;
  hint?: string;
  errors?: string[];
}

function Field({ label, hint, errors, id, children }: Omit<FieldProps, "name"> & { id: string; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint && !errors && <p className="text-[13px] text-muted-foreground">{hint}</p>}
      {errors && (
        <p role="alert" className="text-[13px] text-destructive">
          {errors.join(" ")}
        </p>
      )}
    </div>
  );
}

export function TextField({
  multiline,
  required = true,
  name,
  label,
  hint,
  errors,
  ...input
}: FieldProps & {
  multiline?: boolean;
  required?: boolean;
  type?: string;
  accept?: string;
  defaultValue?: string;
  placeholder?: string;
  maxLength?: number;
  inputMode?: "decimal" | "numeric";
}) {
  const id = useId();
  const shared = { id, name, required, "aria-invalid": errors ? true : undefined };
  return (
    <Field id={id} label={label} hint={hint} errors={errors}>
      {multiline ? (
        <textarea
          {...shared}
          rows={3}
          className={TEXTAREA}
          defaultValue={input.defaultValue}
          placeholder={input.placeholder}
          maxLength={input.maxLength}
        />
      ) : (
        <Input {...shared} {...input} />
      )}
    </Field>
  );
}

/** The app's date picker, readable from a form's data. */
export function DateField({ name, label, hint, errors, defaultValue = "", min }: FieldProps & {
  defaultValue?: string;
  min?: string;
}) {
  const id = useId();
  const [value, setValue] = useState(defaultValue);
  return (
    <Field id={id} label={label} hint={hint} errors={errors}>
      <DatePicker id={id} value={value} onChange={setValue} min={min} aria-invalid={errors ? true : undefined} />
      <input type="hidden" data-date name={name} value={value} />
    </Field>
  );
}
