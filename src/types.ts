export type AccountKind = "account" | "fund" | "deposit" | "shares";

export interface Account {
  id: string;
  bank: string;
  kind: AccountKind;
  name: string;
  currency: string;
  /** Fraction of the account that counts as mine (1, or 0.5 for joint). */
  share: number;
}

export interface Entry {
  id: string;
  accountId: string;
  /** ISO date, YYYY-MM-DD. */
  date: string;
  /** Total money put in so far, in the account currency. */
  invested: number;
  /** Money available now, in the account currency. */
  value: number;
}

export interface Data {
  version: 1;
  baseCurrency: string;
  /** Base-currency value of one unit of each currency. */
  rates: Record<string, number>;
  /** Optional month-end rates per currency, as currency -> ISO date -> rate. Dates after the last one use `rates`. */
  rateHistory?: Record<string, Record<string, number>>;
  accounts: Account[];
  entries: Entry[];
}

export interface Filter {
  bank?: string;
  accountId?: string;
  /** Only report dates on or after this ISO date; earlier entries still count towards carried-forward values. */
  from?: string;
}

export interface Point {
  date: string;
  invested: number;
  value: number;
}

export interface Layer {
  account: Account;
  /** Base-currency value per date, aligned with `dates`. */
  values: number[];
}
