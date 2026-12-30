import { useState } from "react";
import { current, gain, gainSince, layers, series } from "../calc";
import { StackedChart } from "../components/StackedChart";
import { money, monthsAgo } from "../format";
import type { Data, Filter } from "../types";

const PERIODS = [
  { months: 3, label: "Last 3 months" },
  { months: 6, label: "Last 6 months" },
  { months: 12, label: "Last 12 months" },
  { months: 24, label: "Last 24 months" },
  { months: 0, label: "All time" },
];

export function Dashboard({ data }: { data: Data }) {
  const [filter, setFilter] = useState<Filter>({});
  const [months, setMonths] = useState(12);
  const from = months ? monthsAgo(months) : undefined;
  // Only banks and accounts that hold money at some point in the selected period are offered.
  const active = layers(data, { from }).layers.filter((l) => l.values.some((v) => v !== 0)).map((l) => l.account);
  const banks = [...new Set(active.map((a) => a.bank))].sort();
  const bank = banks.includes(filter.bank ?? "") ? filter.bank : undefined;
  const accounts = active.filter((a) => !bank || a.bank === bank);
  const accountId = accounts.some((a) => a.id === filter.accountId) ? filter.accountId : undefined;
  const effective: Filter = { bank, accountId };
  const now = current(data, effective);
  const g = gain(now);
  const cur = data.baseCurrency;
  const range = { ...effective, from };
  const stacked = layers(data, range);
  const periodGain = gainSince(data, range);
  const signed = (n: number) => `${n >= 0 ? "+" : ""}${money(n, cur)}`;

  if (!data.accounts.length) return <p className="pad">Add an account in the Accounts tab to get started.</p>;

  return (
    <section>
      <div className="filters">
        <select value={bank ?? ""} onChange={(e) => setFilter({ bank: e.target.value || undefined })}>
          <option value="">All banks</option>
          {banks.map((b) => <option key={b}>{b}</option>)}
        </select>
        <select
          value={accountId ?? ""}
          onChange={(e) => setFilter({ bank, accountId: e.target.value || undefined })}
        >
          <option value="">All accounts / funds</option>
          {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
        <select className="wide" value={months} onChange={(e) => setMonths(Number(e.target.value))}>
          {PERIODS.map((p) => <option key={p.months} value={p.months}>{p.label}</option>)}
        </select>
      </div>
      <div className="card">
        <div className="big">{money(now.value, cur)}</div>
        <div className="gain-row">
          <span className="muted">Total gain</span>
          <span className={g >= 0 ? "pos" : "neg"}>
            {signed(g)}{now.invested ? ` (${((g / now.invested) * 100).toFixed(1)}%)` : ""}
          </span>
        </div>
        {months > 0 && (
          <div className="gain-row">
            <span className="muted">Last {months} months</span>
            <span className={periodGain >= 0 ? "pos" : "neg"}>{signed(periodGain)}</span>
          </div>
        )}
        <div className="muted">Invested {money(now.invested, cur)}{now.date && ` · as of ${now.date}`}</div>
      </div>
      <div className="card">
        <StackedChart
          dates={stacked.dates}
          layers={stacked.layers}
          allAccountIds={data.accounts.map((a) => a.id)}
          invested={series(data, range)}
          currency={cur}
        />
      </div>
      <p className="muted">Joint accounts count at their share.</p>
    </section>
  );
}
