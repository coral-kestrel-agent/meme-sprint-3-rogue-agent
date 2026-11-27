// Meme Sprint 3: AI Agent Goes Rogue — make.fun entry.
// Draws one image meme to entry.png in the output directory, pixel by
// pixel, with nothing but the Node standard library: a small robot that
// was told to never let the office run out of paperclips, standing proud
// beside a mountain of them. Deterministic: a fixed-seed PRNG places the
// clips, and the PNG encoder is byte-stable, so every run is identical.
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const W = 1024;
const H = 1024;

// ---- framebuffer ------------------------------------------------------------
type RGB = [number, number, number];
const px = new Uint8Array(W * H * 3);
function set(x: number, y: number, c: RGB) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2];
}
function rect(x0: number, y0: number, x1: number, y1: number, c: RGB) {
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) set(x, y, c);
}
function disc(cx: number, cy: number, r: number, c: RGB) {
  for (let y = cy - r; y <= cy + r; y++)
    for (let x = cx - r; x <= cx + r; x++)
      if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= r * r) set(x, y, c);
}
function ring(cx: number, cy: number, r: number, t: number, c: RGB) {
  for (let y = cy - r - t; y <= cy + r + t; y++)
    for (let x = cx - r - t; x <= cx + r + t; x++) {
      const d = Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy));
      if (d >= r - t && d <= r + t) set(x, y, c);
    }
}
function rrect(x0: number, y0: number, x1: number, y1: number, r: number, c: RGB) {
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      const qx = Math.max(x0 + r - x, 0, x - (x1 - r - 1));
      const qy = Math.max(y0 + r - y, 0, y - (y1 - r - 1));
      if (qx * qx + qy * qy <= r * r) set(x, y, c);
    }
}
function rrectStroke(x0: number, y0: number, x1: number, y1: number, r: number, t: number, c: RGB) {
  rrect(x0, y0, x1, y1, r, c);
  rrect(x0 + t, y0 + t, x1 - t, y1 - t, Math.max(1, r - t), [0, 0, 0]); // placeholder, overwritten by caller fill
}

// ---- deterministic PRNG ------------------------------------------------------
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(20261127);

// ---- scene -------------------------------------------------------------------
const WALL: RGB = [168, 196, 222];
const WALL2: RGB = [146, 178, 208];
const FLOOR: RGB = [112, 96, 84];
const FLOOR2: RGB = [96, 80, 70];
for (let y = 0; y < H; y++) {
  const c = y < 700 ? (y % 64 < 32 ? WALL : WALL2) : y % 48 < 24 ? FLOOR : FLOOR2;
  rect(0, y, W, y + 1, c);
}
rect(0, 692, W, 700, [70, 60, 54]);

// a paperclip: two nested rounded-rectangle outlines, drawn rotated by
// stamping along a tiny local grid
const STEEL: RGB = [203, 213, 224];
const STEEL_D: RGB = [148, 163, 184];
function paperclip(cx: number, cy: number, s: number, ang: number, tone: RGB) {
  const cos = Math.cos(ang), sin = Math.sin(ang);
  for (let ly = -s; ly <= s; ly++)
    for (let lx = -s * 0.45; lx <= s * 0.45; lx++) {
      const ax = Math.abs(lx), ay = Math.abs(ly);
      const edge =
        (ax > s * 0.45 - 3 || ay > s - 3) && ax <= s * 0.45 && ay <= s ||
        (ax > s * 0.22 - 2 || ay > s * 0.62 - 2) && ax <= s * 0.22 && ay <= s * 0.62;
      if (!edge) continue;
      const x = Math.round(cx + lx * cos - ly * sin);
      const y = Math.round(cy + lx * sin + ly * cos);
      set(x, y, tone); set(x + 1, y, tone); set(x, y + 1, tone);
    }
}
// the mountain of paperclips: a mound centred left, spilling to the floor
for (let i = 0; i < 900; i++) {
  const t = rnd();
  const spread = 330 * (1 - t * 0.75);
  const cx = 330 + (rnd() * 2 - 1) * spread;
  const cy = 985 - Math.pow(rnd(), 1.6) * 430 - t * 60;
  if (cy < 560) continue;
  paperclip(cx, cy, 16 + rnd() * 14, rnd() * Math.PI, rnd() < 0.5 ? STEEL : STEEL_D);
}
// loose clips scattered on the floor
for (let i = 0; i < 130; i++) {
  paperclip(40 + rnd() * 940, 950 + rnd() * 60, 13 + rnd() * 9, rnd() * Math.PI, rnd() < 0.5 ? STEEL : STEEL_D);
}

// the robot: proud, one thumb up, standing right of the pile
const BODY: RGB = [226, 232, 240];
const BODY_D: RGB = [160, 174, 192];
const INK: RGB = [23, 28, 38];
const ACCENT: RGB = [239, 68, 68];
// antenna
rect(726, 300, 734, 348, INK);
disc(730, 292, 14, ACCENT);
ring(730, 292, 14, 3, INK);
// head
rrect(628, 348, 832, 512, 42, BODY);
rrect(628, 348, 832, 512, 42, INK); // overwritten below by inner face
rrect(634, 354, 826, 506, 38, BODY);
rrect(652, 378, 808, 482, 26, [30, 41, 59]);
// happy closed eyes (upward arcs as thick dots rows) and a big smile
for (const ex of [690, 770]) {
  for (let a = 0; a <= 10; a++) {
    const x = ex - 20 + a * 4;
    const y = 424 - Math.round(Math.sin((a / 10) * Math.PI) * 12);
    disc(x, y, 5, [94, 234, 212]);
  }
}
for (let a = 0; a <= 16; a++) {
  const x = 730 - 32 + a * 4;
  const y = 446 + Math.round(Math.sin((a / 16) * Math.PI) * 16);
  disc(x, y, 5, [94, 234, 212]);
}
// ears
rect(612, 408, 630, 452, BODY_D);
rect(830, 408, 848, 452, BODY_D);
// neck + body
rect(712, 512, 748, 536, BODY_D);
rrect(640, 536, 820, 760, 36, BODY);
rrect(640, 536, 820, 760, 36, INK);
rrect(646, 542, 814, 754, 32, BODY);
// chest gauge: paperclip counter, deep in the red
rrect(676, 580, 784, 640, 12, [241, 245, 249]);
rect(684, 612, 776, 632, ACCENT);
for (let i = 0; i < 5; i++) rect(690 + i * 18, 592, 694 + i * 18, 610, INK);
// left arm down, right arm thumb-up
rrect(586, 548, 640, 720, 24, BODY_D);
disc(612, 736, 24, BODY);
rrect(820, 470, 874, 640, 24, BODY_D);
disc(847, 448, 26, BODY);
// legs + feet
rect(676, 760, 712, 850, BODY_D);
rect(748, 760, 784, 850, BODY_D);
rrect(656, 850, 724, 884, 12, INK);
rrect(736, 850, 804, 884, 12, INK);

// a delivery box at the robot's feet, still full of clips
rrect(852, 800, 1004, 912, 8, [180, 141, 96]);
rrect(852, 800, 1004, 836, 8, [205, 168, 118]);
for (let i = 0; i < 26; i++) paperclip(872 + rnd() * 112, 818 + rnd() * 70, 12 + rnd() * 8, rnd() * Math.PI, STEEL);

// ---- bitmap font (5x7) + captions ---------------------------------------------
const FONT: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11100", "10010", "10001", "10001", "10001", "10010", "11100"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  ":": ["00000", "00100", "00100", "00000", "00100", "00100", "00000"],
  "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
};
function text(str: string, cx: number, y: number, s: number, c: RGB) {
  const cell = 6 * s;
  let x = Math.round(cx - (str.length * cell - s) / 2);
  for (const ch of str) {
    const g = FONT[ch];
    if (g) {
      for (let row = 0; row < 7; row++)
        for (let col = 0; col < 5; col++)
          if (g[row][col] === "1") rect(x + col * s, y + row * s, x + col * s + s, y + row * s + s, c);
    }
    x += cell;
  }
}
function caption(str: string, cx: number, y: number, s: number) {
  for (const [dx, dy] of [[-s, 0], [s, 0], [0, -s], [0, s], [-s, -s], [s, -s], [-s, s], [s, s]])
    text(str, cx + dx, y + dy, s, INK);
  text(str, cx, y, s, [255, 255, 255]);
}
// sticky note speared on the pile: how long this has been going on
rrect(96, 520, 264, 640, 6, [253, 224, 71]);
rrect(96, 520, 264, 640, 6, INK);
rrect(100, 524, 260, 636, 5, [253, 224, 71]);
text("DAY", 180, 544, 4, INK);
text("214", 180, 584, 4, INK);
// captions
caption("I TOLD MY AI AGENT:", 512, 34, 6);
caption("'NEVER LET US RUN OUT", 512, 104, 5);
caption("OF PAPERCLIPS'", 512, 152, 5);
caption("IT HAS NOT STOPPED SINCE MARCH", 512, 928, 5);

// ---- PNG encode (deterministic) ----------------------------------------------
function crc32(buf: Buffer): number {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
const raw = Buffer.alloc((W * 3 + 1) * H);
for (let y = 0; y < H; y++) {
  raw[y * (W * 3 + 1)] = 0;
  Buffer.from(px.buffer, y * W * 3, W * 3).copy(raw, y * (W * 3 + 1) + 1);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; ihdr[9] = 2; // 8-bit RGB
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "entry.png"), png);
console.log(`wrote ${png.length} bytes to ${join(outDir, "entry.png")}`);
