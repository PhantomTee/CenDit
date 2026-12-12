import { NextResponse, type NextRequest } from "next/server";
import { dataMode } from "@/lib/centaur/client";
import { sendThesisFeedback } from "@/lib/data/service";
import { fail, feedbackEnabled } from "@/lib/data/route-helpers";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ enabled: feedbackEnabled(), mode: dataMode() });
}

export async function POST(req: NextRequest) {
  if (!feedbackEnabled()) {
    return NextResponse.json({ ok: false, error: { kind: "forbidden", code: "FEEDBACK_DISABLED", message: "Thesis feedback is disabled in sample mode or by configuration." } }, { status: 403 });
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: { kind: "validation", code: "BAD_JSON", message: "Invalid JSON." } }, { status: 400 });
  }
  const b = body as { thesisId?: unknown; rating?: unknown };
  const thesisId = Number(b.thesisId);
  if (!Number.isInteger(thesisId) || thesisId <= 0 || (b.rating !== "up" && b.rating !== "down")) {
    return NextResponse.json({ ok: false, error: { kind: "validation", code: "BAD_INPUT", message: "thesisId and rating (up or down) are required." } }, { status: 400 });
  }
  try {
    const recorded = await sendThesisFeedback(thesisId, b.rating);
    return NextResponse.json({ ok: true, recorded });
  } catch (e) {
    return fail(e);
  }
}
