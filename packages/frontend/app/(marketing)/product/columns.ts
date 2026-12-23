import type { CSSProperties } from "react";

/** Widths of the columns after a row's mark and title. */
export const columns = (value: string) => ({ "--cols": value }) as CSSProperties;
