import type { NextRequest } from "next/server";
import { getPositionMap } from "@/lib/data/service";
import { fail, ok, parseWindow } from "@/lib/data/route-helpers";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const window = parseWindow(req.nextUrl.searchParams.get("window"));
  try {
    const r = await getPositionMap(window);
    return ok(r.data, r.freshness);
  } catch (e) {
    return fail(e, window);
  }
}
