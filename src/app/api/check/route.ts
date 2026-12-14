import { NextResponse, type NextRequest } from "next/server";
import { BadInput, checkPost } from "@/lib/pegasus/service";
import { fail, ok } from "@/lib/data/route-helpers";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function GET(req: NextRequest) {
  try {
    const r = await checkPost(req.nextUrl.searchParams.get("url") ?? "");
    return ok(r.data, r.freshness);
  } catch (e) {
    if (e instanceof BadInput) {
      return NextResponse.json({ ok: false, error: { kind: "bad_input", code: "BAD_INPUT", message: e.message } }, { status: 200, headers: { "cache-control": "no-store" } });
    }
    return fail(e);
  }
}
