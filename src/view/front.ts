// A tenement in Kraków, built once for a wide screen and once for a tall one: the front, the houses next door,
// and everything that stands on the street.
import { BoxGeometry, CanvasTexture, ConeGeometry, SRGBColorSpace, SphereGeometry } from 'three';
import type { Facade } from '../facade.ts';
import { rng as makeRng } from '../rng.ts';
import { FLATS } from '../rules.ts';
import { BASE } from '../desk.ts';
import { GLOW, KNIT, Kit, LEAF, METAL, PAINT, PANE, SIGN, STONE, SUGAR, WALL, WOOD, type Joint, type V3 } from './kit.ts';

const TRIM = 0xb9a78d;
const PLASTER = 0xa8705a;
const DARK = 0x1c1d26;
/** What a GLOW listens to when it is not a window. */
export const STREET = 24;
export const HAZARD = 25;
export const ALWAYS = 26;

type Rect = [number, number, number, number];
const cells: Record<string, Rect> = { hours: [0.5, 0.0, 1, 0.25], gate: [0.5, 0.25, 0.75, 0.375], poster: [0.5, 0.375, 0.6875, 0.625], street: [0.75, 0.25, 1, 0.3125], plate: [0.75, 0.3125, 1, 0.375], notice: [0.6875, 0.375, 0.875, 0.625] };
const number = (i: number): Rect => [(i % 4) * 0.125, Math.floor(i / 4) * 0.125, (i % 4) * 0.125 + 0.125, Math.floor(i / 4) * 0.125 + 0.125];

/** House numbers and notices, all on one sheet. */
export function signs(): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const t = new CanvasTexture(c);
  t.flipY = false;
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  const draw = (): void => {
    const g = c.getContext('2d')!;
    g.clearRect(0, 0, 1024, 1024);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const enamel = (x: number, y: number, w: number, h: number, r: number): void => {
      g.fillStyle = '#143c9a';
      g.beginPath();
      g.roundRect(x + 2, y + 2, w - 4, h - 4, r);
      g.fill();
      g.strokeStyle = '#f4f3ea';
      g.lineWidth = Math.max(3, h * 0.035);
      g.beginPath();
      g.roundRect(x + 7, y + 7, w - 14, h - 14, r * 0.7);
      g.stroke();
      g.fillStyle = '#f8f7f0';
    };
    for (let i = 0; i < FLATS; i++) {
      const [u, v] = number(i);
      enamel(u * 1024, v * 1024, 128, 128, 16);
      g.font = '700 88px "Barlow Condensed", sans-serif';
      g.fillText(String(i + 1), u * 1024 + 64, v * 1024 + 70);
    }
    const hours = cells['hours']!;
    g.fillStyle = '#f1ead8';
    g.fillRect(hours[0] * 1024, 0, 512, 256);
    g.strokeStyle = '#a51d24';
    g.lineWidth = 12;
    g.strokeRect(hours[0] * 1024 + 14, 14, 484, 228);
    g.fillStyle = '#a51d24';
    g.font = '700 74px "Barlow Condensed", sans-serif';
    g.fillText('QUIET HOURS', 768, 80);
    g.font = '700 104px "Barlow Condensed", sans-serif';
    g.fillText('22:00 – 6:00', 768, 172);
    enamel(512, 256, 256, 128, 14);
    g.font = '700 108px "Barlow Condensed", sans-serif';
    g.fillText('24', 640, 326);
    enamel(768, 256, 256, 64, 8);
    g.font = '700 38px "Barlow Condensed", sans-serif';
    g.fillText('ul. Kolędowa', 896, 290);
    g.fillStyle = '#e9e9e2';
    g.fillRect(768, 320, 256, 64);
    g.fillStyle = '#15161a';
    g.font = '700 52px "Barlow Condensed", sans-serif';
    g.fillText('KR 24126', 900, 354);
    g.fillStyle = '#1d4fae';
    g.fillRect(768, 320, 24, 64);
    // Posters by the gate.
    g.fillStyle = '#e8b04a';
    g.fillRect(512, 384, 192, 256);
    g.fillStyle = '#3a1420';
    g.font = '700 46px "Barlow Condensed", sans-serif';
    ['CHOIR', 'PRACTICE'].forEach((s, i) => g.fillText(s, 608, 430 + i * 44));
    g.fillStyle = '#b3262c';
    g.save();
    g.translate(608, 560);
    g.rotate(-0.18);
    g.fillRect(-90, -26, 180, 52);
    g.fillStyle = '#fff4e0';
    g.fillText('CANCELLED', 0, 3);
    g.restore();
    g.fillStyle = '#f2efe6';
    g.fillRect(704, 384, 192, 256);
    g.fillStyle = '#22242c';
    g.font = '700 40px "Barlow Condensed", sans-serif';
    ['LOST:', 'ONE CARP'].forEach((s, i) => g.fillText(s, 800, 424 + i * 42));
    g.beginPath();
    g.ellipse(790, 540, 52, 28, 0, 0, 7);
    g.fill();
    g.beginPath();
    g.moveTo(832, 540);
    g.lineTo(870, 512);
    g.lineTo(870, 568);
    g.fill();
    g.font = '500 24px "Barlow Condensed", sans-serif';
    g.fillText('answers to “dinner”', 800, 612);
    t.needsUpdate = true;
  };
  draw();
  void Promise.all([document.fonts.load('700 40px "Barlow Condensed"'), document.fonts.load('500 24px "Barlow Condensed"')]).then(draw, () => {});
  return t;
}

/** Far away and in large numbers, so with few corners. */
const brick = (j: Joint, w: number, h: number, d: number, color: number, kind: number, at: V3): Joint => j.add(new BoxGeometry(w, h, d), color, kind, { at });
const lump = (j: Joint, at: V3, size: V3, turn: V3 = [0, 0, 0], n = 10): Joint => j.add(new SphereGeometry(0.5, n, Math.round(n * 0.6)), 0xffffff, SUGAR, { at, size, turn });

/** Snow that has been lying here since the first of December. */
function snow(j: Joint, x0: number, x1: number, y: number, z: number, deep: number, thick: number, rng: () => number, step = 0.42): void {
  const n = Math.max(2, Math.round((x1 - x0) / step));
  const w = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const k = 0.75 + rng() * 0.5;
    lump(j, [x0 + (i + 0.5) * w, y, z + (rng() - 0.5) * deep * 0.12], [w * 1.55, thick * 1.5 * k, deep * (0.95 + rng() * 0.15)]);
  }
}

export interface Front {
  kit: Kit;
  /** How many of the indices never move. */
  fixed: number;
  /** Street lamps, for the light and for the haze around them. */
  lamps: [number, number, number][];
  chimneys: [number, number, number][];
}

export function front(f: Facade, low: boolean): Front {
  const kit = new Kit(low ? 0.5 : 0.8);
  kit.glass = new Kit(low ? 0.5 : 0.8);
  const j = kit.part(STREET);
  const rng = makeRng(24);
  const { half, eaves } = f;
  const wide = f.cols > 4;
  const chimneys: [number, number, number][] = [];

  // The wall, its feet, and its corners.
  j.sheet(half * 2, eaves + 0.4, PLASTER, WALL, { at: [0, (eaves + 0.4) / 2, 0] });
  for (const s of [-1, 1]) {
    const w = half - 1.55;
    j.box(w, 0.62, 0.3, 0x6e675e, STONE, { at: [s * (1.55 + w / 2), 0.31, 0.05] });
    for (let k = 0; k < 6; k++) j.box(w, 0.44, 0.14, 0x9b7f68, STONE, { at: [s * (1.55 + w / 2), 0.88 + k * 0.48, 0.0], rough: 0.9 });
    for (let y = 4.4, k = 0; y < eaves - 0.5; y += 0.5, k++) j.box(k % 2 ? 0.62 : 0.42, 0.44, 0.12, TRIM, STONE, { at: [s * (half - (k % 2 ? 0.31 : 0.21)), y, 0.03] });
    // Rain goes down here. In December it is one long icicle.
    j.rod(0.075, 0.075, eaves, 0x4f5a5c, METAL, { at: [s * (half - 0.12), eaves / 2 + 0.1, 0.2], rough: 0.5 });
    for (let y = 1; y < eaves; y += 2.4) j.ring(0.09, 0.02, 0x3c4648, METAL, { at: [s * (half - 0.12), y, 0.2], turn: [Math.PI / 2, 0, 0] });
  }
  const ledge = (y: number, h: number, out: number): void => {
    j.box(half * 2 + out, h, 0.2 + out, TRIM, STONE, { at: [0, y, 0.06 + out / 2] });
  };
  ledge(3.72, 0.2, 0.12);
  j.box(half * 2 + 0.2, 0.07, 0.3, TRIM, STONE, { at: [0, 3.86, 0.12] });
  snow(j, -half, half, 3.9, 0.14, 0.26, 0.09, rng, 0.6);

  // The gate, and next to it everything that a building wants to tell you.
  const ring = (r: number, y0: number): [number, number][] => [[r, 0], ...Array.from({ length: 13 }, (_, i): [number, number] => [Math.cos((i / 12) * Math.PI) * r, y0 + Math.sin((i / 12) * Math.PI) * r]), [-r, 0]];
  j.slab([...ring(1.52, 1.85), ...ring(1.13, 1.85).reverse()], 0.62, TRIM, STONE, { at: [0, 0, 0.02] });
  j.slab(ring(1.16, 1.85), 0.12, 0x1d3a2c, WOOD, { at: [0, 0, -0.32], rough: 0.4 });
  for (const s of [-1, 1]) {
    for (const [y, h] of [[0.5, 0.62], [1.32, 0.7]] as const) j.box(0.78, h, 0.08, 0x2a5440, WOOD, { at: [s * 0.55, y, -0.25], rough: 0.4 });
    j.ball(0.055, 0xd8a83c, METAL, { at: [s * 0.13, 1.1, -0.18] });
    for (let k = 0; k < 3; k++) j.box(0.26, 0.42 + (k === 1 ? 0.2 : 0), 0.05, 0xffa648, GLOW, { at: [s * (0.2 + k * 0.32), 2.1 + (k === 0 ? 0.14 : k === 1 ? 0.0 : -0.12), -0.26], rough: k === 2 ? 0.35 : 0.5 });
  }
  j.box(0.06, 2.9, 0.1, 0x16281f, WOOD, { at: [0, 1.45, -0.24] }).box(2.2, 0.12, 0.14, 0x16281f, WOOD, { at: [0, 1.78, -0.23] });
  j.slab([[-0.2, 0], [0.2, 0], [0.28, 0.62], [-0.28, 0.62]], 0.24, TRIM, STONE, { at: [0, 2.98, 0.3] });
  // Fir twigs with a bow around the arch.
  for (let i = 0; i <= 26; i++) {
    const a = (i / 26) * Math.PI;
    j.cone(0.13, 0.3, i % 2 ? 0x1f5a34 : 0x2c7040, LEAF, { at: [Math.cos(a) * 1.62, 1.85 + Math.sin(a) * 1.62, 0.36], turn: [rng() * 1.2 - 0.6, rng() * 2, a + (rng() - 0.5) * 1.6] });
    if (i % 4 === 2) j.ball(0.055, [0xff3b30, 0xffd24a, 0x58d6ff][i % 3]!, GLOW, { at: [Math.cos(a) * 1.62, 1.85 + Math.sin(a) * 1.62, 0.5], rough: 1.1 });
  }
  j.ball(0.09, 0xb3202a, PAINT, { at: [0, 3.5, 0.5] });
  for (const s of [-1, 1]) j.ball(0.16, 0xb3202a, PAINT, { at: [s * 0.17, 3.52, 0.46], size: [1.1, 0.75, 0.5], turn: [0, 0, s * 0.3] }).box(0.09, 0.4, 0.03, 0xb3202a, PAINT, { at: [s * 0.1, 3.28, 0.5], turn: [0, 0, s * 0.3] });
  j.box(3.2, 0.14, 0.7, 0x77706a, STONE, { at: [0, 0.07, 0.4] });
  j.box(1.34, 0.72, 0.05, 0x5a1014, PAINT, { at: [-2.45, 2.2, 0.1] }).sign(1.28, 0.64, cells['hours']!, SIGN, 0, { at: [-2.45, 2.2, 0.132] });
  j.box(0.8, 0.44, 0.04, 0x0d2a70, PAINT, { at: [2.15, 2.62, 0.1] }).sign(0.76, 0.38, cells['gate']!, SIGN, 0, { at: [2.15, 2.62, 0.126] });
  j.sign(0.46, 0.62, cells['poster']!, SIGN, 0, { at: [-2.05, 1.25, 0.09], turn: [0, 0, 0.05] }).sign(0.46, 0.62, cells['notice']!, SIGN, 0, { at: [-2.72, 1.22, 0.09], turn: [0, 0, -0.04] });
  j.box(1.3, 0.34, 0.04, 0x0d2a70, PAINT, { at: [half - 1.2, 3.25, 0.1] }).sign(1.26, 0.31, cells['street']!, SIGN, 0, { at: [half - 1.2, 3.25, 0.126] });
  // 24 doorbells. Each has a small light for somebody who is up.
  j.box(0.5, 0.78, 0.07, 0x8d9296, METAL, { at: [1.98, 1.5, 0.11], rough: 0.4 });
  for (let i = 0; i < FLATS; i++) {
    const [r, g, b] = BASE[i]!.map((x) => Math.round(255 * x ** (1 / 2.2))) as [number, number, number];
    kit.part(i).ball(0.026, (r << 16) | (g << 8) | b, GLOW, { at: [1.84 + (i % 4) * 0.093, 1.24 + Math.floor(i / 4) * 0.1, 0.16], rough: 2.6 });
  }

  // Shut for Christmas, with bars.
  for (let x = 4.5; x < half - 1; x += 3)
    for (const s of [-1, 1]) {
      const at = (a: number, b: number, c: number): [number, number, number] => [s * x + a, 1.95 + b, c];
      j.sign(1.5, 1.7, [0, 0, 1, 1], PANE, x * 3 + s + 0.14, { at: at(0, 0, 0.085) });
      for (const e of [-1, 1]) j.box(0.16, 1.9, 0.14, TRIM, STONE, { at: at(e * 0.82, 0, 0.1) });
      j.box(1.86, 0.18, 0.16, TRIM, STONE, { at: at(0, 0.93, 0.1) }).box(1.9, 0.14, 0.24, TRIM, STONE, { at: at(0, -0.93, 0.12) });
      for (let k = -2; k <= 2; k++) j.rod(0.018, 0.018, 1.7, DARK, METAL, { at: at(k * 0.29, 0, 0.17), rough: 0.6 });
      for (const y of [-0.5, 0.4]) j.box(1.5, 0.035, 0.03, DARK, METAL, { at: at(0, y, 0.17) });
      snow(j, s * x - 0.85, s * x + 0.85, 1.13, 0.16, 0.26, 0.08, rng);
    }

  // Windows. The hoods change from floor to floor, as they should.
  f.at.forEach(([x, y], i) => {
    const row = Math.floor(i / f.cols);
    const [b, t] = [y - 1.275, y + 1.275];
    for (const s of [-1, 1]) {
      j.box(0.2, 2.66, 0.13, TRIM, STONE, { at: [x + s * 1.1, y, 0.05] });
      j.box(0.15, 0.34, 0.24, TRIM, STONE, { at: [x + s * 0.92, b - 0.28, 0.13] });
      j.box(0.24, 0.2, 0.19, TRIM, STONE, { at: [x + s * 1.1, t + 0.06, 0.08] });
    }
    j.box(2.42, 0.2, 0.13, TRIM, STONE, { at: [x, t + 0.1, 0.05] });
    j.box(2.5, 0.13, 0.46, TRIM, STONE, { at: [x, b - 0.07, 0.2] });
    snow(j, x - 1.2, x + 1.2, b + 0.0, 0.27, 0.32, 0.085, rng, 0.34);
    const kind = row % 3;
    if (kind === 0) {
      j.box(2.7, 0.13, 0.36, TRIM, STONE, { at: [x, t + 0.32, 0.15] });
      snow(j, x - 1.3, x + 1.3, t + 0.41, 0.16, 0.32, 0.12, rng, 0.4);
    } else if (kind === 1) {
      j.slab([[-1.42, 0], [1.42, 0], [0, 0.56]], 0.16, TRIM, STONE, { at: [x, t + 0.24, 0.06] });
      j.box(2.86, 0.09, 0.32, TRIM, STONE, { at: [x, t + 0.27, 0.13] });
      for (const s of [-1, 1]) {
        j.box(1.6, 0.1, 0.34, TRIM, STONE, { at: [x + s * 0.72, t + 0.57, 0.14], turn: [0, 0, -s * 0.375] });
        for (let k = 0; k < 4; k++) lump(j, [x + s * (0.18 + k * 0.37), t + 0.82 - k * 0.143, 0.15], [0.56, 0.17 + rng() * 0.05, 0.32], [0, 0, -s * 0.375]);
      }
    } else {
      const arc: [number, number][] = Array.from({ length: 11 }, (_, k) => [-1.36 + k * 0.272, Math.sin((k / 10) * Math.PI) * 0.36]);
      j.slab([...arc.map(([u, v]): [number, number] => [u, v + 0.13]), ...arc.map(([u, v]): [number, number] => [u * 0.94, v]).reverse()], 0.32, TRIM, STONE, { at: [x, t + 0.24, 0.13] });
      j.slab([...arc, [1.3, 0], [-1.3, 0]], 0.1, TRIM, STONE, { at: [x, t + 0.22, 0.03] });
      arc.forEach(([u, v]) => lump(j, [x + u, t + 0.39 + v, 0.15], [0.36, 0.15 + rng() * 0.05, 0.3]));
    }
    j.box(0.42, 0.42, 0.04, 0x0d2a70, PAINT, { at: [x, t + 0.36, 0.36] }).sign(0.4, 0.4, number(i), SIGN, 0, { at: [x, t + 0.36, 0.385] });
    if (rng() < 0.6) for (let k = 0; k < 4; k++) icicle(j, x - 1 + rng() * 2, b - 0.13, 0.36, 0.1 + rng() * 0.22);
  });

  // The cornice.
  j.box(half * 2 + 0.1, 0.16, 0.24, TRIM, STONE, { at: [0, eaves - 0.02, 0.1] });
  for (let x = -half + 0.25; x < half; x += 0.5) j.box(0.22, 0.24, 0.34, TRIM, STONE, { at: [x, eaves + 0.2, 0.2] });
  j.box(half * 2 + 0.6, 0.16, 0.66, TRIM, STONE, { at: [0, eaves + 0.4, 0.28] }).box(half * 2 + 0.8, 0.12, 0.84, TRIM, STONE, { at: [0, eaves + 0.54, 0.36] });
  snow(j, -half - 0.4, half + 0.4, eaves + 0.68, 0.36, 0.86, 0.26, rng, 0.62);
  for (let x = -half - 0.2; x < half + 0.2; x += 0.16 + rng() * 0.5) icicle(j, x, eaves + 0.5, 0.74, 0.12 + rng() ** 2 * 0.75);

  // The roof, and those who live under it for free.
  const rise = wide ? 4.6 : 4;
  roof(j, -half - 0.35, half + 0.35, eaves + 0.6, rise, 0.5, rng);
  const dormers = wide ? [-9, -3, 3, 9] : [-3.4, 3.4];
  for (const x of dormers) dormer(j, x, eaves + 1.05, -0.35, rng);
  for (const x of wide ? [-6.2, 0.4, 6.6] : [-0.4]) {
    chimney(j, x, eaves + 3.2, -3.1, rng);
    chimneys.push([x, eaves + 5.6, -3.1]);
  }
  antenna(j, wide ? -11 : -5.6, eaves + 3.4, -2.6);
  antenna(j, wide ? 10.9 : 1.9, eaves + 3.6, -2.9);

  // Next door. They hear everything too.
  neighbour(j, -half - 11.6, -half - 0.02, eaves - (wide ? 3.9 : 6.2), 0x7d7f62, 3, rng, chimneys);
  neighbour(j, half + 0.02, half + 11.6, eaves - (wide ? 2.2 : 4.1), 0x5f7486, 5, rng, chimneys);
  neighbour(j, -half - 24, -half - 11.7, eaves - (wide ? 1.6 : 3), 0x8a6a72, 8, rng, chimneys);
  neighbour(j, half + 11.7, half + 24, eaves - (wide ? 4.6 : 7), 0x94805a, 11, rng, chimneys);

  const lamps = street(kit, j, wide, rng);
  const fixed = kit.triangles * 3;

  // Casements.
  for (let i = 0; i < FLATS; i++) {
    const [x, y] = f.at[i]!;
    sash(kit, i, x, y);
  }
  return { kit, fixed, lamps, chimneys };
}

/** Two wings on hinges, 1 on the left and 2 on the right. The shader opens them. */
function sash(kit: Kit, room: number, x: number, y: number): void {
  for (const s of [-1, 1]) {
    const w = kit.part(room, s < 0 ? 1 : 2);
    const g = kit.glass!.part(room, s < 0 ? 1 : 2);
    const paint = 0xe6e0d2;
    const m = x + s * 0.5;
    for (const e of [-0.46, 0.46]) w.box(0.09, 2.5, 0.07, paint, PAINT, { at: [m + e, y, 0.03] });
    for (const [v, h] of [[-1.2, 0.12], [0.56, 0.08], [1.205, 0.09]] as const) w.box(0.92, h, 0.07, paint, PAINT, { at: [m, y + v, 0.03] });
    w.ball(0.03, 0xc79a3c, METAL, { at: [x + s * 0.05, y - 0.15, 0.09] });
    g.sheet(0.86, 2.36, 0xffffff, SIGN, { at: [m, y, 0.03] });
  }
}

function icicle(j: Joint, x: number, y: number, z: number, l: number): void {
  j.clear(new ConeGeometry(0.022 + l * 0.05, l, 5, 1), 0xdcecff, { at: [x, y - l / 2, z], turn: [Math.PI, 0, 0] });
}

function roof(j: Joint, x0: number, x1: number, y: number, rise: number, z: number, rng: () => number): void {
  const w = x1 - x0;
  const deep = 5.4;
  const a = Math.atan2(rise, deep);
  const l = Math.hypot(rise, deep);
  j.sheet(w, l, 0x4a2a22, STONE, { at: [(x0 + x1) / 2, y + rise / 2, z - deep / 2], turn: [a - Math.PI / 2, 0, 0] });
  for (let i = 0; i < w * 0.9; i++) {
    const k = rng();
    lump(j, [x0 + 0.6 + rng() * (w - 1.2), y + k * rise, z - k * deep], [1.6 + rng() * 1.8, 0.22, 1 + rng()], [a, 0, 0]);
  }
  snow(j, x0, x1, y + rise + 0.05, z - deep, 0.5, 0.28, rng, 0.8);
}

function dormer(j: Joint, x: number, y: number, z: number, rng: () => number): void {
  j.box(1.7, 1.7, 1.8, 0x8b6a58, STONE, { at: [x, y + 0.75, z - 0.5] });
  j.sign(1, 1.1, [0, 0, 1, 1], PANE, 40 + x * 1.7, { at: [x, y + 0.8, z + 0.415] });
  for (const s of [-1, 1]) j.box(0.12, 1.3, 0.1, TRIM, STONE, { at: [x + s * 0.56, y + 0.8, z + 0.43] });
  j.box(0.05, 1.1, 0.06, TRIM, PAINT, { at: [x, y + 0.8, z + 0.43] }).box(1.3, 0.12, 0.2, TRIM, STONE, { at: [x, y + 0.2, z + 0.46] });
  j.slab([[-1.1, 0], [1.1, 0], [0, 0.72]], 2, TRIM, STONE, { at: [x, y + 1.6, z - 0.4] });
  for (const s of [-1, 1]) j.box(1.4, 0.16, 2.2, 0xffffff, SUGAR, { at: [x + s * 0.58, y + 2.02, z - 0.38], turn: [0, 0, -s * 0.58] });
  snow(j, x - 0.6, x + 0.6, y + 0.28, z + 0.5, 0.24, 0.08, rng);
}

function chimney(j: Joint, x: number, y: number, z: number, rng: () => number): void {
  j.box(1.3, 2.2, 0.8, 0x7a4030, STONE, { at: [x, y + 1.1, z] }).box(1.5, 0.16, 1, TRIM, STONE, { at: [x, y + 2.2, z] });
  for (const s of [-0.35, 0.35]) j.rod(0.16, 0.14, 0.42, 0x8a4c38, STONE, { at: [x + s, y + 2.48, z] });
  snow(j, x - 0.7, x + 0.7, y + 2.3, z, 0.9, 0.12, rng);
}

function antenna(j: Joint, x: number, y: number, z: number): void {
  j.rod(0.03, 0.025, 3.2, DARK, METAL, { at: [x, y + 1.6, z] }).box(1.5, 0.03, 0.03, DARK, METAL, { at: [x, y + 2.9, z] });
  for (let k = 0; k < 6; k++) j.box(0.03, 0.03, 0.9 - k * 0.09, DARK, METAL, { at: [x - 0.7 + k * 0.28, y + 2.9, z] }).box(0.025, 0.7 - k * 0.07, 0.025, DARK, METAL, { at: [x - 0.7 + k * 0.28, y + 2.9, z] });
}

/** A house with other people's problems. */
function neighbour(j: Joint, x0: number, x1: number, eaves: number, color: number, seed: number, rng: () => number, chimneys: [number, number, number][]): void {
  const w = x1 - x0;
  const m = (x0 + x1) / 2;
  const z = -0.25;
  j.sheet(w, eaves, color, WALL, { at: [m, eaves / 2, z] });
  brick(j, w, 0.7, 0.2, 0x5d5a58, STONE, [m, 0.35, z]);
  brick(j, w, 0.18, 0.24, TRIM, STONE, [m, 3.7, z + 0.08]);
  snow(j, x0, x1, 3.82, z + 0.1, 0.24, 0.08, rng, 0.7);
  const n = Math.floor(w / 2.8);
  const floors = Math.floor((eaves - 4.4) / 3.5);
  for (let r = -1; r < floors; r++)
    for (let c = 0; c < n; c++) {
      const x = x0 + ((c + 0.5) * w) / n;
      const y = r < 0 ? 1.95 : 5.5 + r * 3.5;
      const h = r < 0 ? 1.7 : 2.2;
      j.sign(1.36, h, [0, 0, 1, 1], PANE, seed * 3.1 + r * 1.37 + c * 2.71, { at: [x, y, z + 0.02] });
      for (const s of [-1, 1]) brick(j, 0.16, h + 0.2, 0.12, TRIM, STONE, [x + s * 0.74, y, z + 0.05]);
      brick(j, 0.05, h, 0.05, 0xd8d2c4, PAINT, [x, y, z + 0.05]);
      brick(j, 1.36, 0.05, 0.05, 0xd8d2c4, PAINT, [x, y + h * 0.2, z + 0.05]);
      brick(j, 1.86, 0.18, 0.24, TRIM, STONE, [x, y + h / 2 + 0.12, z + 0.09]);
      brick(j, 1.8, 0.12, 0.32, TRIM, STONE, [x, y - h / 2 - 0.06, z + 0.13]);
      snow(j, x - 0.85, x + 0.85, y - h / 2 + 0.01, z + 0.16, 0.26, 0.08, rng, 0.5);
      snow(j, x - 0.9, x + 0.9, y + h / 2 + 0.22, z + 0.1, 0.22, 0.09, rng, 0.5);
    }
  brick(j, w + 0.1, 0.3, 0.5, TRIM, STONE, [m, eaves + 0.1, z + 0.16]);
  snow(j, x0, x1, eaves + 0.28, z + 0.2, 0.56, 0.2, rng, 0.7);
  for (let x = x0; x < x1; x += 0.2 + rng() * 0.6) icicle(j, x, eaves - 0.02, z + 0.38, 0.12 + rng() ** 2 * 0.6);
  roof(j, x0, x1, eaves + 0.2, 3.4, z + 0.3, rng);
  chimney(j, m + w * 0.2, eaves + 2, z - 2.6, rng);
  chimneys.push([m + w * 0.2, eaves + 4.4, z - 2.6]);
}

/** Two lamps, a small car, a snowman, and a lot of snow that somebody has shovelled to the side. */
function street(kit: Kit, j: Joint, wide: boolean, rng: () => number): [number, number, number][] {
  const lamps: [number, number, number][] = [];
  for (const x of wide ? [-18.6, -6, 6, 18.6] : [-14, -4.6, 4.6, 14]) {
    const z = 3.0;
    j.turned([[0.22, 0], [0.2, 0.3], [0.1, 0.42], [0.075, 0.6], [0.06, 2.6], [0.1, 2.7], [0.05, 2.8], [0.05, 3]], 0x1d2a2a, METAL, { at: [x, 0.1, z], rough: 0.5 });
    // The lantern: a flame, four thin bars, and a hat.
    j.turned([[0.01, 0], [0.13, 0.02], [0.215, 0.44], [0.01, 0.46]], 0xffa850, GLOW, { at: [x, 3.12, z], rough: 2.1 });
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      j.rod(0.014, 0.014, 0.46, 0x1d2a2a, METAL, { at: [x + Math.cos(a) * 0.185, 3.35, z + Math.sin(a) * 0.185], turn: [Math.sin(a) * 0.2, 0, -Math.cos(a) * 0.2] });
    }
    j.turned([[0.16, 0], [0.15, 0.04], [0.06, 0.05]], 0x1d2a2a, METAL, { at: [x, 3.08, z] }).turned([[0.28, 0], [0.26, 0.05], [0.07, 0.2], [0.03, 0.32], [0.01, 0.33]], 0x1d2a2a, METAL, { at: [x, 3.57, z], rough: 0.5 });
    j.ball(0.5, 0xffffff, SUGAR, { at: [x, 3.68, z], size: [0.46, 0.2, 0.46] }).ball(0.5, 0xffffff, SUGAR, { at: [x + 0.1, 0.1, z + 0.05], size: [1.2, 0.36, 0.9] });
    lamps.push([x, 3.4, z]);
  }
  // The kerb, and what the plough left.
  const w = wide ? 74 : 60;
  j.box(w, 0.14, 0.26, 0x6b6a6e, STONE, { at: [0, 0.05, 3.55] });
  for (let x = -w / 2; x < w / 2; x += 0.6 + rng() * 0.5) {
    if (Math.abs(x) < 1.7) continue;
    const s = 0.5 + rng() * 0.7;
    lump(j, [x, 0.08, 3.5 + rng() * 0.3], [1.2 + s, 0.45 + s * 0.45, 0.8 + s * 0.4], [0, rng() * 3, 0], 16);
  }
  for (let x = -w / 2; x < w / 2; x += 0.7) if (Math.abs(x) > 1.8) lump(j, [x, 0, 0.34 + rng() * 0.1], [1.1, 0.3 + rng() * 0.3, 0.6]);
  if (wide) {
    maluch(j, kit.part(HAZARD), -9.6, 4.9);
    snowman(j, 9.4, 4.4);
  } else snowman(j, 3.1, 4.3);
  return lamps;
}

function snowman(j: Joint, x: number, z: number): void {
  const S = (r: number, y: number): void => void j.ball(r, 0xffffff, SUGAR, { at: [x, y, z], size: [1, 0.92, 1] });
  S(0.52, 0.42);
  S(0.38, 1.08);
  S(0.27, 1.6);
  // He watches the show, so you see his back and his scarf.
  j.ring(0.25, 0.075, 0xc8283a, KNIT, { at: [x, 1.38, z], turn: [Math.PI / 2, 0, 0] }).box(0.14, 0.5, 0.06, 0xc8283a, KNIT, { at: [x + 0.12, 1.12, z + 0.36], turn: [0.2, 0, 0.1] });
  j.rod(0.23, 0.2, 0.34, 0x4a6b78, METAL, { at: [x, 1.98, z], turn: [0, 0, -0.12], rough: 0.5 }).ring(0.23, 0.015, 0x3a5560, METAL, { at: [x + 0.02, 1.83, z], turn: [Math.PI / 2, 0.12, 0] });
  for (const s of [-1, 1]) j.rod(0.02, 0.012, 0.9, 0x3a2616, WOOD, { at: [x + s * 0.7, 1.45, z], turn: [0, 0, -s * 0.8] });
  j.cone(0.045, 0.3, 0xff7a1a, PAINT, { at: [x - 0.05, 1.6, z - 0.36], turn: [-Math.PI / 2, 0, 0] });
}

/** A Fiat 126p, known to everybody as the little one. It has been under this snow since the third. */
function maluch(j: Joint, hazard: Joint, x: number, z: number): void {
  const red = 0xc23a26;
  const P = (a: number, b: number, d: number): [number, number, number] => [x + a, b, z + d];
  const side: [number, number][] = [[-1.52, 0.32], [-1.52, 0.62], [-1.42, 0.78], [-0.72, 0.86], [-0.32, 1.28], [0.62, 1.3], [1.12, 0.92], [1.46, 0.84], [1.52, 0.6], [1.52, 0.32]];
  j.slab(side, 1.32, red, PAINT, { at: [x, 0, z], rough: 0.25 }, false);
  j.slab([[-0.6, 0.86], [-0.27, 1.2], [0.1, 1.22], [0.1, 0.86]], 1.335, 0x10151f, PAINT, { at: [x, 0, z], rough: 0.08 }).slab([[0.18, 0.86], [0.18, 1.22], [0.56, 1.22], [0.95, 0.9]], 1.335, 0x10151f, PAINT, { at: [x, 0, z], rough: 0.08 });
  for (const s of [-1, 1]) {
    for (const d of [-0.6, 0.6]) {
      j.rod(0.27, 0.27, 0.18, 0x111114, PAINT, { at: P(s * 0.95, 0.27, d), turn: [Math.PI / 2, 0, 0], rough: 0.8 });
      j.rod(0.13, 0.13, 0.2, 0xb8bcc0, METAL, { at: P(s * 0.95, 0.27, d), turn: [Math.PI / 2, 0, 0] });
    }
    j.box(0.08, 0.09, 1.38, 0xc4c8cc, METAL, { at: P(s * 1.55, 0.42, 0) });
    j.box(0.05, 0.1, 0.12, 0xff8a1a, GLOW, { at: P(s * 1.46, 0.68, 0.64), rough: 3 });
  }
  for (const s of [-1, 1]) hazard.ball(0.06, 0xff7a10, GLOW, { at: P(s * 1.44, 0.62, 0.67), rough: 4 }).ball(0.05, 0xff7a10, GLOW, { at: P(s * 1.5, 0.62, 0.3), rough: 4 });
  j.ball(0.5, 0xffffff, SUGAR, { at: P(0.16, 1.32, 0), size: [1.25, 0.34, 1.35] }).ball(0.5, 0xffffff, SUGAR, { at: P(-1.1, 0.84, 0), size: [1, 0.26, 1.35] }).ball(0.5, 0xffffff, SUGAR, { at: P(1.28, 0.88, 0), size: [0.56, 0.2, 1.3] });
}
