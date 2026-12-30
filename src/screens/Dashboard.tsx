import { useState } from "react";
import { breakdown, current, layers, series } from "../calc";
import { StackedChart } from "../components/StackedChart";
import { accountLabel, money, monthsAgo } from "../format";
import type { Data, Filter } from "../types";

const PERIODS = [
  { months: 3, label: "Last 3 months" },
  { months: 6, label: "Last 6 months" },
  { months: 12, label: "Last 12 months" },
  { months: 24, label: "Last 24 months" },
  { months: 0, label: "All time" },
];

function Stat({ label, value, cur, sub, wide }: { label: string; value: number; cur: string; sub?: string; wide?: boolean }) {
  return (
    <div className={`stat${wide ? " wide" : ""}`}>
      <div className="muted">{label}</div>
      <div className={`stat-value ${value >= 0 ? "pos" : "neg"}`}>{`${value >= 0 ? "+" : ""}${money(value, cur)}`}</div>
      {sub && <div className="muted">{sub}</div>}
    </div>
  );
}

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
  const cur = data.baseCurrency;
  const range = { ...effective, from };
  const stacked = layers(data, range);
  const period = breakdown(data, range);
  const overall = breakdown(data, effective);
  const history = series(data, effective);
  const spanMonths = history.length
    ? Math.max(1, Math.round((Date.parse(history.at(-1)!.date) - Date.parse(history[0].date)) / (30.44 * 864e5)))
    : 1;
  const previousDate = history.at(-2)?.date;
  const lastLog = previousDate ? breakdown(data, { ...effective, from: previousDate }) : undefined;
  const perMonthDivisor = months ? Math.min(months, spanMonths) : spanMonths;
  const periodBase = period.startValue + Math.max(period.saved, 0);
  const pct = (n: number, base: number) => (base > 0 ? ` (${n >= 0 ? "+" : ""}${((n / base) * 100).toFixed(1)}%)` : "");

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
          {accounts.map((a) => <option key={a.id} value={a.id}>{accountLabel(a)}</option>)}
        </select>
        <select className="wide" value={months} onChange={(e) => setMonths(Number(e.target.value))}>
          {PERIODS.map((p) => <option key={p.months} value={p.months}>{p.label}</option>)}
        </select>
      </div>
      <div className="card">
        <div className="big">{money(now.value, cur)}</div>
        <div className="muted">Total value{now.date && ` · as of ${now.date}`}</div>
        <div className="stats">
          {lastLog && (
            <>
              <Stat label="Saved · last log" value={lastLog.saved} cur={cur} sub={`since ${previousDate}`} />
              <Stat
                label="Change · last log"
                value={lastLog.change}
                cur={cur}
                sub={`saved + returns${Math.abs(lastLog.fx) >= 0.5 ? ` + exchange rates ${money(lastLog.fx, cur)}` : ""}`}
              />
            </>
          )}
          {months > 0 && (
            <>
              <Stat label={`Saved · ${months} mo`} value={period.saved} cur={cur} sub={`${money(period.saved / perMonthDivisor, cur)} / month`} />
              <Stat label={`Returns · ${months} mo`} value={period.returns} cur={cur} sub={pct(period.returns, periodBase).trim().slice(1, -1)} />
            </>
          )}
          {months > 0 && (
            <Stat
              label={`Total change · ${months} mo`}
              value={period.change}
              cur={cur}
              sub={`saved + returns${Math.abs(period.fx) >= 0.5 ? ` + exchange rates ${money(period.fx, cur)}` : ""}`}
            />
          )}
          <Stat label="Returns · all time" value={overall.returns} cur={cur} sub={pct(overall.returns, now.invested).trim().slice(1, -1)} />
        </div>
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
