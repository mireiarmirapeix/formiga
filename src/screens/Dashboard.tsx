import { useState } from "react";
import { current, filterAccounts, gain, series } from "../calc";
import { LineChart } from "../components/LineChart";
import { money } from "../format";
import type { Data, Filter } from "../types";

export function Dashboard({ data }: { data: Data }) {
  const [filter, setFilter] = useState<Filter>({});
  const banks = [...new Set(data.accounts.map((a) => a.bank))].sort();
  const accounts = data.accounts.filter((a) => !filter.bank || a.bank === filter.bank);
  const now = current(data, filter);
  const g = gain(now);
  const cur = data.baseCurrency;

  if (!data.accounts.length) return <p className="pad">Add an account in the Accounts tab to get started.</p>;

  return (
    <section>
      <div className="row">
        <select value={filter.bank ?? ""} onChange={(e) => setFilter({ bank: e.target.value || undefined })}>
          <option value="">All banks</option>
          {banks.map((b) => <option key={b}>{b}</option>)}
        </select>
        <select
          value={filter.accountId ?? ""}
          onChange={(e) => setFilter({ ...filter, accountId: e.target.value || undefined })}
        >
          <option value="">All accounts</option>
          {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
      </div>
      <div className="card">
        <div className="big">{money(now.value, cur)}</div>
        <div className={g >= 0 ? "pos" : "neg"}>
          {g >= 0 ? "+" : ""}{money(g, cur)}
          {now.invested ? ` (${((g / now.invested) * 100).toFixed(1)}%)` : ""}
        </div>
        <div className="muted">Invested {money(now.invested, cur)}{now.date && ` · as of ${now.date}`}</div>
      </div>
      <div className="card"><LineChart points={series(data, filter)} /></div>
      <p className="muted">Joint accounts count at their share. {filterAccounts(data, filter).length} account(s) shown.</p>
    </section>
  );
}
