import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

export const node = process.execPath;
export const windows = process.platform === "win32";
export const python = resolve("ai-service/.venv", windows ? "Scripts/python.exe" : "bin/python");
export const npm = process.env.npm_execpath;
export const abort = new AbortController();
export class Failure extends Error {
  constructor(code, details = {}) {
    super(code);
    this.details = details;
  }
}

// Never inherit application settings or repository tokens into test processes.
const allowed = /^(path|home|userprofile|temp|tmp|tmpdir|systemroot|windir|comspec|appdata|localappdata|programfiles|programdata|pathext|lang|lc_all|ld_library_path|docker_host|xdg_runtime_dir|buildx_builder|pythonlocation|npm_config_cache)$/i;
const base = Object.fromEntries(Object.entries(process.env).filter(([key]) => allowed.test(key)));
const defaults = { ...base, CI: "true", NEXT_TELEMETRY_DISABLED: "1", RAYON_NUM_THREADS: "1",
  CIRCLE_NODE_TOTAL: "2", AI_INFERENCE_ENABLED: "false", AI_PROVIDER: "local_mock", PHOTO_BENCH: "0" };

export async function temporary(fn) {
  const dir = mkdtempSync(join(tmpdir(), "eventlens-ci-"));
  try { return await fn(dir); }
  finally { rmSync(dir, { recursive: true, force: true, maxRetries: 4 }); }
}

export function launch(file, args, { cwd, env, timeout = 180000, cleanup = false } = {}) {
  if (!cleanup && abort.signal.aborted) throw new Failure("interrupted");
  const child = spawn(file, args, { cwd, env: { ...defaults, ...env }, windowsHide: true,
    detached: !windows, stdio: ["ignore", "pipe", "pipe"] });
  let stdout = "", stderr = "", reason;
  // Keep only bounded output in memory. Raw tool output is never an artifact.
  child.stdout.on("data", b => { stdout = (stdout + b).slice(-4000000); });
  child.stderr.on("data", b => { stderr = (stderr + b).slice(-32000); });
  function stop(why = "stopped") {
    if (!child.pid || reason || child.exitCode !== null) return;
    reason = why;
    if (windows) {
      const killed = spawnSync("taskkill.exe", ["/pid", String(child.pid), "/t", "/f"],
        { windowsHide: true, stdio: "ignore", timeout: 8000 });
      if (killed.status !== 0) child.kill();
    } else {
      try { process.kill(-child.pid, "SIGKILL"); } catch { /* already exited */ }
    }
  }
  const cancel = () => stop("interrupted");
  if (!cleanup) abort.signal.addEventListener("abort", cancel);
  const timer = setTimeout(() => stop("timeout"), timeout);
  const done = new Promise(resolve => {
    child.on("error", () => { reason = "unavailable"; });
    child.on("close", code => {
      clearTimeout(timer);
      abort.signal.removeEventListener("abort", cancel);
      resolve({ code, reason, stdout, stderr });
    });
  });
  return { child, stop, done };
}

export async function run(file, args, options) {
  const result = await launch(file, args, options).done;
  if (result.reason) throw new Failure(result.reason);
  return result;
}

export async function check(file, args, options) {
  const result = await run(file, args, options);
  if (result.code !== 0) {
    const codes = [...new Set((result.stdout + result.stderr).match(/\bTS\d{4,5}\b/g))].slice(0, 8);
    throw new Failure("command failed", { exit: result.code, codes });
  }
  return result.stdout;
}

export async function serve(file, args, options, url, work) {
  const service = launch(file, args, options);
  try {
    for (let i = 0; i < 60; i++) {
      if (!service.child.pid || service.child.exitCode !== null || abort.signal.aborted) break;
      const ready = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(600) })
        .then(async r => { await r.body?.cancel(); return r.ok; }).catch(() => false);
      if (ready) return await work();
      await sleep(250);
    }
    throw new Failure("readiness failed");
  } finally { service.stop(); await service.done; }
}

export function requirePython() {
  if (!existsSync(python)) throw new Failure("unavailable");
}
