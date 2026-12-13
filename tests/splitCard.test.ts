import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MapAsset } from "@/lib/data/types";
import { assetSlug, findAsset, lean, splitHeadline } from "@/lib/positionMap";

vi.mock("server-only", () => ({}));

const A = (o: Partial<MapAsset>): MapAsset => ({
  id: 1,
  symbol: "SOL",
  name: "Solana",
  holders: 0,
  longTraders: 0,
  shortTraders: 0,
  passLong: 0,
  passShort: 0,
  restLong: 0,
  restShort: 0,
  meanOpenReturnPct: null,
  split: false,
  ...o,
});

describe("asset split headline", () => {
  it("reads which way each group leans", () => {
    expect(lean(3, 1)).toBe("long");
    expect(lean(0, 2)).toBe("short");
    expect(lean(2, 2)).toBe("split evenly");
    expect(lean(0, 0)).toBeNull();
  });

  it("says when Pass traders and the rest are on opposite sides", () => {
    expect(splitHeadline(A({ passShort: 2, restLong: 3, restShort: 1, split: true }))).toBe("On SOL, traders who pass the audit are short. The rest are long.");
  });

  it("says when both groups agree", () => {
    expect(splitHeadline(A({ passLong: 2, restLong: 5, restShort: 1 }))).toBe("On SOL, traders who pass the audit and the rest are both long.");
  });

  it("never claims a side for a group that has none", () => {
    expect(splitHeadline(A({ restShort: 2 }))).toBe("No trader who passes the audit is long or short SOL. The rest are short.");
    expect(splitHeadline(A({ passLong: 1 }))).toBe("Only traders who pass the audit are long or short SOL, and they are long.");
    expect(splitHeadline(A({}))).toBe("The top traders on SOL hold it both long and short.");
    expect(splitHeadline(A({ passLong: 1, passShort: 1, restShort: 3 }))).toBe("On SOL, traders who pass the audit are split evenly. The rest are short.");
  });
});

describe("asset share links", () => {
  const assets = [A({ id: 5, symbol: "SOL" }), A({ id: 9, symbol: "#9" }), A({ id: 12, symbol: "BTC" })];

  it("uses the symbol when it is URL-safe, otherwise the asset id", () => {
    expect(assetSlug(assets[0])).toBe("SOL");
    expect(assetSlug(assets[1])).toBe("9");
  });

  it("finds an asset by symbol in any case, then by id", () => {
    expect(findAsset(assets, "sol")?.id).toBe(5);
    expect(findAsset(assets, "12")?.id).toBe(12);
    expect(findAsset(assets, "9")?.id).toBe(9);
    expect(findAsset(assets, "%23")).toBeUndefined();
    expect(findAsset(assets, "DOGE")).toBeUndefined();
    expect(findAsset(assets, "%")).toBeUndefined();
  });
});

describe("split card in sample mode", () => {
  beforeEach(() => {
    vi.resetModules();
    delete process.env.CENTAUR_API_KEY;
  });

  it("every asset on the map round-trips through its share link, and SOL shows the Pass split", async () => {
    const { getPositionMap } = await import("@/lib/data/service");
    const { data } = await getPositionMap("30D");
    for (const a of data.assets) expect(findAsset(data.assets, assetSlug(a))?.id).toBe(a.id);
    const sol = findAsset(data.assets, "SOL");
    expect(sol?.split).toBe(true);
    expect(splitHeadline(sol!)).toBe("On SOL, traders who pass the audit are short. The rest are long.");
  });
});
