import type { Data, Entry, Filter, Point } from "./types";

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

/** Totals in base currency, one point per entry date, using each account's latest entry up to that date. */
export function series(data: Data, filter: Filter = {}): Point[] {
  const accounts = filterAccounts(data, filter);
  const byAccount = new Map<string, Entry[]>();
  for (const a of accounts) byAccount.set(a.id, []);
  for (const e of data.entries) byAccount.get(e.accountId)?.push(e);
  for (const list of byAccount.values()) list.sort((x, y) => x.date.localeCompare(y.date));

  const dates = [...new Set([...byAccount.values()].flat().map((e) => e.date))].sort();
  return dates.map((date) => {
    let invested = 0;
    let value = 0;
    for (const a of accounts) {
      const latest = byAccount.get(a.id)!.filter((e) => e.date <= date).at(-1);
      if (!latest) continue;
      const factor = a.share * (data.rates[a.currency] ?? 1);
      invested += latest.invested * factor;
      value += latest.value * factor;
    }
    return { date, invested, value };
  });
}

/** Latest point of the series, or zeros when there is no data. */
export function current(data: Data, filter: Filter = {}): Point {
  return series(data, filter).at(-1) ?? { date: "", invested: 0, value: 0 };
}

export const gain = (p: Point) => p.value - p.invested;
