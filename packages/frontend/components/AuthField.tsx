"use client";

import { useId, useState, type InputHTMLAttributes } from "react";

/** Labelled input for the login and signup forms. Password fields get a show/hide button. */
export function AuthField({
  label,
  optional = false,
  hint,
  error,
  type = "text",
  ...input
}: Omit<InputHTMLAttributes<HTMLInputElement>, "id"> & {
  label: string;
  optional?: boolean;
  hint?: string;
  /** Replaces the hint while set. */
  error?: string | null;
}) {
  const id = useId();
  const noteId = `${id}-note`;
  const [shown, setShown] = useState(false);
  const isPassword = type === "password";
  const hasNote = Boolean(hint || error);

  return (
    <div className="auth-field">
      <label htmlFor={id}>
        {label}
        {optional && <span> (optional)</span>}
      </label>
      <div className={isPassword ? "auth-password" : undefined}>
        <input
          {...input}
          id={id}
          type={isPassword && shown ? "text" : type}
          autoCapitalize={isPassword ? "none" : input.autoCapitalize}
          spellCheck={isPassword ? false : input.spellCheck}
          aria-invalid={error ? true : undefined}
          aria-describedby={hasNote ? noteId : undefined}
        />
        {isPassword && (
          <button
            type="button"
            aria-label={shown ? "Hide password" : "Show password"}
            onClick={() => setShown((value) => !value)}
          >
            {shown ? "Hide" : "Show"}
          </button>
        )}
      </div>
      {hasNote && (
        <p id={noteId} role="status" className={error ? "auth-note auth-note-error" : "auth-note"}>
          {error || hint}
        </p>
      )}
    </div>
  );
}
