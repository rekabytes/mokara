import { sizeOf } from "@mokara/shared/task-sizes";

/** A task's size as its number. Nothing when it has none. */
export function SizeBadge({ size }: { size: number | null }) {
  const entry = sizeOf(size);
  if (!entry) return null;
  return (
    <span className="size-badge" title={`Size ${entry.size}: ${entry.label.toLowerCase()}`}>
      <span className="sr-only">Size </span>
      {entry.size}
    </span>
  );
}
