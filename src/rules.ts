// Every number the building obeys, in one place.

export const FLATS = 24;
/** Flat 24. It stays dark until the finale. */
export const YOU = 23;
/** With this many awake, the neighbours keep each other up. */
export const ENOUGH = 12;

/** The carol is in 3/4. One bar is six eighths. */
export const BAR = 1.15;
export const STEPS = 6;
export const STEP = BAR / STEPS;

/** A full voice wakes a flat in this many seconds. */
export const WAKE = 1.2;
export const TAP = 0.5;
export const CLAP = 0.5;
/** Between one sound and the next, half-woken people drift off again. */
export const DRIFT = 0.015;
/** The walls are thin: this much of a voice also reaches whoever is closest to getting up. So a melody, which
 * never stays at one window, wakes people about as fast as one long note. */
export const THIN = 0.7;

/** Nobody goes back to bed before this much silence, and never the last few. */
export const HUSH = 10;
export const YAWN = 4;
export const KEEP = 3;

/** Silence that ends a phrase, and the shortest phrase worth repeating. */
export const PAUSE = 0.7;
export const PHRASE = 3;
/** The longest echo, in eighths. */
export const ECHO = 24;

/** G natural minor from G2 to B flat 5: one note for each flat. */
const LADDER = [0, 2, 3, 5, 7, 8, 10];
export const PITCH: readonly number[] = Array.from({ length: FLATS }, (_, i) => 43 + 12 * Math.floor(i / 7) + LADDER[i % 7]!);

export const hz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);
export const midiOf = (f: number): number => 69 + 12 * Math.log2(f / 440);

/** Whose window a note belongs to. A voice outside the building is moved in by octaves. */
export function flatOf(midi: number): number {
  let m = midi;
  while (m < PITCH[0]! - 1) m += 12;
  while (m > PITCH[FLATS - 1]! + 1) m -= 12;
  let best = 0;
  for (let i = 1; i < FLATS; i++) if (Math.abs(PITCH[i]! - m) < Math.abs(PITCH[best]! - m)) best = i;
  return best;
}
