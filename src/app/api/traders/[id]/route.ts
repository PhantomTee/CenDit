import type { NextRequest } from "next/server";
import { getReceipt } from "@/lib/data/service";
import { fail, ok, parseWindow } from "@/lib/data/route-helpers";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const window = parseWindow(req.nextUrl.searchParams.get("window"));
  const traderId = Number(id);
  if (!Number.isInteger(traderId) || traderId <= 0) {
    return NextResponse.json({ ok: false, error: { kind: "validation", code: "BAD_ID", message: "Trader id must be a positive integer." } }, { status: 400 });
  }
  try {
    const r = await getReceipt(traderId, window);
    return ok(r.data, r.freshness);
  } catch (e) {
    return fail(e, window);
  }
}
