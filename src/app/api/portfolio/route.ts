import type { NextRequest } from "next/server";
import { getPortfolio } from "@/lib/pegasus/service";
import { parseHoldings } from "@/lib/pegasus/calc";
import { fail, ok } from "@/lib/data/route-helpers";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const r = await getPortfolio(parseHoldings(req.nextUrl.searchParams.get("h") ?? ""));
    return ok(r.data, r.freshness);
  } catch (e) {
    return fail(e);
  }
}
