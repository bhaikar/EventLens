import { readFileSync, writeFileSync } from "node:fs";
import { parseEnv } from "node:util";

const path = new URL(".env", import.meta.url);
const original = readFileSync(path, "utf8");
if (parseEnv(original).NODE_ENV !== "development") throw Error("Demo requires a local development environment.");
const line = "GUEST_DEMO_ENABLED=true";
const next = /^GUEST_DEMO_ENABLED=/m.test(original)
  ? original.replace(/^GUEST_DEMO_ENABLED=.*$/m, line) : original.trimEnd() + "\n" + line + "\n";
if (next !== original) writeFileSync(path, next);
console.log("Local synthetic discovery enabled. Recreate services and choose Create demo event on your dashboard.");
