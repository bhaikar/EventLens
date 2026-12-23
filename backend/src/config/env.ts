import { mongo } from "mongoose";

export function publicAppUrl(value: string) {
  const url = URL.parse(value);
  if (!url || !["http:", "https:"].includes(url.protocol) || url.origin !== value.replace(/\/$/, "")) {
    throw new Error("PUBLIC_APP_URL must be an HTTP(S) origin.");
  }
  return url.origin;
}

export function readConfig(env: NodeJS.ProcessEnv) {
  const port = env.PORT ?? "5000";
  if (!/^\d+$/.test(port) || Number(port) < 1 || Number(port) > 65535) {
    throw new Error("PORT must be an integer between 1 and 65535.");
  }

  const origin = env.FRONTEND_URL ?? env.FRONTEND_ORIGIN ?? "http://127.0.0.1:3000";
  const url = URL.parse(origin);
  if (!url || !["http:", "https:"].includes(url.protocol) || url.origin !== origin) {
    throw new Error("FRONTEND_URL (formerly FRONTEND_ORIGIN) must be an HTTP(S) origin without a path.");
  }

  const uri = env.MONGODB_URI?.trim();
  if (!uri) throw new Error("MONGODB_URI is required.");
  try {
    // Parse driver-specific options before listening. This does not open a socket.
    new mongo.MongoClient(uri);
  } catch {
    throw new Error("MONGODB_URI must be a valid mongodb:// or mongodb+srv:// URI.");
  }
  return { port: Number(port), origin, uri };
}
