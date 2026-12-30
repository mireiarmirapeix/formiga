import type { Account, Data, Entry, Filter, Layer, Point } from "./types";

export const emptyData = (): Data => ({
  version: 1,
  baseCurrency: "EUR",
  rates: { EUR: 1 },
  accounts: [],
  entries: [],
});

/** Builds invested/value from any two of invested, value and gain. */
export function resolveEntry(input: {
  invested?: number;
  value?: number;
  gain?: number;
}): { invested: number; value: number } {
  const { invested, value, gain } = input;
  if (invested !== undefined && value !== undefined) return { invested, value };
  if (invested !== undefined && gain !== undefined) return { invested, value: invested + gain };
  if (value !== undefined && gain !== undefined) return { invested: value - gain, value };
  throw new Error("Provide two of: invested, value, gain");
}

/** Accounts matching the filter. */
export function filterAccounts(data: Data, filter: Filter) {
  return data.accounts.filter(
    (a) =>
      (!filter.bank || a.bank === filter.bank) &&
      (!filter.accountId || a.id === filter.accountId),
  );
}

/** Base-currency value of one unit of `currency` on `date`. */
export function rateAt(data: Data, currency: string, date: string): number {
  const history = Object.entries(data.rateHistory?.[currency] ?? {}).sort(([a], [b]) => a.localeCompare(b));
  if (!history.length || date > history.at(-1)![0]) return data.rates[currency] ?? 1;
  return (history.filter(([d]) => d <= date).at(-1) ?? history[0])[1];
}

function sortedEntries(data: Data, accounts: Account[]): Map<string, Entry[]> {
  const byAccount = new Map<string, Entry[]>(accounts.map((a) => [a.id, []]));
  for (const e of data.entries) byAccount.get(e.accountId)?.push(e);
  for (const list of byAccount.values()) list.sort((x, y) => x.date.localeCompare(y.date));
  return byAccount;
}

/** Account's invested/value in base currency (after share) from its latest entry up to `date`. */
function snapshot(data: Data, account: Account, entries: Entry[], date: string) {
  const latest = entries.filter((e) => e.date <= date).at(-1);
  const factor = account.share * rateAt(data, account.currency, date);
  return { invested: (latest?.invested ?? 0) * factor, value: (latest?.value ?? 0) * factor };
}

function entryDates(byAccount: Map<string, Entry[]>, from?: string): string[] {
  const dates = [...new Set([...byAccount.values()].flat().map((e) => e.date))].sort();
  return from ? dates.filter((d) => d >= from) : dates;
}

/** Totals in base currency, one point per entry date, using each account's latest entry up to that date. */
export function series(data: Data, filter: Filter = {}): Point[] {
  const accounts = filterAccounts(data, filter);
  const byAccount = sortedEntries(data, accounts);
  return entryDates(byAccount, filter.from).map((date) => {
    let invested = 0;
    let value = 0;
    for (const a of accounts) {
      const s = snapshot(data, a, byAccount.get(a.id)!, date);
      invested += s.invested;
      value += s.value;
    }
    return { date, invested, value };
  });
}

/** Per-account values in base currency over the entry dates. */
export function layers(data: Data, filter: Filter = {}): { dates: string[]; layers: Layer[] } {
  const accounts = filterAccounts(data, filter);
  const byAccount = sortedEntries(data, accounts);
  const dates = entryDates(byAccount, filter.from);
  return {
    dates,
    layers: accounts.map((account) => ({
      account,
      values: dates.map((d) => snapshot(data, account, byAccount.get(account.id)!, d).value),
    })),
  };
}

/** Latest point of the series, or zeros when there is no data. */
export function current(data: Data, filter: Filter = {}): Point {
  return series(data, { ...filter, from: undefined }).at(-1) ?? { date: "", invested: 0, value: 0 };
}

export const gain = (p: Point) => p.value - p.invested;

/** Change in gain between `filter.from` and the latest date; the whole gain when there is no `from`. */
export function gainSince(data: Data, filter: Filter = {}): number {
  const all = series(data, { ...filter, from: undefined });
  const now = all.at(-1);
  if (!now) return 0;
  const before = filter.from ? all.filter((p) => p.date <= filter.from!).at(-1) : undefined;
  return gain(now) - (before ? gain(before) : 0);
}
