#!/usr/bin/env node
/**
 * Draws the clay pictograms in assets/glyphs/ and the coach in assets/coach/ (see src/ui/glyphs.js and src/ui/coach.js).
 * They are small 3D models written as distance functions and lit like soft clay, so every picture shares one light,
 * one camera and one surface.
 *   node scripts/build-glyphs.mjs [name ...]      renders 160px WebP files, 360px for the coach (needs `cwebp` from libwebp on the PATH)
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
/** An egg: radii a, b, c. The distance is close enough for the small steps the renderer takes. */
const egg = (x, y, z, a, b, c) => { const k = sqrt((x / a) ** 2 + (y / b) ** 2 + (z / c) ** 2), g = sqrt((x / a / a) ** 2 + (y / b / b) ** 2 + (z / c / c) ** 2); return k < 1e-4 ? -min(a, b, c) : k * (k - 1) / g; };
/** Like rod, but it gets thinner or thicker: radius r at the first end, q at the second. */
const taper = (x, y, z, ax, ay, az, r, bx, by, bz, q) => { const px = x - ax, py = y - ay, pz = z - az, vx = bx - ax, vy = by - ay, vz = bz - az, t = min(1, max(0, (px * vx + py * vy + pz * vz) / (vx * vx + vy * vy + vz * vz))); return ball(px - vx * t, py - vy * t, pz - vz * t, r + (q - r) * t); };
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
/** Carves b out of a with a soft edge. */
const carve = (a, b, k) => -soft(-a, b, k);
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
const C = { cobalt: '#2f63f5', yellow: '#ffc21f', amber: '#e39a12', cream: '#f6ecd8', coral: '#e4563f', gold: '#f4b13e', blue: '#4a8be0', sky: '#cfe2fb', navy: '#27497f', teal: '#2a9f93', ink: '#214a47', wood: '#8d5a36', orange: '#f2752c', sun: '#ffcf52', milk: '#fbf6ea', blush: '#f0c4ad', sand: '#ecd6b4', dark: '#1b2130', white: '#ffffff' };
let m = '';
const pick = (d, a, c) => { if (a < d) { m = c; return a; } return d; };
const MODELS = {
  // An open book with a pawn on it.
  learn(x, y, z) {
    let d = 9; const a = .3, ux = abs(x) * cos(a) + (z + .1) * sin(a), uz = (z + .1) * cos(a) - abs(x) * sin(a);
    d = pick(d, box(ux - .47, y + .02, uz, .5, .7, .075, .07), C.yellow);
    d = pick(d, box(ux - .44, y - .01, uz - .12, .43, .61, .09, .08), C.cream);
    return pick(d, pawn(x / 1.32, (y + .86) / 1.32, (z - .5) / 1.32) * 1.32, C.cobalt);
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
    d = pick(d, slab(poly(x, y, [[-.7, -.5], [-.8, .32], [-.36, -.06], [0, .54], [.36, -.06], [.8, .32], [.7, -.5]]) - .06, Z, .13, .1) * .85, C.yellow);
    d = pick(d, box(x, y + .52, Z - .03, .76, .15, .17, .12) * .85, C.amber);
    for (const [bx, by, r] of [[-.82, .42, .14], [0, .66, .16], [.82, .42, .14]]) d = pick(d, ball(x - bx, y - by, Z, r) * .85, C.yellow);
    for (const [bx, c] of [[-.42, C.cobalt], [0, C.coral], [.42, C.cobalt]]) d = pick(d, (ball((x - bx) / 1.15, (y + .52) / .9, Z - .17, .085)) * .8, c);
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
  // A pawn that fell over on its square: a blunder.
  blunder(x, y, z) {
    const a = .42, Y = y * cos(a) + z * sin(a), Z = z * cos(a) - y * sin(a); let d = 9;
    d = pick(d, box(x, Y + .52, Z, .92, .13, .72, .1), C.navy);
    d = pick(d, box(x, Y + .38, Z, .74, .05, .54, .04), C.cream);
    // The pawn lies on the rim of its foot and on its head.
    const t = 1.42, k = 1.62, X = x + .72, V = Y + .02, u = (X * sin(t) + V * cos(t)) / k, v = (V * sin(t) - X * cos(t)) / k;
    return pick(d, pawn(v, u, (Z - .06) / k) * k, C.coral);
  },
  // A present: the chance the opponent hands you.
  gift(x, y, z) {
    const a = .5, X = x * cos(a) - z * sin(a), Z = z * cos(a) + x * sin(a), Y = y + .16; let d = 9;
    d = pick(d, box(X, Y + .2, Z, .6, .5, .6, .08), C.cobalt);
    d = pick(d, box(X, Y - .3, Z, .68, .15, .68, .07), C.cobalt);
    d = pick(d, min(box(X, Y + .2, Z, .13, .52, .63, .04), box(X, Y + .2, Z, .63, .52, .13, .04)), C.yellow);
    d = pick(d, min(box(X, Y - .3, Z, .14, .175, .705, .05), box(X, Y - .3, Z, .705, .175, .14, .05)), C.yellow);
    for (const s of [-1, 1]) { const u = (x - s * .24) * .8 + s * (Y - .66) * .6, v = (Y - .66) * .8 - s * (x - s * .24) * .6; d = pick(d, (len2(len2(u, v * 1.7) - .19, z) - .075) * .7, C.yellow); }
    return pick(d, ball(x, Y - .53, z, .12), C.amber);
  },
  // A cup, for the games you were winning.
  trophy(x, y, z) {
    let d = 9; const r = len2(x, z), t = min(1, max(0, (y + .1) / .8)), R = .2 + .36 * sqrt(t);
    d = pick(d, max(slab(r - R, y - .3, .44, .05), -(max(r - R + .1, .34 - y))) * .8, C.yellow);
    d = pick(d, len2(max(r - .53, 0), y - .72) - .07, C.yellow);
    d = pick(d, soft(slab(r - .1, y + .3, .24, .04), slab(r - .28, y + .5, .07, .06), .12), C.yellow);
    d = pick(d, slab(r - .42, y + .74, .19, .06), C.cobalt);
    d = pick(d, box(x, y + .74, z - .38, .2, .08, .07, .03), C.sun);
    for (const s of [-1, 1]) d = pick(d, max((len2(len2((x - s * .56) / 1.05, (y - .36) / 1.15) - .235, z) - .07), -(s * x - .42)), C.amber);
    // A star on the front
    const w = y - .34, sec = 2 * PI / 5, f = abs(((Math.atan2(x, w) % sec) + sec * 1.5) % sec - sec / 2), l = len2(x, w);
    d = pick(d, slab(l * sin(f) * .62 + (l * cos(f) - .19) * .42, z - sqrt(max(0, R * R - x * x)), .035, .02) * .7, C.cream);
    return d;
  },
  // A signpost: which way now?
  sign(x, y, z) {
    let d = 9;
    d = pick(d, rod(x, y, z, 0, -.8, 0, 0, .84, 0, .085), C.wood);
    d = pick(d, slab(len2(x, z) - .42, y + .82, .1, .08), C.teal);
    const plank = (X, Y, a) => { const u = X * cos(a) + Y * sin(a), v = Y * cos(a) - X * sin(a); return slab(poly(u, v, [[-.6, -.2], [.5, -.2], [.78, 0], [.5, .2], [-.6, .2]]) - .04, z - .12, .085, .06); };
    d = pick(d, plank(x - .06, y - .44, .1), C.cobalt);
    d = pick(d, plank(-(x + .06), y + .08, .08), C.yellow);
    return d;
  },
  // A chess clock with one side running out.
  clock(x, y, z) {
    let d = 9; const Y = y + .1;
    d = pick(d, box(x, Y, z, .94, .52, .3, .14), C.cobalt);
    d = pick(d, box(x, Y + .54, z, .84, .08, .26, .05), C.navy);
    for (const s of [-1, 1]) {
      d = pick(d, disc(x - s * .44, Y, z - .28, .36, .07, .04), C.cream);
      d = pick(d, disc(x - s * .44, Y, z - .37, .045, .03, .015), C.dark);
      const a = s < 0 ? -.35 : 2.3; d = pick(d, rod(x, Y, z, s * .44, 0, .37, s * .44 + sin(a) * .23, cos(a) * .23, .37, .035), s < 0 ? C.coral : C.dark);
      d = pick(d, rod(x, Y, z, s * .44, 0, .37, s * .44, .17, .37, .035), s < 0 ? C.coral : C.dark);
      d = pick(d, rod(x, Y, z, s * .44, .5, 0, s * .44, s < 0 ? .58 : .7, 0, .13), C.yellow);
    }
    return d;
  },
};

/**
 * Dart, the coach: a chess knight with a cap on backwards and a whistle, in the colours of the logo. The options move the
 * eyes, brows and mouth. The head is modelled looking at the viewer and then turned, so he looks towards what he says.
 * Eyes, brows and mouth are flat shapes laid on the clay (`on`), so they always follow it. `lift` raises the foot (a short
 * neck and a big head, for small sizes) and `zoom` and `up` frame him.
 */
const oval = (x, y, a, b) => { const k = len2(x / a, y / b), g = len2(x / a / a, y / b / b); return k < 1e-4 ? -min(a, b) : k * (k - 1) / g; };
const on = (outline, surface, thick, k = .03) => carve(outline, -(surface - thick), k);
const dart = ({ yaw = .3, nod = -.1, look = [0, 0], brow = [0, 0, 0], lid = 0, shut = false, mouth = 'smile', zoom = 1, up = 0, lift = 0 } = {}) => {
  const cA = cos(yaw), sA = sin(yaw), cN = cos(nod), sN = sin(nod);
  return (px, py, pz) => {
    const x = px / zoom, y = py / zoom - up, z = pz / zoom;
    let d = 9;
    // The foot of the chess piece
    const r = len2(x, z), flat = (y0, R, h) => { const a = r - R + h, b = abs(y - y0); return len2(max(a, 0), b) - h; };
    d = pick(d, flat(-.86 + lift, .66, .1), C.cobalt);
    d = pick(d, flat(-.7 + lift, .53, .07), C.yellow);
    // Into the frame of the head, which turns and nods around the neck
    const X = x * cA - z * sA, Z0 = z * cA + x * sA, Y0 = y - .14, Y = Y0 * cN + Z0 * sN, Z = Z0 * cN - Y0 * sN, ax = abs(X);
    // Neck, chest, skull and muzzle in one piece of clay
    let h = taper(X, y, Z0, 0, -.62 + lift, -.02, .4, 0, .0, -.1, .3);
    h = soft(h, egg(X, y + .5 - lift, Z0 - .1, .36, .27, .3), .14);
    h = soft(h, egg(X, Y - .06, Z + .02, .47, .42, .42), .12);
    h = soft(h, taper(X, Y, Z, 0, -.03, .2, .3, 0, -.2, .52, .23), .16);
    d = pick(d, h, C.milk);
    // The nose, with nostrils and a mouth
    const nose = egg(X, Y + .215, Z - .585, .26, .205, .21);
    d = pick(d, nose, C.sand);
    d = pick(d, on(oval(ax - .11, Y + .135, .036, .05), nose, .012, .02), C.dark);
    if (mouth === 'smile') d = pick(d, on(max(abs(len2(X, Y + .195) - .115) - .018, Y + .235), nose, .012, .02), C.dark);
    else if (mouth === 'open') { d = pick(d, on(max(oval(X, Y + .235, .135, .12), Y + .235), nose, .012, .02), C.dark); d = pick(d, on(max(oval(X, Y + .335, .075, .045), Y + .3), nose, .02, .02), C.coral); }
    else d = pick(d, on(abs(Y + .3 - X * .12) - .016 + max(0, ax - .075) * 2, nose, .012, .02), C.dark);
    // Mane: lumps down the back of the neck
    for (const [my, mz, mr] of [[.2, -.44, .17], [-.04, -.5, .18], [-.28, -.47, .165], [-.5, -.38, .14]]) if (my > -.6 + lift) d = pick(d, egg(X * .82, y - my, Z0 - mz, mr, mr * .9, mr), C.yellow);
    // Ears, through the cap
    const ex = ax - .33, ey = Y - .5, ez = Z + .06, eu = ex * .93 - ey * .37, ev = ey * .93 + ex * .37;
    d = pick(d, taper(eu, ev, ez, 0, -.12, 0, .14, 0, .21, .01, .05), C.milk);
    d = pick(d, taper(eu, ev, ez - .085, 0, -.02, 0, .075, 0, .15, 0, .025), C.blush);
    // The cap, on backwards: a crown with a gap at the front, a band, a button and the peak behind
    const ct = cos(.24), st = sin(.24), ky = Y - .15, kz = Z + .05, cv = ky * ct - kz * st, cw = kz * ct + ky * st;
    let cap = max(egg(X, cv, cw, .505, .44, .49), -cv + .14);
    cap = carve(cap, egg(X, cv - .12, cw - .48, .16, .115, .13), .04);
    d = pick(d, cap, C.cobalt);
    d = pick(d, slab(len2(X, cw) - .5, cv - .15, .042, .037), C.cobalt);
    d = pick(d, slab(max(len2(X, cw + .3) - .46, cw + .3), cv - .15 - (cw + .4) * .12 + X * X * .35, .035, .03) * .8, C.yellow);
    d = pick(d, ball(X, cv - .44, cw, .055), C.yellow);
    // A forelock through the gap of the cap, falling to one side
    const lock = (ax2, r1, bx, by, r2) => taper(X, cv, cw, ax2, .2, .43, r1, bx, by, .5, r2);
    d = pick(d, soft(soft(lock(-.02, .075, .13, .06, .042), lock(.03, .07, .02, .045, .036), .04), lock(-.06, .065, -.08, .07, .03), .04), C.yellow);
    // Eyes and brows
    if (Z > 0) for (const s of [-1, 1]) {
      const qx = X - s * .225, qy = Y - .075;
      if (shut) d = pick(d, on(max(abs(len2(qx, qy + .045) - .09) - .022, -qy - .03), h, .022, .02), C.dark);
      else {
        d = pick(d, on(max(oval(qx, qy, .088, .125), qy - .125 + lid * .15), h, .03), C.dark);
        const lx = qx + .03 - look[0] * .035, ly = qy - .045 + lid * .06 - look[1] * .04;
        d = pick(d, on(oval(lx, ly, .032, .038), h, .046, .015), C.white);
        d = pick(d, on(oval(lx - .05, ly + .1, .015, .018), h, .042, .01), C.white);
      }
      const b = brow[s < 0 ? 0 : 1] * .05, t = (brow[2] || 0) * .35, ux = X - s * .235, uy = Y - .245 - b, k = min(.082, max(-.082, ux));
      d = pick(d, on(len2(ux - k, uy + k * k * 2.2 - s * k * t) - .03, h, .034, .025), C.amber);
    }
    // A whistle on a cord
    d = pick(d, len2(len2(X, Z0 - .02) - .4, y + .42 - lift + Z0 * .35) - .026, C.cobalt);
    const wx = X + .02, wy = y + .62 - lift, wz = Z0 - .47, u = wx * .88 - wy * .47, v = wy * .88 + wx * .47;
    d = pick(d, disc(u, v, wz, .1, .065, .03), C.coral);
    d = pick(d, box(u - .13, v - .062, wz, .1, .038, .055, .02), C.coral);
    d = pick(d, disc(u, v, wz - .05, .042, .02, .01), C.dark);
    return d * .88 * zoom;
  };
};
/** The coach's faces, drawn larger into assets/coach/. */
const COACH = {
  hi: dart({ look: [.4, .05], brow: [.2, .6, .1] }),
  look: dart({ yaw: .4, nod: 0, look: [.9, -.7], brow: [-.3, .7, -.4], lid: .45, mouth: 'flat' }),
  glad: dart({ yaw: .26, nod: -.16, shut: true, brow: [.8, .8, 0], mouth: 'open' }),
};
/** Small, for the sidebar and beside his words in a lesson: a big head on a short neck. */
MODELS.coach = dart({ yaw: .12, nod: -.12, look: [.3, .05], brow: [.3, .5, .1], lift: .36, zoom: 1.32, up: -.15 });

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

/** `slim` is the part of the width that is kept, in the middle: Dart is taller than he is wide. */
function render(model, size, aa, slim = 1) {
  const W = Math.round(size * slim), px = Buffer.alloc(W * size * 4), out = [0, 0, 0], view = 1.06, from = (size - W) / 2;
  for (let j = 0; j < size; j++) for (let n = 0; n < W; n++) {
    const i = n + from;
    let r = 0, g = 0, b = 0, a = 0;
    for (let k = 0; k < aa * aa; k++) {
      const u = ((i + ((k % aa) + .5) / aa) / size * 2 - 1) * view, v = (1 - (j + (Math.floor(k / aa) + .5) / aa) / size * 2) * view;
      if (abs(u) > 1.05 || abs(v) > 1.05) continue;
      if (shade(model, ...turn(u, v, 2.4), out)) { r += out[0]; g += out[1]; b += out[2]; a++; }
    }
    const o = (j * W + n) * 4; if (!a) continue;
    for (let c = 0; c < 3; c++) px[o + c] = min(255, Math.round(pow(min(1, [r, g, b][c] / a), 1 / 2.2) * 255));
    px[o + 3] = Math.round(a / (aa * aa) * 255);
  }
  return px;
}

/** A plain RGBA PNG. */
function png(px, size, W = px.length / 4 / size) {
  const crc = b => { let c = ~0; for (const v of b) { c ^= v; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1; } return ~c >>> 0; };
  const part = (type, data) => { const h = Buffer.alloc(4), t = Buffer.concat([Buffer.from(type), data]), e = Buffer.alloc(4); h.writeUInt32BE(data.length); e.writeUInt32BE(crc(t)); return Buffer.concat([h, t, e]); };
  const head = Buffer.alloc(13); head.writeUInt32BE(W, 0); head.writeUInt32BE(size, 4); head.set([8, 6, 0, 0, 0], 8);
  const rows = Buffer.concat(Array.from({ length: size }, (_, j) => Buffer.concat([Buffer.from([0]), px.subarray(j * W * 4, (j + 1) * W * 4)])));
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part('IHDR', head), part('IDAT', zlib.deflateSync(rows, { level: 9 })), part('IEND', Buffer.alloc(0))]);
}

const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : args.splice(i, 2)[1]; };
const preview = opt('--png', ''), px = +opt('--size', 0), aa = +opt('--aa', 4);
const assets = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../assets');
for (const name of args.length ? args : [...Object.keys(MODELS), ...Object.keys(COACH)]) {
  const model = MODELS[name] || COACH[name], size = px || (MODELS[name] ? 160 : 360), out = path.join(assets, MODELS[name] ? 'glyphs' : 'coach');
  const file = path.join(preview || os.tmpdir(), `${name}.png`), t0 = Date.now();
  fs.writeFileSync(file, png(render(model, size, aa, COACH[name] ? .72 : 1), size));
  if (!preview) {
    fs.mkdirSync(out, { recursive: true });
    execFileSync('cwebp', ['-quiet', '-q', '88', '-alpha_q', '95', '-m', '6', file, '-o', path.join(out, `${name}.webp`)]); fs.unlinkSync(file);
  }
  console.log(name, `${Date.now() - t0} ms`);
}
