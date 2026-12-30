import type { RunId } from "@t3tools/contracts/baseSchemas";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";

import { useNowSecond } from "../hooks/useNowSecond";
import { useQuietThreadVisibleTurnItems } from "../state/entities";
import type { NervAgentState } from "./NervMagiPanel";
import { stepsOfRun } from "./nervSteps";

const CELL_WIDTH = 28;
const ROW_HEIGHT = 24;
const FAILURE_SHOWN_MS = 10_000;

/** Column and row of each cell that can light, counted from the bottom left of the comb. */
const CELLS: ReadonlyArray<readonly [number, number]> = [
  [0, 5],
  [1, 5],
  [0, 6],
  [1, 7],
  [2, 7],
  [1, 8],
  [2, 8],
  [3, 8],
  [2, 9],
  [3, 10],
  [1, 11],
  [0, 13],
  [1, 14],
  [2, 15],
  [1, 15],
  [3, 16],
  [0, 18],
  [2, 19],
  [1, 20],
  [2, 21],
  [3, 22],
  [12, 5],
  [13, 5],
  [13, 6],
  [14, 7],
  [21, 5],
  [22, 6],
  [22, 7],
  [23, 6],
  [30, 5],
  [31, 5],
  [31, 6],
  [32, 7],
  [33, 6],
  [34, 8],
  [35, 7],
  [36, 9],
  [36, 5],
  [35, 11],
  [36, 13],
  [36, 16],
];

const LAMPS = [0, 1, 2, 3];

/** Each lamp is a layer of its own, so its glow fades on the GPU without redrawing the chat. */
const lamps = LAMPS.map((lamp) => (
  <svg key={lamp} className="nerv-hive-lamp" data-lamp={lamp}>
    {CELLS.filter((_, index) => index % LAMPS.length === lamp).map(([column, row]) => (
      <path
        key={`${column}:${row}`}
        d="M0-16 14-8V8L0 16-14 8V-8Z"
        transform={`translate(${column * CELL_WIDTH + (row % 2 === 0 ? 0 : CELL_WIDTH / 2)} ${-(row * ROW_HEIGHT + 8)})`}
      />
    ))}
  </svg>
));

/** Apart from the comb, so the clock runs only during a turn and the glow never restarts. */
function RecentFailure({
  threadRef,
  runId,
}: {
  readonly threadRef: ScopedThreadRef | null;
  readonly runId: RunId | null;
}) {
  const steps = stepsOfRun(useQuietThreadVisibleTurnItems(threadRef), runId);
  const now = useNowSecond();
  const failed = steps.some(
    ({ state, completedAt }) =>
      state === "failed" && completedAt !== null && now - completedAt < FAILURE_SHOWN_MS,
  );
  return failed ? <span data-failed /> : null;
}

/** The honeycomb behind the chat. It glows while a turn runs, red for a moment after a failure. */
export function NervHive({
  agent,
  threadRef,
  runId,
}: {
  readonly agent: NervAgentState;
  readonly threadRef: ScopedThreadRef | null;
  readonly runId: RunId | null;
}) {
  return (
    <div aria-hidden className="nerv-hive" data-agent={agent}>
      <div className="nerv-hive-lamps">{lamps}</div>
      {agent === "running" ? <RecentFailure threadRef={threadRef} runId={runId} /> : null}
      {agent === "failed" ? <span data-failed /> : null}
    </div>
  );
}
