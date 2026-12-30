import type { NervUnit } from "./nervActivity";
import type { NervStepState } from "./nervSteps";

export type NervUnitTone = "ok" | "run" | "bad" | "off" | "silent";

const COLUMN = 21.9;
const ROW = 24;

const grid = (x: number, y: number, columns: number, rows: number, cut = 0) =>
  Array.from({ length: columns * rows }, (_, index) => ({
    column: index % columns,
    row: Math.floor(index / columns),
  }))
    // The cut corners at the bottom leave no room for the outer cells of the last row.
    .filter(({ column, row }) => row < rows - 1 || (column >= cut && column < columns - cut))
    .map(({ column, row }) => ({ x: x + column * COLUMN, y: y + row * ROW }));

const UNITS: Record<
  NervUnit,
  {
    name: string;
    shape: string;
    head: string;
    x: number;
    /** The name's place beside the cells, and in the middle of the plain unit. */
    y: number;
    plainY: number;
    columns: number;
    slots: ReadonlyArray<{ readonly x: number; readonly y: number }>;
  }
> = {
  balthasar: {
    name: "BALTHASAR·2",
    shape: "186,16 374,16 374,186 322,238 238,238 186,186",
    head: "186,16 374,16 374,86 186,86",
    x: 280,
    y: 46,
    plainY: 112,
    columns: 8,
    slots: grid(194, 95, 8, 5, 1),
  },
  casper: {
    name: "CASPER·3",
    shape: "16,270 176,270 230,328 230,500 16,500",
    head: "16,270 176,270 230,328 230,342 16,342",
    x: 108,
    y: 304,
    plainY: 398,
    columns: 9,
    slots: grid(25, 351, 9, 6),
  },
  melchior: {
    name: "MELCHIOR·1",
    shape: "544,270 384,270 330,328 330,500 544,500",
    head: "544,270 384,270 330,328 330,342 544,342",
    x: 452,
    y: 304,
    plainY: 398,
    columns: 9,
    slots: grid(339, 351, 9, 6),
  },
};

const FILL: Record<NervUnitTone, string> = {
  ok: "var(--nerv-ok)",
  run: "var(--nerv-run)",
  bad: "var(--nerv-red)",
  off: "var(--nerv-unlit)",
  silent: "var(--nerv-text)",
};
const CELL: Record<NervStepState, string> = {
  done: "var(--nerv-run)",
  running: "white",
  failed: "var(--nerv-red)",
};

/**
 * One MAGI unit. With `steps` it shows a cell for each step of its kind of work this turn;
 * without, it is one solid block for its vote.
 */
export function NervMagiUnit({
  unit,
  tone,
  label,
  steps,
  landing = false,
}: {
  readonly unit: NervUnit;
  readonly tone: NervUnitTone;
  readonly label: string;
  readonly steps?: ReadonlyArray<NervStepState> | undefined;
  /** The turn just ended, so the vote flashes in. */
  readonly landing?: boolean;
}) {
  const { name, shape, head, x, y, plainY, columns, slots } = UNITS[unit];
  const textY = steps === undefined ? plainY : y;
  // Whole rows leave at the top, so the remaining cells keep their columns.
  const first =
    steps === undefined
      ? 0
      : Math.max(0, Math.ceil((steps.length - slots.length) / columns)) * columns;
  const finished = steps?.filter((step) => step !== "running").length ?? 0;
  return (
    <g
      className={tone === "off" ? "nerv-magi-node-off" : "nerv-magi-node"}
      data-unit={unit}
      data-landing={landing ? "" : undefined}
    >
      <polygon points={shape} fill={steps === undefined ? FILL[tone] : "black"} />
      {steps === undefined ? null : (
        <>
          <polygon points={head} fill={FILL[tone]} />
          {finished > 0 ? (
            <polygon key={finished} points={head} className="nerv-unit-flash" />
          ) : null}
          {slots.map((slot, index) => {
            const step = steps[first + index];
            return (
              <rect
                key={`${slot.x}:${slot.y}`}
                x={slot.x}
                y={slot.y}
                width="18"
                height="19"
                fill={step === undefined ? "var(--nerv-cell)" : CELL[step]}
                data-cell={step ?? (tone === "run" ? `scan-${(index * 7) % 5}` : undefined)}
              />
            );
          })}
        </>
      )}
      <polygon points={shape} fill="none" stroke="var(--nerv-line)" strokeWidth="3" />
      <text x={x} y={textY} textAnchor="middle" className="nerv-magi-name">
        {name}
      </text>
      <text x={x} y={textY + 30} textAnchor="middle" className="nerv-magi-label">
        {label}
      </text>
    </g>
  );
}
