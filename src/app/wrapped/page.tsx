"use client";
import { TraderSearch } from "@/components/TraderSearch";
import { Empty, ErrorState, FreshnessLabel, Loading, useApi } from "@/components/ui";
import { PageHead, TraderChip, type TraderLite } from "@/components/pegasus";

export default function WrappedPicker() {
  const r = useApi<(TraderLite & { calls: number })[]>("/api/wrapped");
  const year = new Date().getUTCFullYear();
  return (
    <>
      <PageHead title={`Trader Wrapped ${year}`} lede="A trader's year in calls: best and worst trade, favourite asset, longest streak, longest hold and the habit that defines them. Pick a trader or search for one." />
      <TraderSearch />
      <h2>Most active this year</h2>
      {r.state === "loading" && <Loading what="this year's most active traders" />}
      {r.state === "error" && <ErrorState message={r.message} code={r.code} />}
      {r.state === "ok" &&
        (r.data.length === 0 ? (
          <Empty message="Centaur has no ranked traders for this year yet." />
        ) : (
          <>
            <div className="grid grid-3" style={{ gap: ".6rem" }}>
              {r.data.map((t) => (
                <div key={t.id} className="tile">
                  <TraderChip t={t} />
                </div>
              ))}
            </div>
            <div style={{ marginTop: "1rem" }}>
              <FreshnessLabel f={r.freshness} note="Ordered by Centaur's activity ranking since 1 January. Each Wrapped counts the positions Centaur lists for that trader this year." />
            </div>
          </>
        ))}
    </>
  );
}
