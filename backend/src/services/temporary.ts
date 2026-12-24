import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

export async function temporary<T>(operation: (dir: string) => Promise<T>) {
  const dir = await mkdtemp(join(tmpdir(), "eventlens-job-" + process.pid + "-"));
  try { return await operation(dir); }
  finally { await rm(dir, { recursive: true, force: true, maxRetries: 4 }); }
}

// Containers use their own tmpfs. On the host only reclaim directories of dead processes.
export async function clearAbandoned(root = tmpdir()) {
  for (const entry of await readdir(root, { withFileTypes: true })) {
    const match = /^eventlens-job-([1-9]\d{0,8})-[a-zA-Z0-9]{6}$/.exec(entry.name);
    if (!match || !entry.isDirectory() || entry.isSymbolicLink()) continue;
    try { process.kill(Number(match[1]), 0); }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ESRCH") {
        await rm(join(root, entry.name), { recursive: true, force: true, maxRetries: 4 });
      }
    }
  }
}
