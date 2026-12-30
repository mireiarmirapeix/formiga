import { useState } from "react";
import { resolveEntry } from "../calc";
import { money, today, uid } from "../format";
import type { Data } from "../types";

const MODES = {
  "invested+value": ["invested", "value"],
  "invested+gain": ["invested", "gain"],
  "value+gain": ["value", "gain"],
} as const;
type Mode = keyof typeof MODES;

interface Props {
  data: Data;
  update: (d: Data) => void;
}

export function LogEntry({ data, update }: Props) {
  const [accountId, setAccountId] = useState(data.accounts[0]?.id ?? "");
  const [date, setDate] = useState(today());
  const [mode, setMode] = useState<Mode>("invested+value");
  const [first, setFirst] = useState("");
  const [second, setSecond] = useState("");

  const account = data.accounts.find((a) => a.id === accountId);
  const history = data.entries
    .filter((e) => e.accountId === accountId)
    .sort((a, b) => b.date.localeCompare(a.date));
  const [nameA, nameB] = MODES[mode];

  if (!data.accounts.length) return <p className="pad">Add an account first.</p>;

  const submit = () => {
    if (first === "" || second === "") return;
    const { invested, value } = resolveEntry({ [nameA]: Number(first), [nameB]: Number(second) });
    update({ ...data, entries: [...data.entries, { id: uid(), accountId, date, invested, value }] });
    setFirst("");
    setSecond("");
  };

  return (
    <section>
      <select value={accountId} onChange={(e) => setAccountId(e.target.value)}>
        {data.accounts.map((a) => <option key={a.id} value={a.id}>{a.bank} · {a.name} ({a.currency})</option>)}
      </select>
      <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      <select value={mode} onChange={(e) => setMode(e.target.value as Mode)}>
        {Object.keys(MODES).map((m) => <option key={m}>{m}</option>)}
      </select>
      <input type="number" inputMode="decimal" placeholder={nameA} value={first} onChange={(e) => setFirst(e.target.value)} />
      <input type="number" inputMode="decimal" placeholder={nameB} value={second} onChange={(e) => setSecond(e.target.value)} />
      <button className="primary" onClick={submit}>Save entry</button>
      <p className="muted">Invested = total put in so far. Amounts in {account?.currency}.</p>

      <h3>History</h3>
      {history.map((e) => (
        <div key={e.id} className="row item">
          <span>{e.date}</span>
          <span>{money(e.value, account!.currency)} / {money(e.invested, account!.currency)}</span>
          <button onClick={() => update({ ...data, entries: data.entries.filter((x) => x.id !== e.id) })}>✕</button>
        </div>
      ))}
    </section>
  );
}
