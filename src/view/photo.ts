// Where the photographs for the flat view were taken from. The camera and the album have to agree.
import type { Facade } from '../facade.ts';

/** On the wall, in metres: the left edge, the lower edge and the size. */
export interface Rect {
  x0: number;
  y0: number;
  w: number;
  h: number;
}
export interface Album extends Rect {
  /** Pixels in one metre. */
  px: number;
  /** How high the camera was, and how far away. */
  eye: number;
  away: number;
}
const album = (w: number, h: number, px: number, eye: number): Album => ({ x0: -w / 2, y0: -3.4, w, h, px, eye, away: h / 2 / Math.tan((16 * Math.PI) / 180) });

export const ALBUM = { wide: album(68, 36.4, 44, 6.4), tall: album(40, 47, 48, 7) };
/** One lit window with the wall around it, two poses each. */
export const TILE = { w: 3.1, h: 3.9, px: 100, cols: 8 };
/** The street alone, up to this height: with a dark crowd, and with two poses of a lit one. */
export const STREET = 3.9;
/** The floors with neighbours, with every window open and every lamp off. */
export const floors = (f: Facade): Rect => ({ x0: -f.half - 0.9, y0: 3.4, w: f.half * 2 + 1.8, h: f.eaves - 3.4 });

/** Open windows stick out, so in a photo from the middle they lean a little to the edge. */
export function tileAt(a: Album, x: number, y: number): [number, number] {
  const k = a.away / (a.away - 0.4);
  return [x * k, a.eye + (y - a.eye) * k];
}
