import { ReceiptView } from "@/components/ReceiptView";

export default async function TraderPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ window?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const w = sp.window === "1D" || sp.window === "7D" || sp.window === "30D" ? sp.window : "30D";
  return <ReceiptView id={id} initialWindow={w} />;
}
