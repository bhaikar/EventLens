import { encodeQR } from "qr";
import { PNG } from "pngjs";

export function qrPng(url: string) {
  const modules = encodeQR(url, "raw", { border: 4 });
  const scale = 12;
  const side = modules.length * scale;
  const image = new PNG({ width: side, height: side });
  modules.forEach((row, y) => row.forEach((dark, x) => {
    for (let dy = 0; dy < scale; dy++) {
      const start = ((y * scale + dy) * side + x * scale) * 4;
      image.data.fill(dark ? 0 : 255, start, start + scale * 4);
      for (let offset = start + 3; offset < start + scale * 4; offset += 4) image.data[offset] = 255;
    }
  }));
  return PNG.sync.write(image);
}
