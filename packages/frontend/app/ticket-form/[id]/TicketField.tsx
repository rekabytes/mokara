import { useId } from "react";
/** A labelled input, or a growing text box when `long`, with its own error. */
export function TicketField({
  name,
  label,
  value,
  error,
  note,
  long = false,
  type = "text",
  placeholder,
  autoComplete = "off",
  maxLength,
  disabled,
  onChange,
}: {
  name: string;
  label: string;
  value: string;
  error?: string;
  note?: string;
  long?: boolean;
  type?: "text" | "email";
  placeholder?: string;
  autoComplete?: string;
  maxLength: number;
  disabled?: boolean;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const shared = {
    id,
    name,
    value,
    placeholder,
    maxLength,
    disabled,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error || note ? `${id}-note` : undefined,
  };
  return (
    <div className="ct-field">
      <label htmlFor={id}>{label}</label>
      {long ? (
        <textarea {...shared} onChange={(event) => onChange(event.target.value)} />
      ) : (
        <input
          {...shared}
          type={type}
          autoComplete={autoComplete}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
      {(error || note) && (
        <small id={`${id}-note`} data-error={error ? true : undefined}>
          {error ?? note}
        </small>
      )}
    </div>
  );
}
