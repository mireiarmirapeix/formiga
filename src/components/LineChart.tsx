import type { Point } from "../types";

const W = 320;
const H = 160;
const PAD = 8;

/** Two-line SVG chart: current value (solid) against invested (dashed). */
export function LineChart({ points }: { points: Point[] }) {
  if (points.length < 2) return <p className="muted">Log at least two dates to see progress.</p>;
  const all = points.flatMap((p) => [p.value, p.invested]);
  const min = Math.min(...all);
  const max = Math.max(...all);
  const x = (i: number) => PAD + (i / (points.length - 1)) * (W - 2 * PAD);
  const y = (v: number) => H - PAD - ((v - min) / (max - min || 1)) * (H - 2 * PAD);
  const path = (get: (p: Point) => number) =>
    points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(get(p)).toFixed(1)}`).join(" ");

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart">
      <path d={path((p) => p.invested)} className="line-invested" />
      <path d={path((p) => p.value)} className="line-value" />
      <text x={PAD} y={H - 1}>{points[0].date}</text>
      <text x={W - PAD} y={H - 1} textAnchor="end">{points.at(-1)!.date}</text>
    </svg>
  );
}
