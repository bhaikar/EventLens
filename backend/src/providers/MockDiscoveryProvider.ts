import { randomUUID } from "node:crypto";
import type { Discovery } from "../models/GuestSession.ts";
import { caption, renderFixture, type Fixture } from "./fixtures.ts";

const assigned: Record<Discovery["persona"], readonly Fixture[]> = {
  Mira: ["dawn", "ember", "mint", "violet", "azure", "ochre"],
  Leo: ["mint", "azure", "dawn"],
  Noor: [],
};

export interface PhotoDiscoveryProvider {
  start(persona: Discovery["persona"]): Promise<{ key: string; fixture: string; status: "Available" }[]>;
  status(request: Discovery): string;
  matches(request: Discovery): { id: string; title: string }[];
  image(request: Discovery, id: string, preview: boolean): Promise<Buffer | null>;
  cancel(key: string): Promise<void>;
  removeResults(key: string): Promise<void>;
}

export class MockDiscoveryProvider implements PhotoDiscoveryProvider {
  async start(persona: Discovery["persona"]) {
    return assigned[persona].map(fixture => ({ key: randomUUID(), fixture, status: "Available" as const }));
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
