import type { Metadata } from "next";
import { PositionMap } from "@/components/PositionMap";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Position map - Centaur Audit",
  description: "A bubble map of what the top Centaur traders hold open right now: who clusters together, and where the traders who pass the audit disagree with the rest.",
};

export default function MapPage() {
  return (
    <>
      <h1>Position map</h1>
      <p className="muted">
        Each bubble is a trader on the leaderboard, sized by the positions they hold open now. Traders with the same assets on the same side join into
        coloured clusters. Pick one asset to split its holders into long and short, and see where the traders who pass the audit disagree with the rest.
      </p>
      <PositionMap />
    </>
  );
}
