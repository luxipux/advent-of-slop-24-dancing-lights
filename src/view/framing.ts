// What the camera frames, as a rectangle on the wall. The lens shifts instead of tilting, like the
// ones used to photograph houses, so upright walls stay upright and both pictures share the numbers.
import type { Facade } from '../facade.ts';
import { YOU } from '../rules.ts';
import type { Shot } from './api.ts';

export interface Frame {
  x: number;
  y: number;
  /** Metres of wall from the bottom edge of the picture to the top edge. */
  h: number;
}

const mix = (a: number, b: number, k: number): number => a + (b - a) * k;

/**
 * @param near 1 when only flat 24 matters
 * @param rise 1 when the star needs room above the roof
 */
export function framing(shot: Shot, f: Facade, aspect: number, near = 0, rise = 0): Frame {
  if (shot === 'show' && (near > 0.001 || rise > 0.001)) {
    const all = framing('show', f, aspect);
    const far = all.h * (1 + (aspect > 1 ? 0.15 : 0.13) * rise);
    const floor = all.y - all.h / 2;
    const [x, y] = f.at[YOU]!;
    const h = Math.exp(mix(Math.log(far), Math.log(aspect > 1 ? 14.5 : 19), near));
    const k = Math.abs(far - h) < 0.01 ? near : (far - h) / (far - (aspect > 1 ? 14.5 : 19));
    return { x: mix(all.x, aspect > 1 ? x - 6.4 : x * 0.62, k), y: mix(floor + far / 2, y + 2.7, k), h };
  }
  const wall = f.half * 2;
  const wide = aspect > 1;
  if (typeof shot === 'number') {
    const [x, y] = f.at[shot]!;
    if (!wide) {
      const h = 3 / aspect;
      return { x, y: y - h * 0.13, h };
    }
    const h = Math.max(4.7, 5.6 / aspect);
    return { x: x - h * aspect * 0.13, y: y - 0.08, h };
  }
  if (!wide) {
    if (shot === 'title') {
      const h = Math.max(24, (wall * 0.94) / aspect);
      return { x: 0, y: 3.2 + h * 0.02, h };
    }
    if (shot === 'show') {
      const h = Math.max(f.eaves + 14, (wall + 2.4) / aspect);
      return { x: 0, y: h / 2 - 3.4, h };
    }
    const h = Math.max(f.eaves + 3.4, (wall + 0.5) / aspect);
    return { x: 0, y: h / 2 - Math.max(1.6, (h - f.eaves) * 0.45), h };
  }
  if (shot === 'title') {
    const h = 17.2;
    return { x: -h * aspect * 0.225, y: 8.1, h };
  }
  if (shot === 'show') {
    const h = Math.max(f.eaves + 11.3, (wall + 6) / aspect);
    return { x: 0, y: h / 2 - 2.6, h };
  }
  if (shot === 'report') {
    const h = Math.max(24, (wall + 6) / aspect);
    return { x: h * aspect * 0.17, y: h / 2 - 2.4, h };
  }
  const h = Math.max(18.1, (wall + 2) / aspect);
  return { x: 0, y: h / 2 - 1.75, h };
}
