import { AuthForm } from "@/components/AuthForm";
import { redirectMember } from "@/lib/session";

export const metadata = { title: "Sign in · EventLens" };

export default async function Login({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const unavailable = await redirectMember();
  const query = await searchParams;
  const notice = unavailable ? "Session check unavailable. Please try again shortly."
    : query.registered ? "Account created. Sign in to continue."
    : query.signedOut ? "You’ve signed out."
    : query.expired ? "Your session ended. Please sign in again." : "";
  return <AuthForm notice={notice} />;
}
