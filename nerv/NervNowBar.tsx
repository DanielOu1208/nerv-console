import type { CommandOutputView } from "@t3tools/client-runtime/state/command-output";
import type { EnvironmentId, RunId } from "@t3tools/contracts/baseSchemas";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import type { ReactNode } from "react";

import { useCommandOutputStreaming } from "../components/chat/CommandOutputPanel";
import { useNowSecond } from "../hooks/useNowSecond";
import { useQuietThreadVisibleTurnItems } from "../state/entities";
import { orchestrationEnvironment } from "../state/orchestration";
import { useEnvironmentQuery } from "../state/query";
import { deriveNervActivity, type NervActivity } from "./nervActivity";
import type { NervStep } from "./nervSteps";
import { shortTime } from "./nervTime";
import { usePulse } from "./usePulse";

/** The chat keeps this much room under its last line while the bar shows. */
export const NERV_NOW_HEIGHT = 66;

const SCAN_CELLS = Array.from({ length: 16 }, (_, index) => index);
const IDLE_TEXT: Record<string, string> = {
  THINK: "Thinking",
  WRITE: "Writing to you",
  COMPACT: "Compacting the conversation",
};

function lastLine(text: string): string | null {
  const end = text.trimEnd();
  return end === "" ? null : end.slice(end.lastIndexOf("\n") + 1).trim();
}

function CommandTail({
  environmentId,
  step,
  children,
}: {
  readonly environmentId: EnvironmentId;
  readonly step: NervStep;
  readonly children: ReactNode;
}) {
  const { data } = useEnvironmentQuery<CommandOutputView, unknown>(
    orchestrationEnvironment.v2.commandOutput({
      environmentId,
      input: { threadId: step.threadId, itemId: step.id },
    }),
  );
  const line = lastLine(data?.output.text ?? "");
  return line === null ? children : <span className="nerv-now-output">{line}</span>;
}

function countLine({ steps }: NervActivity): string {
  const total = steps.melchior.length + steps.balthasar.length + steps.casper.length;
  if (total === 0) return "No steps yet this turn";
  const kinds = [
    [steps.melchior.length, "read"],
    [steps.balthasar.length, "edit"],
    [steps.casper.length, "run"],
  ] as const;
  const parts = [
    `${total} ${total === 1 ? "step" : "steps"} this turn`,
    ...kinds.flatMap(([count, kind]) => (count === 0 ? [] : [`${count} ${kind}`])),
  ];
  return parts.join(" · ");
}

/** What the agent is doing this second, docked over the input row while a turn runs. */
export function NervNowBar({
  environmentId,
  threadRef,
  runId,
  workStartedAt,
  bottom,
}: {
  readonly environmentId: EnvironmentId;
  readonly threadRef: ScopedThreadRef | null;
  readonly runId: RunId | null;
  readonly workStartedAt: string | null;
  readonly bottom: number;
}) {
  const activity = deriveNervActivity(useQuietThreadVisibleTurnItems(threadRef), runId);
  const streams = useCommandOutputStreaming(environmentId);
  const pulseRef = usePulse<HTMLElement>(true);
  const now = useNowSecond();
  const step = activity.open.at(-1);
  const verb = step?.verb ?? activity.verb ?? "THINK";
  const from =
    step?.startedAt ?? activity.since ?? (workStartedAt === null ? now : Date.parse(workStartedAt));
  const others = activity.open.length - 1;
  const counts = countLine(activity);
  return (
    <section ref={pulseRef} className="nerv-now" aria-label="Now" style={{ bottom }}>
      <span className="nerv-now-verb">{verb}</span>
      <span className="nerv-now-text">
        <span className={step === undefined ? "nerv-now-idle" : "nerv-now-target"}>
          {step?.target ?? IDLE_TEXT[verb] ?? "Working"}
        </span>
        {step?.type === "command_execution" && streams ? (
          <CommandTail key={step.id} environmentId={environmentId} step={step}>
            {counts}
          </CommandTail>
        ) : (
          <span>{counts}</span>
        )}
      </span>
      {others > 0 ? <span className="nerv-now-others">+{others} more</span> : null}
      <span aria-hidden className="nerv-now-scan">
        {SCAN_CELLS.map((cell) => (
          <span key={cell} data-scan={cell % 8} />
        ))}
      </span>
      <span className="nerv-now-time">
        {shortTime(Math.max(0, Math.floor((now - from) / 1000)))}
      </span>
    </section>
  );
}
