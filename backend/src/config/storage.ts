import { z } from "zod";

const integer = (fallback: number, max: number) =>
  z.coerce.number().int().min(1).max(max).default(fallback);
const settings = z.object({
  STORAGE_PROVIDER: z.enum(["seaweedfs", "s3", "r2"]),
  S3_ENDPOINT: z.url().refine(value => {
    const url = URL.parse(value);
    return url && url.origin === value && ["http:", "https:"].includes(url.protocol);
  }),
  S3_REGION: z.string().trim().min(1),
  S3_ACCESS_KEY_ID: z.string().min(8),
  S3_SECRET_ACCESS_KEY: z.string().min(24),
  S3_BUCKET_NAME: z.string().regex(/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/),
  S3_FORCE_PATH_STYLE: z.enum(["true", "false"]).transform(value => value === "true"),
  MAX_UPLOAD_SIZE_MB: integer(25, 100),
  MAX_UPLOAD_BATCH: integer(100, 100),
  MAX_UPLOAD_CONCURRENCY: integer(3, 3),
  EVENT_QUOTA_MB: integer(5120, 1048576),
}).refine(s => s.STORAGE_PROVIDER === "seaweedfs" || s.S3_ENDPOINT.startsWith("https://"));

export function storageConfig(env: NodeJS.ProcessEnv) {
  const result = settings.safeParse(env);
  if (!result.success || result.data.S3_SECRET_ACCESS_KEY.startsWith("replace-")) {
    throw new Error("Invalid storage configuration. Run npm run setup and check backend/.env.");
  }
  return result.data;
}
export type StorageConfig = ReturnType<typeof storageConfig>;
