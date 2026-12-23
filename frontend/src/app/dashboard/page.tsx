import { protectedAccount } from "@/lib/session";
import { Unavailable, Workspace } from "@/components/Workspace";

export const metadata = { title: "Dashboard · EventLens" };

export default async function Page() {
  const account = await protectedAccount();
  if (account === "unavailable") return <Unavailable />;
  return <Workspace initial={account} />;
}
