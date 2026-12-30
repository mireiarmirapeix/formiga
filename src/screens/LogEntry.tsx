import { useState } from "react";
import { resolveEntry } from "../calc";
import { money, today, uid } from "../format";
import type { Data } from "../types";

const FIELDS = ["invested", "value", "gain"] as const;
type Field = (typeof FIELDS)[number];
const LABELS: Record<Field, string> = { invested: "Invested", value: "Current value", gain: "Gain / loss" };

interface Props {
  data: Data;
  update: (d: Data) => void;
}

export function LogEntry({ data, update }: Props) {
  const [accountId, setAccountId] = useState(data.accounts[0]?.id ?? "");
  const [date, setDate] = useState(today());
  const [text, setText] = useState<Record<Field, string>>({ invested: "", value: "", gain: "" });
  // The two most recently edited fields are the inputs; the remaining one is derived.
  const [edited, setEdited] = useState<Field[]>([]);
  const [confirmGainZero, setConfirmGainZero] = useState(false);

  const account = data.accounts.find((a) => a.id === accountId);
  const history = data.entries
    .filter((e) => e.accountId === accountId)
    .sort((a, b) => b.date.localeCompare(a.date));

  if (!data.accounts.length) return <p className="pad">Add an account first.</p>;

  const num = (f: Field) => Number(text[f]);
  const derived = edited.length === 2 ? FIELDS.find((f) => !edited.includes(f)) : undefined;
  const resolved = edited.length === 2 ? resolveEntry(Object.fromEntries(edited.map((f) => [f, num(f)]))) : undefined;
  const shown = (f: Field) =>
    f === derived && resolved ? String(Math.round((f === "gain" ? resolved.value - resolved.invested : resolved[f]) * 100) / 100) : text[f];
  const single = edited.length === 1 && edited[0] !== "gain" ? edited[0] : undefined;

  const change = (f: Field, v: string) => {
    setConfirmGainZero(false);
    setText({ ...text, [f]: v });
    if (v === "") return setEdited(edited.filter((x) => x !== f));
    setEdited([...edited.filter((x) => x !== f), f].slice(-2));
  };

  const reset = () => {
    setText({ invested: "", value: "", gain: "" });
    setEdited([]);
    setConfirmGainZero(false);
  };

  const add = (invested: number, value: number) => {
    update({ ...data, entries: [...data.entries, { id: uid(), accountId, date, invested, value }] });
    reset();
  };

  const submit = () => {
    if (resolved) return add(resolved.invested, resolved.value);
    if (single) {
      if (!confirmGainZero) return setConfirmGainZero(true);
      add(num(single), num(single));
    }
  };

  return (
    <section>
      <select value={accountId} onChange={(e) => setAccountId(e.target.value)}>
        {data.accounts.map((a) => <option key={a.id} value={a.id}>{a.bank} · {a.name} ({a.currency})</option>)}
      </select>
      <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      <div className="tabs">
        {FIELDS.map((f) => (
          <label key={f} className="muted">
            {LABELS[f]}
            <input
              type="number"
              inputMode="decimal"
              className={f === derived ? "derived" : ""}
              value={shown(f)}
              onChange={(e) => change(f, e.target.value)}
            />
          </label>
        ))}
      </div>
      <p className="muted">Fill in any two; the third is calculated. Amounts in {account?.currency}.</p>
      {confirmGainZero && (
        <p className="warn">Only {single === "value" ? "current value" : "invested"} entered: gain will be assumed 0 (invested = current value). Press Save again to confirm.</p>
      )}
      <button className="primary" disabled={!resolved && !single} onClick={submit}>
        {confirmGainZero ? "Confirm and save" : "Save entry"}
      </button>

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
