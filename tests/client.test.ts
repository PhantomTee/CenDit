import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const KEY = "test-key-never-real-0123456789";

describe("Centaur client", () => {
  beforeEach(() => {
    vi.resetModules();
    (globalThis as { __centaurBackoff?: unknown }).__centaurBackoff = undefined;
    process.env.CENTAUR_API_KEY = KEY;
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.CENTAUR_API_KEY;
  });

  it("sends x-api-key and never logs the key on errors", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ success: false, error: { code: "FORBIDDEN", message: "no scope" }, requestId: "r1" }), { status: 403 }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { centaur } = await import("@/lib/centaur/client");
    await expect(centaur().get("/traders/stats", { traderIds: [1] })).rejects.toMatchObject({ kind: "forbidden", code: "FORBIDDEN", requestId: "r1" });
    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect((init.headers as Record<string, string>)["x-api-key"]).toBe(KEY);
    expect(String(fetchMock.mock.calls[0][0])).toMatch(/^https:\/\/api\.centaur\.io\/v2\/traders\/stats\?traderIds=1$/);
    for (const call of warn.mock.calls) expect(call.join(" ")).not.toContain(KEY);
    warn.mockRestore();
  });

  it("backs off after 429 and does not retry in a loop", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ success: false, error: { code: "RATE_LIMITED", message: "limit" } }), { status: 429, headers: { "retry-after": "120" } }),
    );
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { centaur, rateLimitBlockedUntil } = await import("@/lib/centaur/client");
    await expect(centaur().get("/theses")).rejects.toMatchObject({ kind: "rate_limited" });
    await expect(centaur().get("/theses")).rejects.toMatchObject({ kind: "rate_limited" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(rateLimitBlockedUntil()).not.toBeNull();
  });

  it("returns typed 422 AMBIGUOUS_IDENTIFIER with candidates", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            success: false,
            error: { code: "AMBIGUOUS_IDENTIFIER", message: "ambiguous", details: { entity: "asset", ref: "LINK", candidates: [{ id: 6, name: "Chainlink", slug: "crypto-link" }] } },
          }),
          { status: 422 },
        ),
      ),
    );
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { centaur } = await import("@/lib/centaur/client");
    await expect(centaur().get("/assets", { assetRefs: "LINK" })).rejects.toMatchObject({ kind: "ambiguous_identifier", candidates: [{ id: 6 }] });
  });

  it("maps 503 and 504 signal failures", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(new Response(JSON.stringify({ success: false, error: { code: "SIGNAL_PRICES_UNAVAILABLE", message: "x" } }), { status: 503 }))
        .mockResolvedValueOnce(new Response(JSON.stringify({ success: false, error: { code: "SIGNAL_TIMEOUT", message: "x" } }), { status: 504 })),
    );
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { centaur } = await import("@/lib/centaur/client");
    await expect(centaur().get("/signals/crowd-fade")).rejects.toMatchObject({ kind: "signal_prices_unavailable" });
    await expect(centaur().get("/signals/smart-money")).rejects.toMatchObject({ kind: "signal_timeout" });
  });

  it("uses the labelled sample transport when no key is set", async () => {
    delete process.env.CENTAUR_API_KEY;
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const { centaur, dataMode } = await import("@/lib/centaur/client");
    expect(dataMode()).toBe("sample");
    const res = await centaur().get<{ theses: unknown[] }>("/theses", { limit: 50 });
    expect(res.data.theses.length).toBeGreaterThanOrEqual(8);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
