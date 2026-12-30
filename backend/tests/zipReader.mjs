import { execFileSync } from "node:child_process";

export function extractStored(bytes) {
  const script = `
import base64, io, json, sys, zipfile
with zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read())) as archive:
    assert archive.testzip() is None
    entries = archive.infolist()
    assert all(e.compress_type == zipfile.ZIP_STORED for e in entries)
    print(json.dumps([[e.filename, base64.b64encode(archive.read(e)).decode()] for e in entries]))
`;
  const windows = process.platform === "win32";
  const output = execFileSync(windows ? "py" : "python3", [...(windows ? ["-3.12"] : []), "-c", script],
    { input: bytes, maxBuffer: 8 * 1024 * 1024, timeout: 15000, windowsHide: true });
  return JSON.parse(output).map(([name, data]) => ({ name, data: Buffer.from(data, "base64") }));
}
