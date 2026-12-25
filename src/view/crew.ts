// The neighbours. One per flat, each with one thing you recognise from across the street and one
// gesture that follows the note they play. Metres, y = 0 is the window sill, the street is at +z.
import { SphereGeometry } from 'three';
import { Arm, FUR, GLOW, KNIT, LEAF, METAL, PAINT, PAPER, STONE, SUGAR, WOOD, type Joint, type V3 } from './kit.ts';

export interface Cue {
  /** Seconds, and the music in beats. */
  t: number;
  beats: number;
  /** 1 on the note, then it falls. */
  hit: number;
  /** Which hand: it flips with every note. */
  side: number;
  /** How high the last note was, 0 to 1. */
  note: number;
  /** -1 to 1 with the waltz, as big as the party. */
  sway: number;
  /** 1 when a neighbour jumps as well as they can, less in the calm version. */
  zest: number;
}
type Move = (c: Cue) => void;
type Build = (r: Joint) => Move;

const FLOOR = -0.55;
const { sin, cos, abs, max, min, PI } = Math;
const DARK = 0x14141c;
const GOLD = 0xe0a32e;
const RED = 0xd8262c;
const WHITE = 0xf4f1ea;
const PINE = 0x1f6b3c;

/** A table, so that small neighbours reach the window. */
function table(r: Joint, top = 0.38, w = 1.7, cloth = 0x9c2f35, z = -1.25): void {
  r.box(w, 0.07, 0.95, 0x7a4a26, WOOD, { at: [0, top - 0.035, z] });
  r.box(w * 0.62, 0.02, 0.99, cloth, KNIT, { at: [0, top + 0.008, z] });
  r.box(w * 0.62, 0.3, 0.02, cloth, KNIT, { at: [0, top - 0.14, z + 0.495] });
  for (const s of [-1, 1]) r.rod(0.035, 0.05, top - FLOOR - 0.07, 0x5d3719, WOOD, { at: [s * (w / 2 - 0.1), (top + FLOOR) / 2 - 0.03, z + 0.36] });
}
/** The hat of the season. */
function santa(h: Joint, r: number, at: V3, turn: V3 = [0, 0, 0], red = RED): Joint {
  const j = h.joint(...at);
  j.turn.set(...turn);
  j.ring(r, r * 0.24, WHITE, FUR, { turn: [PI / 2, 0, 0] });
  j.rope([[0, -0.02, 0], [0, r * 0.7, 0], [r * 0.25, r * 1.4, 0], [r * 0.85, r * 1.75, 0]], r * 0.52, red, KNIT);
  j.turned([[r * 0.98, 0], [r * 0.86, r * 0.45], [r * 0.6, r * 0.95], [r * 0.3, r * 1.45], [0, r * 1.7]], red, KNIT);
  j.ball(r * 0.34, WHITE, FUR, { at: [r * 1.1, r * 1.6, 0] });
  return j;
}
const smile = (j: Joint, w: number, at: V3, color = 0x2a0f10, r = 0.014): Joint => j.rope([[-w, w * 0.35, 0], [-w * 0.5, 0, 0.02], [w * 0.5, 0, 0.02], [w, w * 0.35, 0]], r, color, PAINT, { at });
/** A mouth that opens with the note. */
function mouth(h: Joint, w: number, at: V3, color = 0x3a0c12): Joint {
  const m = h.joint(...at);
  m.ball(w, color, PAINT, { size: [1, 0.85, 0.35], rough: 0.9 });
  m.ball(w * 0.55, 0xd95560, PAINT, { at: [0, -w * 0.36, w * 0.14], size: [1, 0.5, 0.4] });
  return m;
}
const sing = (m: Joint, hit: number, least = 0.18): unknown => m.size.set(0.8 + 0.2 * hit, least + (1.15 - least) * hit, 1);

export const CREW: readonly Build[] = [
  // 1. The fish in a Santa hat
  (r) => {
    table(r, 0.3, 1.6, 0x2c6f9c);
    const y = 0.98;
    r.turned([[0, -0.72], [0.34, -0.71], [0.42, -0.66], [0.34, -0.63], [0, -0.63]], 0x9aa6b4, METAL, { at: [0, y + 0.02, -1.2] });
    r.ball(0.63, 0xd9b27a, SUGAR, { at: [0, y - 0.24, -1.2], size: [1, 0.5, 1] });
    r.clear(new SphereGeometry(0.74, 32, 22, 0, PI * 2, 0.5, PI - 0.5), 0x9adcf5, { at: [0, y, -1.2] });
    r.ring(0.36, 0.03, 0xbfe9f7, PAINT, { at: [0, y + 0.65, -1.2], turn: [PI / 2, 0, 0], rough: 0.1 });
    const weeds = [-0.42, 0.44, 0.3].map((x, i) => r.joint(x, y - 0.45, -1.35 + i * 0.05).rope([[0, 0, 0], [0.05, 0.2, 0], [-0.04, 0.4, 0], [0.04, 0.62 - i * 0.12, 0]], 0.035, 0x2c9c53, LEAF));
    const bubbles = [0, 1, 2, 3, 4].map((i) => r.joint(0, 0, 0).clear(new SphereGeometry(0.028 + 0.009 * i, 10, 8), 0xffffff));
    const f = r.joint(0, y, -1.15);
    f.ball(0.3, 0xff7a1a, PAINT, { size: [1.18, 0.92, 0.72], rough: 0.3 });
    for (const [x, s] of [[0.03, 0.915], [-0.2, 0.7]] as const) f.ball(0.3, 0xfff3e2, PAINT, { at: [x, 0, 0], size: [0.13, s * 1.03, s * 0.8], rough: 0.3 });
    f.slab([[-0.12, 0.22], [0.02, 0.42], [0.14, 0.23]], 0.04, 0xff9b3a, PAINT);
    const tail = f.joint(-0.32, 0, 0);
    tail.slab([[0.06, 0], [-0.14, 0.24], [-0.32, 0.27], [-0.2, 0], [-0.32, -0.27], [-0.14, -0.24]], 0.04, 0xff9b3a, PAINT, {}, true);
    const fin = f.joint(0.02, -0.06, 0.21).slab([[0, 0.05], [-0.2, 0.06], [-0.24, -0.1], [-0.02, -0.06]], 0.03, 0xffb35c, PAINT, {}, true);
    const eye = f.joint(0.2, 0.08, 0.13);
    eye.eyes(0, 0, 0, 0.085, [0.2, 0.1, 1]);
    const m = mouth(f, 0.07, [0.325, -0.06, 0.06]);
    santa(f, 0.17, [0.07, 0.25, 0.02], [0.1, 0, -0.18]);
    return (c) => {
      f.at.set(sin(c.t * 0.7) * 0.12, y + 0.02 + sin(c.t * 1.3) * 0.03 + c.hit * 0.16 * c.zest, -1.13);
      f.turn.set(0, sin(c.t * 0.7 + 1.6) * 0.35 - 0.15, -0.1 + c.hit * 0.45 * c.side * c.zest);
      f.size.setScalar(1 + c.hit * 0.12);
      tail.turn.y = sin(c.t * 7) * (0.35 + c.hit * 0.5);
      fin.turn.y = -0.5 + sin(c.t * 5) * 0.4;
      sing(m, max(c.hit, 0.3 + 0.2 * sin(c.t * 3)), 0.35);
      weeds.forEach((w, i) => (w.turn.z = sin(c.t * 1.2 + i * 2) * 0.12 + c.sway * 0.18));
      bubbles.forEach((b, i) => {
        const k = (c.t * (0.28 + i * 0.03) + i * 0.21) % 1;
        b.at.set(0.32 + sin(k * 12 + i) * 0.05, y - 0.05 + k * 0.55, -1.0 - i * 0.04);
        b.size.setScalar(0.5 + k);
      });
    };
  },

  // 2. Grandma, knitting
  (r) => {
    r.box(1.25, 1.35, 0.3, 0x7d3f52, KNIT, { at: [0, 0.55, -1.75] });
    for (const s of [-1, 1]) r.pill(0.14, 0.75, 0x8d4a5e, KNIT, { at: [s * 0.62, 0.22, -1.35], turn: [PI / 2, 0, 0] });
    r.box(1.2, 0.5, 0.8, 0x7d3f52, KNIT, { at: [0, -0.15, -1.35] });
    const b = r.joint(0, 0.12, -1.35);
    b.turned([[0, 0], [0.42, 0.02], [0.44, 0.25], [0.36, 0.55], [0.2, 0.72], [0, 0.76]], 0x4b5f9e, KNIT);
    const h = b.joint(0, 0.93, 0.05);
    h.ball(0.27, 0xf0bd9b, PAINT, { size: [1, 1.05, 0.95] });
    h.ball(0.3, 0xe4e2e8, FUR, { at: [0, 0.07, -0.07], size: [1.03, 1, 0.92] }).ball(0.15, 0xe4e2e8, FUR, { at: [0, 0.38, -0.08] });
    h.eyes(0.1, 0.0, 0.22, 0.042, [0, -0.7, 1]);
    for (const s of [-1, 1]) h.ring(0.085, 0.012, GOLD, METAL, { at: [s * 0.105, -0.005, 0.27] });
    h.rope([[-0.02, 0, 0.29], [0, 0.015, 0.3], [0.02, 0, 0.29]], 0.01, GOLD, METAL).ball(0.045, 0xe8a383, PAINT, { at: [0, -0.07, 0.28] });
    for (const s of [-1, 1]) h.ball(0.055, 0xf08f86, PAINT, { at: [s * 0.17, -0.09, 0.19], size: [1, 0.8, 0.5] });
    smile(h, 0.075, [0, -0.17, 0.235]);
    // The sweater. It is not ugly enough yet.
    const w = b.joint(0, 0.18, 0.5);
    w.slab([[-0.3, 0.12], [0.3, 0.12], [0.34, -0.36], [0.2, -0.5], [0, -0.42], [-0.2, -0.52], [-0.34, -0.36]], 0.06, 0xd32f3c, KNIT);
    for (let i = 0; i < 5; i++) w.box(0.06, 0.06, 0.02, 0xfff0c8, KNIT, { at: [-0.22 + i * 0.11, -0.05 + (i % 2) * 0.05, 0.035] });
    w.slab([[0, 0.02], [0.12, -0.2], [-0.12, -0.2]], 0.02, 0x2f9c53, KNIT, { at: [0, -0.12, 0.035] }).ball(0.03, 0xffd34d, GLOW, { at: [0, -0.1, 0.05], rough: 0.4 });
    const arms = [-1, 1].map((s) => new Arm(b, [s * 0.36, 0.58, 0.05], 0.36, 0.36, 0.085, 0x4b5f9e, KNIT, 0xf0bd9b));
    const pins = [-1, 1].map((s) => b.joint(s * 0.12, 0.3, 0.56).rod(0.013, 0.013, 0.62, 0xd9dde8, METAL, { at: [s * 0.14, 0.13, 0], turn: [0, 0, -s * 0.95] }).ball(0.03, RED, PAINT, { at: [s * 0.4, 0.32, 0] }));
    const ball = r.joint(0.62, 0.1, -0.85).ball(0.17, 0xd32f3c, KNIT).ring(0.165, 0.012, 0xb0202c, KNIT, { turn: [0.6, 0.4, 0] }).ring(0.165, 0.012, 0xb0202c, KNIT, { turn: [1.8, 0.4, 0] });
    r.box(0.5, 0.05, 0.4, 0x6b4325, WOOD, { at: [0.64, -0.1, -0.85] }).rod(0.03, 0.03, 0.45, 0x6b4325, WOOD, { at: [0.64, -0.33, -0.85] });
    return (c) => {
      b.turn.z = c.sway * 0.07;
      h.turn.set(0.16 + c.hit * 0.14, sin(c.t * 0.5) * 0.12, c.sway * 0.12);
      arms.forEach((a, i) => {
        const s = i * 2 - 1;
        const k = c.side === s ? c.hit : 0;
        const y = 0.3 + k * 0.13 * c.zest;
        a.reach(s * 0.17, y, 0.56, [s, -0.7, -0.2]);
        pins[i]!.at.y = y;
        pins[i]!.turn.z = s * k * 0.5;
      });
      ball.turn.z = c.t * 0.5 + sin(c.t) * 0.5;
      w.at.y = 0.18 + c.hit * 0.02;
    };
  },

  // 3. The snow globe
  (r) => {
    table(r, 0.26, 1.6, 0x59468c);
    const g = r.joint(0, 0.28, -1.2);
    g.turned([[0, 0], [0.6, 0], [0.63, 0.06], [0.55, 0.12], [0.53, 0.24], [0.58, 0.28], [0.56, 0.33], [0, 0.33]], 0x6e3f22, WOOD);
    g.box(0.5, 0.12, 0.03, GOLD, METAL, { at: [0, 0.18, 0.54] });
    g.ball(0.62, 0xe9f1ff, SUGAR, { at: [0, 0.46, 0], size: [0.9, 0.3, 0.9] });
    g.box(0.34, 0.26, 0.24, 0xb5532f, WOOD, { at: [-0.12, 0.72, 0.02] });
    g.slab([[-0.26, 0], [0, 0.22], [0.26, 0]], 0.32, 0xf2f6ff, SUGAR, { at: [-0.12, 0.84, 0.02] });
    for (const x of [-0.2, -0.04]) g.box(0.08, 0.1, 0.02, 0xffc04a, GLOW, { at: [x, 0.74, 0.145], rough: 0.5 });
    g.box(0.05, 0.14, 0.05, 0x6a3a2a, PAINT, { at: [0.02, 1.02, -0.02] });
    for (let i = 0; i < 3; i++) g.cone(0.19 - i * 0.045, 0.24, PINE, LEAF, { at: [0.28, 0.68 + i * 0.13, 0.05] });
    g.clear(new SphereGeometry(0.66, 32, 24, 0, PI * 2, 0, PI * 0.78), 0xd9e4ff, { at: [0, 0.86, 0] });
    const storm = [0, 1, 2].map((k) => {
      const j = g.joint(0, 0.86, 0);
      for (let i = 0; i < 13; i++) {
        const a = i * 2.4 + k;
        const z = 1 - ((i + 0.5) / 13) * 2;
        const q = Math.sqrt(1 - z * z) * (0.42 + 0.05 * k);
        j.ball(0.018 + 0.006 * (i % 3), WHITE, GLOW, { at: [cos(a) * q, z * 0.46, sin(a) * q], rough: 0.35 });
      }
      return j;
    });
    let spin = 0;
    let last = 0;
    return (c) => {
      spin += (0.25 + c.hit * 5) * min(0.05, max(0, c.t - last));
      last = c.t;
      g.turn.z = c.side * c.hit * 0.2 * c.zest + c.sway * 0.04;
      g.at.y = 0.28 + c.hit * 0.09 * c.zest;
      storm.forEach((s, k) => s.turn.set(spin * (0.7 + k * 0.3), spin * (k % 2 ? -1 : 1), 0.4 * k));
    };
  },

  // 4. The pot of borscht
  (r) => {
    r.box(1.7, 0.7, 0.9, 0xe8e2d4, PAINT, { at: [0, 0.0, -1.35] }).box(1.74, 0.06, 0.94, 0x2b2b33, METAL, { at: [0, 0.37, -1.35] });
    for (let i = 0; i < 4; i++) r.rod(0.055, 0.055, 0.05, 0x2b2b33, PAINT, { at: [-0.54 + i * 0.36, 0.2, -0.88], turn: [PI / 2, 0, 0] });
    const fire = r.joint(0, 0.42, -1.3);
    for (let i = 0; i < 12; i++) fire.cone(0.035, 0.13, i % 3 ? 0x3d8bff : 0xff9a2c, GLOW, { at: [cos((i / 12) * 2 * PI) * 0.36, 0.05, sin((i / 12) * 2 * PI) * 0.36], rough: 0.7 });
    const p = r.joint(0, 0.5, -1.3);
    p.turned([[0, 0], [0.5, 0], [0.56, 0.06], [0.58, 0.62], [0.62, 0.66], [0.6, 0.69], [0.54, 0.66], [0.53, 0.56], [0, 0.56]], 0xc8342c, PAINT, { rough: 0.22 });
    p.ring(0.585, 0.022, WHITE, PAINT, { at: [0, 0.45, 0], turn: [PI / 2, 0, 0] });
    for (let i = 0; i < 10; i++) p.ball(0.045, WHITE, PAINT, { at: [cos(i * 0.628) * 0.575, 0.28, sin(i * 0.628) * 0.575], size: [1, 1, 0.5] });
    for (const s of [-1, 1]) p.ring(0.11, 0.03, 0x2b2b33, PAINT, { at: [s * 0.64, 0.5, 0], turn: [PI / 2, 0, 0] });
    p.rod(0.53, 0.53, 0.03, 0xb00c4a, PAINT, { at: [0, 0.6, 0], rough: 0.08 });
    p.eyes(0.17, 0.3, 0.55, 0.085, [0, 0.4, 1]);
    const m = mouth(p, 0.09, [0, 0.13, 0.555]);
    const lid = p.joint(0, 0.68, 0);
    lid.turned([[0.62, 0], [0.62, 0.035], [0.45, 0.13], [0.12, 0.2], [0, 0.2]], 0xc8342c, PAINT, { rough: 0.22 });
    lid.ball(0.08, 0x2b2b33, PAINT, { at: [0, 0.26, 0] });
    const ears = [0, 1, 2].map(() => {
      const j = p.joint(0, 0.5, 0);
      j.ball(0.09, 0xf3e3bd, PAINT, { size: [1.15, 0.75, 0.8] }).ring(0.075, 0.022, 0xf3e3bd, PAINT, { at: [0, -0.01, 0.03], turn: [0.5, 0, 0] });
      return j;
    });
    const steam = [0, 1, 2, 3].map((i) => r.joint(0, 0, 0).clear(new SphereGeometry(0.13 + i * 0.02, 12, 9), 0xffd9d0));
    return (c) => {
      const h = c.hit * c.zest;
      lid.at.y = 0.68 + h * 0.36 + abs(sin(c.t * 9)) * 0.015;
      lid.turn.z = c.side * h * 0.42;
      p.turn.z = c.sway * 0.05;
      p.size.set(1 - h * 0.04, 1 + h * 0.06, 1 - h * 0.04);
      sing(m, c.hit, 0.25);
      fire.size.y = 0.8 + c.hit * 0.9 + 0.15 * sin(c.t * 14);
      ears.forEach((e, i) => {
        e.at.set((i - 1) * 0.3 + c.side * h * 0.1, 0.52 + h * (0.5 - abs(i - 1) * 0.12), 0.24);
        e.turn.z = h * 3 * (i - 1 || 1);
      });
      steam.forEach((s, i) => {
        const k = (c.t * 0.35 + i * 0.25) % 1;
        s.at.set(sin(k * 5 + i * 2) * 0.22, 1.35 + k * 1.1, -1.25);
        s.size.setScalar(0.4 + k * 1.5);
      });
    };
  },

  // 5. The pelican on a bicycle
  (r) => {
    const g = r.joint(0, 0.12, -1.15);
    const wheels = [-0.55, 0.55].map((x, i) => {
      const w = g.joint(x, 0.16, 0);
      w.ring(0.34, 0.035, i ? 0x35e6ff : 0xff3ec8, GLOW, { rough: 0.75 }).ring(0.05, 0.03, 0xd9dde8, METAL);
      for (let k = 0; k < 6; k++) w.rod(0.008, 0.008, 0.66, 0xd9dde8, METAL, { turn: [0, 0, (k * PI) / 6] });
      return w;
    });
    const bar = (a: V3, b: V3): unknown => g.rope([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], b], 0.028, 0xffd23c, PAINT, { rough: 0.25 });
    bar([-0.55, 0.16, 0], [-0.05, 0.12, 0]);
    bar([-0.05, 0.12, 0], [-0.17, 0.56, 0]);
    bar([-0.55, 0.16, 0], [-0.15, 0.5, 0]);
    bar([-0.16, 0.52, 0], [0.38, 0.54, 0]);
    bar([-0.05, 0.12, 0], [0.38, 0.5, 0]);
    bar([0.55, 0.16, 0], [0.36, 0.68, 0]);
    g.rope([[0.36, 0.68, 0], [0.42, 0.74, 0.1], [0.32, 0.74, 0.24]], 0.024, 0xd9dde8, METAL).rope([[0.36, 0.68, 0], [0.42, 0.74, -0.1], [0.32, 0.74, -0.24]], 0.024, 0xd9dde8, METAL);
    const bell = g.joint(0.4, 0.79, 0.1).ball(0.07, GOLD, METAL, { size: [1, 0.8, 1] });
    const crank = g.joint(-0.05, 0.12, 0);
    crank.ring(0.1, 0.014, 0xd9dde8, METAL);
    for (const s of [-1, 1]) crank.box(0.03, 0.17, 0.03, 0xd9dde8, METAL, { at: [0, s * 0.085, s * 0.06] }).box(0.13, 0.03, 0.09, DARK, PAINT, { at: [0, s * 0.17, s * 0.11] });
    const b = g.joint(-0.14, 0.84, 0);
    b.ball(0.33, WHITE, FUR, { size: [1.12, 0.92, 0.85], turn: [0, 0, 0.35] }).slab([[-0.28, -0.05], [-0.62, -0.02], [-0.6, -0.14], [-0.3, -0.24]], 0.16, 0xe7e2dc, FUR);
    const wing = b.joint(0, 0.08, 0.28).slab([[0.12, 0.08], [-0.16, 0.14], [-0.5, -0.05], [-0.3, -0.16], [0.04, -0.16]], 0.06, 0xdcd6d2, FUR, {}, true);
    b.rope([[0.2, 0.14, 0], [0.36, 0.3, 0], [0.24, 0.5, 0], [0.33, 0.68, 0]], 0.085, WHITE, FUR);
    const h = b.joint(0.35, 0.72, 0);
    h.ball(0.15, WHITE, FUR, { size: [1.1, 1, 0.95] });
    for (const s of [-1, 1]) h.ball(0.045, WHITE, PAINT, { at: [0.06, 0.04, s * 0.12] }).ball(0.028, 0x0a0a10, PAINT, { at: [0.075, 0.04, s * 0.152], rough: 0.1 });
    h.slab([[0.08, 0.05], [0.66, -0.06], [0.7, -0.11], [0.08, -0.03]], 0.09, 0xff9a2c, PAINT, { rough: 0.3 });
    const jaw = h.joint(0.08, -0.04, 0);
    jaw.slab([[0, 0.02], [0.6, -0.05], [0.44, -0.2], [0.2, -0.25], [0, -0.14]], 0.08, 0xffb347, PAINT, { rough: 0.3 }, true);
    const legs = [-1, 1].map((s) => new Arm(b, [0.02, -0.24, s * 0.12], 0.3, 0.32, 0.028, 0xff9a2c, PAINT, 0xff9a2c, 0.05));
    let a = 0;
    let last = 0;
    return (c) => {
      const dt = min(0.05, max(0, c.t - last));
      last = c.t;
      a -= dt * (2.4 + c.hit * 9);
      wheels.forEach((w) => (w.turn.z = a * 1.4));
      crank.turn.z = a;
      g.turn.z = c.hit * 0.13 * c.zest;
      g.at.set(c.sway * 0.1, 0.12 + c.hit * 0.07 * c.zest, -1.15);
      b.at.y = 0.84 + sin(a * 2) * 0.015;
      h.turn.z = c.hit * 0.3 - 0.05 + c.sway * 0.1;
      jaw.turn.z = -c.hit * 0.6;
      wing.turn.set(-c.hit * 0.9 * c.zest, 0, c.hit * 0.3);
      bell.size.setScalar(1 + c.hit * 0.5);
      legs.forEach((l, i) => {
        const s = i * 2 - 1;
        l.reach(0.09 + -sin(a) * 0.17 * s, -0.72 + cos(a) * 0.17 * s, s * 0.11, [1, 0.2, 0]);
      });
    };
  },

  // 6. The wooden robot
  (r) => {
    const colors = [0xff4d4d, 0xff9a2c, 0xffd93c, 0x5fd35f, 0x3cc4e8, 0x5a7cff, 0xb45aff];
    r.box(1.75, 0.08, 0.5, 0x8a5a30, WOOD, { at: [0, 0.3, -0.88] });
    const bars = colors.map((k, i) => r.joint(-0.72 + i * 0.24, 0.39, -0.88).box(0.19, 0.05, 0.62 - i * 0.045, k, PAINT, { rough: 0.25 }));
    const b = r.joint(0, 0.3, -1.45);
    b.box(0.74, 0.7, 0.42, 0xd9a35c, WOOD, { at: [0, 0.3, 0] }).box(0.4, 0.26, 0.04, 0x8a5a30, WOOD, { at: [0, 0.32, 0.21] });
    const gears = [-1, 1].map((s) => {
      const j = b.joint(s * 0.09, 0.32, 0.245).ring(0.075, 0.022, GOLD, METAL);
      for (let k = 0; k < 6; k++) j.box(0.035, 0.035, 0.03, GOLD, METAL, { at: [cos((k * PI) / 3) * 0.105, sin((k * PI) / 3) * 0.105, 0] });
      return j;
    });
    b.rod(0.09, 0.09, 0.12, 0x8a5a30, WOOD, { at: [0, 0.7, 0] });
    const h = b.joint(0, 0.76, 0);
    h.box(0.62, 0.48, 0.42, 0xe8b871, WOOD, { at: [0, 0.24, 0] });
    for (const s of [-1, 1]) {
      h.ring(0.115, 0.024, 0x8a5a30, WOOD, { at: [s * 0.15, 0.3, 0.215] }).rod(0.105, 0.105, 0.02, 0xfff3c4, GLOW, { at: [s * 0.15, 0.3, 0.215], turn: [PI / 2, 0, 0], rough: 0.35 });
      h.rod(0.07, 0.07, 0.07, 0x8a5a30, WOOD, { at: [s * 0.34, 0.24, 0], turn: [0, 0, PI / 2] });
    }
    const pupils = h.joint(0, 0.3, 0.232);
    for (const s of [-1, 1]) pupils.ball(0.045, 0x20140a, PAINT, { at: [s * 0.15, 0, 0], size: [1, 1, 0.4] });
    for (let i = 0; i < 5; i++) h.box(0.05, 0.07, 0.03, i % 2 ? 0x6b4325 : 0xfff3dc, PAINT, { at: [-0.12 + i * 0.06, 0.1, 0.212] });
    h.rod(0.014, 0.014, 0.2, GOLD, METAL, { at: [0, 0.57, 0] });
    const lamp = h.joint(0, 0.7, 0).ball(0.06, 0xff4d3c, GLOW, { rough: 0.8 });
    const arms = [-1, 1].map((s) => {
      const a = new Arm(b, [s * 0.44, 0.52, 0.05], 0.36, 0.34, 0.06, 0xb9803f, WOOD, 0xe8b871, 0.075);
      a.hand.rod(0.012, 0.012, 0.32, 0xf0e2c8, WOOD, { at: [0, -0.12, 0.1], turn: [-0.9, 0, 0] }).ball(0.05, RED, PAINT, { at: [0, -0.22, 0.22] });
      return a;
    });
    const where = [-0.36, 0.36];
    return (c) => {
      const k = c.side > 0 ? 1 : 0;
      if (c.hit > 0.8) where[k] = (k ? 0.1 : -0.7) + c.note * 0.9 * (k ? 0.7 : 0.7);
      arms.forEach((a, i) => a.reach(where[i]!, 0.36 + (i === k ? (1 - c.hit) * 0.16 : 0.2) * c.zest, 0.42, [(i * 2 - 1) * 1, -0.4, -0.3]));
      bars.forEach((q, i) => (q.at.y = 0.39 - (abs(q.at.x - where[k]!) < 0.13 ? c.hit * 0.04 : 0) + (i % 2) * 0.002));
      h.turn.set(0.12, c.sway * 0.16, c.side * c.hit * 0.12);
      b.at.y = 0.3 + c.hit * 0.03;
      gears.forEach((g, i) => (g.turn.z = (i ? 1 : -1) * c.beats * 0.5));
      pupils.at.set(where[k]! * 0.05, 0.27, 0.232);
      lamp.size.setScalar(0.8 + c.hit * 0.6);
    };
  },

  // 7. The chilli plants
  (r) => {
    table(r, 0.28, 1.9, 0x4d7f32);
    const plants = [-0.6, 0, 0.6].map((x, i) => {
      const p = r.joint(x, 0.3, -1.15 + (i % 2) * 0.12);
      p.turned([[0, 0], [0.17, 0], [0.23, 0.3], [0.26, 0.31], [0.26, 0.37], [0.21, 0.37], [0.2, 0.33], [0, 0.33]], [0xe07a3c, 0x3c9fb8, 0xd8573c][i]!, PAINT);
      p.eyes(0.075, 0.2, 0.2, 0.045, [0, 0.3, 1]);
      smile(p, 0.05, [0, 0.09, 0.2]);
      const tall = [0.75, 1.0, 0.65][i]!;
      const s = p.joint(0, 0.33, 0);
      s.rope([[0, 0, 0], [0.03, tall * 0.35, 0], [-0.03, tall * 0.7, 0], [0, tall, 0]], 0.026, 0x4f8f35, LEAF);
      for (let k = 0; k < 11; k++) {
        const a = k * 2.4;
        const y = tall * (0.3 + (k / 11) * 0.72);
        const q = 0.13 + 0.1 * (1 - k / 11);
        s.ball(0.1, k % 2 ? 0x3f9c3c : 0x59b84a, LEAF, { at: [cos(a) * q, y, sin(a) * q], size: [1.1, 0.22, 0.6], turn: [0, -a, 0.5] });
      }
      const pods = [0, 1, 2, 3, 4].map((k) => {
        const a = k * 1.35 - 0.6;
        const j = s.joint(sin(a) * 0.2, tall * (0.42 + k * 0.13), cos(a) * 0.2);
        j.rope([[0, 0, 0], [0.01, -0.08, 0.02], [0.03, -0.17, 0.03], [0.07, -0.24, 0.03]], 0.034, k % 3 === 2 ? 0xffb12c : 0xf0281e, PAINT, { rough: 0.15 }).ball(0.03, 0x4f8f35, LEAF);
        return j;
      });
      return { p, s, pods };
    });
    return (c) => {
      plants.forEach(({ p, s, pods }, i) => {
        const w = sin(c.beats * PI * 0.5 + i * 2.1);
        s.turn.z = c.sway * 0.2 + w * 0.05;
        s.size.set(1, 1 + c.hit * 0.22 * c.zest + 0.02 * w, 1);
        p.at.y = 0.3 + c.hit * 0.07 * (i === 1 ? 1.5 : 1) * c.zest;
        pods.forEach((q, k) => (q.turn.z = -c.sway * 0.5 + sin(c.t * 9 + k * 2 + i) * c.hit * 0.7));
      });
    };
  },

  // 8. The orc who studies languages
  (r) => {
    r.box(1.9, 0.09, 0.7, 0x6b4325, WOOD, { at: [0, 0.2, -0.95] });
    r.box(1.5, 0.95, 0.05, 0x1c4a38, PAINT, { at: [0.15, 1.55, -2.85], rough: 0.95 }).box(1.6, 0.06, 0.07, 0x9c6a38, WOOD, { at: [0.15, 1.06, -2.84] }).box(1.6, 0.06, 0.07, 0x9c6a38, WOOD, { at: [0.15, 2.04, -2.84] });
    const b = r.joint(0, 0.1, -1.4);
    b.ball(0.55, 0x7a4b2a, KNIT, { at: [0, 0.2, 0], size: [1.15, 0.8, 0.75] });
    const h = b.joint(0, 0.78, 0.08);
    h.ball(0.4, 0x6fae3c, PAINT, { size: [1.08, 0.95, 0.9], rough: 0.5 }).ball(0.3, 0x6fae3c, PAINT, { at: [0, -0.2, 0.1], size: [1.25, 0.75, 0.95], rough: 0.5 });
    h.box(0.5, 0.09, 0.14, 0x5a942f, PAINT, { at: [0, 0.14, 0.3], turn: [0.2, 0, 0] });
    for (const s of [-1, 1]) {
      h.cone(0.12, 0.42, 0x6fae3c, PAINT, { at: [s * 0.52, 0.1, -0.02], turn: [0, 0, -s * 1.25] });
      h.ring(0.12, 0.018, DARK, PAINT, { at: [s * 0.15, 0.04, 0.38] });
      h.cone(0.045, 0.2, 0xfff3dc, PAINT, { at: [s * 0.17, -0.16, 0.38], rough: 0.25 });
    }
    h.rope([[-0.03, 0.05, 0.4], [0, 0.06, 0.41], [0.03, 0.05, 0.4]], 0.016, DARK, PAINT);
    h.eyes(0.15, 0.04, 0.32, 0.07, [0, -0.35, 1], 0xfff2a8);
    h.ball(0.08, 0x5a942f, PAINT, { at: [0, -0.06, 0.4], size: [1.2, 0.8, 0.8] });
    const m = mouth(h, 0.15, [0, -0.25, 0.36]);
    // A very small hat for school.
    h.box(0.34, 0.03, 0.34, 0x23306b, KNIT, { at: [0, 0.46, 0], turn: [0.1, 0.5, 0.12] }).rod(0.13, 0.14, 0.1, 0x23306b, KNIT, { at: [0, 0.4, 0] });
    const book = b.joint(0, 0.16, 0.52);
    for (const s of [-1, 1]) book.box(0.36, 0.46, 0.03, 0xc8342c, PAPER, { at: [s * 0.17, 0, 0], turn: [0, s * 0.28, 0] });
    book.box(0.16, 0.06, 0.02, 0xffd34d, PAPER, { at: [-0.16, 0.08, 0.055], turn: [0, -0.28, 0] }).box(0.16, 0.06, 0.02, 0xffd34d, PAPER, { at: [0.16, 0.08, 0.055], turn: [0, 0.28, 0] });
    const arms = [-1, 1].map((s) => new Arm(b, [s * 0.55, 0.42, 0.05], 0.38, 0.38, 0.12, 0x6fae3c, PAINT, 0x6fae3c, 0.13));
    return (c) => {
      h.at.y = 0.78 + c.hit * 0.1 * c.zest;
      h.turn.set(-c.hit * 0.25, c.sway * 0.18, c.sway * 0.1);
      sing(m, c.hit, 0.12);
      book.at.y = 0.16 + c.hit * 0.06;
      book.turn.set(-0.25, 0, c.sway * 0.06);
      arms[0]!.reach(-0.34, 0.1 + c.hit * 0.06, 0.52, [-1, -0.6, 0]);
      // One finger up: this will be on the exam.
      arms[1]!.reach(0.36 + c.hit * 0.24, 0.1 + c.hit * 0.85 * c.zest, 0.52, [1, -0.5, 0]);
    };
  },

  // 9. The cat in the tree
  (r) => {
    const t = r.joint(0, FLOOR, -1.45);
    t.rod(0.09, 0.07, 0.5, 0x5d3719, WOOD, { at: [0, 0.3, 0] }).turned([[0, 0], [0.24, 0], [0.28, 0.28], [0.25, 0.3], [0, 0.3]], RED, PAINT);
    // Every tier is a skirt with branches that hang over its edge.
    for (let i = 0; i < 6; i++) {
      const wide = 0.74 - i * 0.115;
      const y = 0.44 + i * 0.33;
      t.turned([[0, 0.62], [0.16 * wide, 0.5], [0.5 * wide, 0.24], [0.88 * wide, 0.03], [0.7 * wide, 0], [0, 0.1]], [0x1d6238, 0x226d3d][i % 2]!, LEAF, { at: [0, y, 0] });
      const n = 13 - i;
      for (let k = 0; k < n; k++) {
        const a = ((k + (i % 2) * 0.5) / n) * PI * 2;
        t.cone(0.115 - i * 0.008, 0.36 - i * 0.025, [0x2a8048, 0x1f6a3a, 0x33904f][(k + i) % 3]!, LEAF, { at: [cos(a) * wide * 0.86, y + 0.01, -sin(a) * wide * 0.86], turn: [0, a, -(PI / 2 + 0.62)] });
      }
    }
    const balls = [0xff3a3a, 0xffd23c, 0x3cb4ff, 0xff7ad0, 0xffffff];
    for (let i = 0; i < 20; i++) {
      const k = i / 20;
      const a = i * 2.4;
      const q = 0.82 * (1 - k * 0.82);
      t.ball(i % 4 ? 0.055 : 0.04, i % 4 ? balls[i % 5]! : 0xfff0b0, i % 4 ? METAL : GLOW, { at: [cos(a) * q, 0.52 + k * 1.75, sin(a) * q], rough: i % 4 ? 0.2 : 1.1 });
    }
    // The cat, holding on.
    const c0 = t.joint(0.08, 1.78, 0.36);
    c0.ball(0.24, 0x23202b, FUR, { at: [0, -0.18, 0.02], size: [0.85, 1.25, 0.75] });
    const h = c0.joint(-0.02, 0.24, 0.1);
    h.ball(0.24, 0x2b2734, FUR, { size: [1.1, 0.92, 0.9] });
    for (const s of [-1, 1]) {
      h.cone(0.09, 0.19, 0x2b2734, FUR, { at: [s * 0.15, 0.22, 0], turn: [0, 0, -s * 0.25] }).cone(0.05, 0.12, 0xff9fb0, PAINT, { at: [s * 0.15, 0.2, 0.05], turn: [0.1, 0, -s * 0.25] });
      h.ball(0.075, 0xc8ff4a, GLOW, { at: [s * 0.1, 0.03, 0.17], size: [1, 1, 0.6], rough: 0.65 }).ball(0.05, 0x0a0a10, PAINT, { at: [s * 0.1, 0.03, 0.2], size: [0.4, 1.1, 0.6] });
      for (const y of [-0.02, 0.03]) h.rod(0.005, 0.003, 0.24, 0xffffff, PAINT, { at: [s * 0.22, -0.05 + y, 0.18], turn: [0, 0, PI / 2 + s * y * 6] });
    }
    h.ball(0.028, 0xff9fb0, PAINT, { at: [0, -0.04, 0.22] });
    const m = mouth(h, 0.06, [0, -0.11, 0.2]);
    const paws = [-1, 1].map((s) => new Arm(c0, [s * 0.13, 0.02, 0.1], 0.17, 0.17, 0.055, 0x23202b, FUR, WHITE, 0.07));
    const tail = c0.joint(0.12, -0.42, 0.06);
    tail.rope([[0, 0, 0], [0.2, -0.08, 0.02], [0.32, 0.06, 0.05], [0.4, 0.26, 0.05]], 0.05, 0x23202b, FUR);
    return (c) => {
      t.turn.z = c.sway * 0.1 + c.side * c.hit * 0.07 * c.zest;
      h.turn.set(-c.hit * 0.3, sin(c.t * 0.4) * 0.3, c.sway * 0.12);
      sing(m, c.hit, 0.1);
      tail.turn.z = sin(c.beats * PI) * 0.4;
      paws.forEach((p, i) => p.reach((i * 2 - 1) * (0.24 + c.hit * 0.1), 0.02 + c.hit * 0.28 * c.zest * (c.side === i * 2 - 1 ? 1 : 0.4), 0.26, [(i * 2 - 1), -1, 0.2]));
    };
  },

  // 10. The electric guitar
  (r) => {
    // The amplifier behind it goes to eleven.
    r.box(1.7, 1.05, 0.55, 0x17171d, KNIT, { at: [0, 0.05, -2.0] }).box(1.7, 0.4, 0.5, 0x202028, KNIT, { at: [0, 0.8, -2.0] });
    const cones = [-0.42, 0.42].map((x) => r.joint(x, 0.1, -1.72).turned([[0.33, 0.04], [0.3, 0.0], [0.1, -0.1], [0, -0.1]], 0x33333d, PAINT, { turn: [PI / 2, 0, 0] }).ball(0.1, 0x55555f, PAINT, { at: [0, 0, -0.06], size: [1, 1, 0.5] }).ring(0.34, 0.02, 0xd9dde8, METAL, { at: [0, 0, 0.03] }));
    for (let i = 0; i < 7; i++) r.rod(0.034, 0.034, 0.05, GOLD, METAL, { at: [-0.6 + i * 0.16, 0.84, -1.74], turn: [PI / 2, 0, 0] });
    const led = r.joint(0.66, 0.84, -1.74).ball(0.04, 0xff2a2a, GLOW, { rough: 1.4 });
    const g = r.joint(0, 0.72, -1.15);
    g.slab([[0, 0.36], [0.2, 0.4], [0.33, 0.55], [0.36, 0.32], [0.25, 0.1], [0.3, -0.12], [0.42, -0.35], [0.24, -0.6], [0, -0.62], [-0.24, -0.6], [-0.42, -0.35], [-0.3, -0.12], [-0.25, 0.1], [-0.4, 0.36], [-0.3, 0.6], [-0.16, 0.44]], 0.16, 0xe0202c, PAINT, { rough: 0.12 }, true);
    g.slab([[-0.02, 0.3], [0.2, 0.3], [0.2, 0.0], [0.27, -0.3], [0.1, -0.5], [0.02, -0.2]], 0.02, WHITE, PAINT, { at: [0, 0, 0.09] }, true);
    g.box(0.12, 1.15, 0.07, 0x5d3719, WOOD, { at: [0, 0.86, 0.07] });
    for (let i = 0; i < 8; i++) g.box(0.12, 0.014, 0.012, 0xd9dde8, METAL, { at: [0, 0.45 + i * 0.12, 0.11] });
    g.slab([[-0.07, 0], [0.07, 0], [0.13, 0.32], [-0.05, 0.36]], 0.06, 0xe0202c, PAINT, { at: [0, 1.4, 0.06], rough: 0.15 });
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) g.ball(0.028, GOLD, METAL, { at: [s * 0.13 + 0.03, 1.48 + i * 0.09, 0.06] });
    for (const y of [-0.02, -0.18]) g.box(0.2, 0.07, 0.04, DARK, PAINT, { at: [0, y, 0.11] });
    g.box(0.24, 0.05, 0.05, GOLD, METAL, { at: [0, -0.36, 0.11] });
    const strings = g.joint(0, 0, 0.13);
    for (let i = 0; i < 4; i++) strings.rod(0.005, 0.005, 1.75, 0xffffff, GLOW, { at: [-0.036 + i * 0.024, 0.52, 0], rough: 0.25 });
    // Sunglasses at night.
    for (const s of [-1, 1]) g.slab([[-0.1, 0.06], [0.1, 0.06], [0.07, -0.07], [-0.06, -0.07]], 0.03, 0x08080c, PAINT, { at: [s * 0.125, 0.2, 0.16], rough: 0.05 });
    g.box(0.1, 0.03, 0.03, 0x08080c, PAINT, { at: [0, 0.24, 0.16] });
    const arms = [-1, 1].map((s) => new Arm(g, [s * 0.3, 0.05, 0], 0.34, 0.32, 0.045, 0x17171d, PAINT, WHITE, 0.085));
    for (const s of [-1, 1]) g.rod(0.05, 0.045, 0.7, 0x17171d, PAINT, { at: [s * 0.17, -0.92, 0] });
    return (c) => {
      const k = c.hit * c.zest;
      g.turn.set(-k * 0.2, c.sway * 0.25, -0.16 + c.sway * 0.12 + c.side * k * 0.16);
      g.at.y = 0.72 + k * 0.1;
      strings.at.x = sin(c.t * 70) * 0.006 * c.hit;
      arms[1]!.reach(0.1, -0.1 + (c.side * 0.5) * (1 - c.hit) * 0.3, 0.2, [1, -0.4, -0.3]);
      arms[0]!.reach(-0.42 - k * 0.12, 0.25 + k * 0.5, 0.16, [-1, -0.4, 0]);
      cones.forEach((q) => (q.at.z = -1.72 + sin(c.t * 60) * 0.02 * c.hit + c.hit * 0.03));
      led.size.setScalar(0.7 + c.hit);
    };
  },

  // 11. Ctrl and Z
  (r) => {
    r.box(1.9, 0.34, 0.9, 0xd8d2c8, STONE, { at: [0, 0.0, -1.2] }).box(2.05, 0.1, 1.0, 0xe8e2d8, STONE, { at: [0, 0.2, -1.2] }).box(1.0, 0.16, 0.03, GOLD, METAL, { at: [0, 0.0, -0.74] });
    const ink = 0x2a2c3c;
    const keys = [-1, 1].map((s) => {
      const w = s < 0 ? 1.0 : 0.72;
      const j = r.joint(s < 0 ? -0.42 : 0.5, 0.25, -1.15);
      j.box(w, 0.62, 0.62, 0xf4efe4, PAINT, { at: [0, 0.32, 0], rough: 0.35 }).box(w * 0.84, 0.05, 0.5, 0xfffaf0, PAINT, { at: [0, 0.63, 0], rough: 0.3 });
      j.eyes(0.13, 0.76, 0.02, 0.085, [s * -0.35, 0.1, 1]);
      return j;
    });
    const face = keys[0]!;
    const put = (x: number, y: number, w: number, h: number): unknown => face.box(w, h, 0.03, ink, PAINT, { at: [x, y, 0.32] });
    face.ring(0.1, 0.026, ink, PAINT, { at: [-0.28, 0.33, 0.315], turn: [0, 0, 0.75] }, PI * 1.55);
    put(-0.09, 0.35, 0.05, 0.28);
    put(-0.09, 0.39, 0.15, 0.045);
    put(-0.05, 0.225, 0.1, 0.045);
    put(0.08, 0.31, 0.05, 0.2);
    face.ring(0.075, 0.024, ink, PAINT, { at: [0.155, 0.325, 0.315], turn: [0, 0, 0.6] }, PI * 0.8);
    put(0.31, 0.35, 0.05, 0.3);
    const z = keys[1]!;
    z.box(0.3, 0.055, 0.03, ink, PAINT, { at: [0, 0.46, 0.32] }).box(0.3, 0.055, 0.03, ink, PAINT, { at: [0, 0.18, 0.32] }).box(0.055, 0.36, 0.03, ink, PAINT, { at: [0, 0.32, 0.32], turn: [0, 0, -0.78] });
    return (c) => {
      keys.forEach((k, i) => {
        const mine = c.side === i * 2 - 1 ? c.hit : 0;
        const up = sin(min(1, 1 - mine) * PI) * 0.42 * (mine > 0 ? 1 : 0) * c.zest;
        k.at.y = 0.25 + up;
        k.size.set(1 + mine * 0.06, 1 - max(0, mine - 0.7) * 0.7, 1);
        k.turn.set(0, c.sway * 0.12, up * 0.5 * (i * 2 - 1));
      });
    };
  },

  // 12. The boxing philosopher
  (r) => {
    const bag = r.joint(0.62, 2.7, -1.0);
    bag.rod(0.012, 0.012, 0.9, 0xd9dde8, METAL, { at: [0, -0.45, 0] }).pill(0.24, 0.75, 0x9c3a24, PAINT, { at: [0, -1.45, 0], rough: 0.35 });
    for (const y of [-1.15, -1.75]) bag.ring(0.242, 0.016, 0x2b1510, PAINT, { at: [0, y, 0], turn: [PI / 2, 0, 0] });
    const b = r.joint(-0.3, 0, -1.3);
    b.turned([[0, -0.4], [0.4, -0.4], [0.36, 0.1], [0.34, 0.5], [0.2, 0.64], [0, 0.66]], WHITE, PAPER);
    b.rope([[-0.32, 0.52, 0.02], [-0.02, 0.36, 0.33], [0.3, 0.0, 0.26], [0.36, -0.3, 0.1]], 0.07, 0x4a6fc4, KNIT);
    const h = b.joint(0, 0.88, 0.04);
    h.ball(0.27, 0xe9b48f, PAINT, { size: [0.95, 1.08, 0.95] });
    for (let i = 0; i < 9; i++) h.ball(0.1, 0xeeeae2, FUR, { at: [sin(i * 0.7 - 2.8) * 0.17, -0.2 - (i % 3) * 0.1, 0.13 + cos(i * 0.7 - 2.8) * 0.06] });
    for (const s of [-1, 1]) h.ball(0.1, 0xeeeae2, FUR, { at: [s * 0.24, 0.02, -0.02], size: [0.7, 1.2, 1] }).box(0.12, 0.035, 0.05, 0xeeeae2, FUR, { at: [s * 0.1, 0.12, 0.24], turn: [0, 0, s * 0.3] });
    h.eyes(0.1, 0.035, 0.225, 0.048, [0.6, 0, 1]);
    h.ball(0.055, 0xdc9f7a, PAINT, { at: [0, -0.04, 0.28], size: [0.8, 1.3, 1] });
    const m = mouth(h, 0.06, [0, -0.15, 0.27]);
    const arms = [-1, 1].map((s) => {
      const a = new Arm(b, [s * 0.32, 0.46, 0.08], 0.32, 0.32, 0.075, 0xe9b48f, PAINT, RED, 0);
      a.hand.ball(0.16, RED, PAINT, { at: [0, -0.1, 0], size: [0.95, 1.1, 1], rough: 0.15 }).ball(0.07, RED, PAINT, { at: [-s * 0.11, -0.04, 0.06], rough: 0.15 }).rod(0.095, 0.1, 0.1, WHITE, PAINT, { at: [0, 0.04, 0] });
      return a;
    });
    let swing = 0;
    let v = 0;
    let last = 0;
    let was = 0;
    return (c) => {
      const dt = min(0.05, max(0, c.t - last));
      last = c.t;
      if (c.hit > was + 0.3) v += 3.4 * c.zest;
      was = c.hit;
      v += (-swing * 34 - v * 2.6) * dt;
      swing += v * dt;
      bag.turn.z = swing * 0.8;
      const guard = 0.05 * sin(c.t * 6);
      arms.forEach((a, i) => {
        const s = i * 2 - 1;
        const k = c.side === s ? c.hit ** 0.6 * c.zest : 0;
        a.reach(s * 0.2 + k * (0.72 - s * 0.2), 0.62 + guard * s + k * 0.12, 0.42 - k * 0.02, [s, -1, -0.2]);
      });
      b.at.x = -0.36 + c.sway * 0.1 + c.hit * 0.08;
      b.at.y = abs(sin(c.beats * PI)) * 0.05 * c.zest;
      h.turn.set(0.05, 0.25, -c.hit * 0.14);
      sing(m, c.hit, 0.2);
    };
  },

  // 13. The battery
  (r) => {
    table(r, 0.06, 1.6, 0x35353f);
    const b = r.joint(0, 0.1, -1.15);
    b.turned([[0, 0], [0.4, 0], [0.43, 0.04], [0.43, 0.62], [0, 0.62]], 0x1b1b22, PAINT, { rough: 0.25 });
    b.turned([[0, 0.62], [0.435, 0.62], [0.435, 1.18], [0.4, 1.23], [0.2, 1.24], [0, 1.24]], 0xf0a81c, METAL, { rough: 0.3 });
    b.rod(0.16, 0.15, 0.12, 0xe8e8f0, METAL, { at: [0, 1.3, 0] });
    b.eyes(0.15, 0.88, 0.4, 0.095, [0, 0.15, 1]);
    const m = mouth(b, 0.11, [0, 0.7, 0.425]);
    const cells = [0, 1, 2, 3].map((i) => b.joint(0, 0.1 + i * 0.12, 0).slab([[-0.2, -0.045], [0.2, -0.045], [0.2, 0.045], [-0.2, 0.045]], 0.02, 0x6dff4a, GLOW, { at: [0, 0, 0.44], rough: 0.7 }));
    const arms = [-1, 1].map((s) => new Arm(b, [s * 0.42, 0.75, 0], 0.32, 0.3, 0.045, 0x1b1b22, PAINT, WHITE, 0.09));
    const bolts = [-1, 1].map((s) => r.joint(s * 0.75, 1.35, -1.2).slab([[0.02, 0.22], [-0.12, -0.02], [-0.02, -0.02], [-0.06, -0.24], [0.12, 0.04], [0.02, 0.04]], 0.03, 0xfff04a, GLOW, { rough: 1.2 }));
    return (c) => {
      const h = c.hit * c.zest;
      b.at.y = 0.1 + abs(sin(c.beats * PI)) * 0.06 + h * 0.16;
      b.turn.z = c.sway * 0.12 + c.side * h * 0.1;
      b.size.set(1 - h * 0.05, 1 + h * 0.08, 1 - h * 0.05);
      sing(m, max(c.hit, 0.25), 0.2);
      const full = (c.t * 1.6) % 5;
      cells.forEach((q, i) => q.size.setScalar(full > i ? 1 : 0.001));
      arms.forEach((a, i) => {
        const s = i * 2 - 1;
        a.reach(s * (0.72 - h * 0.1), 0.85 + (c.side === s ? h : h * 0.5) * 0.6 + sin(c.t * 5 + i) * 0.03, 0.16, [s, -0.6, -0.2]);
      });
      bolts.forEach((q, i) => {
        q.size.setScalar(0.001 + c.hit * 1.1);
        q.turn.z = (i ? -1 : 1) * 0.2;
      });
    };
  },

  // 14. The kid from the back seat
  (r) => {
    r.box(1.15, 1.35, 0.26, 0x2f5fb8, KNIT, { at: [0, 0.6, -1.75] }).box(0.62, 0.36, 0.22, 0x2f5fb8, KNIT, { at: [0, 1.42, -1.72] });
    r.box(1.15, 0.3, 0.8, 0x3a6fd0, KNIT, { at: [0, 0.05, -1.3] });
    for (const s of [-1, 1]) r.pill(0.1, 0.62, 0x3a6fd0, KNIT, { at: [s * 0.62, 0.42, -1.4], turn: [PI / 2, 0, 0] });
    const b = r.joint(0, 0.2, -1.35);
    b.turned([[0, 0], [0.27, 0], [0.28, 0.3], [0.2, 0.5], [0, 0.54]], 0xffc42c, KNIT);
    for (const y of [0.13, 0.3]) b.ring(0.275 - y * 0.1, 0.03, 0xe8472c, KNIT, { at: [0, y, 0], turn: [PI / 2, 0, 0] });
    b.rope([[-0.24, 0.52, 0.06], [-0.02, 0.32, 0.3], [0.2, 0.06, 0.28]], 0.035, 0x20222c, PAINT);
    const h = b.joint(0, 0.82, 0.04);
    h.ball(0.31, 0xf6c4a0, PAINT, { size: [1.03, 1, 0.95] });
    h.ball(0.32, 0xe8472c, PAINT, { at: [0, 0.07, -0.03], size: [1.03, 0.86, 1] }).slab([[-0.2, 0], [0.2, 0], [0.24, 0.22], [-0.24, 0.22]], 0.03, 0xe8472c, PAINT, { at: [0, 0.1, 0.22], turn: [PI / 2 - 0.15, 0, 0] }, true);
    h.ball(0.04, WHITE, PAINT, { at: [0, 0.35, -0.03] });
    for (const s of [-1, 1]) h.ball(0.07, 0xf6c4a0, PAINT, { at: [s * 0.31, -0.04, 0] }).ball(0.05, 0xf28c7c, PAINT, { at: [s * 0.18, -0.1, 0.23], size: [1, 0.7, 0.5] });
    h.eyes(0.115, 0.02, 0.255, 0.065, [0, 0.25, 1]);
    const m = mouth(h, 0.105, [0, -0.16, 0.255]);
    const kazoo = h.joint(0, -0.16, 0.3).rod(0.05, 0.03, 0.26, 0x3cc4e8, METAL, { at: [0, 0, 0.12], turn: [PI / 2, 0, 0] }).ring(0.035, 0.012, GOLD, METAL, { at: [0, 0.05, 0.12], turn: [PI / 2, 0, 0] });
    const arms = [-1, 1].map((s) => new Arm(b, [s * 0.26, 0.42, 0.04], 0.27, 0.27, 0.07, 0xffc42c, KNIT, 0xf6c4a0, 0.085));
    const legs = [-1, 1].map((s) => {
      const l = b.joint(s * 0.15, 0.06, 0.3);
      l.pill(0.09, 0.3, 0x35508c, KNIT, { at: [0, 0, 0.16], turn: [PI / 2, 0, 0] }).pill(0.085, 0.12, WHITE, PAINT, { at: [0, 0.06, 0.38], turn: [0.25, 0, 0] }).box(0.17, 0.05, 0.05, RED, PAINT, { at: [0, -0.06, 0.43] });
      return l;
    });
    return (c) => {
      const h1 = c.hit * c.zest;
      b.at.y = 0.2 + h1 * 0.08;
      h.turn.set(-h1 * 0.22, sin(c.t * 0.8) * 0.18, c.sway * 0.2);
      sing(m, max(c.hit, 0.12), 0.15);
      kazoo.turn.x = -h1 * 0.3;
      legs.forEach((l, i) => (l.turn.x = -0.25 - 0.4 * (0.5 + 0.5 * sin(c.beats * PI * 2 + i * PI)) - (c.side === i * 2 - 1 ? h1 * 0.35 : 0)));
      arms[0]!.reach(-0.5 - h1 * 0.08, 0.34 + h1 * 0.75, 0.2, [-1, -0.5, 0]);
      arms[1]!.reach(0.12, 0.66 + h1 * 0.05, 0.5, [1, -0.7, 0]);
    };
  },

  // 15. The detective and the double bass
  (r) => {
    const b = r.joint(-0.32, 0, -1.4);
    b.turned([[0, -0.5], [0.42, -0.5], [0.36, 0.1], [0.33, 0.55], [0.22, 0.72], [0, 0.74]], 0xb08a55, PAPER);
    for (const s of [-1, 1]) b.slab([[0, 0.3], [s * 0.2, 0.2], [s * 0.13, -0.14], [0, -0.05]], 0.04, 0x9a7645, PAPER, { at: [0, 0.42, 0.3], turn: [-0.2, 0, 0] });
    b.ring(0.37, 0.03, 0x5d3f20, PAINT, { at: [0, 0.12, 0], turn: [PI / 2, 0, 0] });
    const h = b.joint(0, 0.95, 0.03);
    h.ball(0.25, 0xe3ae88, PAINT, { size: [0.95, 1.1, 0.95] }).box(0.2, 0.05, 0.08, 0x3b2616, FUR, { at: [0, -0.1, 0.23] });
    h.ball(0.05, 0xd89a72, PAINT, { at: [0, -0.03, 0.26] });
    h.eyes(0.09, 0.05, 0.2, 0.045, [0.2, -0.2, 1]);
    const hat = h.joint(0, 0.13, 0);
    hat.turned([[0, 0.3], [0.17, 0.29], [0.22, 0.2], [0.24, 0.03], [0.42, 0.0], [0.42, -0.03], [0.2, -0.02], [0, 0]], 0x6b5638, KNIT).ring(0.235, 0.028, 0x2c2116, PAINT, { at: [0, 0.06, 0], turn: [PI / 2, 0, 0] });
    const v = r.joint(0.34, 0.15, -1.05);
    v.slab([[0, 0.5], [0.17, 0.48], [0.24, 0.32], [0.17, 0.14], [0.3, -0.05], [0.36, -0.32], [0.24, -0.55], [0, -0.6], [-0.24, -0.55], [-0.36, -0.32], [-0.3, -0.05], [-0.17, 0.14], [-0.24, 0.32], [-0.17, 0.48]], 0.2, 0xa8501c, WOOD, { rough: 0.18 }, true);
    v.box(0.075, 1.05, 0.06, 0x20120a, WOOD, { at: [0, 0.85, 0.12] }).rope([[0, 1.36, 0.1], [0, 1.5, 0.1], [0, 1.53, 0.18], [0, 1.45, 0.2]], 0.045, 0xa8501c, WOOD);
    v.box(0.2, 0.12, 0.05, 0xd9b27a, WOOD, { at: [0, -0.16, 0.13] });
    for (const s of [-1, 1]) v.rope([[s * 0.15, -0.0, 0.11], [s * 0.13, -0.1, 0.115], [s * 0.17, -0.2, 0.115], [s * 0.15, -0.3, 0.11]], 0.012, 0x20120a, PAINT).rod(0.014, 0.014, 0.3, 0xd9b27a, WOOD, { at: [0, 1.36, 0.1], turn: [0, 0, PI / 2] });
    const strings = v.joint(0, 0, 0.17);
    for (let i = 0; i < 4; i++) strings.rod(0.006, 0.006, 1.75, 0xfff0d0, METAL, { at: [-0.03 + i * 0.02, 0.45, 0] });
    const arms = [-1, 1].map((s) => new Arm(b, [s * 0.32, 0.56, 0.05], 0.38, 0.4, 0.09, 0xb08a55, PAPER, 0xe3ae88, 0.085));
    // The magnifying glass is off duty.
    r.ring(0.15, 0.02, GOLD, METAL, { at: [-0.78, 0.36, -0.75], turn: [-1.2, 0, 0.3] }).rod(0.02, 0.026, 0.26, 0x3b2616, WOOD, { at: [-0.62, 0.33, -0.55], turn: [-1.2, 0, 0.8] });
    r.box(0.6, 0.06, 0.4, 0x6b4325, WOOD, { at: [-0.74, 0.27, -0.7] });
    return (c) => {
      const k = c.hit * c.zest;
      v.turn.z = 0.14 + c.sway * 0.12;
      b.turn.z = c.sway * 0.07;
      h.turn.set(0.12 + k * 0.12, 0.3, c.sway * 0.14);
      hat.turn.x = -k * 0.22;
      hat.at.y = 0.13 + k * 0.05;
      strings.at.x = sin(c.t * 50) * 0.01 * c.hit;
      arms[1]!.reach(0.52 + k * 0.1, 0.12, 0.6, [0.3, -1, 0.3]);
      arms[0]!.reach(0.42 - c.sway * 0.05, 0.62 + (c.note - 0.4) * 0.9, 0.6, [-0.6, 0.2, 0.8]);
    };
  },

  // 16. The pigeon with a trumpet
  (r) => {
    r.rod(0.05, 0.05, 2.2, 0x7a4a26, WOOD, { at: [0, 0.3, -1.2], turn: [0, 0, PI / 2] });
    const b = r.joint(-0.1, 0.72, -1.2);
    b.ball(0.38, 0x7f8fa8, FUR, { size: [0.98, 1.02, 0.95] }).ball(0.3, 0xa7b4c8, FUR, { at: [0.02, -0.05, 0.12], size: [0.95, 1, 0.9] });
    b.slab([[-0.1, -0.1], [-0.56, -0.38], [-0.46, -0.52], [0.0, -0.32]], 0.14, 0x55637c, FUR, { at: [-0.12, 0, -0.1] });
    const wings = [-1, 1].map((s) => b.joint(s * 0.33, 0.1, 0).slab([[0, 0.12], [s * 0.13, -0.02], [s * 0.1, -0.36], [0, -0.42], [-s * 0.05, -0.1]], 0.12, 0x66748f, FUR, { size: [1, 1, 2] }, true));
    b.ball(0.2, 0x4fae96, METAL, { at: [0.02, 0.33, 0.05], size: [1, 1.1, 1], rough: 0.4 });
    const h = b.joint(0.03, 0.53, 0.08);
    h.ball(0.2, 0x7f8fa8, FUR, { size: [1, 0.98, 1] });
    for (const s of [-1, 1]) h.ball(0.06, 0xff9a3c, PAINT, { at: [s * 0.13, 0.04, 0.12] }).ball(0.036, 0x0a0a10, PAINT, { at: [s * 0.155, 0.045, 0.155], rough: 0.1 });
    h.cone(0.05, 0.14, 0xe8c08a, PAINT, { at: [0, -0.03, 0.24], turn: [PI / 2, 0, 0] });
    // The square red hat of Kraków, with its peacock feather.
    const hat = h.joint(0, 0.17, 0);
    hat.rod(0.17, 0.17, 0.1, 0x16161c, FUR, { at: [0, 0.02, 0] }).box(0.38, 0.1, 0.38, RED, KNIT, { at: [0, 0.11, 0], turn: [0, PI / 4, 0] });
    hat.rope([[0.14, 0.1, 0.1], [0.2, 0.3, 0.1], [0.3, 0.46, 0.08]], 0.014, 0x3c9c5a, LEAF).ball(0.07, 0x2ca0c8, PAINT, { at: [0.31, 0.48, 0.08], size: [0.8, 1.1, 0.3] }).ball(0.035, 0x2a2a6a, PAINT, { at: [0.31, 0.47, 0.1] });
    const t = h.joint(0.02, -0.03, 0.3);
    t.rod(0.018, 0.018, 0.75, GOLD, METAL, { at: [0, 0, 0.36], turn: [PI / 2, 0, 0] }).turned([[0.018, 0], [0.028, 0.1], [0.07, 0.2], [0.17, 0.28], [0.16, 0.28], [0.05, 0.19], [0, 0.1]], GOLD, METAL, { at: [0, 0, 0.68], turn: [PI / 2, 0, 0] });
    t.ring(0.07, 0.016, GOLD, METAL, { at: [0, -0.07, 0.3], turn: [0, PI / 2, 0], size: [2.2, 1, 1] });
    for (let i = 0; i < 3; i++) t.rod(0.018, 0.018, 0.13, GOLD, METAL, { at: [0, 0.05, 0.26 + i * 0.05] });
    for (const s of [-1, 1]) b.rod(0.018, 0.018, 0.16, 0xf28c7c, PAINT, { at: [s * 0.1, -0.4, 0.05] });
    t.turn.y = 0.55;
    return (c) => {
      const k = c.hit * c.zest;
      b.turn.set(0, 0.25, c.sway * 0.12);
      b.at.y = 0.74 + abs(sin(c.beats * PI)) * 0.03 + k * 0.05;
      // Pigeons do this without music, too.
      h.at.set(0.03, 0.53, 0.08 + sin(c.beats * PI * 2) * 0.05);
      h.turn.set(-k * 0.55, 0.1, 0);
      t.size.setScalar(1 + k * 0.1);
      wings.forEach((w, i) => (w.turn.z = (i * 2 - 1) * (0.05 + k * 1.1)));
      hat.at.y = 0.17 + k * 0.08;
    };
  },

  // 17. The high diver
  (r) => {
    r.turned([[0, 0], [0.62, 0], [0.68, 0.42], [0.72, 0.42], [0.7, 0.46], [0.6, 0.44], [0, 0.44]], 0x3a7fd0, WOOD, { at: [0.2, FLOOR + 0.2, -1.2] });
    r.rod(0.62, 0.62, 0.03, 0x4ee0ff, GLOW, { at: [0.2, FLOOR + 0.61, -1.2], rough: 0.3 });
    r.box(0.12, 2.0, 0.12, 0xd9dde8, METAL, { at: [-1.05, 0.3, -1.3] });
    const board = r.joint(-1.05, 0.72, -1.2).box(0.95, 0.05, 0.34, 0xfff0d2, PAINT, { at: [0.45, 0, 0] }).box(0.95, 0.02, 0.05, RED, PAINT, { at: [0.45, 0.03, 0.16] });
    const d = r.joint(-0.3, 0.75, -1.2);
    const b = d.joint(0, 0.5, 0);
    b.pill(0.17, 0.3, 0xf0bd9b, PAINT, { at: [0, 0.14, 0] }).turned([[0, -0.2], [0.18, -0.17], [0.19, 0.12], [0.17, 0.26], [0, 0.26]], 0x2c4fa8, PAINT);
    for (const y of [-0.06, 0.06, 0.18]) b.ring(0.185, 0.022, WHITE, PAINT, { at: [0, y, 0], turn: [PI / 2, 0, 0] });
    const h = b.joint(0, 0.56, 0);
    h.ball(0.2, 0xf0bd9b, PAINT).ball(0.21, RED, PAINT, { at: [0, 0.045, -0.02], size: [1, 0.88, 1], rough: 0.2 });
    for (const s of [-1, 1]) h.ring(0.06, 0.018, DARK, PAINT, { at: [s * 0.075, 0.0, 0.18] });
    h.eyes(0.075, 0, 0.16, 0.045, [0.2, -0.2, 1]);
    h.rope([[-0.09, -0.08, 0.17], [-0.05, -0.095, 0.2], [0, -0.075, 0.21], [0.05, -0.095, 0.2], [0.09, -0.08, 0.17]], 0.022, 0x3b2616, FUR);
    const arms = [-1, 1].map((s) => new Arm(b, [s * 0.2, 0.32, 0], 0.26, 0.26, 0.055, 0xf0bd9b, PAINT, 0xf0bd9b, 0.065));
    const legs = [-1, 1].map((s) => new Arm(b, [s * 0.09, -0.16, 0], 0.22, 0.22, 0.065, 0xf0bd9b, PAINT, 0xf0bd9b, 0.07));
    const drops = [0, 1, 2, 3, 4, 5].map(() => r.joint(0.2, 0, -1.2).ball(0.045, 0x9af0ff, GLOW, { rough: 0.45 }));
    let fall = 9;
    let was = 0;
    let last = 0;
    return (c) => {
      const dt = min(0.05, max(0, c.t - last));
      last = c.t;
      if (c.hit > was + 0.3 && fall > 2.4) fall = 0;
      was = c.hit;
      fall += dt;
      // Up, over, in, and a moment later the head again.
      const k = min(1, fall / 1.15);
      const air = fall < 1.15;
      const wet = !air && fall < 1.9;
      const bob = abs(sin(c.beats * PI)) * 0.06 * c.zest;
      if (air) d.at.set(-0.3 + k * 0.5, 0.75 + sin(k * PI) * 0.85 - k * k * 1.35, -1.2);
      else if (wet) d.at.set(0.2, -0.95, -1.2);
      else {
        const u = min(1, (fall - 1.9) / 0.5);
        d.at.set(0.2 - u * 0.5, -0.9 + u * 1.65 + sin(u * PI) * 0.5 + (u === 1 ? bob : 0), -1.2);
      }
      b.turn.z = air ? -k * PI * 3 * (c.zest > 0.5 ? 1 : 1 / 3) : 0;
      board.turn.z = air && k < 0.4 ? sin(k * 30) * 0.12 * (1 - k * 2.5) : -bob * 0.6;
      const tuck = air && k > 0.15 && k < 0.8;
      arms.forEach((a, i) => {
        const s = i * 2 - 1;
        if (tuck) a.reach(s * 0.1, -0.12, 0.24, [s, 0, 0]);
        else if (air) a.reach(s * 0.05, 0.95, 0, [s, 0, 0]);
        else a.reach(s * (0.42 + c.sway * s * 0.1), 0.3 + 0.35 * abs(sin(c.beats * PI * 0.5 + i)), 0.1, [s, -0.5, 0]);
      });
      legs.forEach((l, i) => l.reach((i * 2 - 1) * 0.09, tuck ? -0.14 : -0.58, tuck ? 0.26 : 0, [0, 0.4, 1]));
      const sp = fall - 1.1;
      drops.forEach((q, i) => {
        const u = sp > 0 && sp < 0.8 ? sp / 0.8 : 0;
        q.size.setScalar(u > 0 ? 1.3 - u : 0.001);
        q.at.set(0.2 + cos(i * 1.05) * (0.15 + u * 0.7), 0.05 + sin(u * PI) * (0.75 + 0.2 * (i % 3)), -1.1 + sin(i * 1.05) * 0.3);
      });
    };
  },

  // 18. The plate of pierogi
  (r) => {
    table(r, 0.2, 1.9, 0xc8d8e8);
    const p = r.joint(0, 0.24, -1.15);
    p.turned([[0, 0.02], [0.45, 0.0], [0.78, 0.09], [0.86, 0.13], [0.85, 0.15], [0.45, 0.05], [0, 0.05]], WHITE, PAINT, { rough: 0.12 }).ring(0.8, 0.012, 0x3a6fd0, PAINT, { at: [0, 0.125, 0], turn: [PI / 2, 0, 0] });
    const dough = 0xf4dca8;
    const list = ([[-0.46, 0.2, 0.12, 0.3], [0, 0.2, 0.3, 0], [0.46, 0.2, 0.12, -0.3], [-0.26, 0.46, -0.02, 0.12], [0.27, 0.46, -0.02, -0.12], [0, 0.72, -0.05, 0]] as const).map(([x, y, z, a], i) => {
      const j = p.joint(x, y, z);
      j.turn.y = a;
      j.slab([[-0.29, -0.09], [0.29, -0.09], [0.25, 0.08], [0.12, 0.2], [-0.12, 0.2], [-0.25, 0.08]], 0.2, dough, PAINT, { rough: 0.35 }, true);
      for (let k = 0; k < 9; k++) {
        const q = (k / 8) * PI;
        j.ball(0.042, 0xffeabf, PAINT, { at: [cos(q) * 0.27, -0.06 + sin(q) * 0.26, 0], size: [1, 1, 0.7] });
      }
      j.eyes(0.085, 0.05, 0.1, 0.045, [0, 0.2, 1]);
      const m = mouth(j, 0.05, [0, -0.035, 0.115]);
      if (i === 5) j.ball(0.05, 0xc87f3a, SUGAR, { at: [-0.1, 0.2, 0.05] }).ball(0.04, 0xc87f3a, SUGAR, { at: [0.08, 0.21, 0.04] }).ball(0.035, 0x4fae3c, LEAF, { at: [0, 0.24, 0.04] });
      return { j, m, x, y };
    });
    const spoon = r.joint(1.0, 0.3, -0.95);
    spoon.rod(0.028, 0.022, 0.95, 0xb9803f, WOOD, { at: [-0.05, 0.62, 0], turn: [0, 0, 0.1] }).ball(0.14, 0xb9803f, WOOD, { at: [-0.12, 1.16, 0], size: [0.85, 1.2, 0.35] });
    const steam = [0, 1, 2].map((i) => r.joint(0, 0, 0).clear(new SphereGeometry(0.12 + i * 0.02, 12, 9), 0xfff2dd));
    return (c) => {
      list.forEach(({ j, m, x, y }, i) => {
        const wave = abs(sin(c.beats * PI + i * 0.9)) * 0.05;
        const mine = (i % 2 ? 1 : -1) === c.side ? c.hit : c.hit * 0.35;
        j.at.y = y + (wave + mine * 0.2) * c.zest;
        j.turn.z = c.sway * 0.12 + (x > 0 ? -1 : 1) * mine * 0.12;
        sing(m, max(mine, 0.15), 0.25);
      });
      p.turn.z = c.sway * 0.05;
      spoon.turn.z = 0.12 + c.hit * 0.75 * c.zest;
      steam.forEach((s, i) => {
        const k = (c.t * 0.3 + i / 3) % 1;
        s.at.set(sin(k * 4 + i * 2) * 0.3, 1.1 + k * 1.1, -1.2);
        s.size.setScalar(0.4 + k * 1.4);
      });
    };
  },

  // 19. The carp in the bath
  (r) => {
    const t = r.joint(0, 0, -1.2);
    t.turned([[0, -0.3], [0.4, -0.28], [0.62, -0.05], [0.68, 0.3], [0.74, 0.34], [0.72, 0.38], [0.64, 0.35], [0.58, 0.1], [0, 0.02]], 0xf6f3ee, PAINT, { size: [1.32, 1, 0.78], rough: 0.12 });
    t.rod(0.6, 0.6, 0.02, 0x6fd8e8, PAINT, { at: [0, 0.27, 0], size: [1.36, 1, 0.8], rough: 0.05 });
    for (const s of [-1, 1]) t.ball(0.09, GOLD, METAL, { at: [s * 0.55, -0.42, 0.25] });
    t.rope([[0.82, 0.3, -0.2], [0.84, 0.7, -0.2], [0.72, 0.86, -0.15], [0.58, 0.76, -0.08]], 0.035, GOLD, METAL).ball(0.055, GOLD, METAL, { at: [0.84, 0.62, -0.12] });
    const drop = t.joint(0.58, 0.7, -0.08).ball(0.035, 0xc8f4ff, GLOW, { size: [0.8, 1.2, 0.8], rough: 0.4 });
    const foam = [0, 1, 2, 3, 4, 5, 6].map((i) => t.joint(cos(i * 0.9) * 0.62, 0.32, sin(i * 0.9) * 0.36).ball(0.12, WHITE, SUGAR).ball(0.085, WHITE, SUGAR, { at: [0.1, 0.03, 0.03] }));
    const c0 = t.joint(-0.08, 0.3, 0.05);
    c0.rope([[-0.05, -0.35, -0.02], [-0.02, 0.05, 0], [0, 0.32, 0.03], [0.03, 0.5, 0.1]], 0.235, 0x7f9a4a, PAINT, { rough: 0.22 });
    c0.ball(0.21, 0xd8cf8a, PAINT, { at: [0, 0.2, 0.09], size: [0.85, 1.5, 0.8], rough: 0.25 });
    for (let i = 0; i < 12; i++) c0.ball(0.05, 0x64803a, PAINT, { at: [(i % 2 ? 1 : -1) * (0.18 + 0.02 * (i % 3)), 0.02 + Math.floor(i / 2) * 0.075, 0.11 - 0.03 * (i % 3)], size: [0.5, 1, 1], rough: 0.2 });
    const h = c0.joint(0.02, 0.56, 0.1);
    h.ball(0.25, 0x7f9a4a, PAINT, { size: [0.95, 0.92, 1.08], rough: 0.22 });
    for (const s of [-1, 1]) h.ball(0.075, 0xffd94a, PAINT, { at: [s * 0.18, 0.08, 0.12] }).ball(0.045, 0x0a0a10, PAINT, { at: [s * 0.21, 0.09, 0.17], rough: 0.1 }).rope([[s * 0.09, -0.12, 0.24], [s * 0.15, -0.2, 0.28], [s * 0.14, -0.27, 0.27]], 0.012, 0xd8cf8a, PAINT);
    const lips = h.joint(0, -0.06, 0.24);
    lips.ring(0.075, 0.032, 0xf0a08a, PAINT, { rough: 0.25 }).ball(0.07, 0x3a0c12, PAINT, { size: [1, 1, 0.3] });
    // A shower cap. One has standards.
    h.ball(0.26, 0xff8fc0, KNIT, { at: [0, 0.13, -0.04], size: [1.02, 0.85, 1.02] }).ring(0.235, 0.035, WHITE, KNIT, { at: [0, 0.09, -0.02], turn: [PI / 2 - 0.15, 0, 0] });
    const fins = [-1, 1].map((s) => c0.joint(s * 0.2, 0.18, 0.06).slab([[0, 0.07], [s * 0.26, 0.1], [s * 0.32, -0.06], [s * 0.2, -0.12], [0, -0.05]], 0.04, 0xe07a3c, PAINT, {}, true));
    const duck = t.joint(0.45, 0.33, 0.25);
    duck.ball(0.12, 0xffd21c, PAINT, { size: [1.2, 0.8, 0.9], rough: 0.2 }).ball(0.08, 0xffd21c, PAINT, { at: [0.08, 0.13, 0], rough: 0.2 }).cone(0.03, 0.07, 0xff7a1a, PAINT, { at: [0.17, 0.12, 0], turn: [0, 0, -PI / 2] }).ball(0.014, 0x0a0a10, PAINT, { at: [0.12, 0.16, 0.06] });
    return (c) => {
      const k = c.hit * c.zest;
      c0.at.y = 0.3 + k * 0.24 + sin(c.t * 1.1) * 0.02;
      c0.turn.z = c.sway * 0.14;
      h.turn.set(-k * 0.3, sin(c.t * 0.6) * 0.25, c.sway * 0.12);
      lips.size.setScalar(0.8 + c.hit * 0.75);
      fins.forEach((f, i) => (f.turn.z = (i * 2 - 1) * (-0.2 + k * 0.9 + 0.15 * sin(c.t * 3))));
      duck.at.y = 0.34 + sin(c.t * 2.2) * 0.018 + k * 0.06;
      duck.turn.set(0, 0.4 + sin(c.t * 0.5), sin(c.t * 2) * 0.12);
      foam.forEach((f, i) => (f.at.y = 0.32 + sin(c.t * 1.7 + i) * 0.012 + k * 0.05));
      const q = (c.t * 0.8) % 1;
      drop.at.y = 0.7 - q * q * 0.42;
      drop.size.setScalar(q < 0.95 ? 0.5 + q * 0.6 : 0.001);
    };
  },

  // 20. The karaoke singer
  (r) => {
    const disco = r.joint(0.62, 2.12, -1.3);
    disco.rod(0.008, 0.008, 0.6, 0xd9dde8, METAL, { at: [0, 0.4, 0] });
    for (let i = 0; i < 6; i++) for (let k = 0; k < 12; k++) {
      const v = ((i + 0.5) / 6) * PI;
      const a = (k / 12) * PI * 2 + i * 0.26;
      disco.box(0.105 * max(0.4, sin(v)), 0.105, 0.02, (i * 5 + k * 3) % 7 ? 0xe4ecff : 0xffffff, (i * 5 + k * 3) % 7 ? METAL : GLOW, { at: [sin(v) * sin(a) * 0.21, cos(v) * 0.21, sin(v) * cos(a) * 0.21], turn: [-(PI / 2 - v), a, 0], rough: 0.5 });
    }
    disco.ball(0.2, 0x8a94b0, METAL);
    const b = r.joint(-0.08, 0, -1.25);
    b.turned([[0, -0.5], [0.44, -0.5], [0.26, 0.1], [0.23, 0.3], [0.27, 0.5], [0.17, 0.64], [0, 0.66]], 0xd81f6a, SUGAR, { rough: 0.2 });
    for (let i = 0; i < 26; i++) b.ball(0.016, 0xffd0e4, GLOW, { at: [sin(i * 2.4) * (0.27 + (1 - i / 26) * 0.1), -0.35 + (i / 26) * 0.85, cos(i * 2.4) * (0.27 + (1 - i / 26) * 0.1)], rough: 0.45 });
    const h = b.joint(0, 0.88, 0.03);
    h.ball(0.25, 0xf3c0a0, PAINT, { size: [0.95, 1.08, 0.95] });
    h.ball(0.33, 0xe05a1c, FUR, { at: [0, 0.12, -0.1], size: [1.1, 1, 0.95] });
    for (const s of [-1, 1]) h.ball(0.2, 0xe05a1c, FUR, { at: [s * 0.27, -0.1, -0.08], size: [0.85, 1.35, 0.9] }).ball(0.12, 0xe05a1c, FUR, { at: [s * 0.24, -0.38, -0.02] }).ball(0.03, GOLD, METAL, { at: [s * 0.24, -0.14, 0.12] });
    h.ball(0.16, 0xe05a1c, FUR, { at: [-0.1, 0.23, 0.12], size: [1.4, 0.7, 0.8], turn: [0, 0, 0.3] });
    const lids = h.eyes(0.095, 0.05, 0.215, 0.05, [0, 0.3, 1]);
    for (const s of [-1, 1]) lids.ball(0.055, 0x7a3cc8, PAINT, { at: [s * 0.095, 0.03, -0.004], size: [1, 0.8, 1] });
    const m = mouth(h, 0.1, [0, -0.12, 0.215], 0x5a0c1c);
    m.ring(0.095, 0.022, 0xe0203c, PAINT, { size: [1, 0.85, 1], at: [0, 0, 0.02] });
    const arms = [-1, 1].map((s) => new Arm(b, [s * 0.25, 0.52, 0.02], 0.31, 0.31, 0.055, 0xf3c0a0, PAINT, 0xf3c0a0, 0.07));
    arms[0]!.hand.rod(0.032, 0.026, 0.24, 0x20202a, PAINT, { at: [0, -0.02, 0.05], turn: [-1.2, 0, 0] }).ball(0.065, 0xd9dde8, METAL, { at: [0, 0.03, 0.19] });
    r.rope([[-0.95, 0.05, -2.3], [-0.6, 0.0, -2.3]], 0.03, DARK, PAINT);
    return (c) => {
      const k = max(c.hit, 0.0) * c.zest;
      disco.turn.y = c.t * 0.8;
      b.turn.z = c.sway * 0.16;
      b.at.x = -0.08 + c.sway * 0.08;
      h.turn.set(-0.12 - k * 0.32, c.sway * 0.2, -c.sway * 0.1);
      sing(m, max(c.hit, 0.2 + 0.15 * sin(c.t * 9)), 0.2);
      arms[0]!.reach(-0.05, 0.62 + k * 0.05, 0.42, [-1, -0.6, 0]);
      arms[1]!.reach(0.55 + k * 0.12, 0.5 + k * 0.62, 0.22, [1, -0.6, -0.1]);
    };
  },

  // 21. The stone temple
  (r) => {
    const s0 = 0xc9b48a;
    const g = r.joint(0, 0.05, -1.35);
    for (let i = 0; i < 3; i++) g.box(1.75 - i * 0.16, 0.11, 0.95 - i * 0.12, s0, STONE, { at: [0, 0.055 + i * 0.11, 0] });
    g.box(1.1, 0.75, 0.4, 0xa8946c, STONE, { at: [0, 0.7, -0.2] });
    const door = g.joint(0, 0.33, 0.02);
    door.box(0.36, 0.62, 0.03, 0xffb43c, GLOW, { at: [0, 0.31, 0], rough: 0.95 });
    const cols = [-0.57, -0.25, 0.25, 0.57].map((x) => g.joint(x, 0.33, 0.24).rod(0.085, 0.07, 0.72, 0xe0cfa8, STONE, { at: [0, 0.38, 0] }).box(0.2, 0.06, 0.2, s0, STONE, { at: [0, 0.03, 0] }).box(0.2, 0.06, 0.2, s0, STONE, { at: [0, 0.75, 0] }));
    const roof = g.joint(0, 1.12, 0.05);
    roof.box(1.5, 0.12, 0.78, s0, STONE, { at: [0, 0.05, 0] }).slab([[-0.78, 0], [0.78, 0], [0, 0.42]], 0.7, 0xd8c498, STONE, { at: [0, 0.12, 0] });
    const sun = roof.joint(0, 0.25, 0.37).rod(0.105, 0.105, 0.03, 0xffd34d, GLOW, { turn: [PI / 2, 0, 0], rough: 1.1 });
    for (let i = 0; i < 10; i++) sun.box(0.022, 0.07, 0.02, 0xffd34d, GLOW, { at: [sin(i * 0.628) * 0.16, cos(i * 0.628) * 0.16, 0], turn: [0, 0, -i * 0.628], rough: 0.9 });
    door.clear(new SphereGeometry(0.3, 14, 10), 0xffc860, { at: [0, 0.3, 0.12], size: [0.75, 1.15, 0.5] });
    const eyes = door.eyes(0.075, 0.42, 0.04, 0.045, [0, 0.1, 1]);
    const bowls = [-0.72, 0.72].map((x) => {
      r.turned([[0, 0], [0.1, 0], [0.04, 0.12], [0.05, 0.32], [0.15, 0.42], [0.13, 0.43], [0, 0.36]], 0x6b5638, STONE, { at: [x, 0.05, -0.72] });
      return r.joint(x, 0.47, -0.72).cone(0.085, 0.26, 0xff8a2c, GLOW, { at: [0, 0.1, 0], rough: 1 }).cone(0.045, 0.16, 0xffe08a, GLOW, { at: [0, 0.07, 0.04], rough: 1.3 });
    });
    return (c) => {
      const k = c.hit * c.zest;
      roof.at.y = 1.12 + k * 0.24;
      roof.turn.z = c.side * k * 0.08;
      cols.forEach((q, i) => {
        q.turn.z = c.sway * 0.07 * (i % 2 ? 1 : -1);
        q.size.y = 1 + k * 0.22;
      });
      sun.turn.z = c.t * 0.4;
      sun.size.setScalar(1 + k * 0.35);
      door.size.set(1 + k * 0.15, 1 + k * 0.05, 1);
      eyes.at.y = 0.42;
      g.turn.y = c.sway * 0.1;
      bowls.forEach((f, i) => f.size.set(1 + k * 0.3, 0.85 + 0.2 * sin(c.t * 11 + i * 2) + k * 0.7, 1));
    };
  },

  // 22. The island in a pocket watch
  (r) => {
    const g = r.joint(0, 2.35, -1.15);
    g.rope([[0, 0.25, 0], [0, -0.1, 0], [0, -0.42, 0]], 0.018, GOLD, METAL);
    for (let i = 0; i < 9; i++) g.ring(0.032, 0.011, GOLD, METAL, { at: [0, 0.2 - i * 0.065, 0], turn: [0, (i % 2) * (PI / 2), 0] });
    const w = g.joint(0, -1.25, 0);
    w.ring(0.09, 0.024, GOLD, METAL, { at: [0, 0.82, 0] }).rod(0.07, 0.06, 0.1, GOLD, METAL, { at: [0, 0.72, 0] });
    w.ring(0.66, 0.065, GOLD, METAL).rod(0.64, 0.64, 0.1, 0xb07a1c, METAL, { at: [0, 0, -0.1], turn: [PI / 2, 0, 0] }).rod(0.61, 0.61, 0.02, 0x173a5c, PAINT, { at: [0, 0, -0.03], turn: [PI / 2, 0, 0], rough: 0.2 });
    for (let i = 0; i < 12; i++) w.box(i % 3 ? 0.02 : 0.034, i % 3 ? 0.06 : 0.1, 0.02, 0xfff0c8, GLOW, { at: [sin((i * PI) / 6) * 0.54, cos((i * PI) / 6) * 0.54, 0], turn: [0, 0, (-i * PI) / 6], rough: 0.35 });
    w.ball(0.42, 0xe8cf8a, SUGAR, { at: [0, -0.33, 0.04], size: [1, 0.42, 0.55] }).ball(0.34, 0x5fb84a, LEAF, { at: [0, -0.24, 0.04], size: [1, 0.4, 0.55] });
    const palm = w.joint(-0.14, -0.14, 0.06);
    palm.rope([[0, 0, 0], [0.02, 0.2, 0], [0.08, 0.38, 0]], 0.035, 0x8a5a30, WOOD);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * PI * 2;
      palm.rope([[0.08, 0.38, 0], [0.08 + cos(a) * 0.14, 0.47, sin(a) * 0.1], [0.08 + cos(a) * 0.28, 0.36, sin(a) * 0.18]], 0.024, 0x3fa84a, LEAF);
    }
    const dino = w.joint(0.2, -0.1, 0.12);
    dino.ball(0.11, 0xb45aff, PAINT, { size: [1.3, 0.9, 0.8] }).rope([[0.09, 0.03, 0], [0.18, 0.14, 0], [0.17, 0.27, 0]], 0.04, 0xb45aff, PAINT).ball(0.065, 0xb45aff, PAINT, { at: [0.2, 0.29, 0], size: [1.3, 0.9, 0.9] });
    dino.rope([[-0.1, 0, 0], [-0.22, -0.03, 0], [-0.3, 0.05, 0]], 0.028, 0xb45aff, PAINT).ball(0.018, 0x0a0a10, PAINT, { at: [0.22, 0.32, 0.05] });
    for (const x of [-0.07, 0.07]) dino.rod(0.03, 0.03, 0.11, 0x9a44e0, PAINT, { at: [x, -0.11, 0.03] });
    const volcano = w.joint(0.02, -0.18, -0.02).cone(0.17, 0.26, 0x7a4a3c, STONE, { at: [0, 0.12, 0] }).ball(0.05, 0xff5a1c, GLOW, { at: [0, 0.25, 0], rough: 1.1 });
    volcano.at.x = 0.02;
    const hands = [0.46, 0.3].map((l, i) => w.joint(0, 0, 0.13 + i * 0.01).box(0.022, l, 0.012, 0xffe9b0, METAL, { at: [0, l / 2 - 0.04, 0] }).ball(0.035, GOLD, METAL));
    w.clear(new SphereGeometry(0.64, 28, 16, 0, PI * 2, 0, PI / 2), 0xcfeaff, { size: [1, 0.4, 1], turn: [PI / 2, 0, 0] });
    let tick = 0;
    let was = 0;
    return (c) => {
      const k = c.hit * c.zest;
      if (c.hit > was + 0.3) tick++;
      was = c.hit;
      g.turn.z = sin(c.beats * PI) * 0.17 * (0.4 + 0.6 * c.zest);
      hands[0]!.turn.z += (-tick * (PI / 6) - hands[0]!.turn.z) * 0.3;
      hands[1]!.turn.z = -tick * (PI / 72) - 0.6;
      palm.turn.z = -g.turn.z * 1.4 + k * 0.15;
      dino.at.y = -0.1 + abs(sin(min(1, 1 - c.hit) * PI)) * 0.13 * (c.hit > 0.02 ? 1 : 0) * c.zest;
      dino.turn.z = k * 0.25;
      volcano.size.y = 1 + k * 0.2;
    };
  },

  // 23. IT
  (r) => {
    const w = 0x4a3a6c;
    r.box(1.5, 0.5, 0.75, w, WOOD, { at: [0, -0.2, -1.55] }).box(1.5, 0.34, 0.68, w, WOOD, { at: [0, 0.28, -1.6] });
    r.box(1.56, 0.06, 0.8, 0x5a4880, WOOD, { at: [0, 1.0, -1.55] }).box(0.07, 0.6, 0.74, w, WOOD, { at: [-0.74, 0.72, -1.55] }).box(0.07, 0.6, 0.74, w, WOOD, { at: [0.74, 0.72, -1.55] }).box(1.5, 0.6, 0.05, 0x2a2042, WOOD, { at: [0, 0.72, -1.88] });
    const d = r.joint(0, 0.62, -1.2);
    d.box(1.4, 0.3, 0.06, 0x5a4880, WOOD).ball(0.045, GOLD, METAL, { at: [-0.3, 0, 0.06] }).ball(0.045, GOLD, METAL, { at: [0.3, 0, 0.06] }).box(1.34, 0.04, 0.5, 0x2a2042, WOOD, { at: [0, -0.12, -0.25] });
    // Darkness has no shape. This is only where it is kept.
    r.box(1.38, 0.2, 0.05, 0x000000, PAINT, { at: [0, 0.87, -1.42], rough: 1 });
    const arms = [-1, 1].map((s) => {
      const a = new Arm(r, [s * 0.42, 0.85, -1.36], 0.72, 0.74, 0.055, 0x0c0a14, FUR, WHITE, 0);
      a.low.ring(0.075, 0.028, WHITE, KNIT, { at: [0, -0.68, 0], turn: [PI / 2, 0, 0] });
      a.hand.ball(0.12, WHITE, PAINT, { at: [0, -0.1, 0], size: [1, 1.05, 0.55] });
      for (let i = 0; i < 4; i++) a.hand.pill(0.034, 0.12, WHITE, PAINT, { at: [-0.09 + i * 0.06, -0.26 + abs(i - 1.5) * 0.025, 0], turn: [0, 0, (i - 1.5) * 0.14] });
      a.hand.pill(0.036, 0.09, WHITE, PAINT, { at: [-s * 0.14, -0.12, 0.03], turn: [0, 0, -s * 0.9] });
      return a;
    });
    return (c) => {
      const k = c.hit * c.zest;
      d.at.z = -1.12 + k * 0.05 + 0.03 * sin(c.t * 0.9);
      const open = 0.52 * (1 - c.hit) + 0.04 + 0.05 * sin(c.t * 1.4);
      arms.forEach((a, i) => {
        const s = i * 2 - 1;
        a.reach(s * open + c.sway * 0.22, 1.42 + c.sway * s * 0.08 + 0.2 * k, -0.86, [s, 0.35, -0.2]);
        a.hand.turn.set(0, s * 1.1 * c.hit, -s * 0.5 * (1 - c.hit));
      });
    };
  },

  // 24. You
  (r) => {
    r.box(1.5, 0.08, 0.45, 0x8a5a30, WOOD, { at: [0, 0.12, -0.75] });
    r.turned([[0, 0], [0.09, 0], [0.1, 0.18], [0.088, 0.18], [0.08, 0.02], [0, 0.02]], RED, PAINT, { at: [0.56, 0.16, -0.72], rough: 0.2 }).ring(0.055, 0.016, RED, PAINT, { at: [0.67, 0.25, -0.72] });
    const b = r.joint(0, 0, -1.2);
    b.turned([[0, -0.5], [0.36, -0.5], [0.36, 0.1], [0.33, 0.45], [0.2, 0.64], [0, 0.66]], 0x3a6fd0, KNIT).ring(0.2, 0.075, 0x2f5fb8, KNIT, { at: [0, 0.62, -0.02], turn: [PI / 2 - 0.15, 0, 0] });
    b.slab([[0, 0.16], [0.045, 0.045], [0.16, 0.04], [0.07, -0.03], [0.1, -0.14], [0, -0.075], [-0.1, -0.14], [-0.07, -0.03], [-0.16, 0.04], [-0.045, 0.045]], 0.03, 0xffd23c, GLOW, { at: [0, 0.28, 0.345], turn: [-0.1, 0, 0], rough: 0.3 });
    const h = b.joint(0, 0.92, 0.02);
    h.ball(0.28, 0xf0bd9b, PAINT, { size: [0.98, 1.05, 0.95] });
    h.ball(0.3, 0x5a3418, FUR, { at: [0, 0.08, -0.05], size: [1.03, 0.98, 0.98] });
    for (let i = 0; i < 6; i++) h.ball(0.1, 0x5a3418, FUR, { at: [-0.18 + i * 0.07, 0.24 + (i % 2) * 0.05, 0.14], size: [1, 0.8, 0.9] });
    h.eyes(0.1, 0.02, 0.225, 0.055, [-0.15, 0.2, 1]);
    for (const s of [-1, 1]) h.ball(0.05, 0xf28c7c, PAINT, { at: [s * 0.17, -0.08, 0.2], size: [1, 0.7, 0.5] });
    const m = mouth(h, 0.085, [0, -0.13, 0.24]);
    // Headphones: this is why you did not hear them knocking.
    h.ring(0.31, 0.028, 0x20202a, PAINT, { at: [0, 0.04, 0] }, PI);
    for (const s of [-1, 1]) h.rod(0.1, 0.1, 0.08, 0xff5a3c, PAINT, { at: [s * 0.3, 0.0, 0], turn: [0, 0, PI / 2], rough: 0.2 });
    const arms = [-1, 1].map((s) => new Arm(b, [s * 0.33, 0.46, 0.02], 0.33, 0.32, 0.08, 0x3a6fd0, KNIT, 0xf0bd9b, 0.085));
    return (c) => {
      const k = c.hit * c.zest;
      b.turn.z = c.sway * 0.1;
      b.at.y = k * 0.05;
      h.turn.set(-k * 0.22, c.sway * 0.15, c.sway * 0.12);
      sing(m, max(c.hit, 0.15), 0.18);
      // Conducting, as everybody does when nobody is looking.
      const a = c.beats * PI;
      arms.forEach((q, i) => {
        const s = i * 2 - 1;
        q.reach(s * (0.52 + 0.14 * cos(a)), 0.62 + 0.26 * abs(sin(a + (i * PI) / 2)) * c.zest + k * 0.2, 0.3, [s, -0.8, 0]);
      });
    };
  },
];

/** What every room has: a lamp that swings and something on the wall. */
export const LAMP_AT: V3 = [0, 2.72, -1.0];
