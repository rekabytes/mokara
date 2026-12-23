import type { ReactNode } from "react";
// Small marks the tasks route shares between its rows, panel, form and menus.

export function ProjectDot({ color }: { color?: string | null }) {
  return (
    <span
      className="project-dot"
      aria-hidden="true"
      style={{ background: color ?? "var(--color-control)" }}
    />
  );
}

export function SectionLabel({ children }: { children: ReactNode }) {
  return <p className="prop-section">{children}</p>;
}
