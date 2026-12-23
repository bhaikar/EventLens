import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const template = readFileSync(new URL(".env.example", import.meta.url), "utf8");
try {
  writeFileSync(new URL(".env", import.meta.url),
    template.replace("replace-with-random-secret", randomBytes(48).toString("hex")),
    { flag: "wx", mode: 0o600 });
  console.info("Created backend/.env with a new local session secret.");
} catch (error) {
  if (error.code !== "EEXIST") throw error;
  console.info("Existing backend/.env preserved. Check the required settings in .env.example.");
}
