import { useState } from "react";
import { resolveEntry } from "../calc";
import { money, today, uid } from "../format";
import type { Data, Entry } from "../types";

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
  const [editingId, setEditingId] = useState<string | null>(null);

  const account = data.accounts.find((a) => a.id === accountId);
  const banks = [...new Set(data.accounts.map((a) => a.bank))].sort();
  const bank = account?.bank ?? banks[0];
  const bankAccounts = data.accounts.filter((a) => a.bank === bank);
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
    const entries = editingId
      ? data.entries.map((e) => (e.id === editingId ? { ...e, accountId, date, invested, value } : e))
      : [...data.entries, { id: uid(), accountId, date, invested, value }];
    update({ ...data, entries });
    setEditingId(null);
    setConfirmGainZero(false);
    setForm(fresh(accountId, invested));
  };

  const startEdit = (e: Entry) => {
    setEditingId(e.id);
    setAccountId(e.accountId);
    setDate(e.date);
    setConfirmGainZero(false);
    setForm({ text: { invested: String(e.invested), value: String(e.value), gain: "" }, edited: ["invested", "value"], prefilled: false });
    document.querySelector("main")?.scrollTo({ top: 0, behavior: "smooth" });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setConfirmGainZero(false);
    setForm(fresh(accountId));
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
      <div className="filters">
        <select value={bank} onChange={(e) => selectAccount(data.accounts.find((a) => a.bank === e.target.value)!.id)}>
          {banks.map((b) => <option key={b}>{b}</option>)}
        </select>
        <select value={accountId} onChange={(e) => selectAccount(e.target.value)}>
          {bankAccounts.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.currency})</option>)}
        </select>
      </div>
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
        {confirmGainZero ? "Confirm and save" : editingId ? "Update entry" : "Save entry"}
      </button>
      {editingId && <button onClick={cancelEdit}>Cancel edit</button>}

      <h3>History</h3>
      {history.slice(0, visible).map((e, i, list) => {
        const a = data.accounts.find((x) => x.id === e.accountId);
        const currency = a?.currency ?? data.baseCurrency;
        return (
          <div key={e.id}>
            {(i === 0 || list[i - 1].date !== e.date) && <h4 className="date-head">{e.date}</h4>}
            <div className={`entry${e.id === editingId ? " editing" : ""}`}>
              <div>
                <div className="title">{a ? `${a.bank} · ${a.name}` : "Deleted account"}</div>
                <div className="muted">Value {money(e.value, currency)} · Invested {money(e.invested, currency)}</div>
              </div>
              <button onClick={() => startEdit(e)} aria-label="Edit">✎</button>
              <button onClick={() => update({ ...data, entries: data.entries.filter((x) => x.id !== e.id) })} aria-label="Delete">✕</button>
            </div>
          </div>
        );
      })}
      {history.length > visible && <button onClick={() => setVisible(visible + 30)}>Show more</button>}
    </section>
  );
}
