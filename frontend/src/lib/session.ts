import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { accountRequest, AccountError } from "./auth";

// Cookies are shared across ports on 127.0.0.1. Forward only this signed session ID.
export async function currentAccount() {
  const value = (await cookies()).get("eventlens.sid")?.value;
  if (!value) return null;
  try {
    const user = await accountRequest("me", undefined, "eventlens.sid=" + encodeURIComponent(value));
    if ("id" in user && user.role === "organiser") return user;
  } catch (error) {
    if (error instanceof AccountError && error.status === 401) return null;
  }
  return "unavailable";
}

export async function protectedAccount() {
  const account = await currentAccount();
  if (!account) redirect("/login");
  return account;
}

export async function redirectMember() {
  const account = await currentAccount();
  if (account && account !== "unavailable") redirect("/dashboard");
  return account === "unavailable";
}
