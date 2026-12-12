import { afterEach, describe, expect, it, vi } from "vitest";
import { safeUrl, sanitizeMessageText } from "@/lib/sanitize";
import { cached, clearCache } from "@/lib/cache";
import { classify, CentaurError } from "@/lib/centaur/errors";

describe("message sanitising", () => {
  it("removes script tags, event handlers and markup, keeping plain text", () => {
    const out = sanitizeMessageText('Long $BTC <b>now</b><br>Not advice <script>alert("xss")</script><img src=x onerror=alert(1)><a href="javascript:alert(1)">click</a>');
    expect(out).not.toMatch(/<|>/);
    expect(out).not.toMatch(/script|onerror|alert|javascript/i);
    expect(out).toContain("Long $BTC now");
    expect(out).toContain("\nNot advice");
    expect(out).toContain("click");
  });

  it("keeps null as null, never an empty claim", () => {
    expect(sanitizeMessageText(null)).toBeNull();
  });

  it("only passes http and https links", () => {
    expect(safeUrl("javascript:alert(1)")).toBeNull();
    expect(safeUrl("data:text/html,hi")).toBeNull();
    expect(safeUrl("https://x.com/a/status/1")).toBe("https://x.com/a/status/1");
  });
});

describe("cache", () => {
  afterEach(() => {
    clearCache();
    vi.useRealTimers();
  });

  it("serves fresh values without calling upstream again", async () => {
    const loader = vi.fn().mockResolvedValue(1);
    await cached("k", 1000, loader);
    const r = await cached("k", 1000, loader);
    expect(loader).toHaveBeenCalledTimes(1);
    expect(r.stale).toBe(false);
  });

  it("serves the last good value marked stale when upstream fails, for example on 429", async () => {
    vi.useFakeTimers();
    await cached("k2", 1000, async () => "good");
    vi.advanceTimersByTime(2000);
    const r = await cached("k2", 1000, async () => {
      throw new CentaurError({ kind: "rate_limited", status: 429, code: "RATE_LIMITED", message: "limit" });
    });
    expect(r.value).toBe("good");
    expect(r.stale).toBe(true);
    expect(r.staleReason).toMatch(/limit/);
  });

  it("throws when there is nothing cached to fall back to", async () => {
    await expect(
      cached("k3", 1000, async () => {
        throw new Error("down");
      }),
    ).rejects.toThrow("down");
  });

  it("shares one upstream call between concurrent loads", async () => {
    const loader = vi.fn().mockImplementation(() => new Promise((r) => setTimeout(() => r(5), 10)));
    const [a, b] = await Promise.all([cached("k4", 1000, loader), cached("k4", 1000, loader)]);
    expect(a.value).toBe(5);
    expect(b.value).toBe(5);
    expect(loader).toHaveBeenCalledTimes(1);
  });
});

describe("error classification", () => {
  it("maps documented statuses to typed kinds", () => {
    expect(classify(401, "UNAUTHORIZED")).toBe("unauthorized");
    expect(classify(403, "FORBIDDEN")).toBe("forbidden");
    expect(classify(422, "AMBIGUOUS_IDENTIFIER")).toBe("ambiguous_identifier");
    expect(classify(429, "RATE_LIMITED")).toBe("rate_limited");
    expect(classify(503, "SIGNAL_PRICES_UNAVAILABLE")).toBe("signal_prices_unavailable");
    expect(classify(504, "SIGNAL_TIMEOUT")).toBe("signal_timeout");
  });

  it("explains ambiguous identifiers with their candidates", () => {
    const e = new CentaurError({
      kind: "ambiguous_identifier",
      status: 422,
      code: "AMBIGUOUS_IDENTIFIER",
      message: "x",
      candidates: [
        { id: 6, name: "Chainlink", slug: "crypto-link" },
        { id: 99, name: "Link Holdings", slug: null },
      ],
    });
    expect(e.publicMessage()).toContain("Chainlink (id 6)");
    expect(e.publicMessage()).toContain("Link Holdings (id 99)");
  });
});
