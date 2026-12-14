import { getWrapped } from "@/lib/pegasus/service";
import { fail, ok } from "@/lib/data/route-helpers";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const id = Number((await ctx.params).id);
  try {
    const r = await getWrapped(id);
    return ok(r.data, r.freshness);
  } catch (e) {
    return fail(e);
  }
}
