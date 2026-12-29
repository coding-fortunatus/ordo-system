import { useId, type ComponentPropsWithoutRef } from "react";
import { cx } from "./cx";

interface FieldProps<T extends string> {
  label: string;
  name: T;
  value: string;
  error?: string;
  optional?: boolean;
  wide?: boolean;
  /** Turns the field into a list of choices. */
  options?: string[];
  /** Shown first in a list of choices, and means nothing is chosen. */
  placeholder?: string;
  multiline?: boolean;
  onChange: (name: T, value: string) => void;
  input?: Omit<ComponentPropsWithoutRef<"input">, "value" | "onChange" | "name">;
}

/** A label above a white field, with any problem written beneath it. */
export function Field<T extends string>({
  label,
  name,
  value,
  error,
  optional = false,
  wide = false,
  options,
  placeholder,
  multiline = false,
  onChange,
  input,
}: FieldProps<T>) {
  const id = useId();
  const shared = {
    id,
    name,
    value,
    required: !optional,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? `${id}-error` : undefined,
  };
  return (
    <div className={cx("v2-field", wide && "v2-field-wide")}>
      <label htmlFor={id}>
        {label}
        {optional && " (optional)"}
      </label>
      {options ? (
        <div className="v2-select">
          <select {...shared} onChange={(event) => onChange(name, event.target.value)}>
            <option value="">{placeholder}</option>
            {options.map((option) => (
              <option key={option}>{option}</option>
            ))}
          </select>
        </div>
      ) : multiline ? (
        <textarea {...shared} maxLength={1900} onChange={(event) => onChange(name, event.target.value)} />
      ) : (
        <input type="text" {...input} {...shared} onChange={(event) => onChange(name, event.target.value)} />
      )}
      {error && (
        <p id={`${id}-error`} className="v2-field-error">
          {error}
        </p>
      )}
    </div>
  );
}
