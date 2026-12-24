import { readFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

// Docker starts node directly as PID 1. A stale file never passes the check.
try {
  const at = Number(readFileSync(join(tmpdir(), "eventlens-heartbeat-1"), "utf8"));
  process.exitCode = Date.now() - at < 25000 ? 0 : 1;
} catch { process.exitCode = 1; }
