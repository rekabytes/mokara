import type { ComponentProps } from "react";
import { LineIcon } from "@/components/LineIcon";

/** The browser's own select with our chevron. Goes inside `.app-dialog-field`. */
export function AppSelect(props: ComponentProps<"select">) {
  return (
    <span className="app-select">
      <select {...props} />
      <LineIcon name="chevron" weight={2} />
    </span>
  );
}
