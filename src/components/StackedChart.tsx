import type { Layer, Point } from "../types";

const W = 320;
const H = 180;
const PAD = 8;
export const COLORS = ["#2f6f4e", "#3b82c4", "#e0a030", "#c2483d", "#8e5bb5", "#2aa6a0", "#b0b04a", "#d36fa0"];

interface Props {
  dates: string[];
  layers: Layer[];
  /** Order of every account, so colors stay stable under filters. */
  allAccountIds: string[];
  invested: Point[];
}

/** Stacked area chart of each account's value, with total invested as a dashed line. */
export function StackedChart({ dates, layers, allAccountIds, invested }: Props) {
  if (dates.length < 2) return <p className="muted">Log at least two dates to see progress.</p>;

  const cumulative: number[][] = [];
  layers.forEach((layer, i) => {
    cumulative.push(layer.values.map((v, d) => v + (i ? cumulative[i - 1][d] : 0)));
  });
  const top = cumulative.at(-1)!;
  const max = Math.max(...top, ...invested.map((p) => p.invested), 1);
  const x = (i: number) => PAD + (i / (dates.length - 1)) * (W - 2 * PAD);
  const y = (v: number) => H - 16 - (v / max) * (H - 16 - PAD);
  const line = (vals: number[]) => vals.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const area = (upper: number[], lower: number[]) =>
    `${line(upper)} ${lower.map((v, i) => `L${x(lower.length - 1 - i).toFixed(1)},${y(lower[lower.length - 1 - i]).toFixed(1)}`).join(" ")} Z`;
  const color = (id: string) => COLORS[allAccountIds.indexOf(id) % COLORS.length];

  return (
    <>
      <svg viewBox={`0 0 ${W} ${H}`} className="chart">
        {layers.map((l, i) => (
          <path
            key={l.account.id}
            d={area(cumulative[i], i ? cumulative[i - 1] : cumulative[i].map(() => 0))}
            fill={color(l.account.id)}
            fillOpacity={0.35}
            stroke={color(l.account.id)}
            strokeWidth={1.5}
          />
        ))}
        <path d={line(invested.map((p) => p.invested))} className="line-invested" />
        <text x={PAD} y={H - 2}>{dates[0]}</text>
        <text x={W - PAD} y={H - 2} textAnchor="end">{dates.at(-1)}</text>
      </svg>
      <div className="legend">
        {layers.map((l) => (
          <span key={l.account.id}>
            <i style={{ background: color(l.account.id) }} />
            {l.account.name}
          </span>
        ))}
        <span><i className="dash" />Invested</span>
      </div>
    </>
  );
}
