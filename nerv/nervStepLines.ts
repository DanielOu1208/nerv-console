import type { WorkLogEntry } from "../session-logic";
import { NERV_CONSOLE } from "./console";
import { shortCommand, toNervStep, type NervStep, type NervStepState } from "./nervSteps";
import { isTestCommand, splitToolLabel, toolStateLabel } from "./nervToolRow";

/** All the finished steps of one kind. */
export interface NervPlate {
  readonly verb: string;
  readonly count: number;
  /** Lines changed, tests passed or steps stopped. */
  readonly note: string | null;
  readonly failure: string | null;
  readonly allFailed: boolean;
}

export interface NervStepSummary {
  readonly plates: ReadonlyArray<NervPlate>;
  readonly running: {
    readonly id: string;
    readonly verb: string;
    readonly target: string;
    readonly startedAt: string;
    /** Other steps that run at the same time. */
    readonly others: number;
  } | null;
}

interface Piece {
  readonly id: string;
  readonly verb: string;
  readonly target: string;
  readonly state: NervStepState;
  readonly startedAt: string;
  readonly step: NervStep | null;
  readonly output: string | undefined;
  readonly stopped: boolean;
}

const NOT_STEPS = new Set<WorkLogEntry["itemType"]>([
  "reasoning",
  "approval_request",
  "user_input_request",
]);
const STOPPED = new Set(["cancelled", "interrupted"]);

const fileName = (path: string) => path.split("/").at(-1) || path;

function pieceOf(entry: WorkLogEntry): Piece | null {
  if (NOT_STEPS.has(entry.itemType)) return null;
  const base = { id: entry.id, startedAt: entry.createdAt };
  const item = entry.projectedItem?.item;
  const step = item === undefined ? null : toNervStep(item);
  if (item !== undefined && step !== null) {
    const command = item.type === "command_execution" ? shortCommand(item.input) : null;
    const target = command ?? step.target;
    return {
      ...base,
      step,
      state: step.state,
      verb: step.verb === "RUN" && isTestCommand(command ?? target) ? "TEST" : step.verb,
      target: step.verb === "READ" || step.verb === "EDIT" ? fileName(target) : target,
      stopped: STOPPED.has(item.status),
      output: item.type === "command_execution" ? item.output : undefined,
    };
  }
  const label = splitToolLabel(entry.label);
  return {
    ...base,
    step: null,
    state:
      entry.toolLifecycleStatus === "inProgress"
        ? "running"
        : entry.toolLifecycleStatus === "failed"
          ? "failed"
          : "done",
    verb: label?.verb.toUpperCase() ?? "TOOL",
    target: label?.rest ?? entry.toolTitle ?? entry.label,
    output: undefined,
    stopped: false,
  };
}

function plateOf(pieces: ReadonlyArray<Piece>, verb: string): NervPlate {
  const failed = pieces.filter((piece) => piece.state === "failed");
  const changed = pieces.flatMap(({ step }) =>
    step === null || (step.additions === null && step.deletions === null) ? [] : [step],
  );
  const sum = (key: "additions" | "deletions") =>
    changed.reduce((total, step) => total + (step[key] ?? 0), 0);
  const last = pieces.at(-1);
  const passed =
    verb === "TEST" && last?.state === "done" ? toolStateLabel("done", last.output) : "Done";
  return {
    verb,
    count: pieces.length,
    note:
      changed.length > 0
        ? `+${sum("additions")} −${sum("deletions")}`
        : passed !== "Done"
          ? passed
          : pieces.every((piece) => piece.stopped)
            ? "Stopped"
            : null,
    failure:
      failed.length === 0
        ? null
        : pieces.length === 1
          ? toolStateLabel("failed", failed[0]?.output)
          : `${failed.length} failed`,
    allFailed: failed.length === pieces.length,
  };
}

/** Whether the console can name these steps; a group of thoughts keeps its stock row. */
export const hasNervSteps = (
  entries: ReadonlyArray<WorkLogEntry> | undefined,
): entries is ReadonlyArray<WorkLogEntry> =>
  entries !== undefined && entries.some((entry) => !NOT_STEPS.has(entry.itemType));

/** One plate for each kind of finished step, and the latest step that still runs. */
export function summarizeNervSteps(
  entries: ReadonlyArray<WorkLogEntry>,
  live: boolean,
): NervStepSummary {
  const pieces = entries.flatMap((entry) => pieceOf(entry) ?? []);
  const open = live ? pieces.filter((piece) => piece.state === "running") : [];
  const kinds = new Map<string, Piece[]>();
  for (const piece of pieces) {
    if (open.includes(piece)) continue;
    const kind = kinds.get(piece.verb);
    if (kind) kind.push(piece);
    else kinds.set(piece.verb, [piece]);
  }
  const latest = open.at(-1);
  return {
    plates: Array.from(kinds, ([verb, kind]) => plateOf(kind, verb)),
    running:
      latest === undefined
        ? null
        : {
            id: latest.id,
            verb: latest.verb,
            target: latest.target,
            startedAt: latest.startedAt,
            others: open.length - 1,
          },
  };
}

/** Hands a folded timeline row the steps behind it. The stock timeline has no use for them. */
export const nervFoldedSteps = (entries: ReadonlyArray<WorkLogEntry>) =>
  NERV_CONSOLE ? { nervEntries: entries } : {};
