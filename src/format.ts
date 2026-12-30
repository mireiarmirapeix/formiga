export const money = (n: number, currency: string) =>
  new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 0 }).format(n);

export const today = () => new Date().toISOString().slice(0, 10);
export const uid = () => crypto.randomUUID();
