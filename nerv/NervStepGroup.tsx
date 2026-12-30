import type { WorkLogEntry } from "../session-logic";
import { useNowSecond } from "../hooks/useNowSecond";
import { summarizeNervSteps, type NervPlate, type NervStepSummary } from "./nervStepLines";
import { shortTime } from "./nervTime";
import { usePulse } from "./usePulse";

function Plate({ plate }: { readonly plate: NervPlate }) {
  return (
    <span className="nerv-plate" data-failed={plate.allFailed ? "" : undefined}>
      {plate.verb}
      {plate.count > 1 ? ` ${plate.count}` : null}
      {plate.note === null ? null : <span className="nerv-plate-note">{plate.note}</span>}
      {plate.failure === null ? null : <span className="nerv-plate-failure">{plate.failure}</span>}
    </span>
  );
}

function RunningStep({ step }: { readonly step: NonNullable<NervStepSummary["running"]> }) {
  const pulseRef = usePulse<HTMLSpanElement>(true);
  const seconds = Math.max(0, Math.floor((useNowSecond() - Date.parse(step.startedAt)) / 1000));
  return (
    <span ref={pulseRef} className="nerv-running">
      <span aria-hidden className="nerv-running-tag">
        <span className="nerv-kanji">審議</span>
        <span className="nerv-label">Now</span>
      </span>
      <span className="nerv-running-verb">{step.verb}</span>
      <span className="nerv-running-target">{step.target}</span>
      {step.others > 0 ? <span className="nerv-running-verb">+{step.others}</span> : null}
      <span className="nerv-running-verb">{shortTime(seconds)}</span>
    </span>
  );
}

/** What the agent did between two messages, as one row of plates. It opens to the full list. */
export function NervStepGroup({
  entries,
  live = false,
  note,
  label,
  expanded,
  onToggle,
}: {
  readonly entries: ReadonlyArray<WorkLogEntry>;
  /** An open step counts as running. Not while an approval holds it, or once the turn ended. */
  readonly live?: boolean;
  readonly note?: string | undefined;
  /** What a screen reader calls the group. */
  readonly label: string;
  readonly expanded: boolean;
  readonly onToggle: () => void;
}) {
  const { plates, running } = summarizeNervSteps(entries, live);
  const thoughtOnly = plates.length === 0 && running === null;
  if (thoughtOnly && !entries.some((entry) => entry.itemType === "reasoning")) return null;
  return (
    <button
      type="button"
      className="nerv-steps"
      aria-label={label}
      aria-expanded={expanded}
      data-scroll-anchor-ignore
      onClick={onToggle}
    >
      {plates.length === 0 && !thoughtOnly ? null : (
        <span className="nerv-plates">
          {thoughtOnly ? <span className="nerv-plate">Think</span> : null}
          {plates.map((plate) => (
            <Plate key={plate.verb} plate={plate} />
          ))}
          {note === undefined ? null : <span className="nerv-plates-note">{note}</span>}
        </span>
      )}
      {running === null ? null : <RunningStep key={running.id} step={running} />}
    </button>
  );
}
