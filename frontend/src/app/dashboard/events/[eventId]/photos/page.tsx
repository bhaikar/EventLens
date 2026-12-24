import { protectedAccount } from "@/lib/session";
import { Unavailable, Workspace } from "@/components/Workspace";
import "./photos.css";

export const metadata = { title: "Private photos · EventLens", robots: { index: false } };

export default async function Page({ params }: { params: Promise<{ eventId: string }> }) {
  const account = await protectedAccount();
  if (account === "unavailable") return <Unavailable />;
  return <Workspace initial={account} eventId={(await params).eventId} photos />;
}
