// People, for tests: they hum, whistle, clap and say shhh into an array of samples.
import { Rng } from '../src/rng.ts';

export const RATE = 48000;
export const SIZE = 2048;
export type Wave = (t: number) => number;

const r = new Rng(24);
export const noise = (amp: number): Wave => () => (r.next() * 2 - 1) * amp;
/** A closed mouth: a strong first partial and weaker ones above it. */
export const hum = (f: number, amp = 0.15, wobble = 0.004): Wave => (t) => {
  const p = 2 * Math.PI * (f * t + (wobble * f * Math.sin(2 * Math.PI * 5.2 * t)) / (2 * Math.PI * 5.2));
  return amp * (0.6 * Math.sin(p) + 0.5 * Math.sin(2 * p + 0.4) + 0.3 * Math.sin(3 * p + 1.1) + 0.14 * Math.sin(4 * p + 2) + 0.06 * Math.sin(6 * p));
};
export const whistle = (f: number, amp = 0.1): Wave => (t) => amp * Math.sin(2 * Math.PI * f * t) + (r.next() - 0.5) * amp * 0.12;
/** A burst that is gone in a tenth of a second. */
export const clapAt = (at: number, amp = 0.7): Wave => (t) => (t < at ? 0 : (r.next() * 2 - 1) * amp * Math.exp(-(t - at) * 45));
export const shhh = (amp = 0.12): Wave => {
  let last = 0;
  // White noise with the low end taken out, which is what teeth do.
  return () => {
    const w = r.next() * 2 - 1;
    const v = w - last * 0.75;
    last = w;
    return v * amp;
  };
};
export const sum = (...w: Wave[]): Wave => (t) => w.reduce((s, f) => s + f(t), 0);
export const during = (a: number, b: number, w: Wave): Wave => (t) => {
  if (t < a || t > b) return 0;
  return w(t) * Math.min(1, (t - a) / 0.03, (b - t) / 0.03);
};

/** Plays a sound to a listener, sixty windows a second, as a browser would. */
export function play(w: Wave, seconds: number, each: (x: Float32Array, t: number) => void): void {
  const all = new Float32Array(Math.ceil(seconds * RATE) + SIZE);
  for (let i = 0; i < all.length; i++) all[i] = w((i - SIZE) / RATE);
  for (let t = 0; t < seconds; t += 1 / 60) {
    const end = Math.floor(t * RATE) + SIZE;
    each(all.subarray(end - SIZE, end), t);
  }
}

/**
 * An evening in front of the page: a band that grows, a loudspeaker that comes back through the microphone after a
 * moment, and somebody who may sing. `quieter` is what the page does with the band while you make a sound.
 */
export function evening(
  o: { seconds: number; leak: number; delay: number; voice?: Wave; page?: number },
  each: (x: Float32Array, own: number, t: number) => { quieter: boolean },
): void {
  const n = Math.ceil(o.seconds * RATE);
  const page = new Float32Array(n);
  const mic = new Float32Array(n);
  const late = Math.floor(o.delay * RATE);
  const hiss = noise(0.002);
  const chords = [[43, 55, 62, 70], [46, 58, 65, 74], [41, 57, 60, 72], [43, 58, 67, 79]];
  let much = 1;
  let duck = false;
  for (let from = 0; from + 800 <= n; from += 800) {
    const t0 = from / RATE;
    const size = Math.min(1, t0 / 20) * (o.page ?? 0.1);
    for (let i = from; i < from + 800; i++) {
      const t = i / RATE;
      much += ((duck ? 0.38 : 1) - much) / (RATE * (duck ? 0.05 : 0.35));
      const beat = Math.floor(t / 0.19);
      const c = chords[Math.floor(beat / 6) % 4]!;
      let s = 0;
      for (let v = 0; v < 4; v++) {
        if ((beat + v) % (v + 1) !== 0) continue;
        const f = 440 * 2 ** ((c[v]! - 69) / 12);
        s += Math.sin(2 * Math.PI * f * t) + 0.4 * Math.sin(4 * Math.PI * f * t);
      }
      page[i] = s * size * Math.exp(-(t - beat * 0.19) * 9) * much;
      mic[i] = (i >= late ? page[i - late]! : 0) * o.leak + (o.voice?.(t) ?? 0) + hiss(t);
    }
    const end = from + 800;
    if (end < SIZE) continue;
    const own = page.subarray(end - SIZE, end);
    let e = 0;
    for (const v of own) e += v * v;
    duck = each(mic.subarray(end - SIZE, end), Math.sqrt(e / SIZE), t0).quieter;
  }
}
