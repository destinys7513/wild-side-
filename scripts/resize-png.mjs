// Redimensiona un PNG RGBA8 sin dependencias (para generar el icono 192 de la PWA).
// Uso: node scripts/resize-png.mjs entrada.png salida.png 192
import fs from "node:fs";
import zlib from "node:zlib";

const [, , input, output, sizeArg] = process.argv;
const target = Number(sizeArg ?? 192);

function crc32(buffer) {
  let table = crc32.table;
  if (!table) {
    table = crc32.table = new Int32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c;
    }
  }
  let crc = -1;
  for (const byte of buffer) crc = (crc >>> 8) ^ table[(crc ^ byte) & 0xff];
  return (crc ^ -1) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

function decode(inputPath) {
  const buffer = fs.readFileSync(inputPath);
  let pos = 8;
  let header = null;
  const idat = [];

  while (pos < buffer.length) {
    const length = buffer.readUInt32BE(pos);
    const type = buffer.toString("ascii", pos + 4, pos + 8);
    const data = buffer.subarray(pos + 8, pos + 8 + length);

    if (type === "IHDR") {
      header = {
        width: data.readUInt32BE(0),
        height: data.readUInt32BE(4),
        depth: data[8],
        colorType: data[9],
        interlace: data[12],
      };
    } else if (type === "IDAT") {
      idat.push(data);
    }

    pos += 12 + length;
  }

  const bpp = header?.colorType === 6 ? 4 : header?.colorType === 2 ? 3 : 0;
  if (!header || header.depth !== 8 || !bpp || header.interlace !== 0) {
    throw new Error("Solo se admiten PNG RGB/RGBA de 8 bits sin entrelazado.");
  }

  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = header.width * bpp;
  const rawPixels = Buffer.alloc(stride * header.height);
  let offset = 0;

  for (let y = 0; y < header.height; y++) {
    const filter = raw[offset++];
    const line = raw.subarray(offset, offset + stride);
    offset += stride;
    const current = rawPixels.subarray(y * stride, (y + 1) * stride);
    const previous = y > 0 ? rawPixels.subarray((y - 1) * stride, y * stride) : null;

    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? current[x - bpp] : 0;
      const b = previous ? previous[x] : 0;
      const c = previous && x >= bpp ? previous[x - bpp] : 0;
      let value = line[x];

      if (filter === 1) value = (value + a) & 255;
      else if (filter === 2) value = (value + b) & 255;
      else if (filter === 3) value = (value + ((a + b) >> 1)) & 255;
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        const predictor = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
        value = (value + predictor) & 255;
      }

      current[x] = value;
    }
  }

  if (bpp === 4) return { ...header, pixels: rawPixels };

  // RGB → RGBA para que el resto del script trabaja siempre igual.
  const pixels = Buffer.alloc(header.width * header.height * 4);
  for (let i = 0, j = 0; i < rawPixels.length; i += 3, j += 4) {
    pixels[j] = rawPixels[i];
    pixels[j + 1] = rawPixels[i + 1];
    pixels[j + 2] = rawPixels[i + 2];
    pixels[j + 3] = 255;
  }

  return { ...header, pixels };
}

function resize(image, size) {
  const { width, height, pixels } = image;
  const output = Buffer.alloc(size * size * 4);

  for (let y = 0; y < size; y++) {
    const y0 = Math.floor((y * height) / size);
    const y1 = Math.max(y0 + 1, Math.ceil(((y + 1) * height) / size));

    for (let x = 0; x < size; x++) {
      const x0 = Math.floor((x * width) / size);
      const x1 = Math.max(x0 + 1, Math.ceil(((x + 1) * width) / size));
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      let count = 0;

      for (let sy = y0; sy < y1 && sy < height; sy++) {
        for (let sx = x0; sx < x1 && sx < width; sx++) {
          const index = (sy * width + sx) * 4;
          const alpha = pixels[index + 3] / 255;
          r += pixels[index] * alpha;
          g += pixels[index + 1] * alpha;
          b += pixels[index + 2] * alpha;
          a += pixels[index + 3];
          count++;
        }
      }

      const index = (y * size + x) * 4;
      const weight = a / 255 || 1;
      output[index] = Math.round(r / weight);
      output[index + 1] = Math.round(g / weight);
      output[index + 2] = Math.round(b / weight);
      output[index + 3] = Math.round(a / count);
    }
  }

  return { width: size, height: size, pixels: output };
}

function encode(image) {
  const { width, height, pixels } = image;
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);

  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    pixels.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 6;
  header[10] = 0;
  header[11] = 0;
  header[12] = 0;

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const png = decode(input);
const scaled = resize(png, target);
fs.writeFileSync(output, encode(scaled));
console.log(`${output} → ${target}x${target}`);
