import { mkdirSync, writeFileSync } from "node:fs";
import { freemem } from "node:os";
import { abort, Failure } from "./process.mjs";
import { config } from "./config.mjs";
import { script, tests, unit } from "./tests.mjs";
import { smoke, integration, compose, browser } from "./services.mjs";
import { audit } from "./audit.mjs";
import { exampleFailure, fixtures } from "./fixtures.mjs";

const [mode, ...flags] = process.argv.slice(2);
const steps = { example: exampleFailure, config, smoke, browser, fixtures, compose: () => compose(false), docker: () => compose(true),
  python: () => tests("ai-service") };
const types = [], units = [], builds = [], audits = [], suites = [];
for (const dir of ["frontend", "backend"]) {
  types.push(dir + "-types");
  units.push(dir + "-tests");
  builds.push(dir + "-build");
  steps[dir + "-types"] = () => script(dir, "typecheck");
  steps[dir + "-tests"] = () => unit(dir);
  steps[dir + "-build"] = () => script(dir, "build");
}
for (const suite of ["auth", "events", "guest", "photos"]) {
  suites.push("integration-" + suite);
  steps["integration-" + suite] = () => integration(suite);
}
for (const dir of ["frontend", "backend", "ai-service"]) {
  audits.push("audit-" + dir);
  steps["audit-" + dir] = () => audit(dir);
}
const quick = ["config", ...types, ...units, "python"];
const plans = {
  quick, frontend: ["config", types[0], units[0], builds[0]], backend: ["config", types[1], units[1], builds[1]],
  python: ["config", "python"], integration: ["config", ...suites], audit: audits,
  full: [...quick, "smoke", ...suites, ...builds, "browser", "docker", ...audits],
  hosted: [types[1], units[1], "smoke", ...suites, builds[1]],
  ...Object.fromEntries(["config", "example", "fixtures", "smoke", "browser", "compose", "docker"].map(k => [k, [k]])),
};
if (!Object.hasOwn(plans, mode) || flags.some(f => f !== "--plan")) {
  console.error("Unknown CI mode or flag");
  process.exit(2);
}
const plan = plans[mode];
console.log(plan.join(" -> "));
if (flags.includes("--plan")) process.exit(0);

for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => abort.abort());
const rows = [];
const started = Date.now();
const dir = "ci-reports";
mkdirSync(dir, { recursive: true });
function save() {
  const report = { mode, durationMs: Date.now() - started, stages: rows };
  writeFileSync(dir + "/" + mode + ".json", JSON.stringify(report, null, 2) + "\n");
}

for (const name of plan) {
  const start = Date.now();
  const row = { name, freeMiB: Math.round(freemem() / 1048576) };
  console.log("Starting", name, row.freeMiB, "MiB free");
  try {
    if (abort.signal.aborted) throw new Failure("interrupted");
    const details = await steps[name]();
    if (abort.signal.aborted) throw new Failure("interrupted");
    Object.assign(row, { status: "passed" }, details);
  } catch (err) {
    const reason = err instanceof Failure ? err.message : "unexpected error";
    Object.assign(row, { status: reason === "unavailable" ? "unavailable" : "failed", reason },
      err instanceof Failure ? err.details : {});
    process.exitCode = abort.signal.aborted ? 130 : 1;
  }
  row.durationMs = Date.now() - start;
  rows.push(row);
  save();
  console.log(JSON.stringify(row));
  if (process.exitCode && (abort.signal.aborted || mode !== "audit")) {
    for (const pending of plan.slice(rows.length)) rows.push({ name: pending, status: "skipped" });
    break;
  }
}
save();
for (const status of ["passed", "findings", "failed", "unavailable", "skipped"]) {
  console.log(status, rows.filter(row => row.status === status).length);
}
console.log("Elapsed", Date.now() - started, "ms");
