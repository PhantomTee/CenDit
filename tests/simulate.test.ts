import { describe, expect, it } from "vitest";
import { netPositionReturn, simulate, validateAssumptions, type SimAssumptions } from "@/lib/audit/simulate";
import { thesisStrength } from "@/lib/audit/thesis";

const base: SimAssumptions = { window: "7D", allocationPct: 10, delayMinutes: 0, feePct: 0, slippagePct: 0, startingBalance: null };
const pos = (id: number, r: number) => ({ id, openAt: `2026-11-0${id}T00:00:00Z`, assetLabel: "BTC", direction: "long" as const, returnPct: r });

describe("simulator", () => {
  it("with no costs and no delay compounds allocation times return", () => {
    const r = simulate([pos(1, 10), pos(2, -10)], base);
    // 1.01 * 0.99 = 0.9999
    expect(r.simulatedReturnPct).toBeCloseTo(-0.01, 5);
    expect(r.copied).toBe(2);
    expect(r.winRateAfterCostsPct).toBe(50);
    expect(r.curve).toHaveLength(3);
  });

  it("charges fee and slippage on entry and exit", () => {
    expect(netPositionReturn(5, { ...base, feePct: 0.1, slippagePct: 0.2 }).net).toBeCloseTo(4.4);
  });

  it("delay captures a linear fraction of the move", () => {
    const { net, delayFactor } = netPositionReturn(10, { ...base, delayMinutes: 5040 });
    expect(delayFactor).toBeCloseTo(0.5);
    expect(net).toBeCloseTo(5);
  });

  it("shows a currency figure only from a user-typed balance", () => {
    expect(simulate([pos(1, 10)], base).endingBalance).toBeNull();
    expect(simulate([pos(1, 10)], { ...base, startingBalance: 1000 }).endingBalance).toBeCloseTo(1010);
  });

  it("returns no win rate when nothing was copied", () => {
    const r = simulate([], base);
    expect(r.winRateAfterCostsPct).toBeNull();
    expect(r.best).toBeNull();
  });

  it("rejects invalid assumptions", () => {
    expect(validateAssumptions({ ...base, allocationPct: 0 })).toHaveLength(1);
    expect(validateAssumptions({ ...base, delayMinutes: 999999 })).toHaveLength(1);
  });
});

describe("thesis strength", () => {
  it("is a labelled computation with stated parts summing to the value", () => {
    const s = thesisStrength([{ score: 80, band: "Pass" }, { score: 30, band: "Fail" }], 6, "active", 50);
    const sum = s.parts.reduce((a, p) => a + p.points, 0);
    expect(Math.abs(sum - s.value)).toBeLessThan(0.3);
    expect(s.passingBackers).toBe(1);
  });
  it("an invalidated thesis gets no status points", () => {
    const s = thesisStrength([], 0, "invalidated", 0);
    expect(s.parts.find((p) => p.label === "Status")!.points).toBe(0);
  });
});
