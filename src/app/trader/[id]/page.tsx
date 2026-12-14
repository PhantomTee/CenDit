import type { Metadata } from "next";
import { ReceiptView } from "@/components/ReceiptView";
import { dataMode } from "@/lib/centaur/client";
import { getAuditCard } from "@/lib/data/service";

type Params = { params: Promise<{ id: string }> };

/** Link-preview text for a shared receipt. The preview image comes from opengraph-image.tsx in this folder. */
export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const traderId = Number(id);
  const fallback: Metadata = { title: "Trader receipt - Centaur Audit" };
  if (!Number.isInteger(traderId) || traderId <= 0) return fallback;
  try {
    const { data } = await getAuditCard(traderId, "30D");
    const title = `${data.name}: ${data.band.toUpperCase()} ${data.score.toFixed(1)}/100 on Centaur Audit`;
    const ranks = data.headlineRank !== null && data.auditedRank !== null ? ` #${data.headlineRank} by return on Centaur, #${data.auditedRank} by trust on Centaur Audit.` : "";
    const description = `${dataMode() === "sample" ? "Sample data, not live. " : ""}${data.plain}${ranks} Built on Centaur data. Not financial advice.`;
    return {
      title,
      description,
      alternates: { canonical: `/trader/${traderId}` },
      openGraph: { title, description, url: `/trader/${traderId}`, siteName: "Centaur Audit", type: "website" },
      twitter: { card: "summary_large_image", title, description },
    };
  } catch {
    return fallback;
  }
}

export default async function TraderPage({ params, searchParams }: Params & { searchParams: Promise<{ window?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const w = sp.window === "1D" || sp.window === "7D" || sp.window === "30D" ? sp.window : "30D";
  return <ReceiptView id={id} initialWindow={w} />;
}
