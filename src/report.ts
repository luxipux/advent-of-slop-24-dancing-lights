// The complaint. Filled in by an officer, from what really happened.
import type { House } from './house.ts';
import { FLATS, PITCH, YOU } from './rules.ts';
import { TENANTS } from './tenants.ts';
import { lengthOf, type Lit } from './tune.ts';

export interface Facts {
  rows: [string, string][];
  /** Three neighbours who had something to say. */
  said: { flat: number; text: string }[];
  tune: Lit[];
}

// The officer has a typewriter. It has no flats, only the ones on the list.
const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
export const noteName = (midi: number): string => `${NAMES[((midi % 12) + 12) % 12]!}${Math.floor(midi / 12) - 1}`;
const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;

export function lasting(s: number): string {
  const m = Math.floor(s / 60);
  const r = Math.round(s % 60);
  return m ? `${plural(m, 'minute')} ${plural(r, 'second')}` : plural(r, 'second');
}

export function facts(h: House, heard: boolean): Facts {
  const l = h.log;
  const rows: [string, string][] = [];
  const awake = h.awake - (h.flats[YOU]!.awake ? 1 : 0);
  if (heard) rows.push(['Nature of noise', 'a tune, passed on from hand to hand']);
  else if (l.song) rows.push(['Nature of noise', 'a whole song, from start to finish']);
  else {
    const kinds = [l.notes ? plural(l.notes, 'note') : '', l.claps ? plural(l.claps, 'clap') : '', l.hushes ? `${l.hushes} × “shhh”` : ''].filter(Boolean);
    rows.push(['Nature of noise', kinds.length ? kinds.join(', ') : 'suspicious silence']);
  }
  rows.push(['Lasted', lasting(l.seconds)]);
  if (l.longest > 0.6) rows.push(['Longest note', `${l.longest.toFixed(1)} seconds, in one breath`]);
  rows.push(['Woken up', awake >= YOU ? 'all 23 flats' : `${plural(awake, 'flat')} of 23`]);
  if (!heard && !l.song && l.yours > 0 && l.yours < awake) rows.push(['By you', l.yours === 1 ? 'only 1. That one woke the rest' : `${l.yours}. Those ${l.yours} woke the rest`]);
  if (h.tune.length) {
    const top = h.tune.reduce((a, b) => (b.flat > a.flat ? b : a));
    rows.push(['Highest window', `flat ${top.flat + 1} (${noteName(PITCH[top.flat]!)}), ${TENANTS[top.flat]!.who.toLowerCase()}`]);
  }
  // The first, the last, and somebody in between who depends on the night.
  const mid = (Math.round(l.seconds * 7) + l.notes * 3 + 5) % YOU;
  const who = [l.first >= 0 ? l.first : 8, mid, l.last >= 0 ? l.last : 22];
  const seen = new Set<number>();
  const said = who.map((i) => {
    let k = i;
    while (seen.has(k) || k === YOU) k = (k + 1) % YOU;
    seen.add(k);
    return { flat: k, text: TENANTS[k]!.says };
  });
  return { rows, said, tune: h.tune };
}

const DARK = '#141a2e';

/** Your tune as the front of a building: one column per eighth, one floor per note of the scale. */
export function drawTune(x: CanvasRenderingContext2D, tune: readonly Lit[], left: number, top: number, w: number, h: number): void {
  x.fillStyle = DARK;
  x.fillRect(left, top, w, h);
  if (tune.length === 0) return;
  const cols = Math.max(12, lengthOf(tune));
  const lo = Math.min(...tune.map((t) => t.flat));
  const hi = Math.max(...tune.map((t) => t.flat));
  const from = Math.max(0, Math.min(lo - 1, FLATS - 8));
  const rows = Math.max(8, hi - from + 2);
  const cw = (w - 16) / cols;
  const rh = (h - 16) / rows;
  const pane = (c: number, r: number, wide: number, fill: string, light: boolean): void => {
    const px = left + 8 + c * cw + cw * 0.14;
    const py = top + h - 8 - (r + 1) * rh + rh * 0.12;
    const pw = cw * wide - cw * 0.28;
    const ph = rh * 0.76;
    if (light) {
      x.shadowColor = fill;
      x.shadowBlur = rh * 0.9;
    }
    x.fillStyle = fill;
    x.fillRect(px, py, pw, ph);
    x.shadowBlur = 0;
    x.fillStyle = light ? '#0006' : '#0b1020';
    for (let k = 0; k < wide; k++) x.fillRect(left + 8 + (c + k + 0.5) * cw - 0.6, py, 1.2, ph);
  };
  for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) pane(c, r, 1, '#232c49', false);
  for (const n of tune) pane(n.at, n.flat - from, n.len, `#${TENANTS[n.flat]!.lamp.toString(16).padStart(6, '0')}`, true);
}
