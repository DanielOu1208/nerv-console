import { useAtomValue } from "@effect/atom-react";
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import { shortCommand } from "./nervSteps";
import {
  formatSubagentDisplayTitle,
  subagentCardDetail,
  subagentDetailPreview,
} from "@t3tools/client-runtime/state/subagent-display";
import { promptTitle, type RuntimeSubagent } from "@t3tools/client-runtime/state/subagentRuntime";
import {
  deriveThreadSubagentsOverview,
  type ThreadSubagentOverviewRow,
} from "@t3tools/client-runtime/state/thread-subagents";
import { subagentRequest, threadFamilyRead } from "@t3tools/client-runtime/state/threads";
import type { RunId, ThreadId } from "@t3tools/contracts/baseSchemas";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import type { OrchestrationV2PendingBackgroundTask } from "@t3tools/contracts/orchestrationV2";
import { threadKey } from "@t3tools/client-runtime/state/entities";
import { useNavigate } from "@tanstack/react-router";
import * as DateTime from "effect/DateTime";
import { useState, type ReactNode } from "react";

import { AgentElapsed } from "../components/chat/AgentElapsed";
import { toSubagentElapsedInput } from "../components/chat/threadSubagentsPanel.logic";
import { useOpenThreadFamily } from "../components/ThreadRouteView";
import { SharedTooltipTrigger } from "../components/ui/shared-tooltip";
import { useSideThreadTrigger } from "../hooks/useSideThreadTrigger";
import { openSideThread } from "../lib/sideChatPane";
import { cn } from "../lib/utils";
import { useRightPanelStore } from "../rightPanelStore";
import type { TaskListPlan } from "../session-logic";
import {
  useDescendantSubagentShells,
  useHiddenThreadKeys,
  useQuietThreadProjection,
  useQuietThreadVisibleTurnItems,
  useReopenedRemoteTasks,
} from "../state/entities";
import { threadFamilies } from "../state/threads";
import { textDirection } from "../textDirection";
import { buildThreadRouteParams } from "../threadRoutes";
import { stepsOfRun, type NervStep } from "./nervSteps";
import { formatThreadNumber } from "./nervThreadNumbers";
import { shortTime } from "./nervTime";
import { usePulse } from "./usePulse";

/** Finished agents shown next to the live ones; the Subagents panel lists every one. */
const SETTLED_AGENTS = 6;
const LOG_STEPS = 14;

type AgentStatus = ThreadSubagentOverviewRow["status"] | RuntimeSubagent["status"];
type CellState = "ok" | "run" | "bad" | "off";

function cellOf(status: AgentStatus): CellState {
  if (status === "completed") return "ok";
  if (status === "failed") return "bad";
  return status === "running" ? "run" : "off";
}

function chipOf(status: AgentStatus): { readonly label: string; readonly className: string } {
  switch (status) {
    case "running":
      return { label: "Run", className: "nerv-chip-run" };
    case "completed":
      return { label: "Done", className: "nerv-chip-ok" };
    case "failed":
      return { label: "Fail", className: "nerv-chip-bad" };
    case "cancelled":
    case "interrupted":
      return { label: "Stop", className: "nerv-chip-off" };
    case "idle":
      return { label: "Idle", className: "nerv-chip-off" };
    default:
      return { label: "Wait", className: "nerv-chip-off" };
  }
}

function Section({
  kanji,
  label,
  count,
  action,
  live = false,
  children,
}: {
  readonly kanji: string;
  readonly label: string;
  readonly count?: string | undefined;
  readonly action?: ReactNode;
  /** Something in it runs, so its blue lights flash. */
  readonly live?: boolean;
  readonly children: ReactNode;
}) {
  const pulseRef = usePulse<HTMLElement>(live);
  return (
    <section ref={pulseRef} className="nerv-orders" aria-label={label}>
      <h3>
        <span className="nerv-kanji">{kanji}</span>
        <span className="nerv-label">{label}</span>
        {count === undefined ? null : <span className="nerv-orders-count">{count}</span>}
        {action}
      </h3>
      {children}
    </section>
  );
}

type OpenAgent = (
  id: ThreadId | string | null,
) => ReturnType<ReturnType<typeof useSideThreadTrigger>> | null;

function AgentRow({
  title,
  detail,
  status,
  attention,
  timing,
  depth,
  trigger,
}: {
  readonly title: string;
  readonly detail: string | null;
  readonly status: AgentStatus;
  readonly attention?: string | null;
  readonly timing: Parameters<typeof AgentElapsed>[0]["agent"];
  readonly depth: number;
  readonly trigger: ReturnType<OpenAgent>;
}) {
  const chip = attention ? { label: attention, className: "nerv-chip-bad" } : chipOf(status);
  const body = (
    <>
      <span className="nerv-agent-title" dir={textDirection(title)}>
        {title}
      </span>
      <span className="nerv-agent-time">
        <AgentElapsed agent={timing} compact />
      </span>
      <span className={cn("nerv-chip", chip.className)}>{chip.label}</span>
      {detail === null ? null : (
        <span className="nerv-agent-detail" dir="auto">
          {detail}
        </span>
      )}
    </>
  );
  const props = {
    className: "nerv-agent",
    "data-state": attention ? "bad" : cellOf(status),
    style: { paddingLeft: Math.min(depth, 3) * 14 },
  };
  return (
    <li>
      <SharedTooltipTrigger
        side="left"
        label={title}
        render={
          trigger === null ? <div {...props} /> : <button type="button" {...trigger} {...props} />
        }
      >
        {body}
      </SharedTooltipTrigger>
    </li>
  );
}

function MemberRows({
  members,
  open,
}: {
  readonly members: ReadonlyArray<RuntimeSubagent>;
  readonly open: OpenAgent;
}) {
  return (
    <ol>
      {members.map((member) => (
        <AgentRow
          key={member.id}
          title={member.title}
          detail={member.status === "failed" ? subagentCardDetail(member.error) : null}
          status={member.status}
          timing={member}
          depth={1}
          trigger={open(member.childThreadId)}
        />
      ))}
    </ol>
  );
}

/** One cell per agent of a phase, lit the way the MAGI units light theirs. */
function PhaseCells({ members }: { readonly members: ReadonlyArray<RuntimeSubagent> }) {
  return (
    <span aria-hidden className="nerv-phase-cells">
      {members.slice(0, 24).map((member) => (
        <span key={member.id} data-state={cellOf(member.status)} />
      ))}
    </span>
  );
}

function WorkflowSection({
  row,
  group,
  open,
}: {
  readonly row: ThreadSubagentOverviewRow;
  readonly group: NonNullable<ThreadSubagentOverviewRow["workflowGroup"]>;
  readonly open: OpenAgent;
}) {
  const [toggled, setToggled] = useState<ReadonlyMap<number, boolean>>(() => new Map());
  const phases = group.phases.filter(
    (phase) => phase.members.length > 0 || phase.state === "pending",
  );
  return (
    <div className="nerv-workflow">
      <ol>
        <AgentRow
          title={formatSubagentDisplayTitle(group.workflow.workflowName ?? group.workflow.title)}
          detail={row.active ? subagentCardDetail(group.workflow.progress) : null}
          status={row.status}
          timing={toSubagentElapsedInput(row)}
          depth={0}
          trigger={open(row.childThreadId)}
        />
      </ol>
      {phases.map((phase, position) => {
        const failed = phase.members.filter((member) => member.status === "failed");
        const choice = toggled.get(phase.index);
        // By itself the running phase shows everyone, and a finished one only what went wrong.
        const members =
          choice === false || (choice === undefined && !row.subtreeActive)
            ? []
            : choice === true || phase.state === "running"
              ? phase.members
              : failed;
        const expanded = members.length > 0;
        return (
          <div key={phase.index}>
            <button
              type="button"
              className="nerv-phase"
              data-state={phase.state}
              aria-expanded={expanded}
              onClick={() =>
                setToggled((current) =>
                  new Map(current).set(phase.index, members.length < phase.members.length),
                )
              }
            >
              <span className="nerv-label">{formatThreadNumber(position + 1)}</span>
              <span className="nerv-phase-title" dir="auto">
                {phase.title}
              </span>
              <PhaseCells members={phase.members} />
              <span className="nerv-phase-count">
                {phase.members.length === 0
                  ? "--"
                  : `${phase.settledCount}/${phase.members.length}`}
              </span>
            </button>
            {expanded ? <MemberRows members={members} open={open} /> : null}
          </div>
        );
      })}
      {group.unphasedMembers.length > 0 ? (
        <MemberRows members={group.unphasedMembers} open={open} />
      ) : null}
    </div>
  );
}

const ATTENTION = { approval: "OK?", user_input: "Ask" } as const;

function agentTitle(row: ThreadSubagentOverviewRow): string {
  const title = [row.childShell?.title, row.subagent?.title].find((value) => value?.trim());
  const prompt = row.subagent?.prompt.trim();
  return formatSubagentDisplayTitle(title ?? (prompt ? promptTitle(prompt) : "Subagent"));
}

function agentDetail(row: ThreadSubagentOverviewRow): string | null {
  if (row.subagent === null || row.status === "completed") return null;
  return subagentCardDetail(subagentDetailPreview(row.subagent));
}

function Agents({
  threadRef,
  runId,
}: {
  readonly threadRef: ScopedThreadRef;
  readonly runId: RunId | null;
}) {
  const { environmentId, threadId } = threadRef;
  const navigate = useNavigate();
  const sideTrigger = useSideThreadTrigger();
  const openPanel = useRightPanelStore((state) => state.open);
  useOpenThreadFamily(threadRef, true);
  const family = threadFamilyRead(useAtomValue(threadFamilies.familyAtom(environmentId, threadId)));
  const projection = useQuietThreadProjection(threadRef)?.projection ?? null;
  const shells = useDescendantSubagentShells(threadRef);
  const hidden = useHiddenThreadKeys();
  const reopened = useReopenedRemoteTasks(threadRef);
  const { rows, totalCount } = deriveThreadSubagentsOverview({
    currentThreadId: threadId,
    projection,
    shells,
    reopenedRemoteTaskIds: reopened,
    isThreadHidden: (id) => hidden.has(threadKey({ environmentId, threadId: id })),
    childShellsComplete: family === "settled",
  });
  if (rows.length === 0) return null;

  const run = projection?.runs.find((candidate) => candidate.id === runId);
  const runStart = run === undefined ? null : DateTime.toEpochMillis(run.requestedAt);
  const isLive = (row: ThreadSubagentOverviewRow) => row.active || row.subtreeActive;
  // An agent woken again in a later turn keeps its record's first run, so its start decides.
  const isCurrent = (row: ThreadSubagentOverviewRow) =>
    isLive(row) ||
    (runStart !== null &&
      row.startedAt !== null &&
      DateTime.toEpochMillis(row.startedAt) >= runStart);
  const current = rows.filter(isCurrent);
  const workflows = current.filter((row) => row.workflowGroup !== null);
  const agents = current.filter((row) => row.workflowGroup === null);
  const settled = agents.filter((row) => !isLive(row)).slice(0, SETTLED_AGENTS);
  const listed = agents.filter((row) => isLive(row) || settled.includes(row));
  const live = agents.filter((row) => row.active).length;

  const open: OpenAgent = (id) =>
    id === null
      ? null
      : sideTrigger((intent) =>
          openSideThread({
            threadRef: scopeThreadRef(environmentId, id as ThreadId),
            panelRef: threadRef,
            intent,
            navigate: (ref) =>
              void navigate({
                to: "/$environmentId/$threadId",
                params: buildThreadRouteParams(ref),
              }),
          }),
        );
  const all = (
    <button
      type="button"
      className="nerv-orders-all"
      onClick={() => openPanel(threadRef, "subagents")}
    >
      All {totalCount}
    </button>
  );

  return (
    <>
      {workflows.length === 0 ? null : (
        <Section
          kanji="作戦"
          label="Workflow"
          live={workflows.some((row) => row.subtreeActive)}
          action={agents.length === 0 ? all : undefined}
        >
          {workflows.map((row) =>
            row.workflowGroup === null ? null : (
              <WorkflowSection key={row.key} row={row} group={row.workflowGroup} open={open} />
            ),
          )}
        </Section>
      )}
      {agents.length === 0 && workflows.length > 0 ? null : (
        <Section
          kanji="分隊"
          label="Subagents"
          live={live > 0}
          count={
            agents.length === 0
              ? "None this turn"
              : live > 0
                ? `${live} live`
                : `${agents.length} this turn`
          }
          action={all}
        >
          {listed.length === 0 ? null : (
            <ol>
              {listed.map((row) => {
                const request = row.childShell === null ? null : subagentRequest(row.childShell);
                return (
                  <AgentRow
                    key={row.key}
                    title={agentTitle(row)}
                    detail={agentDetail(row)}
                    status={
                      row.status === "idle" && row.rawSubagent?.parked === true
                        ? "waiting"
                        : row.status
                    }
                    attention={request === null ? null : ATTENTION[request]}
                    timing={toSubagentElapsedInput(row)}
                    depth={row.depth}
                    trigger={open(row.childThreadId)}
                  />
                );
              })}
            </ol>
          )}
        </Section>
      )}
    </>
  );
}

const TASK_KIND: Record<string, string> = { command: "Run", monitor: "Watch" };

function BackgroundJobs({
  jobs,
}: {
  readonly jobs: ReadonlyArray<OrchestrationV2PendingBackgroundTask>;
}) {
  return (
    <Section kanji="常駐" label="Background" live count={`${jobs.length} live`}>
      <ol>
        {jobs.map((job) => {
          const command = "command" in job ? job.command : undefined;
          const title =
            job.description?.trim() || (command ? shortCommand(command) : "Background job");
          return (
            <li key={job.taskId} className="nerv-job">
              <SharedTooltipTrigger
                side="left"
                label={title}
                render={<span className="nerv-agent-title" dir="auto" />}
              >
                {title}
              </SharedTooltipTrigger>
              <span className="nerv-chip nerv-chip-run">{TASK_KIND[job.kind] ?? "Run"}</span>
            </li>
          );
        })}
      </ol>
    </Section>
  );
}

const STEP_STATE = {
  completed: { label: "Done", className: "nerv-chip-ok" },
  running: { label: "Run", className: "nerv-chip-run" },
  pending: { label: "Wait", className: "nerv-chip-off" },
} as const;

function TaskOrders({ plan }: { readonly plan: TaskListPlan }) {
  const done = plan.steps.filter((step) => step.status === "completed").length;
  return (
    <Section kanji="任務" label="Tasks" count={`${done}/${plan.steps.length}`}>
      <ol>
        {plan.steps.map((step, index) => (
          <li key={step.id} className="nerv-task" data-state={step.status}>
            <span className="nerv-label">{formatThreadNumber(index + 1)}</span>
            <span className="min-w-0 wrap-anywhere" dir={textDirection(step.text)}>
              {step.text}
            </span>
            <span className={cn("nerv-chip", STEP_STATE[step.status].className)}>
              {STEP_STATE[step.status].label}
            </span>
          </li>
        ))}
      </ol>
    </Section>
  );
}

interface LogLine {
  readonly step: NervStep;
  readonly count: number;
}

/** Newest first, with repeats of one step (a file edited five times) on one line. */
function logLines(steps: ReadonlyArray<NervStep>): ReadonlyArray<LogLine> {
  const lines: LogLine[] = [];
  for (const step of steps.toReversed()) {
    const last = lines.at(-1);
    if (last?.step.verb === step.verb && last.step.target === step.target) {
      lines[lines.length - 1] = { ...last, count: last.count + 1 };
    } else if (lines.length === LOG_STEPS) {
      break;
    } else {
      lines.push({ step, count: 1 });
    }
  }
  return lines;
}

function stepResult({ step, count }: LogLine): string {
  if (count > 1) return `×${count}`;
  if (step.state === "failed") return "Fail";
  if (step.additions !== null || step.deletions !== null) {
    return `+${step.additions ?? 0} −${step.deletions ?? 0}`;
  }
  if (step.startedAt === null || step.completedAt === null) return "";
  const seconds = Math.round((step.completedAt - step.startedAt) / 1000);
  return seconds < 1 ? "" : shortTime(seconds);
}

function StepLog({
  threadRef,
  runId,
}: {
  readonly threadRef: ScopedThreadRef;
  readonly runId: RunId | null;
}) {
  // Agents and tasks have their own sections.
  const steps = stepsOfRun(useQuietThreadVisibleTurnItems(threadRef), runId).filter(
    ({ type }) => type !== "subagent" && type !== "todo_list",
  );
  if (steps.length === 0) return null;
  return (
    <Section kanji="記録" label="Steps" count={`${steps.length} this turn`}>
      <ol>
        {logLines(steps).map((line) => (
          <li key={line.step.id} className="nerv-step" data-state={line.step.state}>
            <span className="nerv-label">{line.step.verb}</span>
            <SharedTooltipTrigger
              side="left"
              label={line.step.target}
              render={<span className="truncate" dir="auto" />}
            >
              {line.step.target}
            </SharedTooltipTrigger>
            <span className="nerv-step-result">
              {line.step.state === "running" ? "Now" : stepResult(line)}
            </span>
          </li>
        ))}
      </ol>
    </Section>
  );
}

/** Who else is working and what is left to do, under the gauges. */
export function NervOperations({
  threadRef,
  runId,
  plan,
  background,
}: {
  readonly threadRef: ScopedThreadRef | null;
  readonly runId: RunId | null;
  readonly plan: TaskListPlan | null;
  readonly background: ReadonlyArray<OrchestrationV2PendingBackgroundTask>;
}) {
  const jobs = background.filter((task) => task.kind !== "subagent");
  return (
    <div className="nerv-operations">
      {threadRef === null ? null : (
        <Agents key={threadRef.threadId} threadRef={threadRef} runId={runId} />
      )}
      {jobs.length === 0 ? null : <BackgroundJobs jobs={jobs} />}
      {plan === null ? null : <TaskOrders plan={plan} />}
      {threadRef === null ? null : <StepLog threadRef={threadRef} runId={runId} />}
    </div>
  );
}
