import { NextResponse } from "next/server";
import { dataMode, healthCheck, rateLimitBlockedUntil } from "@/lib/centaur/client";

export const dynamic = "force-dynamic";

export async function GET() {
  const upstream = await healthCheck();
  const blocked = rateLimitBlockedUntil();
  return NextResponse.json({
    ok: true,
    mode: dataMode(),
    keyConfigured: dataMode() === "live",
    upstream: { ok: upstream.ok, status: upstream.status },
    rateLimitedUntil: blocked ? new Date(blocked).toISOString() : null,
    time: new Date().toISOString(),
  });
}
