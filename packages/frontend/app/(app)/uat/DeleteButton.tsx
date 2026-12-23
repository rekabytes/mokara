"use client";
import { useState } from "react";

/** Asks again in its own words before it deletes. */
export function DeleteButton({
  sure,
  busy,
  onDelete,
}: {
  sure: string;
  busy: boolean;
  onDelete: () => void;
}) {
  const [asked, setAsked] = useState(false);
  return (
    <button
      type="button"
      className="app-dialog-delete"
      disabled={busy}
      onBlur={() => setAsked(false)}
      onClick={() => (asked ? onDelete() : setAsked(true))}
    >
      {asked ? sure : "Delete"}
    </button>
  );
}
