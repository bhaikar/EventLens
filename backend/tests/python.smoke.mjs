import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { selectProvider } from "../src/providers/MockDiscoveryProvider.ts";
import { requestFor } from "../src/providers/simulation.ts";

const local = selectProvider({});
const remote = selectProvider({ ...process.env, AI_PROVIDER: "fastapi_mock" });
if (process.argv.includes("--offline")) {
  await assert.rejects(remote.start(requestFor("Leo", randomUUID())), /unavailable/);
  console.log("Python offline, no fallback");
} else {
  assert.equal(await remote.available(), true);
  for (const profile of ["Mira", "Leo", "Noor"]) {
    const input = requestFor(profile, randomUUID());
    assert.deepEqual(await remote.start(input), await local.start(input));
  }
  console.log("Live FastAPI and local fixtures agree");
}
