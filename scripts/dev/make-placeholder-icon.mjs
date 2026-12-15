#!/usr/bin/env node
/**
 * Emits `app-icon.png` — a 1024px placeholder mark (an owl face in the museum palette) so that
 * `tauri icon` has something to slice and `tauri dev` can bundle on both platforms.
 *
 * Deliberately dependency-free: PNG encoding here is a header, one zlib stream, and CRC32. This is
 * scaffolding, not the product's identity. Replace by running `npm run icon -- path/to/1024.png`.
 */
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SIZE = 1024;
const OUT = resolve(dirname(fileURLToPath(import.meta.url)), '../../app-icon.png');

const PALETTE = {
  oat: [242, 233, 216],
  cream: [251, 247, 240],
  ink: [107, 85, 69],
  apricot: [247, 181, 121],
};

/** Signed-distance rounded rectangle: true when (x, y) is inside. */
const inRoundRect = (x, y, w, h, r) => {
  const dx = Math.abs(x - w / 2) - (w / 2 - r);
  const dy = Math.abs(y - h / 2) - (h / 2 - r);
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) <= r;
};

const inCircle = (x, y, cx, cy, r) => Math.hypot(x - cx, y - cy) < r;

/** Point-in-triangle by sign of cross products, so the ear tufts stay three numbers each. */
const inTriangle = (x, y, [ax, ay], [bx, by], [cx, cy]) => {
  const sign = (px, py, qx, qy, rx, ry) => (px - rx) * (qy - ry) - (qx - rx) * (py - ry);
  const d1 = sign(x, y, ax, ay, bx, by);
  const d2 = sign(x, y, bx, by, cx, cy);
  const d3 = sign(x, y, cx, cy, ax, ay);
  const neg = d1 < 0 || d2 < 0 || d3 < 0;
  const pos = d1 > 0 || d2 > 0 || d3 > 0;
  return !(neg && pos);
};

const EYE_Y = 430;
const EYE_R = 190;
const PUPIL_R = 78;

function pixel(x, y) {
  if (!inRoundRect(x, y, SIZE, SIZE, 208)) return [0, 0, 0, 0];
  if (inCircle(x, y, 368, EYE_Y, PUPIL_R) || inCircle(x, y, 656, EYE_Y, PUPIL_R)) {
    return [...PALETTE.ink, 255];
  }
  if (inCircle(x, y, 368, EYE_Y, EYE_R) || inCircle(x, y, 656, EYE_Y, EYE_R)) {
    return [...PALETTE.cream, 255];
  }
  if (Math.abs(x - 512) / 96 + Math.abs(y - 640) / 120 <= 1) return [...PALETTE.apricot, 255];
  const earLeft = inTriangle(x, y, [212, 132], [388, 300], [188, 380]);
  const earRight = inTriangle(x, y, [812, 132], [636, 300], [836, 380]);
  if (earLeft || earRight) return [...PALETTE.ink, 255];
  return [...PALETTE.oat, 255];
}

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xed_b8_83_20 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buf) {
  let c = 0xff_ff_ff_ff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xff_ff_ff_ff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function encodePng(rows, size) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const scanlines = Buffer.alloc(size * (1 + size * 4));
  let o = 0;
  for (let y = 0; y < size; y++) {
    scanlines[o++] = 0; // filter: none
    rows.copy(scanlines, o, y * size * 4, (y + 1) * size * 4);
    o += size * 4;
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(scanlines, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const raw = Buffer.alloc(SIZE * SIZE * 4);
for (let y = 0; y < SIZE; y++) {
  for (let x = 0; x < SIZE; x++) {
    const [r, g, b, a] = pixel(x, y);
    const i = (y * SIZE + x) * 4;
    raw[i] = r;
    raw[i + 1] = g;
    raw[i + 2] = b;
    raw[i + 3] = a;
  }
}

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, encodePng(raw, SIZE));
console.log(`placeholder icon -> ${OUT}`);
