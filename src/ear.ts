// What the microphone means. It gets raw samples and answers: how loud, which note, a clap, a "shhh".
// No browser in here, so the tests can sing to it.
import { midiOf } from './rules.ts';

export interface Heard {
  /** 0 to 1, the way it feels. */
  level: number;
  /** The note as a MIDI number, or null for no clear note. */
  midi: number | null;
  clap: boolean;
  hush: boolean;
}

export const SILENCE: Heard = { level: 0, midi: null, clap: false, hush: false };

const LOW = 75;
const HIGH = 2400;

export function rms(x: Float32Array): number {
  let s = 0;
  for (let i = 0; i < x.length; i++) s += x[i]! * x[i]!;
  return Math.sqrt(s / x.length);
}

/** McLeod's pitch method: how well does the sound match itself, one period later? */
export function pitch(x: Float32Array, rate: number): { hz: number; clear: number } {
  const n = x.length;
  const most = Math.min(n >> 1, Math.ceil(rate / LOW));
  const least = Math.max(2, Math.floor(rate / HIGH));
  const nsdf = new Float32Array(most + 2);
  // The energy of the overlapping parts, kept up to date as the shift grows.
  let e = 0;
  for (let i = 0; i < n; i++) e += 2 * x[i]! * x[i]!;
  if (e < 1e-9) return { hz: 0, clear: 0 };
  for (let k = 0; k <= most + 1; k++) {
    let a = 0;
    for (let i = 0; i + k < n; i++) a += x[i]! * x[i + k]!;
    nsdf[k] = e > 1e-9 ? (2 * a) / e : 0;
    e -= x[k]! * x[k]! + x[n - 1 - k]! * x[n - 1 - k]!;
  }
  // The highest point of every hill after the first valley.
  const hills: number[] = [];
  let top = 0;
  let k = 1;
  while (k <= most && nsdf[k]! > 0) k++;
  while (k <= most) {
    while (k <= most && nsdf[k]! <= 0) k++;
    let at = k;
    while (k <= most && nsdf[k]! > 0) {
      if (nsdf[k]! > nsdf[at]!) at = k;
      k++;
    }
    if (at >= least && at <= most && nsdf[at]! > 0) {
      hills.push(at);
      top = Math.max(top, nsdf[at]!);
    }
  }
  const pick = hills.find((h) => nsdf[h]! >= top * 0.9);
  if (pick === undefined) return { hz: 0, clear: 0 };
  const [a, b, c] = [nsdf[pick - 1]!, nsdf[pick]!, nsdf[pick + 1]!];
  const bend = a - 2 * b + c;
  const shift = bend < 0 ? Math.max(-0.5, Math.min(0.5, (a - c) / (2 * bend))) : 0;
  return { hz: rate / (pick + shift), clear: Math.min(1, b) };
}

/** The share of the energy that sits in fast wiggles. A voice is slow, a "shhh" is not. */
export function sizzle(x: Float32Array, rate: number): number {
  let d = 0;
  let e = 0;
  const lag = Math.max(1, Math.round(rate / 16000));
  for (let i = lag; i < x.length; i++) {
    const v = x[i]! - x[i - lag]!;
    d += v * v;
    e += x[i]! * x[i]!;
  }
  return e > 1e-9 ? d / (2 * e) : 0;
}

/** Do two things go up and down together, lately? */
class Together {
  private n = 0;
  private a = 0;
  private b = 0;
  private aa = 0;
  private bb = 0;
  private ab = 0;

  add(a: number, b: number, dt: number, memory = 5): void {
    const k = Math.max(1 - Math.exp(-dt / memory), dt / (this.n += dt));
    this.a += (a - this.a) * k;
    this.b += (b - this.b) * k;
    this.aa += (a * a - this.aa) * k;
    this.bb += (b * b - this.bb) * k;
    this.ab += (a * b - this.ab) * k;
  }
  /** How much of `b` follows `a`, and how closely, 0 to 1. */
  get slope(): { much: number; sure: number } {
    const va = this.aa - this.a * this.a;
    const vb = this.bb - this.b * this.b;
    const c = this.ab - this.a * this.b;
    if (this.n < 1.5 || va <= 0 || vb <= 0 || c <= 0) return { much: 0, sure: 0 };
    return { much: c / va, sure: c / Math.sqrt(va * vb) };
  }
}

export class Ear {
  /** The room without anybody in it. */
  floor = 0.004;
  /** How much of our own music comes back through the microphone. */
  leak = 0.4;
  private ours = 0;
  private page = 0;
  private room = 0;
  private readonly echo = new Together();
  private last = 0;
  private slow = 0;
  private quiet = 0;
  private hiss = 0;
  private hissed = false;
  private rest = 0;
  private held: number[] = [];
  private age = 0;

  /**
   * @param x a window of samples, 2048 at 48 kHz is right
   * @param own how loud the page itself was just now
   */
  listen(x: Float32Array, rate: number, dt: number, own = 0): Heard {
    this.age += dt;
    this.rest = Math.max(0, this.rest - dt);
    const loud = rms(x);
    // The end of the window is the news.
    const tail = rms(x.subarray(x.length - (x.length >> 2)));
    // The floor falls quickly and rises slowly, so a held note does not become the new silence.
    this.floor += (loud - this.floor) * (loud < this.floor ? 1 - Math.exp(-dt * 6) : 1 - Math.exp(-dt * (this.age < 1 ? 1.2 : 0.035)));
    this.floor = Math.min(0.05, Math.max(0.0012, this.floor));
    // Sound takes a moment to leave the speaker and come back, so our own notes are remembered a little longer.
    this.ours = Math.max(own, this.ours * Math.exp(-dt * 5));
    if (this.ours > 0.012) {
      // You can only add to what comes back, so whatever is less than expected is the page alone. It is more than
      // expected only if the microphone goes up and down with the page. A voice does not do that.
      const k = 1 - Math.exp(-dt * 7);
      this.page += (own * own - this.page) * k;
      this.room += (loud * loud - this.room) * k;
      this.echo.add(this.page, this.room, dt);
      const seen = Math.sqrt(Math.max(0, this.room - this.floor * this.floor) / Math.max(1e-7, this.page));
      const { much, sure } = this.echo.slope;
      if (seen < this.leak) this.leak += (seen - this.leak) * (1 - Math.exp(-dt * 1.6));
      else if (sure > 0.65) this.leak += Math.max(0, Math.sqrt(much) - this.leak) * (1 - Math.exp(-dt * 1.5));
      this.leak = Math.min(1.5, this.leak);
    }
    const gate = this.floor * 2.6 + 0.004 + this.ours * this.leak * 2;
    const over = loud / gate;
    const level = over <= 1 ? 0 : Math.min(1, Math.log2(over) / 4.2 + 0.12);

    // A clap: from next to nothing to a lot, in no time, without a note in it.
    const jump = tail / Math.max(gate * 0.6, this.last, this.slow * 1.4);
    let clap = false;
    const p = level > 0 ? pitch(x, rate) : { hz: 0, clear: 0 };
    const fizz = level > 0 ? sizzle(x, rate) : 0;
    if (tail > gate * 2.2 && jump > 2.6 && this.rest === 0 && p.clear < 0.8 && fizz > 0.02) {
      clap = true;
      this.rest = 0.16;
    }
    this.last = tail;
    this.slow += (tail - this.slow) * (1 - Math.exp(-dt * 9));

    // A "shhh": all sizzle, and it goes on.
    if (level > 0.08 && fizz > 0.42 && p.clear < 0.55) {
      this.hiss += dt;
      this.quiet = 0;
    } else {
      this.quiet += dt;
      if (this.quiet > 0.12) {
        this.hiss = 0;
        this.hissed = false;
      }
    }
    const hush = this.hiss > 0.34 && !this.hissed;
    if (hush) this.hissed = true;

    // A note has to agree with itself for three windows in a row.
    let midi: number | null = null;
    if (level > 0 && p.clear > 0.82 && p.hz >= LOW && p.hz <= HIGH && !clap) {
      this.held.push(midiOf(p.hz));
      if (this.held.length > 3) this.held.shift();
      if (this.held.length === 3) {
        const mid = [...this.held].sort((a, b) => a - b)[1]!;
        if (this.held.every((m) => Math.abs(m - mid) < 0.8)) midi = mid;
      }
    } else this.held.length = 0;
    return { level, midi, clap, hush };
  }
}
