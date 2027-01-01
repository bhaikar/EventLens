import { randomBytes, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { createServer } from "node:net";
import { check, Failure, node, python, requirePython, run, serve, temporary } from "./process.mjs";
import { tests } from "./tests.mjs";

async function free(port) {
  const socket = createServer();
  await new Promise((accept, reject) => {
    socket.once("error", () => reject(new Failure("loopback port unavailable")));
    socket.listen(port, "127.0.0.1", () => socket.close(accept));
  });
}

export async function smoke() {
  requirePython();
  await free(18082);
  const url = "http://127.0.0.1:18082";
  const env = { AI_SERVICE_URL: url, AI_SERVICE_AUTH_TOKEN: randomBytes(32).toString("hex"), AI_PROVIDER: "fastapi_mock" };
  const client = ["backend/tests/python.smoke.mjs"];
  await serve(python, ["-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "18082", "--no-access-log"],
    { cwd: "ai-service", env }, url + "/ready", () => check(node, client, { env, timeout: 30000 }));
  await check(node, [...client, "--offline"], { env, timeout: 30000 });
  return { live: true, offline: true };
}

export async function browser() {
  const chrome = process.env.CHROME_BIN || ["/usr/bin/google-chrome", "/usr/bin/chromium",
    join(process.env.ProgramFiles || "C:/Program Files", "Google/Chrome/Application/chrome.exe"),
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"].find(file => existsSync(file));
  if (!chrome) throw new Failure("unavailable");
  await free(13001);
  const url = "http://127.0.0.1:13001";
  await temporary(dir => serve(node, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "13001"],
    { cwd: "frontend" }, url, async () => {
      const html = await check(chrome, ["--headless", "--disable-gpu", "--disable-background-networking",
        "--no-first-run", "--timeout=10000", "--user-data-dir=" + dir, "--dump-dom", url], { timeout: 90000 });
      if (!html.includes("<h1>Your events</h1>")) throw new Failure("missing demo heading");
    }));
}

async function engine() {
  const info = await run("docker", ["info", "--format", "{{.ServerVersion}}"], { timeout: 15000 });
  if (info.code) throw new Failure("unavailable");
}

export async function integration(suite) {
  await engine();
  const label = "eventlens.ci=" + randomUUID();
  try {
    return await tests("backend", ["tests/" + suite + ".integration.mjs"], { EVENTLENS_CI_LABEL: label }, 900000);
  } finally {
    // Fallback if a test process times out before its own after hook.
    const options = { cleanup: true, timeout: 30000 };
    const ids = await check("docker", ["ps", "-aq", "--filter", "label=" + label], options);
    for (const id of ids.trim().split(/\s+/).filter(Boolean)) {
      if (!/^[a-f0-9]{12,64}$/.test(id)) throw new Failure("invalid test container id");
      await check("docker", ["rm", "-fv", id], options);
    }
  }
}

async function prepare(dir) {
  const tracked = (await check("git", ["ls-files", "-z", "backend/src", "ai-service/app"])).split("\0");
  for (const file of ["docker-compose.yml", "backend/setup.mjs", "backend/.env.example",
    "backend/package.json", "backend/package-lock.json", "backend/tsconfig.json", "ai-service/requirements.txt",
    ...["backend", "ai-service"].flatMap(p => [p + "/Dockerfile", p + "/.dockerignore"]),
    ...tracked.filter(f => /\.(ts|py)$/.test(f))]) {
    const target = join(dir, file);
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(file, target);
  }
  await check(node, ["backend/setup.mjs"], { cwd: dir });
}

export async function compose(build) {
  return temporary(async dir => {
    const project = "elci" + randomBytes(10).toString("hex");
    await prepare(dir);
    const env = { PORT: "0", AI_SERVICE_AUTH_TOKEN: randomBytes(32).toString("hex") };
    const args = ["compose", "-p", project, "-f", "docker-compose.yml"];
    const docker = (args, opts = {}) => check("docker", args, { cwd: dir, env, ...opts });
    await docker([...args, "config", "--quiet"]);
    await docker([...args, "--profile", "ai", "config", "--quiet"]);
    if (!build) return;
    await engine();
    const images = [];
    const stack = [...args, "-f", "test.json", "--profile", "ai"];
    let started = false;
    try {
      for (const service of ["backend", "ai-service"]) {
        const tag = project + "-" + service + ":test";
        const cache = [];
        if (process.env.GITHUB_ACTIONS === "true") {
          const dest = resolve(".ci-layers", service);
          if (existsSync(join(dest, "index.json"))) cache.push("--cache-from", "type=local,src=" + dest);
          else cache.push("--cache-to", "type=local,dest=" + dest + ",mode=max");
        }
        await docker(["buildx", "build", "--load", ...cache, "--tag", tag, service], { timeout: 600000 });
        images.push(tag);
      }
      // The API and worker share one Dockerfile. Exercise both entrypoints.
      writeFileSync(join(dir, "test.json"), JSON.stringify({ services: {
        backend: { image: images[0] }, worker: { image: images[0] }, "ai-service": { image: images[1] },
      } }));
      started = true;
      await docker([...stack, "up", "--no-build", "--wait", "--wait-timeout", "240"], { timeout: 480000 });
      await docker([...stack, "exec", "-T", "backend", "node", "-e",
        "fetch('http://127.0.0.1:5000/api/health/db').then(r=>process.exit(r.ok?0:1))"]);
      return { healthy: ["mongo", "storage", "redis", "backend", "worker", "ai-service"] };
    } finally {
      const cleanup = { cleanup: true, timeout: 180000 };
      // Only this random project in the temporary copy owns these test volumes.
      try {
        if (started) await docker([...stack, "down", "--volumes", "--timeout", "15"], cleanup);
      } finally {
        if (images.length) await docker(["image", "rm", ...images], cleanup);
      }
    }
  });
}
