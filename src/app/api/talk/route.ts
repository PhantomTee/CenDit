import { getTalk } from "@/lib/pegasus/service";
import { fail, ok } from "@/lib/data/route-helpers";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET() {
  try {
    const r = await getTalk();
    return ok(r.data, r.freshness);
  } catch (e) {
    return fail(e);
  }
}
