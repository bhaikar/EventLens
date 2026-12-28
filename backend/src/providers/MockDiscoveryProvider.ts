import type { Discovery } from "../models/GuestSession.ts";
import { caption, renderFixture, type Fixture } from "./fixtures.ts";

import { assigned, expected, providerName, simulation, type Simulation } from "./simulation.ts";
import { createAiClient } from "../services/ai.service.ts";

export interface PhotoDiscoveryProvider {
  readonly name: "local_mock" | "fastapi_mock" | "invalid";
  available(): Promise<boolean>;
  start(input: Simulation): Promise<readonly string[]>;
  status(request: Discovery): string;
  matches(request: Discovery): { id: string; title: string }[];
  image(request: Discovery, id: string, preview: boolean): Promise<Buffer | null>;
  cancel(key: string): Promise<void>;
  removeResults(key: string): Promise<void>;
}

export class LocalMockDiscoveryProvider implements PhotoDiscoveryProvider {
  readonly name: PhotoDiscoveryProvider["name"] = "local_mock";
  async available() { return true; }
  async start(input: Simulation): Promise<readonly string[]> {
    return expected(simulation.parse(input));
  }
  status(request: Discovery) { return request.status; }
  private permitted(request: Discovery) {
    return request.matches.flatMap(item => {
      const fixture = assigned[request.persona]?.find(name => name === item.fixture);
      return fixture && item.status === "Available" ? [{ id: item.key, fixture }] : [];
    });
  }
  matches(request: Discovery) {
    return this.permitted(request).map(item => ({ id: item.id, title: caption(item.fixture) }));
  }
  async image(request: Discovery, id: string, preview: boolean) {
    const item = this.permitted(request).find(m => m.id === id);
    return item ? renderFixture(item.fixture, preview) : null;
  }
  // No external storage or remote work. The session write removes the only results.
  async cancel(_key: string) {}
  async removeResults(_key: string) {}
}

export class FastApiMockDiscoveryProvider extends LocalMockDiscoveryProvider {
  override readonly name = "fastapi_mock";
  private readonly client: ReturnType<typeof createAiClient>;

  constructor(env: NodeJS.ProcessEnv) {
    super();
    this.client = createAiClient(env);
  }

  override async available() { return (await this.client.ready()).ok; }
  override async start(input: Simulation) {
    const result = await this.client.simulate(input);
    if (!result.ok) throw new ProviderFailure(result.error);
    return result.data.matchedFixtureIds;
  }
}

export class ProviderFailure extends Error {}

class InvalidProvider extends LocalMockDiscoveryProvider {
  override readonly name = "invalid";
  override async available() { return false; }
  override async start(): Promise<never> { throw new ProviderFailure("configuration"); }
}

export function selectProvider(env: NodeJS.ProcessEnv = process.env): PhotoDiscoveryProvider {
  switch (providerName(env)) {
    case "local_mock": return new LocalMockDiscoveryProvider();
    case "fastapi_mock": return new FastApiMockDiscoveryProvider(env);
    default: return new InvalidProvider();
  }
}

// The portal only needs local, allowlisted rendering for either provider.
export { LocalMockDiscoveryProvider as MockDiscoveryProvider };
