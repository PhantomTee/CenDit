import { CARD_SIZE, renderSplitCard, SPLIT_ALT } from "@/lib/card";

export const alt = SPLIT_ALT;
export const size = CARD_SIZE;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ asset: string }> }) {
  const { asset } = await params;
  return renderSplitCard(asset);
}
