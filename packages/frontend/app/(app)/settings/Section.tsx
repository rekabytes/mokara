import { useId, type ReactNode } from "react";
import type { Notice } from "./settings-model";

export function Section({
  title,
  help,
  children,
}: {
  title: string;
  help?: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section className="settings-section" aria-labelledby={id}>
      <header>
        <h2 id={id}>{title}</h2>
        {help && <p>{help}</p>}
      </header>
      <div>{children}</div>
    </section>
  );
}

export function NoticeLine({ notice }: { notice: Notice | null }) {
  if (!notice) return null;
  return (
    <p
      className="work-tip"
      data-bad={notice.bad || undefined}
      role={notice.bad ? "alert" : "status"}
    >
      {notice.text}
    </p>
  );
}

/** Something needs doing, with the button that does it. */
export function Attention({ children, action }: { children: ReactNode; action: ReactNode }) {
  return (
    <div className="settings-attention" role="status">
      <p>{children}</p>
      {action}
    </div>
  );
}
