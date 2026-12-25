// Who plays what. Awake neighbours each have a small loop. Together, and only then, they have "Shchedryk"
// by Mykola Leontovych (1916, public domain), written out here bar by bar from the choir score.
import { BAR, STEPS, YOU } from './rules.ts';

/** `who` is the flat that plays. Lengths are in eighths, notes are MIDI numbers. */
export interface Note {
  who: number;
  midi: number;
  len: number;
  vel: number;
}

const n = (who: number, midi: number, len: number, vel = 0.7): Note => ({ who, midi, len, vel });

/** Four bars that everything fits over: the falling line G F E flat D of the choir score. */
const ROOT = [43, 41, 39, 38];
const CHORD = [[67, 70, 74], [65, 70, 74], [63, 67, 70], [62, 67, 70]];

/** What an awake neighbour does all night. */
export function loop(who: number, bar: number, step: number): Note[] {
  const h = bar % 4;
  const root = ROOT[h]!;
  const c = CHORD[h]!;
  const beat = step % 2 === 0;
  switch (who) {
    case 0: return step === 0 ? [n(0, root, 3, 0.9)] : step === 4 ? [n(0, root + 7, 2, 0.6)] : [];
    case 1: return step === 0 ? [] : [n(1, 0, 1, beat ? 0.7 : 0.4)];
    case 2: return bar % 2 === 0 ? [n(2, c[[0, 1, 2, 1, 2, 1][step]!]! + 12, 2, step === 0 ? 0.6 : 0.42)] : [];
    case 3: return step === 2 || step === 5 ? [n(3, 0, 1, step === 5 ? 0.7 : 0.45)] : [];
    case 4: return step === 0 && bar % 2 === 1 ? [n(4, 91, 2, 0.6)] : step === 1 && h === 3 ? [n(4, 91, 2, 0.4)] : [];
    case 5: return step !== 2 && step !== 5 ? [n(5, c[[0, 2, 0, 1, 2, 0][step]!]!, 1, 0.6)] : [];
    case 6: return step === 0 ? [n(6, c[0]!, 6, 0.5), n(6, c[1]!, 6, 0.42)] : [];
    case 7: return bar % 2 === 1 && (step === 2 || step === 4) ? [n(7, root + 12, 1, 0.8)] : [];
    case 8: return h === 1 && step === 2 ? [n(8, 74, 3, 0.7)] : h === 3 && step === 4 ? [n(8, 70, 2, 0.5)] : [];
    case 9: return h >= 2 && step !== 1 ? [n(9, root, 1, step === 0 ? 0.8 : 0.5)] : [];
    case 10: return step === 2 || (step === 4 && h % 2 === 0) ? [n(10, 0, 1, 0.55)] : [];
    case 11: return step === 0 ? [n(11, 0, 1, 0.95)] : step === 3 && h === 3 ? [n(11, 0, 1, 0.6)] : [];
    case 12: return [n(12, c[(step + bar) % 3]! + (step > 2 ? 12 : 0), 1, 0.36)];
    case 13: return h === 1 && step < 4 && step !== 1 ? [n(13, [74, 0, 72, 70][step]!, 1, 0.6)] : h === 3 && step === 0 ? [n(13, 67, 4, 0.6)] : [];
    case 14: return beat ? [n(14, [root + 12, root + 12 + (h === 0 || h === 3 ? 3 : 4), root + 19][step / 2]! - (h === 3 ? (step === 2 ? -2 : step === 4 ? 2 : 0) : 0), 2, 0.7)] : [];
    case 15: return h === 0 ? (step === 0 ? [n(15, 67, 1, 0.6)] : step === 1 ? [n(15, 70, 1, 0.6)] : step === 2 ? [n(15, 74, 2.4, 0.7)] : []) : [];
    case 16: return h === 0 && step === 0 && bar % 8 === 0 ? [n(16, 0, 4, 0.7)] : h === 0 && step === 0 ? [n(16, 0, 2, 0.4)] : [];
    case 17: return step === 2 || step === 4 ? [n(17, 0, 1, 0.6)] : step === 5 && h === 3 ? [n(17, 0, 1, 0.35)] : [];
    case 18: return step === [1, 4, 3, 5][h] ? [n(18, c[h % 3]! + 12, 1, 0.6)] : [];
    case 19: return step === 0 && bar % 2 === 0 ? [n(19, c[1]!, 11, 0.5)] : [];
    case 20: return step === 0 && h === 0 ? [n(20, 55, 20, 0.8)] : [];
    case 21: return step === 0 || step === 3 ? [n(21, step, 1, 0.6)] : [];
    case 22: return h === 2 && step === 0 ? [n(22, 75, 5, 0.5)] : h === 3 && step === 0 ? [n(22, 74, 6, 0.5)] : [];
    default: return [];
  }
}

/** Four notes everybody knows, handed from window to window before the whole thing breaks loose. */
export function tease(awake: readonly number[], bar: number, step: number): Note | null {
  const i = [0, -1, 1, 2, 3, -1][step]!;
  if (i < 0 || awake.length === 0) return null;
  return n(awake[(bar * 5 + i * 7) % awake.length]!, [70, 69, 70, 67][i]!, i === 0 || i === 3 ? 2 : 1, 0.55);
}

type Line = readonly string[];
const OST = '70:2 69:1 70:1 67:2';
const S: Record<string, Line> = {
  ost: [OST, OST, OST, OST],
  high: Array<string>(4).fill('74:2 72:1 74:1 70:2'),
  top: ['79:2 79:1 79:1 77:1 75:1', '74:2 74:1 74:1 72:1 70:1', '72:2 72:1 72:1 74:1 72:1', '67:2 67:1 67:1 67:2'],
  run: ['62:1 64:1 66:1 67:1 69:1 70:1', '72:1 74:1 72:2 70:2', '62:1 64:1 66:1 67:1 69:1 70:1', '72:1 74:1 72:2 70:2'],
  end: ['74:2 72:1 74:1 67:2', '67:6'],
};
const same = (a: number[]): Line => a.map((m) => `${m}:2 ${m}:1 ${m}:1 ${m}:2`);
const held = (a: number[]): Line => a.map((m) => `${m}:6`);
const LOWS: Record<string, { alto: Line; tenor: Line; bass: Line }> = {
  solo: { alto: [], tenor: [], bass: [] },
  join: { alto: held([67, 65, 63, 62]), tenor: [], bass: [] },
  gather: { alto: same([67, 67, 67, 67]), tenor: same([60, 62, 63, 62]), bass: same([39, 43, 36, 43]) },
  lift: { alto: S.ost!, tenor: ['62:6', '64:6', '65:2 63:2 62:2', '67:1 65:1 63:2 62:2'], bass: same([43, 43, 43, 43]) },
  roar: { alto: same([67, 67, 67, 67]), tenor: ['62:2 63:1 63:1 62:1 60:1', '62:2 62:1 62:1 62:2', '63:2 63:1 63:1 65:1 63:1', '62:2 62:1 62:1 62:2'], bass: Array<string>(4).fill('46:2 45:1 46:1 43:2') },
  climb: { alto: ['62:6', '64:2 66:2 67:2', '62:6', '64:2 66:2 67:2'], tenor: S.ost!, bass: held([38, 38, 38, 38]) },
  settle: { alto: held([62, 60, 65, 63]), tenor: held([55, 55, 55, 55]), bass: held([41, 39, 38, 36]) },
  end: { alto: ['62:6', '58:6'], tenor: ['55:6', '55:6'], bass: ['43:6', '43:6'] },
};

export type SectionName = 'solo' | 'join' | 'gather' | 'lift' | 'roar' | 'climb' | 'roar2' | 'settle' | 'end';
export interface Section {
  name: SectionName;
  from: number;
  bars: number;
}
const PLAN: readonly [SectionName, number, string][] = [
  ['solo', 2, 'ost'], ['join', 4, 'ost'], ['gather', 4, 'ost'], ['lift', 4, 'high'], ['roar', 4, 'top'], ['climb', 4, 'run'], ['roar2', 4, 'top'], ['settle', 4, 'ost'], ['end', 2, 'end'],
];
export const SECTIONS: readonly Section[] = PLAN.map(([name, bars], i) => ({ name, bars, from: PLAN.slice(0, i).reduce((a, p) => a + p[1], 0) }));
export const CAROL_BARS = PLAN.reduce((a, p) => a + p[1], 0);
export const CAROL_SECONDS = CAROL_BARS * BAR;

export function sectionAt(bar: number): Section {
  return SECTIONS.findLast((s) => bar >= s.from) ?? SECTIONS[0]!;
}

function sings(line: Line | undefined, bar: number, step: number): { midi: number; len: number } | null {
  let at = 0;
  for (const part of (line?.[bar] ?? '').split(' ')) {
    if (!part) break;
    const [m, l] = part.split(':').map(Number) as [number, number];
    if (at === step) return { midi: m, len: l };
    at += l;
  }
  return null;
}

/** The choir desks, by section: soprano, alto, tenor, bass. A second number moves the part by an octave. */
type Desk = readonly (readonly [number, number])[];
const CAST: Record<SectionName, readonly [Desk, Desk, Desk, Desk]> = {
  solo: [[[YOU, 0]], [], [], []],
  join: [[[YOU, 0], [2, 12]], [[6, 0]], [], []],
  gather: [[[2, 12], [5, 0], [19, 0]], [[6, 0], [13, 0]], [[7, 0], [6, 0]], [[0, 0], [14, 12]]],
  lift: [[[19, 0], [2, 12], [12, 12]], [[5, 0], [13, 0]], [[6, 0], [7, 0]], [[0, 0], [14, 12], [9, 0]]],
  roar: [[[19, 0], [22, 0], [12, 0], [2, 12]], [[6, 0], [5, 0]], [[13, 0], [7, 0]], [[0, 0], [14, 0], [9, 0]]],
  climb: [[[5, 12], [12, 12], [6, 0], [YOU, 0]], [[19, 0]], [[13, 0], [2, 12]], [[0, 0], [14, 12], [9, 0]]],
  roar2: [[[15, 0], [19, 0], [22, 12], [12, 12], [2, 12], [YOU, 0]], [[6, 0], [5, 0]], [[13, 0], [7, 0], [6, 0]], [[0, 0], [14, 0], [9, 0]]],
  settle: [[[2, 12], [5, 0]], [[6, 0]], [[19, 0]], [[0, 0], [14, 12]]],
  end: [[[YOU, 0], [2, 12]], [[6, 0]], [[19, 0]], [[0, 0]]],
};

/** Everything that sounds on one eighth of the carol. */
export function carol(bar: number, step: number): Note[] {
  if (bar < 0 || bar >= CAROL_BARS) return [];
  const s = sectionAt(bar);
  const b = bar - s.from;
  const low = LOWS[s.name === 'roar2' ? 'roar' : s.name]!;
  const lines = [S[PLAN.find((p) => p[0] === s.name)![2]], low.alto, low.tenor, low.bass];
  const out: Note[] = [];
  const full = s.name.startsWith('roar') || s.name === 'climb';
  lines.forEach((line, desk) => {
    const hit = sings(line, b, step);
    if (!hit) return;
    for (const [who, move] of CAST[s.name][desk]!) {
      // The trumpeter of Krakow never finishes the last note. Neither does the pigeon.
      if (who === 15 && b === 3 && step >= 4) continue;
      const len = who === 15 && b === 3 && step === 3 ? 0.5 : hit.len;
      out.push(n(who, hit.midi + move, len, (desk === 0 ? 0.85 : 0.55) * (full ? 1 : 0.85)));
    }
  });
  if (s.name === 'solo' || s.name === 'end') {
    if (s.name === 'end' && b === 1 && step === 0) out.push(n(20, 55, 20, 0.7), n(4, 91, 2, 0.4));
    return out;
  }
  // The kitchen section.
  if (step > 0) out.push(n(1, 0, 1, step % 2 === 0 ? 0.6 : 0.35));
  if (step === 0 || step === 3) out.push(n(21, step, 1, 0.5));
  if (s.name === 'join' || s.name === 'settle') return out;
  if (step === 0) out.push(n(11, 0, 1, 1));
  if (step === 2 || step === 4) out.push(n(17, 0, 1, full ? 0.75 : 0.5));
  if (step === 5) out.push(n(3, 0, 1, 0.5));
  if (step === 2 || (full && step === 3)) out.push(n(10, 0, 1, 0.5));
  if (step === 1 && b % 2 === 1) out.push(n(18, 79, 1, 0.5));
  if (b === 0 && step === 0) out.push(n(16, 0, 4, 0.8));
  if (b === 3 && step === 4) out.push(n(8, 74, 2, 0.75));
  if (full && step === 0) out.push(n(4, 91, 2, 0.5), n(20, b === 3 ? 55 : 58, 6, 0.7));
  if (full && step === 3) out.push(n(11, 0, 1, 0.6));
  return out;
}

/** Everybody gets to be in it. */
export function cast(): Set<number> {
  const seen = new Set<number>();
  for (let b = 0; b < CAROL_BARS; b++) for (let s = 0; s < STEPS; s++) for (const x of carol(b, s)) seen.add(x.who);
  return seen;
}
