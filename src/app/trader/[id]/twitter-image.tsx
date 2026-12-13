import { CARD_ALT, CARD_SIZE, renderAuditCard } from "@/lib/card";

export const alt = CARD_ALT;
export const size = CARD_SIZE;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return renderAuditCard(id);
}
