import { protectedAccount } from "@/lib/session";
import { Unavailable, Workspace } from "@/components/Workspace";

export const metadata = { title: "My profile · EventLens" };

export default async function Page() {
  const account = await protectedAccount();
  if (account === "unavailable") return <Unavailable />;
  return <Workspace initial={account} profile />;
}
