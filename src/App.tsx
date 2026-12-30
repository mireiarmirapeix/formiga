import { useEffect, useState } from "react";
import { emptyData } from "./calc";
import { Accounts } from "./screens/Accounts";
import { Dashboard } from "./screens/Dashboard";
import { LogEntry } from "./screens/LogEntry";
import { Settings } from "./screens/Settings";
import { load, save } from "./storage";
import type { Data } from "./types";

const TABS = ["Overview", "Log", "Accounts", "Settings"] as const;
type Tab = (typeof TABS)[number];

export function App() {
  const [data, setData] = useState<Data | null>(null);
  const [tab, setTab] = useState<Tab>("Overview");
  const [error, setError] = useState("");

  useEffect(() => {
    load().then(setData, (e) => {
      setError(`Could not read data file: ${e.message ?? e}`);
      setData(emptyData());
    });
  }, []);

  if (!data) return <p className="pad">Loading…</p>;

  const update = (next: Data) => {
    setData(next);
    save(next).then(
      () => setError(""),
      (e) => setError(`Could not save: ${e.message ?? e}`),
    );
  };

  return (
    <div className="app">
      {error && <p className="error">{error}</p>}
      <header className="header">
        <img src="logo.png" alt="" />
        Formiga
      </header>
      <main>
        {tab === "Overview" && <Dashboard data={data} />}
        {tab === "Log" && <LogEntry data={data} update={update} />}
        {tab === "Accounts" && <Accounts data={data} update={update} />}
        {tab === "Settings" && <Settings data={data} update={update} setData={setData} />}
      </main>
      <nav>
        {TABS.map((t) => (
          <button key={t} className={t === tab ? "active" : ""} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </nav>
    </div>
  );
}
