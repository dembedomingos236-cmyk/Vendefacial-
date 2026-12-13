import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePNG(width, height, rgbaBuffer) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0; // filter none
    rgbaBuffer.copy(raw, rowStart + 1, y * stride, (y + 1) * stride);
  }

  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function renderIcon(size, maskable = false) {
  const buf = Buffer.alloc(size * size * 4);
  const scale = size / 512;
  const padScale = maskable ? 0.72 : 0.88;
  const offset = (size * (1 - padScale)) / 2;
  const radius = maskable ? 0 : size * 0.22;

  const mapPt = (x, y) => [x * scale * padScale + offset, y * scale * padScale + offset];
  const p1 = mapPt(132, 184);
  const p2 = mapPt(224, 352);
  const p3 = mapPt(356, 172);
  const a1 = mapPt(294, 166);
  const a2 = mapPt(368, 166);
  const a3 = mapPt(368, 240);
  const dot = mapPt(364, 348);

  const strokeW = 20 * scale * padScale;
  const arrowW = 18 * scale * padScale;
  const dotR = 24 * scale * padScale;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;

      // Rounded rect mask for non-maskable
      let inside = true;
      if (radius > 0) {
        const cx = Math.max(radius, Math.min(size - radius, x));
        const cy = Math.max(radius, Math.min(size - radius, y));
        if (Math.hypot(x - cx, y - cy) > radius) inside = false;
      }

      if (!inside) {
        buf[idx] = 0;
        buf[idx + 1] = 0;
        buf[idx + 2] = 0;
        buf[idx + 3] = 0;
        continue;
      }

      // Subtle emerald gradient background (#047857 -> #059669)
      const gFactor = (x + y) / (2 * size);
      let r = Math.round(4 + gFactor * 6);
      let g = Math.round(120 + gFactor * 30);
      let b = Math.round(87 + gFactor * 18);

      const dV1 = distToSegment(x, y, p1[0], p1[1], p2[0], p2[1]);
      const dV2 = distToSegment(x, y, p2[0], p2[1], p3[0], p3[1]);
      const dA1 = distToSegment(x, y, a1[0], a1[1], a2[0], a2[1]);
      const dA2 = distToSegment(x, y, a2[0], a2[1], a3[0], a3[1]);
      const dDot = Math.hypot(x - dot[0], y - dot[1]);

      if (dV1 <= strokeW || dV2 <= strokeW || dA1 <= arrowW || dA2 <= arrowW) {
        r = 255;
        g = 255;
        b = 255;
      } else if (dDot <= dotR) {
        if (dDot >= dotR - 8 * scale * padScale) {
          r = 255;
          g = 255;
          b = 255;
        } else {
          r = 15;
          g = 41;
          b = 66;
        }
      }

      buf[idx] = r;
      buf[idx + 1] = g;
      buf[idx + 2] = b;
      buf[idx + 3] = 255;
    }
  }
  return encodePNG(size, size, buf);
}

const publicDir = path.resolve(process.cwd(), 'public');
fs.mkdirSync(publicDir, { recursive: true });
fs.writeFileSync(path.join(publicDir, 'pwa-192x192.png'), renderIcon(192, false));
fs.writeFileSync(path.join(publicDir, 'pwa-512x512.png'), renderIcon(512, false));
fs.writeFileSync(path.join(publicDir, 'pwa-maskable-512x512.png'), renderIcon(512, true));
fs.writeFileSync(path.join(publicDir, 'apple-touch-icon.png'), renderIcon(180, true));
console.log('Generated PWA PNG icons in public/.');
