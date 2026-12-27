import { z } from "zod";

const settings = z.object({
  AI_SERVICE_URL: z.enum(["http://127.0.0.1:8000", "http://ai-service:8000"])
    .default("http://127.0.0.1:8000"),
  AI_SERVICE_AUTH_TOKEN: z.union([z.literal(""), z.string().regex(/^[a-fA-F0-9]{64}$/)]).optional(),
  AI_PROVIDER: z.literal("mock").default("mock"),
  AI_REQUEST_TIMEOUT_MS: z.coerce.number().int().min(100).max(10000).default(2000),
  AI_INFERENCE_ENABLED: z.literal("false").default("false"),
});

const discovery = z.strictObject({
  requestId: z.enum(["demo-request-1", "demo-request-2"]),
  eventId: z.literal("demo-event-1"),
  fixtureId: z.enum(["demo-fixture-1", "demo-fixture-2"]),
});
const validated = discovery.extend({ provider: z.literal("mock"), status: z.literal("validated") });
const healthy = z.strictObject({ status: z.literal("ok") });
export type DiscoveryRequest = z.infer<typeof discovery>;
export type DiscoveryResponse = z.infer<typeof validated>;

type Failure = "configuration" | "timeout" | "unavailable" | "unauthorized" | "invalid_request" | "invalid_response";
export type ServiceResult<T> = { ok: true; data: T } | { ok: false; error: Failure };

// Explicit construction keeps service configuration out of Part 7 startup.
export function createAiClient(env: NodeJS.ProcessEnv = process.env) {
  const config = settings.safeParse(env).data;
  async function send<T>(schema: z.ZodType<T>, input?: DiscoveryRequest): Promise<ServiceResult<T>> {
    if (!config || (input && !config.AI_SERVICE_AUTH_TOKEN)) {
      return { ok: false, error: "configuration" };
    }
    const signal = AbortSignal.timeout(config.AI_REQUEST_TIMEOUT_MS);
    const path = input ? "/api/v1/discovery/validate" : "/health";
    try {
      const response = await fetch(config.AI_SERVICE_URL + path, {
        signal, redirect: "error",
        ...(input && {
          method: "POST",
          headers: {
            authorization: `Bearer ${config.AI_SERVICE_AUTH_TOKEN}`,
            "content-type": "application/json",
          },
          body: JSON.stringify(input),
        }),
      });
      if (!response.ok) {
        await response.body?.cancel();
        if (response.status === 401) return { ok: false, error: "unauthorized" };
        if (response.status === 504) return { ok: false, error: "timeout" };
        return { ok: false, error: response.status >= 500 ? "unavailable" : "invalid_request" };
      }
      const result = schema.safeParse(await response.json());
      return result.success ? { ok: true, data: result.data } : { ok: false, error: "invalid_response" };
    } catch (error) {
      if (signal.aborted) return { ok: false, error: "timeout" };
      return { ok: false, error: error instanceof SyntaxError ? "invalid_response" : "unavailable" };
    }
  }

  return {
    health: () => send(healthy),
    validate(input: DiscoveryRequest): Promise<ServiceResult<DiscoveryResponse>> {
      const parsed = discovery.safeParse(input);
      if (!parsed.success) return Promise.resolve({ ok: false, error: "invalid_request" });
      return send(validated, parsed.data);
    },
  };
}
