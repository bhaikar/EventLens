import { join } from "node:path";
import { writeFileSync } from "node:fs";
import { check, Failure, node, npm, python, requirePython, run, temporary } from "./process.mjs";

function parse(result) {
  if (![0, 1].includes(result.code)) throw new Failure("scanner error");
  try { return JSON.parse(result.stdout); }
  catch { throw new Failure("scanner output invalid"); }
}

export async function audit(dir) {
  if (dir !== "ai-service") {
    const result = await run(node, [npm, "audit", "--json", "--package-lock-only"], { cwd: dir });
    const report = parse(result);
    const v = report.metadata?.vulnerabilities;
    if (report.error || !v || !Number.isInteger(v.total) || (result.code && !v.total)) throw new Failure("npm audit unavailable");
    const { info, low, moderate, high, critical, total } = v;
    return { status: total ? "findings" : "passed", info, low, moderate, high, critical, total };
  }
  requirePython();
  return temporary(async cwd => {
    // Keep the scanner and its own dependencies out of the application inventory.
    const list = await check(python, ["-m", "pip", "list", "--format=freeze"]);
    if (!list.trim().split(/\r?\n/).every(line => /^[\w.-]+==[\w.+!-]+$/.test(line))) throw new Failure("invalid inventory");
    writeFileSync(join(cwd, "inventory.txt"), list);
    await check(python, ["-m", "pip", "install", "--disable-pip-version-check", "--only-binary=:all:",
      "--target", cwd, "pip-audit==2.10.1"], { cwd });
    const result = await run(python, ["-m", "pip_audit", "--no-deps", "--disable-pip",
      "--format=json", "--requirement", "inventory.txt"], { cwd, env: { PYTHONPATH: cwd } });
    const deps = parse(result).dependencies;
    if (!deps?.length || deps.some(d => d.skip_reason || !Array.isArray(d.vulns))) throw new Failure("incomplete Python scan");
    const raw = deps.reduce((n, d) => n + d.vulns.length, 0);
    if (result.code && !raw) throw new Failure("Python scanner unavailable");
    const findings = deps.filter(d => d.vulns.length).map(d => ({
      package: /^[\w.-]+$/.test(d.name) ? d.name : "unknown",
      advisories: [...new Set(d.vulns.map(v => /^(CVE|GHSA|PYSEC)-[A-Za-z0-9-]+$/.test(v.id) ? v.id : "other"))],
    }));
    const total = findings.reduce((n, d) => n + d.advisories.length, 0);
    return { status: total ? "findings" : "passed", total, checked: deps.length, findings };
  });
}
