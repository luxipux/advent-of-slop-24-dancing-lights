// What the page needs from a picture of the building. There are two: the lit one, and a light one for slow phones.
import type { Desk } from '../desk.ts';
import type { Facade } from '../facade.ts';

/** Where the camera is. A number is the window of that flat. */
export type Shot = 'title' | 'play' | 'show' | 'report' | number;

/** On the page, in CSS pixels. */
export interface Pane {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface View {
  readonly kind: '3d' | 'flat';
  readonly canvas: HTMLCanvasElement;
  /** Fewer things that move. */
  still: boolean;
  /** The graphics driver gave up. */
  onLost: () => void;
  /** It is as rough as it gets and still too slow. */
  onSlow: () => void;
  /** Turn the page and the building gets other proportions. */
  plan(f: Facade): void;
  resize(): void;
  go(shot: Shot): void;
  frame(desk: Desk, dt: number): void;
  /** The window under a point of the page, or -1. */
  hit(x: number, y: number): number;
  spot(flat: number): Pane;
  picture(w: number, h: number): HTMLCanvasElement;
  dispose(): void;
}
