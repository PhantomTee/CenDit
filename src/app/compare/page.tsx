import { CompareView } from "@/components/CompareView";

export default async function ComparePage({ searchParams }: { searchParams: Promise<{ ids?: string; window?: string }> }) {
  const sp = await searchParams;
  const ids = (sp.ids ?? "")
    .split(",")
    .map((x) => x.trim())
    .filter((x) => /^\d+$/.test(x))
    .slice(0, 3);
  const w = sp.window === "1D" || sp.window === "7D" || sp.window === "30D" ? sp.window : "30D";
  return <CompareView initialIds={ids} initialWindow={w} />;
}
