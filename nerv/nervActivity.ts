import type { ThreadStructureVisibleTurnItem } from "@t3tools/client-runtime/state/models";
import type { RunId } from "@t3tools/contracts/baseSchemas";
import * as DateTime from "effect/DateTime";

import {
  toNervStep,
  withoutTerminalTwins,
  type NervItem,
  type NervStep,
  type NervStepState,
} from "./nervSteps";

/** Which kind of work each MAGI unit stands for. */
export type NervUnit = "melchior" | "balthasar" | "casper";

export interface NervActivity {
  readonly steps: Readonly<Record<NervUnit, ReadonlyArray<NervStepState>>>;
  readonly unit: NervUnit;
  /** What the agent is doing now; null when it has nothing open. */
  readonly verb: string | null;
  /** When that began, or when the agent last did anything. */
  readonly since: number | null;
  /** The tool calls that have not returned, oldest first. */
  readonly open: ReadonlyArray<NervStep>;
}

const UNITS: Record<string, NervUnit> = {
  THINK: "melchior",
  READ: "melchior",
  FIND: "melchior",
  WEB: "melchior",
  PLAN: "melchior",
  COMPACT: "melchior",
  WRITE: "melchior",
  EDIT: "balthasar",
};
const unitOf = (verb: string | null): NervUnit =>
  verb === null ? "melchior" : (UNITS[verb] ?? "casper");

function openVerb(item: NervItem): string | null {
  if (item.type === "reasoning") return "THINK";
  if (item.type === "assistant_message") return "WRITE";
  if (item.type === "compaction") return "COMPACT";
  return null;
}

export function deriveNervActivity(
  rows: ReadonlyArray<ThreadStructureVisibleTurnItem>,
  runId: RunId | null,
): NervActivity {
  const steps: Record<NervUnit, NervStepState[]> = { melchior: [], balthasar: [], casper: [] };
  const open: NervStep[] = [];
  let verb: string | null = null;
  let since: number | null = null;
  let last: number | null = null;
  for (const { item } of withoutTerminalTwins(rows)) {
    if (item.runId !== runId) continue;
    const at = item.completedAt ?? item.startedAt;
    if (at !== null) last = Math.max(last ?? 0, DateTime.toEpochMillis(at));
    const step = toNervStep(item);
    if (step !== null) steps[unitOf(step.verb)].push(step.state);
    if (step?.state === "running") {
      // A task list stays open for the whole turn; it is not what the agent is doing.
      if (item.type === "todo_list") continue;
      open.push(step);
    } else if (item.status !== "running" && item.status !== "pending") {
      continue;
    }
    const running = step?.verb ?? openVerb(item);
    if (running !== null) {
      verb = running;
      since = item.startedAt === null ? null : DateTime.toEpochMillis(item.startedAt);
    }
  }
  return { steps, unit: unitOf(verb), verb, since: verb === null ? last : since, open };
}
