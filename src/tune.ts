// Your tune: how the building remembers it, moves it into its own key, and packs it into a link.
import { ECHO, FLATS, PITCH, STEP, flatOf } from './rules.ts';

/** A note as it was sung: MIDI number, start and length in seconds. */
export interface Sung {
  midi: number;
  at: number;
  len: number;
}
/** A note as the building plays it: whose window, and when and how long in eighths. */
export interface Lit {
  flat: number;
  at: number;
  len: number;
}

const inScale = (m: number): number => {
  const c = ((m % 12) + 12) % 12;
  let best = 12;
  for (const p of PITCH) {
    const d = Math.abs(c - (p % 12));
    best = Math.min(best, d, 12 - d);
  }
  return best;
};

/** Nobody hums in G minor on purpose. Finds the smallest move, in semitones, that puts the tune into it. */
export function keyShift(notes: readonly Sung[]): number {
  let best = 0;
  let least = Infinity;
  for (let s = -6; s <= 6; s += 0.25) {
    let off = 0;
    for (const n of notes) off += inScale(n.midi + s) ** 2 * Math.min(1, 0.2 + n.len);
    off = off / notes.length + Math.abs(s) * 0.004;
    if (off < least) {
      least = off;
      best = s;
    }
  }
  return best;
}

/** Sung seconds become eighths, four bars at most. */
export function settle(notes: readonly Sung[]): Lit[] {
  if (notes.length === 0) return [];
  const t0 = notes[0]!.at;
  const move = keyShift(notes);
  // The whole tune moves by the same octaves, so its shape survives.
  const mean = notes.reduce((s, n) => s + n.midi, 0) / notes.length + move;
  let octave = 0;
  while (mean + octave < 52) octave += 12;
  while (mean + octave > 79) octave -= 12;
  // Somebody who sings slowly gets a slow echo, but in time with the carol.
  const out: Lit[] = [];
  for (const n of notes) {
    const at = Math.max(out.length ? out.at(-1)!.at + 1 : 0, Math.round((n.at - t0) / STEP));
    if (at >= ECHO) break;
    out.push({ flat: flatOf(n.midi + move + octave), at, len: Math.max(1, Math.round(n.len / STEP)) });
  }
  for (let i = 0; i < out.length; i++) {
    const end = i + 1 < out.length ? out[i + 1]!.at : ECHO;
    out[i]!.len = Math.min(out[i]!.len, end - out[i]!.at);
  }
  return out;
}

export const lengthOf = (tune: readonly Lit[]): number => (tune.length ? Math.max(...tune.map((n) => n.at + n.len)) : 0);

/** A letter for the window, then how many eighths until the next one. */
export function pack(tune: readonly Lit[]): string {
  return tune.map((n, i) => String.fromCharCode(97 + n.flat) + ((i + 1 < tune.length ? tune[i + 1]!.at : n.at + n.len) - n.at).toString(36)).join('');
}

export function unpack(raw: string): Lit[] {
  if (!/^([a-x][1-9a-o])*$/.test(raw)) return [];
  const out: Lit[] = [];
  let at = 0;
  for (let i = 0; i < raw.length; i += 2) {
    const len = parseInt(raw[i + 1]!, 36);
    const flat = raw.charCodeAt(i) - 97;
    if (at >= ECHO || flat >= FLATS) break;
    out.push({ flat, at, len: Math.min(len, ECHO - at) });
    at += len;
  }
  return out;
}

export const NAME = 24;
/** One line, no control characters, a sensible length. */
export function cleanName(raw: string): string {
  const s = raw.normalize('NFC').replace(/[\p{C}\p{Z}\s]+/gu, ' ').trim();
  return [...s].slice(0, NAME).join('').trim();
}

/** Everything travels after the #, so no server ever sees it. */
export function tuneHash(tune: readonly Lit[], to: string): string {
  const q = new URLSearchParams();
  if (tune.length) q.set('tune', pack(tune));
  const name = cleanName(to);
  if (name) q.set('cc', name);
  return `#${q}`;
}

export function readHash(hash: string): { tune: Lit[]; cc: string } {
  const q = new URLSearchParams(hash.replace(/^#/, ''));
  return { tune: unpack(q.get('tune') ?? ''), cc: cleanName(q.get('cc') ?? '') };
}
