import { ThesisView } from "@/components/ThesisView";

export default async function ThesisPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ window?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const w = sp.window === "1D" || sp.window === "7D" || sp.window === "30D" ? sp.window : "30D";
  return <ThesisView id={id} initialWindow={w} />;
}
