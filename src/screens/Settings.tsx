import { isNative, linkExistingFile, linkNewFile, syncUri, unlinkFile } from "../storage";
import type { Data } from "../types";

interface Props {
  data: Data;
  update: (d: Data) => void;
  setData: (d: Data) => void;
}

export function Settings({ data, update, setData }: Props) {
  const currencies = [...new Set(data.accounts.map((a) => a.currency))].filter((c) => c !== data.baseCurrency);
  const run = (fn: () => Promise<void>) => fn().catch((e) => e?.message !== "cancelled" && alert(e.message ?? e));

  return (
    <section>
      <h3>Base currency</h3>
      <input
        value={data.baseCurrency}
        maxLength={3}
        onChange={(e) => update({ ...data, baseCurrency: e.target.value.toUpperCase(), rates: { ...data.rates, [e.target.value.toUpperCase()]: 1 } })}
      />
      {currencies.map((c) => (
        <label key={c} className="row">
          1 {c} =
          <input
            type="number"
            inputMode="decimal"
            value={data.rates[c] ?? 1}
            onChange={(e) => update({ ...data, rates: { ...data.rates, [c]: Number(e.target.value) } })}
          />
          {data.baseCurrency}
        </label>
      ))}

      <h3>Data file</h3>
      {!isNative && <p className="muted">File sync is available in the Android app. Data is kept in the browser here.</p>}
      {isNative && (
        <>
          <p className="muted">
            {syncUri() ? "Linked to a file." : "Not linked yet."} Pick a file inside a Google Drive or Dropbox folder to sync it.
          </p>
          <button onClick={() => run(() => linkNewFile(data))}>Create new file…</button>
          <button onClick={() => run(async () => setData(await linkExistingFile()))}>Use existing file…</button>
          {syncUri() && <button onClick={() => { unlinkFile(); location.reload(); }}>Unlink</button>}
        </>
      )}
    </section>
  );
}
