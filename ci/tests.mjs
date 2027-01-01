import { readdirSync } from "node:fs";
import { check, Failure, node, npm, python, requirePython, run } from "./process.mjs";

export function counts(output, pytest = false) {
  const count = (name, alternate) => Number(output.match(new RegExp(pytest ?
    "(\\d+) " + alternate + "\\b" : "^# " + name + " (\\d+)", "m"))?.[1] ?? 0);
  return { passed: count("pass", "passed"), failed: count("fail", "failed") + count("cancelled", "errors?"),
    skipped: count("skipped", "skipped") + count("todo", "xfailed") };
}
export async function tests(dir, files, env, timeout = 180000) {
  const py = dir === "ai-service";
  if (py) {
    requirePython();
    await check(python, ["-c", "import sys;assert sys.version_info[:2]==(3,12)"]);
    await check(python, ["-m", "pip", "check"]);
  }
  const args = py ? ["-m", "pytest", "-q", "--color=no"] :
    ["--test", "--test-reporter=tap", "--test-concurrency=1", ...files];
  const result = await run(py ? python : node, args, { cwd: dir, timeout, env });
  const stats = counts(result.stdout, py);
  if (result.code || !stats.passed || stats.failed || stats.skipped) {
    const numbers = [...result.stdout.matchAll(/^not ok (\d+)/gm)].map(m => Number(m[1]));
    throw new Failure("tests failed or incomplete", { ...stats, exit: result.code, numbers });
  }
  return stats;
}
export function unit(dir) {
  return tests(dir, readdirSync(dir + "/tests").filter(p => p.endsWith(".test.mjs")).map(p => "tests/" + p));
}

export async function script(dir, task) {
  if (!npm) throw new Failure("use npm run");
  if (task === "build" && dir === "frontend" && readdirSync(dir).some(p => /^\.env($|\.(local|production)(\.local)?$)/.test(p))) {
    throw new Failure("use clean frontend checkout");
  }
  await check(node, [npm, "run", task], { cwd: dir, timeout: 480000 });
}
