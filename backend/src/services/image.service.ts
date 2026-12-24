import sharp from "sharp";
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { open } from "node:fs/promises";
import { extname, join } from "node:path";
import { HttpError } from "../middleware/http.ts";

sharp.cache({ memory: 32, files: 0, items: 32 });
sharp.concurrency(2);
const options = { limitInputPixels: 40_000_000, failOn: "warning" } as const;

function signature(bytes: Buffer) {
  if (bytes.subarray(0, 3).toString("hex") === "ffd8ff") return "jpeg";
  if (bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a") return "png";
  if (bytes.toString("latin1", 0, 4) === "RIFF" && bytes.toString("latin1", 8, 12) === "WEBP") return "webp";
  throw new HttpError(415, "Choose a JPEG, PNG or WebP photograph.");
}

export async function inspectImage(file: Express.Multer.File) {
  const bytes = Buffer.alloc(12);
  const handle = await open(file.path, "r");
  try { await handle.read(bytes); } finally { await handle.close(); }
  const format = signature(bytes);
  const extension = format === "jpeg" ? "jpg" : format;
  const originalFileName = file.originalname.normalize("NFC")
    .replace(/[^\p{L}\p{N} ._()-]/gu, "_").replace(/^[. ]+/, "").slice(-160);
  const suffix = extname(originalFileName).toLowerCase().slice(1);
  if (file.mimetype !== "image/" + format || (suffix !== extension && suffix !== format)) {
    throw new HttpError(415, "The file name, MIME type and image format must agree.");
  }
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(file.path)) hash.update(chunk);
  try {
    const image = sharp(file.path, options);
    const info = await image.metadata();
    if (info.format !== format || (info.pages ?? 1) !== 1 || info.width > 12000 || info.height > 12000 ||
        !info.width || !info.height || info.width * info.height > options.limitInputPixels) throw new Error();
    // Metadata alone does not detect truncated pixel data. Decode the whole input.
    await image.stats();
    const { width, height } = info.autoOrient;
    return { width, height, extension, originalFileName, mimeType: file.mimetype,
      fileSize: file.size, checksum: hash.digest("hex") };
  } catch {
    throw new HttpError(422, "Invalid, damaged, animated or oversized image (maximum 12,000 px per edge and 40 MP).");
  }
}

export async function renderImages(input: string, dir: string) {
  async function resize(name: string, size: number, quality: number) {
    const path = join(dir, name + ".webp");
    const info = await sharp(input, options).autoOrient()
      .resize({ width: size, height: size, fit: "inside", withoutEnlargement: true })
      .webp({ quality }).toFile(path);
    return { path, bytes: info.size };
  }
  // Sequential renders keep peak memory bounded. Sharp omits metadata by default.
  const thumbnail = await resize("thumbnail", 400, 76);
  const preview = await resize("preview", 1600, 84);
  return { thumbnail, preview };
}
