import type { Metadata } from "next";
import { PositionMap } from "@/components/PositionMap";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Position map - Centaur Audit",
  description: "Which assets the top Centaur traders hold open right now, and whether the traders who pass the audit are on the same side as the rest.",
};

export default function MapPage() {
  return (
    <>
      <h1>Position map</h1>
      <p className="muted">
        Every trader on the leaderboard and every asset they hold open now. Lines show who is long and who is short. Find the assets where the traders who
        pass the audit sit on the other side from the rest.
      </p>
      <PositionMap />
    </>
  );
}
