import { TraderSearch } from "@/components/TraderSearch";

export const metadata = { title: "Search traders - Centaur Audit" };

export default function SearchPage() {
  return (
    <>
      <h1>Audit any trader</h1>
      <p className="muted">
        The leaderboard shows Centaur&apos;s top 50 for a window. Search reaches every trader in the Centaur trader directory: type a name or an X or
        Telegram handle, open the receipt, and share its Audit Card.
      </p>
      <TraderSearch autoFocus />
      <p className="small muted">
        Search uses Centaur&apos;s trader directory. A trader with too few scored positions still gets a receipt, and the receipt says so.
      </p>
    </>
  );
}
