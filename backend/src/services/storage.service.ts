import { createReadStream } from "node:fs";
import { Readable } from "node:stream";
import {
  DeleteObjectCommand, GetObjectCommand, HeadBucketCommand, HeadObjectCommand,
  PutObjectCommand, S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { StorageConfig } from "../config/storage.ts";
import { HttpError } from "../middleware/http.ts";

export function objectStorage(config: StorageConfig, requestTimeout = 30000) {
  const client = new S3Client({
    endpoint: config.S3_ENDPOINT, region: config.S3_REGION,
    forcePathStyle: config.S3_FORCE_PATH_STYLE,
    credentials: { accessKeyId: config.S3_ACCESS_KEY_ID, secretAccessKey: config.S3_SECRET_ACCESS_KEY },
    requestChecksumCalculation: "WHEN_REQUIRED", maxAttempts: 1,
    requestHandler: { connectionTimeout: 3000, requestTimeout, throwOnRequestTimeout: true },
  });
  const Bucket = config.S3_BUCKET_NAME;
  const get = (Key: string) => new GetObjectCommand({ Bucket, Key });
  async function safely<T>(operation: () => Promise<T>) {
    try { return await operation(); }
    catch { throw new HttpError(503, "Photo storage is unavailable. Please retry."); }
  }
  const stream = (Key: string) => safely(async () => {
    const { Body } = await client.send(get(Key));
    if (!(Body instanceof Readable)) throw new Error("Missing object stream");
    return Body;
  });
  return {
    config, stream,
    close: () => client.destroy(),
    ready: () => safely(async () => { await client.send(new HeadBucketCommand({ Bucket })); }),
    put: (Key: string, path: string, ContentLength: number, ContentType: string) => safely(async () => {
      const Body = createReadStream(path);
      try {
        await client.send(new PutObjectCommand({ Bucket, Key, Body, ContentLength, ContentType,
          CacheControl: "private, no-store" }));
      } finally { Body.destroy(); }
    }),
    exists: (Key: string) => safely(async () => {
      try { await client.send(new HeadObjectCommand({ Bucket, Key })); return true; }
      catch (error) {
        if (error instanceof Error && error.name === "NotFound") return false;
        throw error;
      }
    }),
    remove: (Key: string) => safely(async () => { await client.send(new DeleteObjectCommand({ Bucket, Key })); }),
    // Server-only capability. The local UI uses an authorised stream for every read.
    signedDownload: (key: string) => getSignedUrl(client, get(key), { expiresIn: 60 }),
  };
}
export type Storage = ReturnType<typeof objectStorage>;
