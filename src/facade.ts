// The front of the building, in metres. Both pictures and the mouse agree on it.
import { FLATS } from './rules.ts';

export const WIN_W = 2;
export const WIN_H = 2.55;
export const GAP_X = 3;
export const GAP_Y = 3.9;
/** The middle of the lowest row. */
const BASE = 5.55;

export interface Facade {
  cols: number;
  rows: number;
  /** The middle of each window. */
  at: readonly (readonly [number, number])[];
  /** Half the width of the wall, and the height where the roof begins. */
  half: number;
  eaves: number;
}

/** Three floors on a wide screen, six on a tall one. */
export function facade(tall: boolean): Facade {
  const cols = tall ? 4 : 8;
  const rows = FLATS / cols;
  const at = Array.from({ length: FLATS }, (_, i) => [((i % cols) - (cols - 1) / 2) * GAP_X, BASE + Math.floor(i / cols) * GAP_Y] as const);
  return { cols, rows, at, half: (cols * GAP_X) / 2 + 0.75, eaves: BASE + (rows - 1) * GAP_Y + 2.35 };
}

/** The nearest flat for which `free` is true, counted in steps through the building. */
export function nearest(f: Facade, from: number, free: (i: number) => boolean): number {
  let best = -1;
  let far = Infinity;
  for (let i = 0; i < FLATS; i++) {
    if (!free(i)) continue;
    const dx = f.at[i]![0] - f.at[from]![0];
    const dy = f.at[i]![1] - f.at[from]![1];
    const d = Math.hypot(dx, dy) + i * 1e-4;
    if (d < far) {
      far = d;
      best = i;
    }
  }
  return best;
}

/** Strings hang under every floor, from hook to hook between the windows. */
export function bulb(f: Facade, i: number, per: number): readonly [number, number] {
  const row = Math.floor(i / per);
  const u = ((i % per) + 0.5) / per;
  const x = (u * 2 - 1) * f.half;
  const y = row < f.rows ? f.at[row * f.cols]![1] - 1.86 : f.eaves - 0.35;
  const sag = ((x + f.half) / 3) % 1;
  return [x, y - Math.sin(sag * Math.PI) * 0.16];
}
