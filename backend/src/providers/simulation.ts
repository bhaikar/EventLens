import { z } from "zod";
import type { Discovery } from "../models/GuestSession.ts";
import type { Fixture } from "./fixtures.ts";

export const assigned: Record<Discovery["persona"], readonly Fixture[]> = {
  Mira: ["dawn", "ember", "mint", "violet", "azure", "ochre"],
  Leo: ["mint", "azure", "dawn"],
  Noor: [],
};

export const simulation = z.strictObject({
  requestId: z.string().regex(/^demo-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/),
  eventId: z.literal("demo-event-1"),
  fixtureId: z.enum(["demo-mira", "demo-leo", "demo-noor"]),
  schemaVersion: z.literal("1"),
});
export type Simulation = z.infer<typeof simulation>;

export function requestFor(persona: Discovery["persona"], key: string): Simulation {
  return simulation.parse({ requestId: "demo-" + key, eventId: "demo-event-1",
    fixtureId: "demo-" + persona.toLowerCase(), schemaVersion: "1" });
}

export function expected(input: Simulation) {
  const profiles = { "demo-mira": "Mira", "demo-leo": "Leo", "demo-noor": "Noor" } as const;
  return assigned[profiles[input.fixtureId]];
}

export function authorised(input: Simulation, ids: readonly string[]): ids is readonly Fixture[] {
  const scenes = expected(input);
  return ids.length === scenes.length && scenes.every((name, i) => name === ids[i]);
}

export function providerName(env: NodeJS.ProcessEnv = process.env) {
  if ((env.AI_INFERENCE_ENABLED ?? "false") !== "false") return "invalid";
  const name = env.AI_PROVIDER ?? "local_mock";
  return name === "local_mock" || name === "fastapi_mock" ? name : "invalid";
}
