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

/** Account's invested/value in its own currency (after share) from its latest entry up to `date`. */
function localSnapshot(account: Account, entries: Entry[], date: string) {
  const latest = entries.filter((e) => e.date <= date).at(-1);
  return { invested: (latest?.invested ?? 0) * account.share, value: (latest?.value ?? 0) * account.share };
}

/** Same as `localSnapshot`, converted to the base currency at the rate of `date`. */
function snapshot(data: Data, account: Account, entries: Entry[], date: string) {
  const local = localSnapshot(account, entries, date);
  const rate = rateAt(data, account.currency, date);
  return { invested: local.invested * rate, value: local.value * rate };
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

export interface Breakdown {
  /** Net money added (negative when withdrawn), base currency. */
  saved: number;
  /** Change in investment gains, base currency. */
  returns: number;
  /** Effect of exchange-rate moves on balances held in other currencies. */
  fx: number;
  /** saved + returns + fx: the change in total value over the period. */
  change: number;
  /** Total value at the start of the period. */
  startValue: number;
}

/**
 * Splits the change in total value since `filter.from` (or since the beginning) into money saved,
 * investment returns and exchange-rate effect. Works step by step in each account's own currency;
 * an account that drops to 0/0 counts as a withdrawal of its value, not as a loss of returns.
 */
export function breakdown(data: Data, filter: Filter = {}): Breakdown {
  const accounts = filterAccounts(data, filter);
  const byAccount = sortedEntries(data, accounts);
  const dates = entryDates(byAccount);
  const start = filter.from ? dates.filter((d) => d <= filter.from!).length - 1 : -1;
  const result = { saved: 0, returns: 0, fx: 0, change: 0, startValue: 0 };

  for (const account of accounts) {
    const entries = byAccount.get(account.id)!;
    let prev = start >= 0 ? localSnapshot(account, entries, dates[start]) : { invested: 0, value: 0 };
    let prevRate = start >= 0 ? rateAt(data, account.currency, dates[start]) : undefined;
    result.startValue += prev.value * (prevRate ?? 0);

    for (const date of dates.slice(start + 1)) {
      const cur = localSnapshot(account, entries, date);
      const rate = rateAt(data, account.currency, date);
      const closed = cur.invested === 0 && cur.value === 0 && (prev.invested !== 0 || prev.value !== 0);
      result.saved += closed ? -prev.value * rate : (cur.invested - prev.invested) * rate;
      result.returns += closed ? 0 : (cur.value - cur.invested - (prev.value - prev.invested)) * rate;
      result.fx += prev.value * (rate - (prevRate ?? rate));
      prev = cur;
      prevRate = rate;
    }
  }
  result.change = result.saved + result.returns + result.fx;
  return result;
}
