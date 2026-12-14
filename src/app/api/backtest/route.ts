import type { NextRequest } from "next/server";
import { getBacktest, type PickMetric } from "@/lib/pegasus/service";
import { fail, ok } from "@/lib/data/route-helpers";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const METRICS: PickMetric[] = ["win_rate", "avg_return", "median_return", "sharpe_ratio"];

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const metric = METRICS.includes(q.get("metric") as PickMetric) ? (q.get("metric") as PickMetric) : "win_rate";
  const top = [5, 10, 20].includes(Number(q.get("top"))) ? Number(q.get("top")) : 10;
  const horizon = q.get("horizon") === "1D" || q.get("horizon") === "30D" ? (q.get("horizon") as "1D" | "30D") : "7D";
  const side = q.get("side") === "long" || q.get("side") === "short" ? (q.get("side") as "long" | "short") : "both";
  const days = [30, 60, 90].includes(Number(q.get("days"))) ? Number(q.get("days")) : 60;
  try {
    const r = await getBacktest({ metric, top, horizon, side, days });
    return ok(r.data, r.freshness);
  } catch (e) {
    return fail(e, horizon);
  }
}
