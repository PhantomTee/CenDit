import { NextResponse, type NextRequest } from "next/server";
import { getThesis } from "@/lib/data/service";
import { fail, ok, parseWindow } from "@/lib/data/route-helpers";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const window = parseWindow(req.nextUrl.searchParams.get("window"));
  const thesisId = Number(id);
  if (!Number.isInteger(thesisId) || thesisId <= 0) {
    return NextResponse.json({ ok: false, error: { kind: "validation", code: "BAD_ID", message: "Thesis id must be a positive integer." } }, { status: 400 });
  }
  try {
    const r = await getThesis(thesisId, window);
    return ok(r.data, r.freshness);
  } catch (e) {
    return fail(e, window);
  }
}
