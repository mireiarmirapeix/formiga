import { useState } from "react";
import { accountLabel, money } from "../format";
import type { Layer, Point } from "../types";

const W = 320;
const H = 190;
const LEFT = 36;
const RIGHT = 8;
const TOP = 8;
const BOTTOM = 18;
export const COLORS = ["#c8402f", "#7cc242", "#b98a62", "#e0a030", "#3b8fb0", "#8e5bb5", "#2aa6a0", "#d36fa0"];

const compact = new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 });

interface Props {
  dates: string[];
  layers: Layer[];
  /** Order of every account, so colors stay stable under filters. */
  allAccountIds: string[];
  invested: Point[];
  currency: string;
}

/** Stacked area chart of each account's value with total invested as a dashed line; tap or drag to inspect a date. */
export function StackedChart({ dates, layers: allLayers, allAccountIds, invested, currency }: Props) {
  const [picked, setPicked] = useState<number | null>(null);
  if (dates.length < 2) return <p className="muted">Log at least two dates to see progress.</p>;

  const layers = allLayers.filter((l) => l.values.some((v) => v !== 0));
  const n = dates.length;
  const cumulative: number[][] = [];
  layers.forEach((layer, i) => {
    cumulative.push(layer.values.map((v, d) => v + (i ? cumulative[i - 1][d] : 0)));
  });
  const top = cumulative.at(-1)!;
  const max = Math.max(...top, ...invested.map((p) => p.invested), 1);
  const x = (i: number) => LEFT + (i / (n - 1)) * (W - LEFT - RIGHT);
  const y = (v: number) => H - BOTTOM - (v / max) * (H - BOTTOM - TOP);
  const line = (vals: number[]) => vals.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const area = (upper: number[], lower: number[]) =>
    `${line(upper)} ${lower.map((_, i) => `L${x(n - 1 - i).toFixed(1)},${y(lower[n - 1 - i]).toFixed(1)}`).join(" ")} Z`;
  const color = (id: string) => COLORS[allAccountIds.indexOf(id) % COLORS.length];

  const selected = picked !== null && picked < n ? picked : null;
  const pick = (e: React.PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const vx = ((e.clientX - box.left) / box.width) * W;
    setPicked(Math.min(n - 1, Math.max(0, Math.round(((vx - LEFT) / (W - LEFT - RIGHT)) * (n - 1)))));
  };

  return (
    <>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="chart"
        onPointerDown={pick}
        onPointerMove={(e) => e.buttons && pick(e)}
      >
        {[0, max / 2, max].map((v) => (
          <g key={v}>
            <line x1={LEFT} x2={W - RIGHT} y1={y(v)} y2={y(v)} className="grid" />
            <text x={LEFT - 4} y={y(v) + 3} textAnchor="end">{compact.format(v)}</text>
          </g>
        ))}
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
        {selected !== null && <line x1={x(selected)} x2={x(selected)} y1={TOP} y2={H - BOTTOM} className="marker" />}
        <text x={LEFT} y={H - 4}>{dates[0]}</text>
        <text x={W - RIGHT} y={H - 4} textAnchor="end">{dates.at(-1)}</text>
      </svg>

      {selected === null ? (
        <p className="muted">Tap the chart to see the values for a date.</p>
      ) : (
        <div className="picked">
          <strong>{dates[selected]}</strong>
          {layers.filter((l) => l.values[selected] !== 0).map((l) => (
            <div key={l.account.id} className="picked-row">
              <span><i style={{ background: color(l.account.id) }} />{accountLabel(l.account)}</span>
              <span>{money(l.values[selected], currency)}</span>
            </div>
          ))}
          <div className="picked-row total"><span>Total</span><span>{money(top[selected], currency)}</span></div>
          <div className="picked-row muted">
            <span>Invested</span><span>{money(invested[selected].invested, currency)}</span>
          </div>
        </div>
      )}
      {selected === null && (
        <div className="legend">
          {layers.map((l) => (
            <span key={l.account.id}>
              <i style={{ background: color(l.account.id) }} />
              {accountLabel(l.account)}
            </span>
          ))}
          <span><i className="dash" />Invested</span>
        </div>
      )}
    </>
  );
}
