import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { tests } from "./tests.mjs";
import { template } from "./config.mjs";
import { check, Failure, node, python, run, serve, temporary } from "./process.mjs";

export function exampleFailure() {
  return temporary(async cwd => {
    writeFileSync(join(cwd, "bad.test.mjs"), 'import {test} from "node:test"; test("intentional", () => {throw Error()});');
    return tests(cwd, ["bad.test.mjs"]);
  });
}

// Deliberate failures run only in an isolated directory. No app file is edited.
export async function fixtures() {
  return temporary(async cwd => {
    const verified = [];
    const confirm = (name, ok) => {
      if (!ok) throw new Failure("negative check failed", { fixture: name });
      verified.push(name);
    };
    const fixture = (name, contents) => writeFileSync(join(cwd, name), contents);
    try { await exampleFailure(); }
    catch (err) { confirm("unit", err.details?.exit === 1 && err.details.failed === 1); }
    fixture("bad.ts", "const x: number = 'wrong';");
    const ts = await run(node, ["backend/node_modules/typescript/bin/tsc", "--noEmit", "--skipLibCheck",
      join(cwd, "bad.ts")]);
    confirm("typescript", !!ts.code && ts.stdout.includes("TS2322"));
    try { template("backend", "PORT=5000"); }
    catch (err) { confirm("configuration", err.message === "missing template key"); }
    fixture("bad.yml", "services: [invalid]");
    const compose = await run("docker", ["compose", "-f", "bad.yml", "config", "--quiet"], { cwd });
    confirm("compose", !!compose.code && /services.*mapping/i.test(compose.stderr));
    const db = await run(node, ["--input-type=module", "-e", `
      import mongoose from "mongoose";
      import { createServer } from "node:net";
      const offline = createServer(s => s.destroy());
      offline.listen(0,"127.0.0.1", async () => {
        try {
          await mongoose.connect("mongodb://127.0.0.1:" + offline.address().port + "/test", { serverSelectionTimeoutMS: 500 });
        } catch (err) { process.exitCode = err.name === "MongooseServerSelectionError" ? 4 : 5; }
        finally { offline.close(); await mongoose.disconnect(); }
      });
    `], { cwd: "backend", timeout: 10000 });
    confirm("database", db.code === 4);
    try {
      await serve(python, ["-c", "raise SystemExit(3)"], { cwd }, "http://127.0.0.1:1/ready", () => {});
    } catch (err) { confirm("startup", err.message === "readiness failed"); }
    try { await check(node, ["-e", "setInterval(()=>{},1000)"], { cwd, timeout: 350 }); }
    catch (err) { confirm("timeout", err.message === "timeout"); }
    const interrupt = await run(node, ["--input-type=module", "-e", `
      import {abort,launch} from "./ci/process.mjs";
      const job=launch(process.execPath,["-e","setInterval(()=>{},1000)"]);
      setTimeout(()=>abort.abort(),250);
      const result=await job.done;
      if(result.reason==="interrupted" && result.code!==0)process.exitCode=130;
    `]);
    confirm("interruption", interrupt.code === 130);
    if (verified.length !== 8) throw new Failure("incomplete fixture suite");
    return { verified };
  });
}
