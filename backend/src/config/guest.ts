import { z } from "zod";

export const notice = { version: "demo-1", purpose: "simulated-photo-discovery" } as const;

export function guestConfig(env: NodeJS.ProcessEnv = process.env) {
  const parsed = z.object({
    GUEST_DEMO_ENABLED: z.enum(["true", "false"]).default("false"),
    GUEST_SESSION_MINUTES: z.coerce.number().int().min(1).max(1440).default(60),
  }).safeParse(env);
  if (!parsed.success) throw Error("Invalid guest settings.");
  return {
    enabled: ["development", "test"].includes(env.NODE_ENV ?? "") && parsed.data.GUEST_DEMO_ENABLED === "true",
    minutes: parsed.data.GUEST_SESSION_MINUTES,
  };
}
