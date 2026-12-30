import { describe, expect, it } from "vitest";
import { current, emptyData, layers, resolveEntry, series } from "./calc";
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
