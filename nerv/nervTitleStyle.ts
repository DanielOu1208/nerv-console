import type { CSSProperties } from "react";

/** Lets the nameplate size a title by its length, so long titles shrink before they get cut. */
export function nervTitleStyle(title: string): CSSProperties {
  return { "--nerv-title-length": Math.max(12, title.length) } as CSSProperties;
}
