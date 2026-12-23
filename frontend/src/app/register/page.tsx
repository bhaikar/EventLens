import { AuthForm } from "@/components/AuthForm";
import { redirectMember } from "@/lib/session";

export const metadata = { title: "Create account · EventLens" };

export default async function Register() {
  const unavailable = await redirectMember();
  return <AuthForm registering notice={unavailable ? "Session check unavailable. Please try again shortly." : ""} />;
}
