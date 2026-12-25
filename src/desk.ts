// The lighting desk. It turns what happened in the building into lamps, curtains and beams.
// Both pictures read it, so the show is the same in 3D and on paper.
import type { Event, House } from './house.ts';
import { BAR, FLATS, PITCH, YOU } from './rules.ts';
import { sectionAt, type SectionName } from './score.ts';
import { TENANTS } from './tenants.ts';

/** Bulbs on the strings, all of them together. */
export const BULBS = 96;

type V3 = [number, number, number];
export interface Streak {
  from: number;
  to: number;
  age: number;
}

const clamp = (x: number, a = 0, b = 1): number => Math.min(b, Math.max(a, x));
const mix = (a: number, b: number, k: number): number => a + (b - a) * k;
const ease = (x: number): number => {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
};
const damp = (a: number, b: number, k: number, dt: number): number => b + (a - b) * Math.exp(-k * dt);
const norm = (v: V3): V3 => {
  const l = Math.hypot(...v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
export const BASE: readonly V3[] = TENANTS.map((t) => [(t.lamp >> 16) / 255, ((t.lamp >> 8) & 255) / 255, (t.lamp & 255) / 255].map((c) => c ** 2.2) as V3);
const GOLD: V3 = [1, 0.62, 0.2];
const SNOW: V3 = [0.8, 0.9, 1];

export class Desk {
  time = 0;
  /** Light in the room, light behind closed curtains, and how far the curtains are open. */
  readonly lamp = new Float32Array(FLATS);
  readonly glow = new Float32Array(FLATS);
  readonly open = new Float32Array(FLATS);
  /** Jumps to 1 with every note a neighbour plays. Their hands follow it. */
  readonly hit = new Float32Array(FLATS);
  /** How many notes so far, and how high the last one was, 0 to 1. */
  readonly count = new Float32Array(FLATS);
  readonly note = new Float32Array(FLATS).fill(0.5);
  /** Somebody touched this window. */
  readonly flash = new Float32Array(FLATS);
  readonly beam = new Float32Array(FLATS);
  /** Unit vectors, x to the right, y up, z to the street. */
  readonly aim = new Float32Array(FLATS * 3);
  readonly tint = new Float32Array(FLATS * 3);
  readonly bulbs = new Float32Array(BULBS);
  streaks: Streak[] = [];
  /** Street lamps and bulb strings. They share a fuse with the building. */
  power = 1;
  /** You, right now. */
  level = 0;
  crowd = 0;
  /** Where the beams meet, and how bright it is there. */
  star = 0;
  starAt: V3 = [0, 22, 6];
  /** What the camera should care about: 1 is only flat 24, and 1 is room for the star. */
  near = 0;
  rise = 0;
  private nearing = 0;
  private rising = 0;
  /** Jumps to 1 with a clap. */
  clap = 0;
  /** The music in bars, and how much of it there is. */
  bars = 0;
  swing = 0;
  /** The window under the pointer, or the one that is visited. */
  over = -1;
  calm = false;
  section: SectionName | 'song' | null = null;
  private queue: { at: number; run: () => void }[] = [];
  private readonly want = new Float32Array(FLATS);
  private readonly was = new Float32Array(FLATS);
  private tuneAt = 12;
  private figure = 0;
  private figureTime = 0;
  private even = 0.3;
  /** When the last night's lamps go out, one after another. */
  private readonly bed = new Float32Array(FLATS);

  constructor() {
    for (let i = 0; i < FLATS; i++) {
      this.aim.set([0, 0.94, 0.34], i * 3);
      this.tint.set(BASE[i]!, i * 3);
    }
  }

  /** A new night: whoever was still up goes to bed first. */
  goodNight(before: Desk): void {
    this.lamp.set(before.lamp);
    this.open.set(before.open);
    this.crowd = before.crowd;
    for (let i = 0; i < FLATS; i++) this.bed[i] = 0.3 + (((i * 7) % FLATS) / FLATS) * 1.6;
  }

  private later(wait: number, run: () => void): void {
    if (wait <= 0) run();
    else this.queue.push({ at: this.time + wait, run });
  }

  private strike(i: number, vel: number, midi = 0): void {
    this.hit[i] = Math.max(this.hit[i]!, 0.45 + 0.55 * vel);
    this.count[i]!++;
    if (midi > 20) this.note[i] = clamp((midi - 38) / 48);
  }

  take(e: Event): void {
    if (e.type === 'note') this.later(e.wait, () => this.strike(e.note.who, e.note.vel, e.note.midi));
    else if (e.type === 'echo')
      this.later(e.wait, () => {
        this.tuneAt = e.flat;
        this.flash[e.flat] = 1;
        if (e.solo) this.strike(YOU, e.vel, PITCH[e.flat]!);
        else this.strike(e.flat, e.vel, PITCH[e.flat]!);
      });
    else if (e.type === 'touch') this.flash[e.flat] = Math.max(this.flash[e.flat]!, 0.55 + 0.45 * e.vel);
    else if (e.type === 'knock') {
      this.streaks.push({ from: e.from, to: e.to, age: 0 });
      if (this.streaks.length > 12) this.streaks.shift();
    } else if (e.type === 'wake') this.strike(e.flat, 1);
    else if (e.type === 'clap') this.clap = 1;
  }

  /** @param wave the live sound, for the bulbs */
  frame(h: House, dt: number, wave: Float32Array | null, level: number, bands?: Float32Array): void {
    this.time += dt;
    for (let i = this.queue.length - 1; i >= 0; i--) if (this.queue[i]!.at <= this.time) this.queue.splice(i, 1)[0]!.run();
    this.level = Math.max(level, damp(this.level, level, 7, dt));
    this.clap = damp(this.clap, 0, 5, dt);
    for (const s of this.streaks) s.age += dt;
    this.streaks = this.streaks.filter((s) => s.age < 0.7);
    this.bars = h.phase === 'song' ? this.bars + dt / 2 : h.music < 0 ? this.bars + dt / BAR / 4 : h.music / BAR;
    this.swing = damp(this.swing, h.music >= 0 && h.phase !== 'dark' && h.phase !== 'done' ? 1 : 0.25, 2, dt);

    const on = h.phase === 'dark' ? 0 : h.phase === 'solo' ? 0.12 : h.phase === 'answer' ? 0.4 : 1;
    this.power = damp(this.power, on, h.phase === 'dark' ? 12 : 1.6, dt);
    const guests = h.phase === 'waking' ? h.awake / 24 : h.phase === 'song' ? clamp(h.t / 40) : 1;
    this.crowd = damp(this.crowd, guests, 0.5, dt);

    const s = h.carolBar >= 0 ? sectionAt(h.carolBar) : null;
    const close = h.phase === 'dark' || h.phase === 'solo' ? 1 : h.phase === 'answer' ? 0.3 : s?.name === 'solo' ? 0.62 : 0;
    const high = s ? { climb: 1, roar2: 1, settle: 0.7, end: 1 }[s.name as string] ?? 0 : h.phase === 'done' ? 1 : h.phase === 'song' ? 0.6 : 0;
    // A crane, not a drone: it starts and stops softly.
    this.nearing += ((close - this.near) * 2.2 - this.nearing * 2.9) * dt;
    this.near = clamp(this.near + this.nearing * dt);
    this.rising += ((high - this.rise) * 1.6 - this.rising * 2.5) * dt;
    this.rise = clamp(this.rise + this.rising * dt);
    this.section = h.phase === 'song' ? 'song' : (s?.name ?? null);
    this.want.fill(0);
    if (h.phase === 'song' && bands) this.toSong(h, bands, dt);
    else if (s) this.toCarol(h, s.name, clamp((h.music / BAR - h.marks.carol - s.from) / s.bars), dt);
    else this.toNight(h, dt);

    for (let i = 0; i < FLATS; i++) {
      const f = h.flats[i]!;
      this.hit[i] = damp(this.hit[i]!, 0, 5.5, dt);
      this.flash[i] = damp(this.flash[i]!, 0, 4.2, dt);
      const up = f.awake && h.phase !== 'dark';
      const late = !f.awake && this.time < this.bed[i]!;
      this.open[i] = damp(this.open[i]!, f.awake ? 1 : late ? this.open[i]! : 0, f.awake ? 3.2 : 1.4, dt);
      const w = up ? this.want[i]! : late ? this.lamp[i]! : 0;
      this.lamp[i] = damp(this.lamp[i]!, w, w > this.lamp[i]! ? (this.calm ? 5 : 16) : h.phase === 'dark' ? 14 : this.calm ? 2.5 : h.phase === 'song' ? 10 : 6, dt);
      const behind = f.awake || !(h.phase === 'waking' || h.phase === 'alive' || h.phase === 'song') ? 0 : f.charge * 0.8 + this.flash[i]! * 0.3;
      this.glow[i] = damp(this.glow[i]!, behind, 12, dt);
    }

    // The bulbs draw what is heard: a real waveform, not a random twinkle.
    for (let i = 0; i < BULBS; i++) {
      const v = wave ? Math.abs(wave[Math.floor(((i + 0.5) / BULBS) * wave.length)]!) : 0;
      const idle = 0.34 + 0.12 * Math.sin(this.time * 1.1 + i * 2.4);
      const target = this.power * (idle + Math.min(1.1, v * 5.5) + this.clap * 0.8);
      this.bulbs[i] = damp(this.bulbs[i]!, target, target > this.bulbs[i]! ? (this.calm ? 6 : 30) : this.calm ? 3 : 7, dt);
    }
  }

  private look(i: number, to: V3, k: number, dt: number): void {
    const o = i * 3;
    const v = norm([damp(this.aim[o]!, to[0], k, dt), damp(this.aim[o + 1]!, to[1], k, dt), damp(this.aim[o + 2]!, to[2], k, dt)]);
    this.aim.set(v, o);
  }
  private shine(i: number, much: number, dt: number): void {
    this.beam[i] = damp(this.beam[i]!, much, much > this.beam[i]! ? (this.calm ? 4 : 12) : this.calm ? 2 : 5, dt);
  }
  private paint(i: number, c: V3, k: number, dt: number): void {
    for (let j = 0; j < 3; j++) this.tint[i * 3 + j] = damp(this.tint[i * 3 + j]!, c[j]!, k, dt);
  }

  /** One light per neighbour, and a beam out of the window when they play. */
  private toNight(h: House, dt: number): void {
    this.star = damp(this.star, h.phase === 'done' ? 0.75 : 0, 1.5, dt);
    const sway = Math.sin(this.bars * Math.PI) * this.swing;
    for (let i = 0; i < FLATS; i++) {
      const f = h.flats[i]!;
      const u = h.plan.at[i]![0] / h.plan.half;
      this.paint(i, BASE[i]!, 3, dt);
      if (h.phase === 'solo' || h.phase === 'answer') {
        const mine = i === YOU;
        const lit = mine ? (h.phase === 'solo' ? 0.75 + this.hit[i]! * 0.55 : 0.5) : h.phase === 'answer' ? Math.max(this.flash[i]!, this.hit[i]!) * 1.25 : 0;
        this.want[i] = lit;
        // Your beam points at the window whose note you are singing. Then they answer.
        const to = h.plan.at[this.tuneAt]!;
        const from = h.plan.at[YOU]!;
        this.look(i, mine ? norm([(to[0] - from[0]) * 0.05 - 0.15, 0.9, 0.42]) : [u * 0.5, 0.86, 0.4], 9, dt);
        this.shine(i, mine ? (h.phase === 'solo' ? 0.65 + 0.4 * this.hit[i]! : 0.25) : h.phase === 'answer' ? this.flash[i]! : 0, dt);
        continue;
      }
      if (h.phase === 'done') {
        this.want[i] = 0.72 + 0.1 * Math.sin(this.time * 0.9 + i * 1.7);
        this.look(i, this.toStar(h, i), 1.2, dt);
        this.shine(i, 0.16, dt);
        continue;
      }
      this.want[i] = f.awake ? 0.72 + this.hit[i]! * 0.5 : 0;
      this.look(i, [u * 0.55 + sway * 0.22 * (i % 2 ? 1 : -1), 0.88, 0.4], 3, dt);
      const lively = clamp((h.awake - 5) / 14);
      this.shine(i, f.awake ? this.hit[i]! * (0.12 + 0.5 * lively) : 0, dt);
    }
  }

  private toStar(h: House, i: number): V3 {
    const [x, y] = h.plan.at[i]!;
    return norm([this.starAt[0] - x, this.starAt[1] - y, this.starAt[2]]);
  }

  /** The show itself. Every section of the carol has its own figure. */
  private toCarol(h: House, name: SectionName, k: number, dt: number): void {
    const { at, half, eaves, cols } = h.plan;
    const m = h.music / BAR;
    const beat = (m % 1) * 3;
    const pulse = Math.exp(-(m % 1) * 3.4);
    const waltz = Math.sin(m * Math.PI);
    const top = eaves + 6.6;
    this.starAt = [0, name === 'climb' ? mix(eaves + 1, top, ease(k)) : top, 6];
    const star = name === 'climb' ? 0.55 * ease(k * 1.4 - 0.4) : name === 'roar2' ? 0.85 + 0.35 * pulse : name === 'settle' ? 0.8 : name === 'end' ? 0.9 : 0;
    this.star = damp(this.star, star, 4, dt);
    const quick = this.calm ? 2.2 : 7;
    for (let i = 0; i < FLATS; i++) {
      const [x, y] = at[i]!;
      const u = x / half;
      const col = i % cols;
      const row = Math.floor(i / cols);
      const odd = (col + row) % 2 ? 1 : -1;
      const hit = this.hit[i]!;
      let lamp = 0.55 + hit * 0.7;
      let beam = 0;
      let to: V3 = [0, 0.93, 0.36];
      let paint = BASE[i]!;
      const from = Math.hypot(x - at[YOU]![0], y - at[YOU]![1]) / Math.hypot(half * 2, eaves);
      switch (name) {
        case 'solo':
          lamp = i === YOU ? 0.8 + hit * 0.6 : 0.07;
          beam = i === YOU ? 0.7 + hit * 0.4 : 0;
          to = [-0.12 + waltz * 0.1, 0.92, 0.36];
          break;
        case 'join': {
          // The light spreads from your window to everybody else's.
          const lit = i === YOU ? 1 : ease((k * 1.25 - from) * 6);
          lamp = lit * (0.6 + hit * 0.6) + 0.07;
          beam = lit * 0.5;
          to = [-0.12 + waltz * 0.26, 0.92, 0.36];
          break;
        }
        case 'gather':
          beam = 0.42 + 0.3 * hit;
          to = [u * (0.2 + 0.5 * Math.sin(m * Math.PI * 0.5)) + (row - 1) * 0.16 * waltz, 0.9, 0.36];
          break;
        case 'lift': {
          const w = Math.sin((m * 0.5 - col / cols) * Math.PI * 2);
          beam = 0.25 + 0.6 * ease(0.5 + 0.5 * w);
          lamp = 0.5 + 0.45 * ease(0.5 + 0.5 * w) + hit * 0.35;
          to = [0.5 * Math.sin((m * 0.5 - col / cols - row * 0.09) * Math.PI * 2 - 1.2), 0.86, 0.3 + 0.25 * w];
          break;
        }
        case 'roar': {
          const third = Math.floor(beat) === (col + row) % 3;
          beam = 0.5 + (this.calm ? 0.1 : 0.4) * (third ? 1 : 0) + 0.2 * pulse;
          lamp = 0.75 + 0.35 * pulse + hit * 0.3;
          to = [odd * 0.66 * Math.cos(m * Math.PI + row * 0.55), 0.82, 0.34];
          break;
        }
        case 'climb': {
          // Everybody aims at the same point, in smaller and smaller circles.
          const r = (1 - ease(k)) * 7;
          const a = (i / FLATS) * Math.PI * 2 + m * Math.PI;
          beam = 0.5 + 0.4 * k;
          lamp = 0.7 + 0.3 * k + hit * 0.3;
          to = norm([this.starAt[0] + Math.cos(a) * r - x, this.starAt[1] + 2 * (1 - k) + Math.sin(a) * r * 0.5 - y, 6]);
          paint = mixColour(BASE[i]!, GOLD, ease(k) * 0.22);
          break;
        }
        case 'roar2': {
          // The first star. It is made of 24 windows.
          const wide = k > 0.5 && odd > 0;
          beam = 0.8 + 0.3 * pulse;
          lamp = 0.8 + 0.3 * pulse + hit * 0.25;
          to = wide ? [u * 0.4 + 0.55 * Math.sin(m * Math.PI * 0.5 + col), 0.84, 0.32] : this.toStar(h, i);
          paint = wide ? BASE[i]! : mixColour(BASE[i]!, GOLD, 0.22);
          break;
        }
        case 'settle':
          // The beams come down and say thank you to the street.
          beam = 0.34 * (1 - 0.5 * k);
          lamp = 0.65 + hit * 0.4;
          to = norm([Math.sin(m * 0.8 + i) * 5 - x * 0.4, 1 - y, 15]);
          paint = mixColour(BASE[i]!, SNOW, 0.25);
          break;
        case 'end':
          beam = i === YOU ? 0.8 : 0.1;
          lamp = i === YOU ? 1 : 0.4;
          to = this.toStar(h, i);
          break;
      }
      this.want[i] = lamp;
      this.look(i, norm(to), quick, dt);
      this.shine(i, beam, dt);
      this.paint(i, paint, 4, dt);
    }
  }

  /** Your own song: every window owns a slice of the sound, low notes on the ground floor. */
  private toSong(h: House, bands: Float32Array, dt: number): void {
    let bass = 0;
    let sum = 0;
    for (let i = 0; i < FLATS; i++) {
      sum += bands[i]! / FLATS;
      if (i < 5) bass = Math.max(bass, bands[i]!);
    }
    this.figureTime += dt;
    // A new figure when the song does something new, but not all the time.
    if (this.figureTime > 7 && (sum > 0.42 || this.figureTime > 13)) {
      this.figure = (this.figure + 1) % 4;
      this.figureTime = 0;
    }
    // Single windows may jump as they like, the building as a whole may not: that would be a strobe. So when
    // everybody jumps at once, most of the jump is taken away again.
    let mean = 0;
    for (let i = 0; i < FLATS; i++) mean += bands[i]! ** 1.5 / FLATS;
    this.even = damp(this.even, mean, 0.8, dt);
    const lift = (this.even - mean) * (this.calm ? 0.95 : 0.87);
    const { at, half, eaves, cols } = h.plan;
    this.starAt = [Math.sin(h.t * 0.4) * 4, eaves + 6.6, 6];
    this.star = damp(this.star, this.figure === 3 ? 0.4 + sum : 0, 2, dt);
    for (let i = 0; i < FLATS; i++) {
      const b = bands[i]!;
      const v = clamp((b ** 1.5 + lift) * 1.35);
      const x = at[i]![0];
      const col = i % cols;
      const row = Math.floor(i / cols);
      if (b > 0.45 && this.was[i]! <= 0.45) this.strike(i, b);
      this.was[i] = b;
      this.want[i] = 0.1 + 1.1 * v;
      const t = h.t * 0.9;
      const to: V3 =
        this.figure === 0 ? [(x / half) * (0.3 + 0.5 * bass), 0.88, 0.36]
        : this.figure === 1 ? [((col + row) % 2 ? 0.6 : -0.6) * Math.cos(t), 0.84, 0.34]
        : this.figure === 2 ? [0.55 * Math.sin(t * 1.4 - (col / cols) * 6.28), 0.86, 0.34]
        : this.toStar(h, i);
      this.look(i, norm(to), this.calm ? 2 : 6, dt);
      this.shine(i, h.flats[i]!.awake ? 0.03 + v : 0, dt);
      this.paint(i, BASE[i]!, 3, dt);
    }
  }
}

function mixColour(a: V3, b: V3, k: number): V3 {
  return [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
}
