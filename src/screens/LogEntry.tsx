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

const EMPTY: Record<Field, string> = { invested: "", value: "", gain: "" };

export function LogEntry({ data, update }: Props) {
  /** Blank form; for funds, invested starts as the latest logged amount. */
  const fresh = (id: string, invested?: number) => {
    const isFund = data.accounts.find((a) => a.id === id)?.kind === "fund";
    const last = invested ?? data.entries.filter((e) => e.accountId === id).sort((a, b) => b.date.localeCompare(a.date))[0]?.invested;
    return isFund && last !== undefined
      ? { text: { ...EMPTY, invested: String(last) }, edited: ["invested"] as Field[], prefilled: true }
      : { text: EMPTY, edited: [] as Field[], prefilled: false };
  };

  const firstId = data.accounts[0]?.id ?? "";
  const [accountId, setAccountId] = useState(firstId);
  const [date, setDate] = useState(today());
  const [form, setForm] = useState(() => fresh(firstId));
  const { text, edited, prefilled } = form;
  const [confirmGainZero, setConfirmGainZero] = useState(false);

  const account = data.accounts.find((a) => a.id === accountId);
  const [visible, setVisible] = useState(30);
  const history = [...data.entries].sort((a, b) => b.date.localeCompare(a.date));

  if (!data.accounts.length) return <p className="pad">Add an account first.</p>;

  const num = (f: Field) => Number(text[f]);
  const derived = edited.length === 2 ? FIELDS.find((f) => !edited.includes(f)) : undefined;
  const resolved = edited.length === 2 ? resolveEntry(Object.fromEntries(edited.map((f) => [f, num(f)]))) : undefined;
  const shown = (f: Field) =>
    f === derived && resolved ? String(Math.round((f === "gain" ? resolved.value - resolved.invested : resolved[f]) * 100) / 100) : text[f];
  const single = edited.length === 1 && edited[0] !== "gain" && !prefilled ? edited[0] : undefined;

  const change = (f: Field, v: string) => {
    setConfirmGainZero(false);
    const next = v === "" ? edited.filter((x) => x !== f) : [...edited.filter((x) => x !== f), f].slice(-2);
    setForm({ text: { ...text, [f]: v }, edited: next, prefilled: prefilled && f !== "invested" && next.includes("invested") });
  };

  const selectAccount = (id: string) => {
    setAccountId(id);
    setConfirmGainZero(false);
    setForm(fresh(id));
  };

  const add = (invested: number, value: number) => {
    update({ ...data, entries: [...data.entries, { id: uid(), accountId, date, invested, value }] });
    setConfirmGainZero(false);
    setForm(fresh(accountId, invested));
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
      <select value={accountId} onChange={(e) => selectAccount(e.target.value)}>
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
              onFocus={() => f === "invested" && prefilled && change("invested", "")}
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
      {history.slice(0, visible).map((e) => {
        const a = data.accounts.find((x) => x.id === e.accountId);
        return (
          <div key={e.id} className="entry">
            <div>
              <div className="title">{e.date} · {a ? `${a.bank} · ${a.name}` : "Deleted account"}</div>
              <div className="muted">
                Value {money(e.value, a?.currency ?? data.baseCurrency)} · Invested {money(e.invested, a?.currency ?? data.baseCurrency)}
              </div>
            </div>
            <button onClick={() => update({ ...data, entries: data.entries.filter((x) => x.id !== e.id) })}>✕</button>
          </div>
        );
      })}
      {history.length > visible && <button onClick={() => setVisible(visible + 30)}>Show more</button>}
    </section>
  );
}
