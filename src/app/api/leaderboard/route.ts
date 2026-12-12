import type { NextRequest } from "next/server";
import { getLeaderboard } from "@/lib/data/service";
import { fail, ok, parseWindow } from "@/lib/data/route-helpers";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const window = parseWindow(req.nextUrl.searchParams.get("window"));
  const p = req.nextUrl.searchParams.get("platform");
  const platform = p === "X" || p === "TELEGRAM" ? p : null;
  try {
    const r = await getLeaderboard(window, platform);
    return ok(r.data, r.freshness);
  } catch (e) {
    return fail(e, window);
  }
}
