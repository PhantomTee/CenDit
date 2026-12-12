import { NextResponse, type NextRequest } from "next/server";
import { resolveAsset } from "@/lib/data/service";
import { fail, ok } from "@/lib/data/route-helpers";
import { dataMode } from "@/lib/centaur/client";

export const dynamic = "force-dynamic";

/** Resolve an asset reference (ticker, slug, alias). 422 AMBIGUOUS_IDENTIFIER returns candidates. */
export async function GET(req: NextRequest) {
  const ref = (req.nextUrl.searchParams.get("ref") ?? "").trim().slice(0, 64);
  if (!ref) return NextResponse.json({ ok: false, error: { kind: "validation", code: "BAD_INPUT", message: "ref is required." } }, { status: 400 });
  try {
    const assets = await resolveAsset(ref);
    return ok(assets, { source: dataMode(), fetchedAt: new Date().toISOString(), stale: false, staleReason: null, window: null, sampleStart: null });
  } catch (e) {
    return fail(e);
  }
}
