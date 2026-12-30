import type { AccountKind } from "./types";

export const KIND_LABELS: Record<AccountKind, string> = {
  account: "Account",
  fund: "Fund",
  deposit: "Deposit",
  shares: "Shares",
};

export const money = (n: number, currency: string) =>
  new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 0 }).format(n);

export const today = () => new Date().toISOString().slice(0, 10);
export const uid = () => crypto.randomUUID();
