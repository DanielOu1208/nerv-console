const SEGMENTS: Record<string, string> = {
  "0": "abcdef",
  "1": "bc",
  "2": "abged",
  "3": "abgcd",
  "4": "fgbc",
  "5": "afgcd",
  "6": "afgedc",
  "7": "abc",
  "8": "abcdefg",
  "9": "abcdfg",
  "-": "g",
};
const SHAPES = {
  a: "5,2 39,2 32,10 12,10",
  b: "41,4 41,38 34,34 34,12",
  c: "41,42 41,76 34,68 34,46",
  d: "12,70 32,70 39,78 5,78",
  e: "3,42 10,46 10,68 3,76",
  f: "3,4 10,12 10,34 3,38",
  g: "11,36 33,36 38,40 33,44 11,44 6,40",
};
const DIGIT_STEP = 38.5;
const COLON_STEP = 16;

export function formatClock(milliseconds: number | null): string {
  if (milliseconds === null) return "--:--:--";
  const total = Math.min(Math.max(0, Math.floor(milliseconds / 1000)), 99 * 3600 + 3599);
  return [Math.floor(total / 3600), Math.floor(total / 60) % 60, total % 60]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
}

/** A seven-segment readout, drawn as shapes so it needs no display font. */
export function NervClock({ text, label }: { readonly text: string; readonly label: string }) {
  const glyphs = [...text].map((char, index) => ({
    char,
    key: `${index}`,
    x: Array.from(text.slice(0, index)).reduce(
      (sum, previous) => sum + (previous === ":" ? COLON_STEP : DIGIT_STEP),
      4,
    ),
  }));
  return (
    <svg viewBox="0 0 268 82" role="img" aria-label={label} className="nerv-clock block w-full">
      <g transform="skewX(-5) translate(7 0)">
        {glyphs.map(({ char, key, x }) =>
          char === ":" ? (
            <g key={key}>
              <rect x={x + 4} y="24" width="7" height="8" />
              <rect x={x + 4} y="52" width="7" height="8" />
            </g>
          ) : (
            <g key={key} transform={`translate(${x} 1) scale(.84 1)`}>
              {Object.entries(SHAPES).map(([segment, points]) => (
                <polygon
                  key={segment}
                  points={points}
                  className={SEGMENTS[char]?.includes(segment) ? undefined : "nerv-clock-off"}
                />
              ))}
            </g>
          ),
        )}
      </g>
    </svg>
  );
}
