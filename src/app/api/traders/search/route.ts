import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { searchTraders } from "@/lib/data/service";
import { fail, ok } from "@/lib/data/route-helpers";
import { normaliseSearch, SEARCH_MIN_LENGTH } from "@/lib/search";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const q = normaliseSearch(req.nextUrl.searchParams.get("q"));
  if (!q) {
    return NextResponse.json(
      { ok: false, error: { kind: "validation", code: "BAD_INPUT", message: `Type at least ${SEARCH_MIN_LENGTH} characters of a trader name or handle.` } },
      { status: 400 },
    );
  }
  try {
    const r = await searchTraders(q);
    return ok(r.data, r.freshness);
  } catch (e) {
    return fail(e);
  }
}
