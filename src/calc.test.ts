import { describe, expect, it } from "vitest";
import { current, emptyData, breakdown, layers, rateAt, resolveEntry, series } from "./calc";
import type { Data } from "./types";

const data: Data = {
  ...emptyData(),
  rates: { EUR: 1, USD: 0.5 },
  accounts: [
    { id: "a", bank: "B1", kind: "fund", name: "Fund", currency: "EUR", share: 1 },
    { id: "b", bank: "B2", kind: "account", name: "Joint", currency: "USD", share: 0.5 },
  ],
  entries: [
    { id: "1", accountId: "a", date: "2026-01-01", invested: 100, value: 100 },
    { id: "2", accountId: "b", date: "2026-01-01", invested: 200, value: 200 },
    { id: "3", accountId: "a", date: "2026-02-01", invested: 150, value: 180 },
  ],
};

describe("resolveEntry", () => {
  it("derives value from invested + gain", () => {
    expect(resolveEntry({ invested: 100, gain: -10 })).toEqual({ invested: 100, value: 90 });
  });
  it("derives invested from value + gain", () => {
    expect(resolveEntry({ value: 110, gain: 10 })).toEqual({ invested: 100, value: 110 });
  });
  it("rejects fewer than two inputs", () => {
    expect(() => resolveEntry({ value: 1 })).toThrow();
  });
});

describe("series", () => {
  it("applies share and rate, carrying forward the latest entry", () => {
    expect(series(data)).toEqual([
      { date: "2026-01-01", invested: 150, value: 150 },
      { date: "2026-02-01", invested: 200, value: 230 },
    ]);
  });
  it("filters by account and bank", () => {
    expect(current(data, { accountId: "b" })).toMatchObject({ invested: 50, value: 50 });
    expect(current(data, { bank: "B1" })).toMatchObject({ invested: 150, value: 180 });
  });
});

describe("layers", () => {
  it("gives each account's base-currency value per date", () => {
    const result = layers(data);
    expect(result.dates).toEqual(["2026-01-01", "2026-02-01"]);
    expect(result.layers.map((l) => l.values)).toEqual([[100, 180], [50, 50]]);
  });
});

describe("rateAt", () => {
  const withHistory: Data = { ...data, rates: { EUR: 1, USD: 0.9 }, rateHistory: { USD: { "2026-01-31": 0.4, "2026-03-31": 0.6 } } };
  it("uses the latest rate on or before the date, the first before any, and the current rate after the last", () => {
    expect(rateAt(withHistory, "USD", "2026-02-15")).toBe(0.4);
    expect(rateAt(withHistory, "USD", "2025-12-01")).toBe(0.4);
    expect(rateAt(withHistory, "USD", "2026-03-31")).toBe(0.6);
    expect(rateAt(withHistory, "USD", "2026-04-30")).toBe(0.9);
    expect(rateAt(withHistory, "EUR", "2026-02-15")).toBe(1);
  });
  it("converts each date at its own rate", () => {
    const d: Data = { ...withHistory, accounts: [data.accounts[1]], entries: [
      { id: "1", accountId: "b", date: "2026-02-01", invested: 100, value: 100 },
      { id: "2", accountId: "b", date: "2026-04-01", invested: 100, value: 100 },
    ] };
    expect(series(d).map((p) => p.value)).toEqual([20, 45]);
  });
});

describe("from filter", () => {
  it("limits reported dates but keeps earlier entries in the values", () => {
    expect(series(data, { from: "2026-02-01" })).toEqual([{ date: "2026-02-01", invested: 200, value: 230 }]);
    expect(layers(data, { from: "2026-02-01" }).dates).toEqual(["2026-02-01"]);
  });
  it("current ignores it", () => {
    expect(current(data, { from: "2030-01-01" }).value).toBe(230);
  });
});

describe("breakdown", () => {
  const eur: Data = {
    ...emptyData(),
    accounts: [{ id: "a", bank: "B", kind: "fund", name: "F", currency: "EUR", share: 1 }],
    entries: [
      { id: "1", accountId: "a", date: "2026-01-31", invested: 100, value: 100 },
      { id: "2", accountId: "a", date: "2026-02-28", invested: 150, value: 180 },
      { id: "3", accountId: "a", date: "2026-03-31", invested: 150, value: 200 },
    ],
  };

  it("splits change into saved and returns", () => {
    expect(breakdown(eur)).toMatchObject({ saved: 150, returns: 50, fx: 0, change: 200, startValue: 0 });
    expect(breakdown(eur, { from: "2026-02-28" })).toMatchObject({ saved: 0, returns: 20, change: 20, startValue: 180 });
  });

  it("counts a full closure as a withdrawal, not lost returns", () => {
    const closed: Data = { ...eur, entries: [...eur.entries, { id: "4", accountId: "a", date: "2026-04-30", invested: 0, value: 0 }] };
    expect(breakdown(closed, { from: "2026-03-31" })).toMatchObject({ saved: -200, returns: 0, change: -200 });
  });

  it("separates exchange-rate effects and always adds up to the change in value", () => {
    const usd: Data = {
      ...emptyData(),
      rates: { EUR: 1, USD: 0.9 },
      rateHistory: { USD: { "2026-01-31": 0.8, "2026-02-28": 0.9 } },
      accounts: [{ id: "u", bank: "W", kind: "account", name: "USD", currency: "USD", share: 0.5 }],
      entries: [
        { id: "1", accountId: "u", date: "2026-01-31", invested: 100, value: 100 },
        { id: "2", accountId: "u", date: "2026-02-28", invested: 100, value: 120 },
      ],
    };
    const b = breakdown(usd, { from: "2026-01-31" });
    const [first, last] = series(usd);
    expect(b.fx).toBeCloseTo(50 * 0.1);
    expect(b.saved).toBeCloseTo(0);
    expect(b.returns).toBeCloseTo(10 * 0.9);
    expect(b.change).toBeCloseTo(last.value - first.value);
  });
});
