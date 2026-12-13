import type { Metadata } from "next";
import { PositionMap } from "@/components/PositionMap";
import { dataMode } from "@/lib/centaur/client";
import { getPositionMap } from "@/lib/data/service";
import { assetSlug, findAsset, splitHeadline } from "@/lib/positionMap";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ asset: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { asset: key } = await params;
  const fallback: Metadata = { title: "Position map - Centaur Audit" };
  try {
    const { data } = await getPositionMap("30D");
    const a = findAsset(data.assets, key);
    if (!a) return fallback;
    const path = `/map/${assetSlug(a)}`;
    const title = `${a.symbol}: where the audited traders sit - Centaur Audit`;
    const description = `${dataMode() === "sample" ? "Sample data, not live. " : ""}${splitHeadline(a)} ${a.holders} of the top ${data.traders.length} traders hold it open now. Built on Centaur data. Not financial advice.`;
    return {
      title,
      description,
      alternates: { canonical: path },
      openGraph: { title, description, url: path, siteName: "Centaur Audit", type: "website" },
      twitter: { card: "summary_large_image", title, description },
    };
  } catch {
    return fallback;
  }
}

export default async function AssetMapPage({ params }: Params) {
  const { asset } = await params;
  return (
    <>
      <h1>Position map</h1>
      <p className="muted">
        Each bubble is a trader on the leaderboard, sized by the positions they hold open now. This link opens on one asset, with its holders split into
        long and short.
      </p>
      <PositionMap initialAsset={asset} />
    </>
  );
}
