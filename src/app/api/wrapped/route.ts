import { getWrappedPicks } from "@/lib/pegasus/service";
import { fail, ok } from "@/lib/data/route-helpers";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const r = await getWrappedPicks();
    return ok(r.data, r.freshness);
  } catch (e) {
    return fail(e);
  }
}
