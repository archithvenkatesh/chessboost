#!/usr/bin/env node
/**
 * Draws the clay pictograms in assets/glyphs/ (see src/ui/glyphs.js). They are small 3D models written as distance
 * functions and lit like soft clay, so every icon shares one light, one camera and one surface.
 *   node scripts/build-glyphs.mjs [name ...]      renders 160px WebP files (needs `cwebp` from libwebp on the PATH)
 *   node scripts/build-glyphs.mjs --png <folder> [--size 96] [--aa 2] [name ...]      quick PNG previews
 * Axes: x right, y up, z towards the viewer; a model fits in -1..1. To change an icon, edit its model below.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const { abs, max, min, sqrt, sin, cos, PI, pow } = Math;

/* ---------- Shapes: distance from a point to a surface ---------- */
const len2 = (a, b) => sqrt(a * a + b * b);
const ball = (x, y, z, r) => sqrt(x * x + y * y + z * z) - r;
const box = (x, y, z, w, h, d, r) => { const a = abs(x) - w + r, b = abs(y) - h + r, c = abs(z) - d + r, p = max(a, 0), q = max(b, 0), s = max(c, 0); return sqrt(p * p + q * q + s * s) + min(max(a, b, c), 0) - r; };
/** Flat cylinder facing the viewer: radius R, half depth d, edge rounding r. */
const disc = (x, y, z, R, d, r) => slab(len2(x, y) - R, z, d, r);
/** Any flat outline (signed distance `o`) given depth and round edges. */
const slab = (o, z, d, r) => { const a = o + r, b = abs(z) - d + r; return min(max(a, b), 0) + len2(max(a, 0), max(b, 0)) - r; };
const ring = (x, y, z, R, r) => len2(len2(x, y) - R, z) - r;
const rod = (x, y, z, ax, ay, az, bx, by, bz, r) => { const px = x - ax, py = y - ay, pz = z - az, vx = bx - ax, vy = by - ay, vz = bz - az, t = min(1, max(0, (px * vx + py * vy + pz * vz) / (vx * vx + vy * vy + vz * vz))); return ball(px - vx * t, py - vy * t, pz - vz * t, r); };
/** Soft join, like two lumps of clay pressed together. */
const soft = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; };
/** A chain of lumps [x, y, radius], each running into the next. */
function lick(x, y, z, p) {
  let d = 9;
  for (let i = 1; i < p.length; i++) {
    const [ax, ay, ar] = p[i - 1], [bx, by, br] = p[i], vx = bx - ax, vy = by - ay, t = min(1, max(0, ((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy)));
    d = soft(d, ball(x - ax - vx * t, y - ay - vy * t, z, ar + (br - ar) * t), .05);
  }
  return d;
}
function poly(x, y, p) {
  let d = 1e9, s = 1;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [ax, ay] = p[i], [bx, by] = p[j], ex = bx - ax, ey = by - ay, wx = x - ax, wy = y - ay, t = min(1, max(0, (wx * ex + wy * ey) / (ex * ex + ey * ey))), qx = wx - ex * t, qy = wy - ey * t;
    d = min(d, qx * qx + qy * qy);
    const a = y >= ay, b = y < by, c = ex * wy > ey * wx;
    if ((a && b && c) || (!a && !b && !c)) s = -s;
  }
  return s * sqrt(d);
}
/** A chess pawn standing on y = 0, one unit tall. */
function pawn(x, y, z) {
  const r = len2(x, z), flat = (y0, R, h) => { const a = r - R + h, b = abs(y - y0) ; return len2(max(a, 0), b) - h; };
  const t = min(1, max(0, (y - .12) / .5)), cone = max((r - (.235 - .135 * t * (2 - t))) * .9, abs(y - .37) - .27);
  return min(soft(soft(flat(.075, .36, .075), flat(.19, .27, .05), .06), cone, .1), flat(.64, .215, .04), ball(x, y - .82, z, .205));
}

/* ---------- Models: d = distance, m = colour ---------- */
const C = { jade: '#1fa67e', jade2: '#0f7a5b', cream: '#f6ecd8', coral: '#e4563f', gold: '#f4b13e', gold2: '#e2952a', blue: '#4a8be0', sky: '#cfe2fb', navy: '#27497f', teal: '#2a9f93', ink: '#214a47', wood: '#8d5a36', orange: '#f2752c', sun: '#ffcf52' };
let m = '';
const pick = (d, a, c) => { if (a < d) { m = c; return a; } return d; };
const MODELS = {
  // An open book with a pawn on it.
  learn(x, y, z) {
    let d = 9; const s = x < 0 ? -1 : 1, a = .3, ux = abs(x) * cos(a) + (z + .1) * sin(a), uz = (z + .1) * cos(a) - abs(x) * sin(a);
    d = pick(d, box(ux - .47, y + .02, uz, .5, .7, .075, .07), C.jade2);
    d = pick(d, box(ux - .44, y - .01, uz - .12, .43, .61, .09, .08), C.cream);
    return pick(d, pawn(x / 1.32, (y + .86) / 1.32, (z - .5) / 1.32) * 1.32, s && C.jade);
  },
  // A target with a dart in the middle.
  train(x, y, z) {
    const X = x + .08, Y = y + .08; let d = 9;
    d = pick(d, disc(X, Y, z, .84, .12, .1), C.coral);
    d = pick(d, disc(X, Y, z - .1, .59, .08, .06), C.cream);
    d = pick(d, disc(X, Y, z - .18, .34, .08, .06), C.coral);
    d = pick(d, rod(X, Y, z, 0, 0, .26, .62, .62, .66, .058), C.wood);
    // Two crossed fins at the end of the shaft.
    const u = (X * .62 + Y * .62 + (z - .26) * .4) / .964, v = (X - Y) * .7071, w = (z - .26 - u * .415) * .91;
    return pick(d, min(box(u - .98, v, w, .2, .19, .045, .04), box(u - .98, v, w, .2, .045, .19, .04)), C.gold);
  },
  // A chessboard under a magnifying glass.
  games(x, y, z) {
    let d = 9; const X = x + .1, Y = y - .1;
    d = pick(d, box(X, Y, z, .8, .8, .11, .1), C.navy);
    const g = .37, i = min(1.5, max(-1.5, Math.round(X / g - .5) + .5)), j = min(1.5, max(-1.5, Math.round(Y / g - .5) + .5));
    d = pick(d, box(X - i * g, Y - j * g, z - .11, .168, .168, .06, .045), (i + j) % 2 === 0 ? C.blue : C.cream);
    const mx = x - .3, my = y + .3, mz = z - .42;
    d = pick(d, disc(mx, my, mz, .4, .03, .03), C.sky);
    d = pick(d, rod(x, y, z, .62, -.62, .42, .86, -.86, .42, .115), C.coral);
    return pick(d, ring(mx, my, mz, .42, .09), C.gold);
  },
  // A compass.
  explorer(x, y, z) {
    let d = 9;
    d = pick(d, disc(x, y, z, .9, .14, .12), C.teal);
    d = pick(d, disc(x, y, z - .12, .68, .05, .03), C.cream);
    d = pick(d, ring(x, y, z - .13, .77, .115), C.teal);
    const a = -.62, u = x * cos(a) + y * sin(a), v = y * cos(a) - x * sin(a), o = (abs(u) / .2 + abs(v) / .56 - 1) * .185;
    d = pick(d, slab(o, z - .25, .06, .035), v > 0 ? C.coral : C.ink);
    return pick(d, ball(x, y, z - .3, .09), C.gold);
  },
  // A crown, for Pro.
  pro(x, y, z) {
    const Z = z + .32 * x * x - .1; let d = 9;
    d = pick(d, slab(poly(x, y, [[-.7, -.5], [-.8, .32], [-.36, -.06], [0, .54], [.36, -.06], [.8, .32], [.7, -.5]]) - .06, Z, .13, .1) * .85, C.gold);
    d = pick(d, box(x, y + .52, Z - .03, .76, .15, .17, .12) * .85, C.gold2);
    for (const [bx, by, r] of [[-.82, .42, .14], [0, .66, .16], [.82, .42, .14]]) d = pick(d, ball(x - bx, y - by, Z, r) * .85, C.gold);
    for (const [bx, c] of [[-.42, C.jade], [0, C.coral], [.42, C.jade]]) d = pick(d, (ball((x - bx) / 1.15, (y + .52) / .9, Z - .17, .085)) * .8, c);
    return d;
  },
  // A flame, for the streak.
  flame(x, y, z) {
    const q = z / .5; let d = 9;
    const o = soft(soft(lick(x, y, q, [[0, -.34, .55], [-.05, .04, .41], [.02, .36, .23], [.16, .64, .1], [.2, .9, .015]]),
      lick(x, y, q, [[-.26, -.3, .34], [-.47, -.02, .17], [-.5, .3, .02]]), .1), lick(x, y, q, [[.28, -.3, .32], [.49, -.04, .15], [.56, .2, .02]]), .1);
    d = pick(d, o * .5, C.orange);
    return pick(d, lick(x, y, (z - .21) / .5, [[0, -.5, .29], [-.02, -.24, .18], [.05, .06, .02]]) * .5, C.sun);
  },
};

/* ---------- Light and camera ---------- */
const rgb = h => [1, 3, 5].map(i => pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));
const RGB = Object.fromEntries(Object.values(C).map(h => [h, rgb(h)]));
const TILT = { yaw: .2, pitch: .2 }, KEY = [-.46, .72, .6];
const cy = cos(TILT.yaw), sy = sin(TILT.yaw), cp = cos(TILT.pitch), sp = sin(TILT.pitch);
/** From the camera's axes to the model's. */
const turn = (x, y, z) => { const Y = y * cp + z * sp, Z = z * cp - y * sp; return [x * cy - Z * sy, Y, Z * cy + x * sy]; };
const unit = v => { const l = sqrt(v[0] ** 2 + v[1] ** 2 + v[2] ** 2); return v.map(a => a / l); };
const L = unit(turn(...unit(KEY))), F = unit(turn(.8, -.1, .5)), V = turn(0, 0, 1), UP = turn(0, 1, 0), H = unit(L.map((a, i) => a + V[i]));
/** Smooth random values, for a surface that was shaped by hand. */
const rnd = (a, b, c) => { let n = Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ Math.imul(c, 1274126177); n = Math.imul(n ^ (n >>> 13), 1103515245); return ((n ^ (n >>> 16)) >>> 0) / 4294967296 - .5; };
function noise(x, y, z) {
  const a = Math.floor(x), b = Math.floor(y), c = Math.floor(z), e = t => t * t * (3 - 2 * t), u = e(x - a), v = e(y - b), w = e(z - c), mix = (p, q, t) => p + (q - p) * t;
  const row = (j, k) => mix(rnd(a, b + j, c + k), rnd(a + 1, b + j, c + k), u);
  return mix(mix(row(0, 0), row(1, 0), v), mix(row(0, 1), row(1, 1), v), w);
}
const lumps = (x, y, z) => (sin(5.1 * x + 1.3 * y) * sin(4.3 * y - 2.1 * z + .7) + .5 * sin(8 * x - 5 * z) * sin(7 * y + 4 * x + 1.9)) * .006;
const grain = (x, y, z) => noise(x * 13 + 40, y * 13 + 40, z * 13 + 40) * .007 + noise(x * 31 + 90, y * 31 + 90, z * 31 + 90) * .0022;

function shade(model, ox, oy, oz, out) {
  const f = (x, y, z) => model(x, y, z) + lumps(x, y, z);
  let t = 0, d = 0, i = 0;
  for (; i < 90 && t < 5; i++) { d = f(ox - V[0] * t, oy - V[1] * t, oz - V[2] * t); if (d < .0015) break; t += d * .82; }
  if (d >= .0015) return false;
  const x = ox - V[0] * t, y = oy - V[1] * t, z = oz - V[2] * t; model(x, y, z);
  const base = RGB[m], e = .012, g = (a, b, c) => f(a, b, c) + grain(a, b, c);
  const n = unit([g(x + e, y, z) - g(x - e, y, z), g(x, y + e, z) - g(x, y - e, z), g(x, y, z + e) - g(x, y, z - e)]);
  const dot = a => n[0] * a[0] + n[1] * a[1] + n[2] * a[2];
  let ao = 0, w = 1; for (let k = 1; k <= 5; k++) { const h = .045 * k; ao += (h - f(x + n[0] * h, y + n[1] * h, z + n[2] * h)) * w; w *= .72; }
  ao = max(.28, 1 - 2.6 * max(ao, 0));
  let sh = 1; for (let s = .03, k = 0; k < 26 && s < 1.6; k++) { const h = f(x + n[0] * .02 + L[0] * s, y + n[1] * .02 + L[1] * s, z + n[2] * .02 + L[2] * s); sh = min(sh, 5.5 * h / s); if (sh < .02) break; s += min(.12, max(.02, h)); }
  sh = max(0, sh); sh = sh * sh * (3 - 2 * sh);
  const key = max(0, (dot(L) + .22) / 1.22) * (.16 + .84 * sh), sky = .5 + .5 * dot(UP), fill = max(0, dot(F)), rim = pow(1 - max(0, dot(V)), 3), gloss = pow(max(0, dot(H)), 16) * sh;
  for (let c = 0; c < 3; c++) {
    const warm = [1.04, 1, .93][c], cool = [.86, .95, 1.1][c], b = base[c];
    out[c] = b * (1.3 * key * warm + (.32 * sky + .12) * ao * cool + .12 * fill * ao) + b * b * .1 * (1 - sh) + .05 * rim * ao + .075 * gloss;
  }
  return true;
}

function render(model, size, aa) {
  const px = Buffer.alloc(size * size * 4), out = [0, 0, 0], view = 1.06;
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    let r = 0, g = 0, b = 0, a = 0;
    for (let k = 0; k < aa * aa; k++) {
      const u = ((i + ((k % aa) + .5) / aa) / size * 2 - 1) * view, v = (1 - (j + (Math.floor(k / aa) + .5) / aa) / size * 2) * view;
      if (abs(u) > 1.05 || abs(v) > 1.05) continue;
      if (shade(model, ...turn(u, v, 2.4), out)) { r += out[0]; g += out[1]; b += out[2]; a++; }
    }
    const o = (j * size + i) * 4; if (!a) continue;
    for (let c = 0; c < 3; c++) px[o + c] = min(255, Math.round(pow(min(1, [r, g, b][c] / a), 1 / 2.2) * 255));
    px[o + 3] = Math.round(a / (aa * aa) * 255);
  }
  return px;
}

/** A plain RGBA PNG. */
function png(px, size) {
  const crc = b => { let c = ~0; for (const v of b) { c ^= v; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1; } return ~c >>> 0; };
  const part = (type, data) => { const h = Buffer.alloc(4), t = Buffer.concat([Buffer.from(type), data]), e = Buffer.alloc(4); h.writeUInt32BE(data.length); e.writeUInt32BE(crc(t)); return Buffer.concat([h, t, e]); };
  const head = Buffer.alloc(13); head.writeUInt32BE(size, 0); head.writeUInt32BE(size, 4); head.set([8, 6, 0, 0, 0], 8);
  const rows = Buffer.concat(Array.from({ length: size }, (_, j) => Buffer.concat([Buffer.from([0]), px.subarray(j * size * 4, (j + 1) * size * 4)])));
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part('IHDR', head), part('IDAT', zlib.deflateSync(rows, { level: 9 })), part('IEND', Buffer.alloc(0))]);
}

const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : args.splice(i, 2)[1]; };
const preview = opt('--png', ''), size = +opt('--size', 160), aa = +opt('--aa', 4);
const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../assets/glyphs');
for (const name of args.length ? args : Object.keys(MODELS)) {
  const file = path.join(preview || os.tmpdir(), `${name}.png`), t0 = Date.now();
  fs.writeFileSync(file, png(render(MODELS[name], size, aa), size));
  if (!preview) {
    fs.mkdirSync(out, { recursive: true });
    execFileSync('cwebp', ['-quiet', '-q', '88', '-alpha_q', '95', '-m', '6', file, '-o', path.join(out, `${name}.webp`)]); fs.unlinkSync(file);
  }
  console.log(name, `${Date.now() - t0} ms`);
}
