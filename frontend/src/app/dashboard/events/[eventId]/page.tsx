import { protectedAccount } from "@/lib/session";
import { Unavailable, Workspace } from "@/components/Workspace";

export const metadata = { title: "Manage event · EventLens" };

export default async function Page({ params }: { params: Promise<{ eventId: string }> }) {
  const account = await protectedAccount();
  if (account === "unavailable") return <Unavailable />;
  return <Workspace initial={account} eventId={(await params).eventId} />;
}
