import { useNowSecond } from "../hooks/useNowSecond";
import { cn } from "../lib/utils";
import { shortTime } from "./nervTime";
import { toolStateLabel, type NervToolState } from "./nervToolRow";
import { usePulse } from "./usePulse";

export function NervToolLabel({ verb, rest }: { readonly verb: string; readonly rest: string }) {
  return (
    <>
      <span className="nerv-tool-verb">{verb}</span>
      <span className="nerv-tool-target">{rest}</span>
    </>
  );
}

const CHIP: Record<Exclude<NervToolState, "running">, string> = {
  failed: "nerv-chip-bad",
  done: "nerv-chip-ok",
};

function RunningChip({ since }: { readonly since: string }) {
  const pulseRef = usePulse<HTMLSpanElement>(true);
  const seconds = Math.max(0, Math.floor((useNowSecond() - Date.parse(since)) / 1000));
  return (
    <span ref={pulseRef} aria-hidden className="nerv-chip nerv-tool-chip nerv-chip-live">
      Running {shortTime(seconds)}
    </span>
  );
}

export function NervToolChip({
  state,
  since,
  output,
}: {
  readonly state: NervToolState;
  readonly since: string;
  readonly output: string | undefined;
}) {
  if (state === "running") return <RunningChip since={since} />;
  const label = toolStateLabel(state, output);
  return (
    <span
      aria-hidden
      className={cn("nerv-chip nerv-tool-chip", label === "Done" ? "nerv-chip-quiet" : CHIP[state])}
    >
      {label}
    </span>
  );
}
