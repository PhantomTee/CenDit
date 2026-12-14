import type { Metadata } from "next";
import { WrappedView } from "./WrappedView";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  return {
    title: "Trader Wrapped - Pegasus",
    description: "A trader's year in calls, from Centaur's tracked positions.",
    openGraph: { images: [`/api/card/wrapped?id=${encodeURIComponent(id)}`] },
    twitter: { card: "summary_large_image", images: [`/api/card/wrapped?id=${encodeURIComponent(id)}`] },
  };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <WrappedView id={id} />;
}
