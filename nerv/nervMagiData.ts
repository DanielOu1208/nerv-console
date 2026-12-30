import type { ThreadRunSummary } from "@t3tools/client-runtime/state/models";
import type { RuntimeMode } from "@t3tools/contracts/providerPolicy";
import type { ThreadPullRequestLink } from "@t3tools/contracts/threadPullRequest";

import type { TurnDiffSummary } from "../types";
import type { NervAgentState, NervMagiProps } from "./NervMagiPanel";

export const NERV_MODE: Record<RuntimeMode, string> = {
  "approval-required": "ASK",
  "auto-accept-edits": "EDITS",
  auto: "AUTO",
  "full-access": "FULL",
};

/** Different files this thread's turns changed, counting a file edited in several turns once. */
export function countChangedFiles(summaries: ReadonlyArray<TurnDiffSummary>): number {
  return new Set(summaries.flatMap((summary) => summary.files.map((file) => file.path))).size;
}

/** The open pull request, or the newest one when none is open. */
export function nervPullRequest(
  links: ReadonlyArray<ThreadPullRequestLink>,
): NervMagiProps["pullRequest"] {
  const link = links.find((candidate) => candidate.snapshot?.state === "open") ?? links.at(-1);
  return link === undefined
    ? null
    : { number: link.number, checks: link.snapshot?.checksState ?? null };
}

export function nervAgentState(input: {
  readonly approval: boolean;
  readonly input: boolean;
  readonly working: boolean;
  readonly failed: boolean;
  readonly runStatus: ThreadRunSummary["status"] | null;
}): NervAgentState {
  if (input.approval) return "approval";
  if (input.input) return "input";
  if (input.working) return "running";
  if (input.failed || input.runStatus === "failed") return "failed";
  return input.runStatus === "completed" ? "done" : "idle";
}

export function runDurationMs(run: ThreadRunSummary | null): number | null {
  if (run?.startedAt == null || run.completedAt === null) return null;
  return Math.max(0, Date.parse(run.completedAt) - Date.parse(run.startedAt));
}
