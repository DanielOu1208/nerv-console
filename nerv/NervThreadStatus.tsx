import type { SidebarTopStatusKind } from "../components/Sidebar.logic";

type TopStatusIconKind = SidebarTopStatusKind | "action" | "connection" | "goal";
export type NervRowTone = "hold" | "run" | "ok" | "off";

const TONE: Partial<Record<TopStatusIconKind, NervRowTone>> = {
  approval: "hold",
  input: "hold",
  action: "hold",
  request: "hold",
  failed: "hold",
  limited: "hold",
  working: "run",
  goal: "run",
  done: "ok",
  woke: "ok",
};

const SHORT: Partial<Record<TopStatusIconKind, string>> = {
  approval: "Hold",
  input: "Ask",
  action: "Ask",
  request: "Ask",
  failed: "Fail",
  limited: "Limit",
  working: "Run",
  goal: "Run",
  waiting: "Wait",
  done: "Done",
  woke: "Woke",
};

export function nervRowTone(icon: TopStatusIconKind | undefined): NervRowTone {
  return (icon === undefined ? undefined : TONE[icon]) ?? "off";
}

/** The solid block at the end of a thread row. The row label carries the full status. */
export function NervStatusChip({
  icon,
  label,
}: {
  readonly icon: TopStatusIconKind;
  readonly label: string;
}) {
  return (
    <span className="nerv-row-chip" data-tone={nervRowTone(icon)}>
      {SHORT[icon] ?? label}
    </span>
  );
}
