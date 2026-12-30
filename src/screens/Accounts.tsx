import { useState } from "react";
import { KIND_LABELS, uid } from "../format";
import type { AccountKind, Data } from "../types";

interface Props {
  data: Data;
  update: (d: Data) => void;
}

export function Accounts({ data, update }: Props) {
  const [bank, setBank] = useState("");
  const [kind, setKind] = useState<AccountKind>("account");
  const [name, setName] = useState("");
  const [currency, setCurrency] = useState(data.baseCurrency);
  const [joint, setJoint] = useState(false);

  const add = () => {
    if (!bank.trim() || !name.trim()) return;
    const code = currency.trim().toUpperCase();
    update({
      ...data,
      rates: { ...data.rates, [code]: data.rates[code] ?? 1 },
      accounts: [...data.accounts, { id: uid(), bank: bank.trim(), kind, name: name.trim(), currency: code, share: joint ? 0.5 : 1 }],
    });
    setName("");
  };

  const remove = (id: string) => {
    if (!confirm("Delete this account and all its entries?")) return;
    update({
      ...data,
      accounts: data.accounts.filter((a) => a.id !== id),
      entries: data.entries.filter((e) => e.accountId !== id),
    });
  };

  return (
    <section>
      <input placeholder="Bank" value={bank} onChange={(e) => setBank(e.target.value)} list="banks" />
      <datalist id="banks">{[...new Set(data.accounts.map((a) => a.bank))].map((b) => <option key={b} value={b} />)}</datalist>
      <select value={kind} onChange={(e) => setKind(e.target.value as AccountKind)}>
        {Object.entries(KIND_LABELS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
      </select>
      <input
        placeholder={`${KIND_LABELS[kind]} name${kind === "fund" ? " (e.g. MSCI 100)" : ""}`}
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <input placeholder="Currency (EUR)" value={currency} onChange={(e) => setCurrency(e.target.value)} maxLength={3} />
      <label><input type="checkbox" checked={joint} onChange={(e) => setJoint(e.target.checked)} /> Joint account (counts 50%)</label>
      <button className="primary" onClick={add}>Add account</button>

      <h3>Accounts</h3>
      {data.accounts.map((a) => (
        <div key={a.id} className="row item">
          <span>{a.bank} · {KIND_LABELS[a.kind]} · {a.name}</span>
          <span className="muted">{a.currency}{a.share < 1 && " · joint"}</span>
          <button onClick={() => remove(a.id)}>✕</button>
        </div>
      ))}
    </section>
  );
}
