import { useAtomValue } from "@effect/atom-react";
import type { ContextWindowSnapshot } from "@t3tools/client-runtime/state/context-window";
import { resolveProvidersForCwd } from "@t3tools/client-runtime/providerSkills";
import type { EnvironmentId, RunId } from "@t3tools/contracts/baseSchemas";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import type { OrchestrationV2PendingBackgroundTask } from "@t3tools/contracts/orchestrationV2";
import type { ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import type { UsageLimitSourceSnapshots } from "@t3tools/contracts/providerUsageLimits";
import type { PullRequestChecksState } from "@t3tools/contracts/pullRequest";
import { useEffect, useState } from "react";

import { limitReading } from "../components/chat/ThreadDetailsUsage";
import { resolveThreadDetailsLimits } from "../components/chat/ThreadDetailsUsage.logic";
import { useClientSettings } from "../hooks/useSettings";
import { useNowMinute } from "../hooks/useNowMinute";
import { useNowSecond } from "../hooks/useNowSecond";
import { useOwnerWindow } from "../lib/ownerWindow";
import { cn } from "../lib/utils";
import { SharedTooltipTrigger } from "../components/ui/shared-tooltip";
import type { TaskListPlan } from "../session-logic";
import { useQuietThreadVisibleTurnItems } from "../state/entities";
import { EMPTY_SERVER_PROVIDERS, serverEnvironment } from "../state/server";
import { deriveNervActivity, type NervUnit } from "./nervActivity";
import { formatClock, NervClock } from "./NervClock";
import { NervMagiUnit, type NervUnitTone } from "./NervMagiUnit";
import { useNervMagiStore } from "./nervMagiStore";
import { NervOperations } from "./NervOperations";
import { formatThreadNumber, useNervThreadNumbers } from "./nervThreadNumbers";
import { shortTime } from "./nervTime";
import { usePulse } from "./usePulse";

export type NervAgentState = "running" | "approval" | "input" | "failed" | "done" | "idle";

export interface NervMagiProps {
  readonly environmentId: EnvironmentId;
  readonly threadKey: string | null;
  readonly threadRef: ScopedThreadRef | null;
  readonly runId: RunId | null;
  readonly projectName: string | null;
  readonly mode: string;
  readonly changedFiles: number;
  readonly pullRequest: {
    readonly number: number;
    readonly checks: PullRequestChecksState | null;
  } | null;
  readonly agent: NervAgentState;
  readonly plan: TaskListPlan | null;
  readonly background: ReadonlyArray<OrchestrationV2PendingBackgroundTask>;
  readonly workStartedAt: string | null;
  readonly lastRunMs: number | null;
  readonly remote: boolean;
  readonly contextWindow: ContextWindowSnapshot | null;
  readonly providerInstanceId: ProviderInstanceId | null;
  readonly model: string | null;
  readonly sources: UsageLimitSourceSnapshots;
  readonly cwd: string | null;
  /** The right panel is open, which leaves room for the strip only. */
  readonly crowded: boolean;
}

const VERDICT: Record<NervAgentState, string> = {
  running: "審議中",
  approval: "要承認",
  input: "要回答",
  failed: "否決",
  done: "可決",
  idle: "待機中",
};
const STATE_LABEL: Record<NervAgentState, string> = {
  running: "agent working",
  approval: "waiting for approval",
  input: "waiting for your answer",
  failed: "the last turn failed",
  done: "the last turn finished",
  idle: "agent idle",
};

const CHECKS: Record<PullRequestChecksState, { tone: NervUnitTone; label: string }> = {
  passing: { tone: "ok", label: "CHECKS PASS" },
  failing: { tone: "bad", label: "CHECKS FAIL" },
  pending: { tone: "run", label: "CHECKS RUN" },
};
const CHECKS_SHORT: Record<PullRequestChecksState, string> = {
  passing: "PASS",
  failing: "FAIL",
  pending: "RUN",
};

const UNIT_ORDER: ReadonlyArray<NervUnit> = ["melchior", "balthasar", "casper"];
const UNIT_WORK: Record<NervUnit, string> = { melchior: "READ", balthasar: "EDIT", casper: "RUN" };
/** The bars from a unit to the other two. */
const UNIT_LINKS: Record<NervUnit, string> = {
  balthasar: "M224 222L190 290M336 222L370 290",
  casper: "M224 222L190 290M230 420H330",
  melchior: "M336 222L370 290M230 420H330",
};
const SILENT_AFTER_SECONDS = 120;
const CASPER_SHAPE = "16,270 176,270 230,328 230,500 16,500";
const RULE_ROWS = [16, 21, 26, 94, 99, 104];

/** What each unit shows when no turn is running. */
function restingUnit(props: NervMagiProps, unit: NervUnit): { tone: NervUnitTone; label: string } {
  const checks = props.pullRequest?.checks ?? null;
  if (unit === "balthasar" && checks !== null) return CHECKS[checks];
  if (props.agent === "done") return { tone: "ok", label: "AGREED" };
  if (props.agent === "failed") return { tone: "bad", label: "FAILED" };
  return {
    tone: "off",
    label: props.agent === "idle" ? "STANDBY" : "ON HOLD",
  };
}

/** The blocks that eat into Casper while the agent waits. Fixed, so a render never reshuffles them. */
const BREACH_BLOCKS = (() => {
  let seed = 11;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: 46 }, (_, index) => {
    const spread = random();
    return {
      key: `breach-${index}`,
      width: 20 + Math.floor(random() * 4) * 16,
      x: 16 + Math.floor(random() * 13) * 16 - (1 - spread) * 30,
      y: 334 + Math.floor(random() * 11) * 15,
      dark: random() < 0.2,
    };
  });
})();

function SpacedLine({ y, children }: { readonly y: number; readonly children: string }) {
  const text = children.length > 13 ? `${children.slice(0, 12)}…` : children;
  return (
    <text
      y={y}
      x={[...text].map((_, index) => 22 + index * 12.6).join(" ")}
      textAnchor="middle"
      className="nerv-magi-grid"
    >
      {text}
    </text>
  );
}

/** The three units while the agent works. The one doing the open step is lit. */
function WorkingUnits({
  threadRef,
  runId,
  workStartedAt,
}: Pick<NervMagiProps, "threadRef" | "runId" | "workStartedAt">) {
  const activity = deriveNervActivity(useQuietThreadVisibleTurnItems(threadRef), runId);
  const now = useNowSecond();
  const from = activity.since ?? (workStartedAt === null ? now : Date.parse(workStartedAt));
  const seconds = Math.max(0, Math.floor((now - from) / 1000));
  const silent = activity.verb === null && seconds >= SILENT_AFTER_SECONDS;
  return (
    <>
      <path d={UNIT_LINKS[activity.unit]} className="nerv-magi-link" strokeWidth="10" />
      {UNIT_ORDER.map((unit) => {
        const active = unit === activity.unit;
        const steps = activity.steps[unit];
        return (
          <NervMagiUnit
            key={unit}
            unit={unit}
            tone={active ? (silent ? "silent" : "run") : "off"}
            label={
              active
                ? `${silent ? "NO SIGNAL" : (activity.verb ?? "THINK")} ${shortTime(seconds)}`
                : `${UNIT_WORK[unit]} ×${steps.length}`
            }
            steps={steps}
          />
        );
      })}
    </>
  );
}

/** True from the moment a watched turn ends, so a thread opened later shows its votes at once. */
function useJustEnded(threadKey: string | null, running: boolean): boolean {
  const [seen, setSeen] = useState({ threadKey, running, ended: false });
  if (seen.threadKey !== threadKey || seen.running !== running) {
    setSeen({ threadKey, running, ended: seen.threadKey === threadKey && seen.running });
  }
  return seen.ended && !running;
}

function MagiDiagram(props: NervMagiProps & { readonly code: string }) {
  const running = props.agent === "running";
  const waiting = props.agent === "approval" || props.agent === "input";
  const pulseRef = usePulse<SVGSVGElement>(running);
  const justEnded = useJustEnded(props.threadKey, running);
  const landing = justEnded && (props.agent === "done" || props.agent === "failed");
  const pullRequest = props.pullRequest;
  const checks = pullRequest?.checks ?? null;
  return (
    <svg
      ref={pulseRef}
      viewBox="0 0 560 516"
      className="nerv-magi-diagram block w-full shrink-0"
      role="img"
      aria-label={`MAGI: ${STATE_LABEL[props.agent]}${checks === null ? "" : `, ${CHECKS[checks].label.toLowerCase()}`}.`}
    >
      {RULE_ROWS.map((y) => (
        <path
          key={y}
          d={`M16 ${y}H172M388 ${y}H544`}
          stroke="var(--nerv-rule)"
          strokeWidth="2"
          fill="none"
        />
      ))}
      <text x="94" y="82" textAnchor="middle" className="nerv-magi-kanji">
        提訴
      </text>
      <text x="466" y="82" textAnchor="middle" className="nerv-magi-kanji">
        決議
      </text>
      <text x="16" y="134" className="nerv-magi-code">
        CODE : {props.code}
      </text>
      <SpacedLine y={160}>{`FILE:${(props.projectName ?? "NONE").toUpperCase()}`}</SpacedLine>
      <SpacedLine y={181}>{`CHANGED:${props.changedFiles}`}</SpacedLine>
      <SpacedLine y={202}>{`EX_MODE:${waiting ? "HOLD" : props.mode}`}</SpacedLine>
      <SpacedLine
        y={223}
      >{`PR:${pullRequest === null ? "NONE" : `#${pullRequest.number}${checks === null ? "" : ` ${CHECKS_SHORT[checks]}`}`}`}</SpacedLine>
      <g fill="none" stroke="var(--nerv-red)">
        <rect x="418" y="128" width="126" height="54" strokeWidth="3" />
        <rect x="424" y="134" width="114" height="42" strokeWidth="1.5" />
      </g>
      <text x="481" y="166" textAnchor="middle" className="nerv-magi-verdict">
        {VERDICT[props.agent]}
      </text>
      <path
        d="M224 222L190 290M336 222L370 290M230 420H330"
        stroke="var(--nerv-text)"
        strokeWidth="10"
      />
      {running ? (
        <WorkingUnits
          threadRef={props.threadRef}
          runId={props.runId}
          workStartedAt={props.workStartedAt}
        />
      ) : (
        UNIT_ORDER.map((unit) =>
          waiting && unit === "casper" ? (
            <g key={unit} className="nerv-magi-node">
              <polygon
                points={CASPER_SHAPE}
                fill="var(--nerv-run)"
                stroke="var(--nerv-line)"
                strokeWidth="3"
              />
              <clipPath id="nerv-casper">
                <polygon points={CASPER_SHAPE} />
              </clipPath>
              <g clipPath="url(#nerv-casper)">
                {BREACH_BLOCKS.map((block) => (
                  <rect
                    key={block.key}
                    x={block.x}
                    y={block.y}
                    width={block.width}
                    height="15"
                    fill={block.dark ? "black" : "var(--nerv-breach)"}
                  />
                ))}
              </g>
              <text x="116" y="308" textAnchor="middle" className="nerv-magi-name">
                CASPER·3
              </text>
            </g>
          ) : (
            <NervMagiUnit key={unit} unit={unit} {...restingUnit(props, unit)} landing={landing} />
          ),
        )
      )}
      <text x="280" y="316" textAnchor="middle" className="nerv-magi-title">
        MAGI
      </text>
    </svg>
  );
}

function LiveClock({ startedAt }: { readonly startedAt: string }) {
  const now = useNowSecond();
  const text = formatClock(now - Date.parse(startedAt));
  return <NervClock text={text} label={`Turn time ${text}`} />;
}

function TurnTime({
  workStartedAt,
  lastRunMs,
  remote,
}: Pick<NervMagiProps, "workStartedAt" | "lastRunMs" | "remote">) {
  const text = formatClock(lastRunMs);
  return (
    <section className="nerv-turn-time">
      <div className="min-w-0">
        <div className="nerv-turn-time-label">
          <span className="nerv-kanji">活動時間</span>
          <span className="nerv-label">{workStartedAt === null ? "Last turn" : "Turn time"}</span>
        </div>
        {workStartedAt === null ? (
          <NervClock text={text} label={`Last turn ${text}`} />
        ) : (
          <LiveClock startedAt={workStartedAt} />
        )}
      </div>
      <SharedTooltipTrigger
        render={<div className="nerv-power" />}
        label={remote ? "Runs on another machine" : "Runs on this machine"}
      >
        <span className="nerv-kanji">{remote ? "外部" : "内部"}</span>
        <span aria-hidden className="nerv-power-stripes" />
        <span className="nerv-label">{remote ? "External" : "Internal"}</span>
      </SharedTooltipTrigger>
    </section>
  );
}

const GAUGE_CELLS = Array.from({ length: 24 }, (_, index) => index);

function Gauge({
  label,
  value,
  alarm,
  flashes = false,
}: {
  readonly label: string;
  readonly value: number | null;
  readonly alarm: boolean;
  readonly flashes?: boolean;
}) {
  const pulseRef = usePulse<HTMLDivElement>(alarm && flashes);
  const lit = value === null ? 0 : Math.round((value / 100) * GAUGE_CELLS.length);
  return (
    <div ref={pulseRef} className={cn("nerv-gauge", alarm && "nerv-gauge-alarm")}>
      <SharedTooltipTrigger render={<span className="truncate" />} label={label}>
        {label}
      </SharedTooltipTrigger>
      <span aria-hidden className="nerv-gauge-cells">
        {GAUGE_CELLS.map((cell) => (
          <span key={cell} data-lit={cell < lit ? "" : undefined} />
        ))}
      </span>
      <span className="text-right tabular-nums">{value === null ? "--" : `${value}%`}</span>
    </div>
  );
}

function shortWindowLabel(kind: string, label: string): string {
  if (kind === "session") return "5 hour";
  if (kind === "weekly" && /^(weekly|week|7.?day|all models)/i.test(label)) return "Weekly";
  return label;
}

function UsageGauges({
  environmentId,
  providerInstanceId,
  model,
  sources,
  cwd,
  contextWindow,
}: Pick<
  NervMagiProps,
  "environmentId" | "providerInstanceId" | "model" | "sources" | "cwd" | "contextWindow"
>) {
  const providers = resolveProvidersForCwd(
    useAtomValue(serverEnvironment.providersValueAtom(environmentId)) ?? EMPTY_SERVER_PROVIDERS,
    cwd,
  );
  const showUsed = useClientSettings((settings) => settings.usageLimitsShowUsed);
  const now = Date.parse(`${useNowMinute()}:00Z`);
  const limits = resolveThreadDetailsLimits(providerInstanceId, model, providers, sources, now);
  const windows =
    limits === null ? [] : limits.kind === "pool" ? limits.windows : limits.limits.windows;
  const context = contextWindow?.usedPercentage ?? null;
  return (
    <section className="nerv-gauges nerv-label">
      <Gauge
        label="Context"
        value={context === null ? null : Math.round(Math.min(100, Math.max(0, context)))}
        alarm={context !== null && context >= 85}
        flashes
      />
      {windows.slice(0, 3).map((window) => {
        const reading = limitReading(window, now, showUsed);
        return (
          <Gauge
            key={`${window.kind}:${window.id}`}
            label={shortWindowLabel(window.kind, window.label)}
            value={reading.displayed}
            alarm={reading.tone === "error"}
          />
        );
      })}
    </section>
  );
}

const UNIT_NUMBER: Record<NervUnit, string> = { melchior: "1", balthasar: "2", casper: "3" };

function StripTiles({ toneOf }: { readonly toneOf: (unit: NervUnit) => NervUnitTone }) {
  return UNIT_ORDER.map((unit) => (
    <span key={unit} data-tone={toneOf(unit)}>
      {UNIT_NUMBER[unit]}
    </span>
  ));
}

function WorkingStrip({ threadRef, runId }: Pick<NervMagiProps, "threadRef" | "runId">) {
  const { unit } = deriveNervActivity(useQuietThreadVisibleTurnItems(threadRef), runId);
  return <StripTiles toneOf={(candidate) => (candidate === unit ? "run" : "off")} />;
}

export function NervMagiPanel(props: NervMagiProps) {
  const folded = useNervMagiStore((state) => state.folded) || props.crowded;
  const toggle = useNervMagiStore((state) => state.toggle);
  const view = useOwnerWindow();
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- window keydown listener that folds the panel on its shortcut
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || !event.shiftKey || event.altKey || event.code !== "KeyM") return;
      if (event.metaKey === event.ctrlKey) return;
      event.preventDefault();
      event.stopPropagation();
      toggle();
    };
    view.addEventListener("keydown", onKeyDown, true);
    return () => view.removeEventListener("keydown", onKeyDown, true);
  }, [toggle, view]);
  const number = useNervThreadNumbers((state) =>
    props.threadKey === null ? undefined : state.numbers.get(props.threadKey),
  );
  const code = formatThreadNumber(number, 3);
  const waiting = props.agent === "approval" || props.agent === "input";
  return (
    <aside aria-label="MAGI" className="nerv-magi" data-folded={folded ? "" : undefined}>
      <SharedTooltipTrigger
        side="left"
        label="Show the MAGI panel (⌘⇧M)"
        render={
          <button
            type="button"
            className="nerv-magi-strip"
            onClick={toggle}
            disabled={props.crowded}
            aria-label="Show the MAGI panel"
          />
        }
      >
        {props.agent === "running" ? (
          <WorkingStrip threadRef={props.threadRef} runId={props.runId} />
        ) : (
          <StripTiles
            toneOf={(unit) =>
              waiting && unit === "casper" ? "bad" : restingUnit(props, unit).tone
            }
          />
        )}
        <span className="nerv-kanji nerv-magi-strip-verdict">{VERDICT[props.agent]}</span>
      </SharedTooltipTrigger>
      <div className="nerv-magi-body">
        <SharedTooltipTrigger
          label="Shrink the MAGI panel (⌘⇧M)"
          render={
            <button
              type="button"
              className="nerv-magi-fold"
              onClick={toggle}
              aria-label="Shrink the MAGI panel"
            />
          }
        />
        <MagiDiagram {...props} code={code} />
        <TurnTime
          workStartedAt={props.workStartedAt}
          lastRunMs={props.lastRunMs}
          remote={props.remote}
        />
        <UsageGauges
          environmentId={props.environmentId}
          providerInstanceId={props.providerInstanceId}
          model={props.model}
          sources={props.sources}
          cwd={props.cwd}
          contextWindow={props.contextWindow}
        />
        <NervOperations
          threadRef={props.threadRef}
          runId={props.runId}
          plan={props.plan}
          background={props.background}
        />
      </div>
    </aside>
  );
}
