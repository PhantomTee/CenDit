import { getSignals } from "@/lib/data/service";
import { fail, ok } from "@/lib/data/route-helpers";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const r = await getSignals();
    return ok(r.data, r.freshness);
  } catch (e) {
    return fail(e);
  }
}
