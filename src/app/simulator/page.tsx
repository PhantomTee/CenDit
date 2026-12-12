import { SimulatorView } from "@/components/SimulatorView";

export default async function SimulatorPage({ searchParams }: { searchParams: Promise<{ trader?: string; window?: string }> }) {
  const sp = await searchParams;
  const w = sp.window === "1D" || sp.window === "7D" || sp.window === "30D" ? sp.window : "30D";
  return <SimulatorView initialTrader={sp.trader ?? ""} initialWindow={w} />;
}
