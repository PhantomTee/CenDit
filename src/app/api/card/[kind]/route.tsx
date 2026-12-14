import type { NextRequest } from "next/server";
import { portfolioCard, recapCard, wrappedCard } from "@/lib/pegasus/cards";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function GET(req: NextRequest, ctx: { params: Promise<{ kind: string }> }) {
  const { kind } = await ctx.params;
  const q = req.nextUrl.searchParams;
  if (kind === "wrapped") return wrappedCard(q.get("id") ?? "");
  if (kind === "portfolio") return portfolioCard(q.get("h") ?? "");
  if (kind === "recap") return recapCard();
  return new Response("Unknown card", { status: 404 });
}
