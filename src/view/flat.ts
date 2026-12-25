// The light view. A plain 2D canvas, no 3D code, for phones that would rather not.
// The street in it is a pile of photographs of the 3D one: the night, the open windows, every
// neighbour under their own lamp. Only the light between them is drawn here.
import { BULBS, type Desk } from '../desk.ts';
import { WIN_H, WIN_W, bulb, type Facade } from '../facade.ts';
import { FLATS } from '../rules.ts';
import { TENANTS } from '../tenants.ts';
import type { Pane, Shot, View } from './api.ts';
import { framing, type Frame } from './framing.ts';
import { ALBUM, STREET, TILE, floors, tileAt, type Rect } from './photo.ts';
import tallLit from './photos/tall-lit.webp';
import tallNight from './photos/tall-night.webp';
import tallOpen from './photos/tall-open.webp';
import tallStreet from './photos/tall-street.webp';
import wideLit from './photos/wide-lit.webp';
import wideNight from './photos/wide-night.webp';
import wideOpen from './photos/wide-open.webp';
import wideStreet from './photos/wide-street.webp';

const FILES = { wide: [wideNight, wideStreet, wideOpen, wideLit], tall: [tallNight, tallStreet, tallOpen, tallLit] };
const lamps = TENANTS.map((t) => [t.lamp >> 16, (t.lamp >> 8) & 255, t.lamp & 255] as const);
const rgba = (i: number, a: number): string => `rgba(${lamps[i]!.join()},${a.toFixed(3)})`;
const clamp = (x: number): number => Math.min(1, Math.max(0, x));
const BULB = ['255,214,120', '255,92,70', '110,240,170', '100,170,255'];
/** The panes of a closed window, inside its frame. */
const PANES = [[0.12, 0.12, 0.8, 1.66], [1.08, 0.12, 0.8, 1.66], [0.12, 1.86, 0.8, 0.58], [1.08, 1.86, 0.8, 0.58]] as const;

/** A beam in mist, in white. Colours are poured over it later. */
function mist(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const g = c.getContext('2d')!;
  const d = g.createImageData(64, 256);
  for (let y = 0; y < 256; y++)
    for (let x = 0; x < 64; x++) {
      const v = y / 255;
      const off = Math.abs((x - 31.5) / 32) / (0.12 + 0.72 * v);
      const o = (y * 64 + x) * 4;
      d.data[o] = d.data[o + 1] = d.data[o + 2] = 255;
      d.data[o + 3] = 255 * (Math.exp(-off * off * 3) * 0.7 + Math.exp(-off * off * 22) * 0.3) * (1 - v) ** 1.15 * (0.55 + 0.45 * clamp(v * 5)) * clamp(v * 26);
    }
  g.putImageData(d, 0, 0);
  return c;
}

export class Paper implements View {
  readonly kind = 'flat' as const;
  readonly canvas = document.createElement('canvas');
  still = false;
  onLost = (): void => {};
  onSlow = (): void => {};
  private readonly g = this.canvas.getContext('2d')!;
  private readonly albums: Partial<Record<'wide' | 'tall', HTMLImageElement[]>> = {};
  private readonly white = mist();
  private readonly dyed = new Map<number, HTMLCanvasElement>();
  private f!: Facade;
  private shot: Shot = 'title';
  private at: Frame | null = null;
  private snow = Array.from({ length: 110 }, (_, i) => ({ x: (i * 0.618) % 1, y: (i * 0.377) % 1, z: 0.4 + ((i * 0.23) % 0.6) }));
  private time = 0;
  private last: Desk | null = null;

  constructor(host: HTMLElement) {
    this.canvas.setAttribute('aria-hidden', 'true');
    host.append(this.canvas);
  }

  private get format(): 'wide' | 'tall' {
    return this.f.cols > 4 ? 'wide' : 'tall';
  }

  plan(f: Facade): void {
    if (this.f === f) return;
    this.f = f;
    this.at = null;
    this.albums[this.format] ??= FILES[this.format].map((src) => Object.assign(new Image(), { src }));
  }

  resize(): void {
    const k = Math.min(devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(innerWidth * k);
    this.canvas.height = Math.round(innerHeight * k);
  }

  go(shot: Shot): void {
    this.shot = shot;
  }

  private scale(): { s: number; w: number; h: number; at: Frame } {
    const at = this.at ?? framing(this.shot, this.f, innerWidth / innerHeight, 0, this.last?.rise ?? 0);
    return { s: innerHeight / at.h, w: innerWidth, h: innerHeight, at };
  }

  spot(flat: number): Pane {
    const { s, w, h, at } = this.scale();
    const [x, y] = this.f.at[flat]!;
    return { x: w / 2 + (x - WIN_W / 2 - at.x) * s, y: h / 2 - (y + WIN_H / 2 - at.y) * s, w: WIN_W * s, h: WIN_H * s };
  }

  hit(px: number, py: number): number {
    const { s, w, h, at } = this.scale();
    const x = (px - w / 2) / s + at.x;
    const y = (h / 2 - py) / s + at.y;
    return this.f.at.findIndex((p) => Math.abs(p[0] - x) < WIN_W / 2 + 0.3 && Math.abs(p[1] - y) < WIN_H / 2 + 0.45);
  }

  frame(desk: Desk, dt: number): void {
    this.time += dt;
    const to = framing(this.shot, this.f, innerWidth / innerHeight, this.still ? 0 : desk.near, desk.rise);
    if (!this.at) this.at = to;
    else {
      const k = 1 - Math.exp(-dt * (this.still ? 12 : 2.6));
      this.at = { x: this.at.x + (to.x - this.at.x) * k, y: this.at.y + (to.y - this.at.y) * k, h: this.at.h + (to.h - this.at.h) * k };
    }
    this.draw(this.g, this.canvas.width, this.canvas.height, this.at, desk);
  }

  picture(w: number, h: number): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    if (this.last) this.draw(c.getContext('2d')!, w, h, framing('show', this.f, w / h, 0, this.last.rise), this.last);
    return c;
  }

  dispose(): void {
    this.canvas.remove();
  }

  private draw(g: CanvasRenderingContext2D, W: number, H: number, at: Frame, desk: Desk): void {
    this.last = desk;
    const f = this.f;
    const a = ALBUM[this.format];
    const s = H / at.h;
    const X = (x: number): number => W / 2 + (x - at.x) * s;
    const Y = (y: number): number => H / 2 - (y - at.y) * s;
    const [night, street, open, lit] = this.albums[this.format]!.map((p) => (p.complete && p.naturalWidth ? p : null));
    /** Glues a piece of a photograph where it belongs on the wall. */
    const glue = (p: HTMLImageElement, sx: number, sy: number, sw: number, sh: number, r: Rect): void => g.drawImage(p, sx, sy, sw, sh, X(r.x0), Y(r.y0 + r.h), r.w * s, r.h * s);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#02040d';
    g.fillRect(0, 0, W, H);

    if (night) {
      glue(night, 0, 0, night.naturalWidth, night.naturalHeight, a);
      // On very wide screens the street goes on, seen in a mirror.
      for (const side of [-1, 1]) {
        if (side < 0 ? X(a.x0) <= 0 : X(a.x0 + a.w) >= W) continue;
        g.save();
        g.translate(X(side * a.w), 0);
        g.scale(-1, 1);
        g.drawImage(night, (-a.w / 2) * s, Y(a.y0 + a.h), a.w * s, a.h * s);
        g.restore();
      }
    }
    if (street && desk.crowd > 0.3) {
      const strip = street.naturalHeight / 3;
      const r = { x0: a.x0, y0: a.y0, w: a.w, h: STREET - a.y0 };
      let light = 0;
      for (let i = 0; i < FLATS; i++) light += (desk.lamp[i]! * desk.open[i]!) / FLATS;
      const crowd = clamp((desk.crowd - 0.3) * 3.5);
      const pose = this.still || desk.swing < 0.5 ? 0 : Math.floor(desk.bars * 3) % 2;
      g.globalAlpha = crowd;
      glue(street, 0, 0, street.naturalWidth, strip, r);
      g.globalAlpha = crowd * clamp(light * 1.3);
      glue(street, 0, strip * (1 + pose), street.naturalWidth, strip, r);
    }
    const seen = (x: number, y: number, r: number): boolean => X(x + r) > 0 && X(x - r) < W && Y(y - r) > 0 && Y(y + r) < H;
    const tile = (i: number): Rect => {
      const [x, y] = tileAt(a, ...f.at[i]!);
      return { x0: x - TILE.w / 2, y0: y - TILE.h / 2, w: TILE.w, h: TILE.h };
    };
    if (open) {
      const all = floors(f);
      const k = open.naturalWidth / all.w;
      for (let i = 0; i < FLATS; i++) {
        if (desk.open[i]! < 0.01 || !seen(...f.at[i]!, 2)) continue;
        const r = tile(i);
        g.globalAlpha = clamp(desk.open[i]!);
        glue(open, (r.x0 - all.x0) * k, (all.y0 + all.h - r.y0 - r.h) * k, r.w * k, r.h * k, r);
      }
    }
    g.globalAlpha = 1;
    if (desk.power < 0.99) {
      // The fuse: the street lamps go, and the moon is all there is.
      const k = 1 - clamp(desk.power);
      g.globalCompositeOperation = 'multiply';
      g.fillStyle = `rgb(${[0.72, 0.68, 0.5].map((c) => Math.round(255 * (1 - c * k))).join()})`;
      g.fillRect(0, 0, W, H);
      g.globalCompositeOperation = 'source-over';
    }
    for (let i = 0; i < FLATS; i++) {
      if (!seen(...f.at[i]!, 2)) continue;
      if (!lit) {
        // The photographs are still on their way.
        g.fillStyle = rgba(i, 0.25 + 0.5 * desk.lamp[i]!);
        g.fillRect(X(f.at[i]![0] - WIN_W / 2), Y(f.at[i]![1] + WIN_H / 2), WIN_W * s, WIN_H * s);
        continue;
      }
      const lamp = desk.lamp[i]! * desk.open[i]!;
      if (lamp < 0.01) continue;
      const n = i * 2 + (desk.count[i]! % 2);
      const tw = lit.naturalWidth / TILE.cols;
      const th = lit.naturalHeight / (48 / TILE.cols);
      const r = tile(i);
      for (const [mode, k] of [['source-over', clamp(lamp * 1.25)], ['lighter', clamp((lamp - 0.8) * 0.45)]] as const) {
        if (k < 0.01) continue;
        g.globalCompositeOperation = mode;
        g.globalAlpha = k;
        glue(lit, (n % TILE.cols) * tw, Math.floor(n / TILE.cols) * th, tw, th, r);
      }
      g.globalCompositeOperation = 'source-over';
      g.globalAlpha = 1;
    }
    this.lights(g, W, H, s, X, Y, desk);
  }

  /** The same mist, in the colour of the beam. */
  private dye(o: number, tint: Float32Array): HTMLCanvasElement {
    const most = Math.max(tint[o]!, tint[o + 1]!, tint[o + 2]!, 0.01);
    const c = [0, 1, 2].map((j) => Math.round((tint[o + j]! / most) ** (1 / 2.2) * 15) * 17);
    const key = (c[0]! << 16) | (c[1]! << 8) | c[2]!;
    let d = this.dyed.get(key);
    if (!d) {
      d = document.createElement('canvas');
      d.width = this.white.width;
      d.height = this.white.height;
      const g = d.getContext('2d')!;
      g.fillStyle = `rgb(${c.join()})`;
      g.fillRect(0, 0, d.width, d.height);
      g.globalCompositeOperation = 'destination-in';
      g.drawImage(this.white, 0, 0);
      if (this.dyed.size > 160) this.dyed.clear();
      this.dyed.set(key, d);
    }
    return d;
  }

  private lights(g: CanvasRenderingContext2D, W: number, H: number, s: number, X: (x: number) => number, Y: (y: number) => number, desk: Desk): void {
    const f = this.f;
    const ball = (x: number, y: number, r: number, ...stops: [number, string][]): void => {
      const c = g.createRadialGradient(X(x), Y(y), 0, X(x), Y(y), r * s);
      for (const [k, colour] of stops) c.addColorStop(k, colour);
      g.fillStyle = c;
      g.fillRect(X(x) - r * s, Y(y) - r * s, r * s * 2, r * s * 2);
    };
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < FLATS; i++) {
      const [x, y] = f.at[i]!;
      // Somebody turns in their sleep.
      const stir = clamp(desk.glow[i]! * 0.75 + desk.flash[i]! * 0.3) * (1 - clamp(desk.open[i]! * 1.5));
      if (stir > 0.01) {
        const l = x - WIN_W / 2;
        const b = y - WIN_H / 2;
        const c = g.createLinearGradient(0, Y(b + WIN_H), 0, Y(b));
        c.addColorStop(0, rgba(i, stir));
        c.addColorStop(1, rgba(i, stir * 0.35));
        g.fillStyle = c;
        for (const [px, py, w, h] of PANES) g.fillRect(X(l + px), Y(b + py + h), w * s, h * s);
      }
      const halo = desk.lamp[i]! * desk.open[i]! * 0.13 + desk.flash[i]! * 0.3 + desk.glow[i]! * 0.12;
      if (halo > 0.01) ball(x, y, 3, [0, rgba(i, halo)], [0.4, rgba(i, halo * 0.5)], [1, rgba(i, 0)]);
    }
    // When all of them meet in one star, less of each is enough.
    const star = clamp(desk.star);
    const thin = (W < H ? 0.45 : 0.62) * (1 - 0.45 * star);
    for (let i = 0; i < FLATS; i++) {
      const b = desk.beam[i]!;
      if (b < 0.02) continue;
      const [x, y] = f.at[i]!;
      const ax = desk.aim[i * 3]!;
      const ay = desk.aim[i * 3 + 1]!;
      const l = Math.hypot(ax, ay) || 1;
      const past = Math.min(1, Math.hypot(desk.starAt[0] - x, desk.starAt[1] - y) / 19);
      const far = 34 * Math.max(0.25, l) * (1 - star + star * past);
      g.save();
      g.translate(X(x), Y(y + 0.3));
      g.rotate(Math.atan2(-ax, -ay));
      g.globalAlpha = clamp(b * thin);
      g.drawImage(this.dye(i * 3, desk.tint), -2.7 * s, 0, 5.4 * s, far * s);
      g.restore();
    }
    g.globalAlpha = 1;
    if (desk.star > 0.02) {
      const [x, y] = desk.starAt;
      const k = Math.min(1, desk.star);
      const r = 2 + desk.star * 3.4;
      ball(x, y, r * 1.5, [0, `rgba(255,214,140,${(k * 0.5).toFixed(3)})`], [0.35, `rgba(255,170,80,${(k * 0.16).toFixed(3)})`], [1, 'rgba(255,150,60,0)']);
      ball(x, y, r * 0.42, [0, `rgba(255,252,240,${k})`], [0.3, `rgba(255,238,190,${(k * 0.9).toFixed(3)})`], [1, 'rgba(255,200,110,0)']);
      // Eight rays, thin at the ends.
      for (let j = 0; j < 8; j++) {
        const long = r * (j % 2 ? 0.62 : j % 4 === 0 ? 1.25 : 1) * s;
        const thick = 0.11 * r * s * (j % 2 ? 0.55 : 1) * 0.5;
        g.save();
        g.translate(X(x), Y(y));
        g.rotate((j * Math.PI) / 4);
        const c = g.createLinearGradient(0, 0, 0, long);
        c.addColorStop(0, `rgba(255,248,225,${k})`);
        c.addColorStop(1, 'rgba(255,215,140,0)');
        g.fillStyle = c;
        g.beginPath();
        g.moveTo(-thick, 0);
        g.lineTo(0, long);
        g.lineTo(thick, 0);
        g.fill();
        g.restore();
      }
    }
    for (const k of desk.streaks) {
      const a = f.at[k.from]!;
      const b = f.at[k.to]!;
      // A spark with a tail, over the wall.
      for (let j = 0; j < 7; j++) {
        const t = Math.min(1, k.age / 0.45) - j * 0.045;
        if (t < 0) break;
        ball(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + Math.sin(t * Math.PI) * 0.8, 0.6 - j * 0.06, [0, `rgba(255,250,230,${((1 - k.age / 0.7) * (1 - j / 7)).toFixed(3)})`], [1, 'rgba(255,220,150,0)']);
      }
    }
    const rows = f.rows + 1;
    const per = Math.floor(BULBS / rows);
    for (let i = 0; i < per * rows; i++) {
      const [x, y] = bulb(f, i, per);
      const v = desk.bulbs[i]!;
      const c = BULB[i % 4]!;
      ball(x, y, 0.3 + 0.3 * v, [0, `rgba(${c},${clamp(0.12 + v * 0.75).toFixed(3)})`], [0.3, `rgba(${c},${clamp(v * 0.4).toFixed(3)})`], [1, `rgba(${c},0)`]);
      const on = clamp(0.3 + v * 0.8);
      ball(x, y, 0.13, [0, `rgba(255,250,235,${(on * 0.8).toFixed(3)})`], [0.35, `rgba(${c},${on.toFixed(3)})`], [0.75, `rgba(${c},${(on * 0.6).toFixed(3)})`], [1, `rgba(${c},0)`]);
    }
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#e8efff';
    for (const p of this.snow) {
      const y = (p.y + this.time * 0.045 * p.z) % 1;
      const x = (p.x + Math.sin(this.time * 0.4 + p.y * 40) * 0.01 + 1) % 1;
      g.globalAlpha = 0.25 + p.z * 0.5;
      g.beginPath();
      g.arc(x * W, y * H, p.z * Math.max(1.4, H / 420), 0, 7);
      g.fill();
    }
    g.globalAlpha = 1;
    const dark = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.56);
    dark.addColorStop(0, 'rgba(2,4,13,0)');
    dark.addColorStop(1, 'rgba(2,4,13,.6)');
    g.fillStyle = dark;
    g.fillRect(0, 0, W, H);
  }
}
