// The street at night, in 3D. This file owns the camera and the order in which things are drawn.
import { Mesh, PerspectiveCamera, Scene, WebGLRenderer, type ShaderMaterial, type Texture, type Vector4 } from 'three';
import type { Desk } from '../desk.ts';
import { WIN_H, WIN_W, facade, type Facade } from '../facade.ts';
import { FLATS } from '../rules.ts';
import type { Pane, Shot, View } from './api.ts';
import { Crowd } from './crowd.ts';
import { framing, type Frame } from './framing.ts';
import { front, signs } from './front.ts';
import { Signals, makeGlobals } from './gl.ts';
import { Light } from './light.ts';
import { LAMPS, Moon, clearMaterial, nightMaterial, nightUniforms } from './night.ts';
import { Lens } from './post.ts';
import { Rooms } from './rooms.ts';
import { Mirror, ground, sky } from './street.ts';

const HALF = Math.tan((16 * Math.PI) / 180);
const NEAR = 1;
const FAR = 400;
/** Where the eye is above the street. The lens is shifted, so walls stay upright. */
const eyeFor = (shot: Shot, f: Facade, frame: Frame): number =>
  typeof shot === 'number' ? f.at[shot]![1] + 0.35 : shot === 'title' ? 4.2 : shot === 'play' ? 5.6 : Math.min(7, frame.y * 0.5);

export class Street implements View {
  readonly kind = '3d' as const;
  readonly canvas: HTMLCanvasElement;
  still = false;
  onLost = (): void => {};
  onSlow = (): void => {};

  private readonly gl: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera();
  private readonly g = makeGlobals();
  private readonly signals = new Signals();
  private readonly lens: Lens;
  private readonly rooms: Rooms;
  private readonly moon: Moon;
  private readonly light: Light;
  private readonly crowd: Crowd;
  private readonly mirror = new Mirror();
  private readonly ground: ReturnType<typeof ground>;
  private readonly sky: Mesh;
  private readonly wall: Mesh;
  private readonly glass: Mesh;
  private readonly signs = signs();
  private f: Facade = facade(false);
  private shot: Shot = 'title';
  private at = { x: 0, y: 8, h: 18, eye: 5 };
  private from = { ...this.at };
  private move = 1;
  private moveTime = 1;
  private fresh = true;
  private readonly mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  private scale = 1;
  private slow = 1 / 60;
  private frames = 0;
  private warned = false;
  private last: Desk | null = null;
  private readonly off = new AbortController();

  constructor(private readonly host: HTMLElement, private readonly o: { low: boolean }) {
    this.gl = new WebGLRenderer({ antialias: false, powerPreference: 'high-performance', depth: false, stencil: false });
    this.gl.autoClear = false;
    this.gl.info.autoReset = false;
    this.canvas = this.gl.domElement;
    this.lens = new Lens(o.low ? 2 : 4);
    this.rooms = new Rooms(this.g, o.low);
    this.moon = new Moon(o.low);
    this.light = new Light(this.g, o.low);
    this.crowd = new Crowd(this.g, o.low);
    this.ground = ground(this.g, this.mirror, o.low);
    this.sky = sky(this.g);
    nightUniforms.tSign.value = this.signs;
    this.wall = new Mesh(undefined, nightMaterial(this.g, o.low));
    this.glass = new Mesh(undefined, clearMaterial(this.g));
    this.wall.frustumCulled = this.glass.frustumCulled = false;
    this.glass.renderOrder = 4;
    this.sky.renderOrder = 1;
    this.scene.add(this.wall, this.rooms.group, this.crowd.mesh, this.ground.mesh, this.sky, this.glass, this.light.group);
    this.scene.matrixWorldAutoUpdate = false;
    host.prepend(this.canvas);
    const { signal } = this.off;
    this.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      if (!signal.aborted) this.onLost();
    }, { signal });
    addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      this.mouse.x = (e.clientX / innerWidth) * 2 - 1;
      this.mouse.y = (e.clientY / innerHeight) * 2 - 1;
    }, { signal });
  }

  plan(f: Facade): void {
    this.f = f;
    const { kit, fixed, lamps, chimneys } = front(f, this.o.low);
    this.wall.geometry.dispose();
    this.glass.geometry.dispose();
    this.wall.geometry = kit.geometry();
    this.glass.geometry = kit.glass!.geometry();
    (nightUniforms.uLamp.value as Vector4[]).forEach((v, i) => (i < LAMPS && lamps[i] ? v.set(...lamps[i], 1) : v.set(0, -99, 0, 0)));
    this.moon.take(this.gl, this.wall.geometry, fixed, f);
    this.crowd.plan(f);
    this.light.plan(f, lamps, chimneys);
    this.fresh = true;
  }

  private size(): [number, number] {
    const r = this.host.getBoundingClientRect();
    return [Math.max(1, r.width), Math.max(1, r.height)];
  }

  resize(): void {
    const [w, h] = this.size();
    const dpr = Math.min(devicePixelRatio || 1, this.o.low ? 1.5 : 2);
    // A big screen gets fewer pixels than it has. Nobody sees it, but the fan does.
    const most = this.o.low ? 1.3e6 : 3.4e6;
    const fit = Math.min(1, Math.sqrt(most / (w * h * dpr * dpr)));
    const k = dpr * fit * this.scale;
    this.gl.setPixelRatio(1);
    this.gl.setSize(Math.round(w * k), Math.round(h * k), false);
    this.lens.resize(Math.round(w * k), Math.round(h * k));
    this.wet(Math.round(w * k), Math.round(h * k));
    this.fresh = true;
  }

  private wet(w: number, h: number): void {
    if (!this.o.low) this.mirror.resize(w, h);
    this.ground.size.set(w, h);
  }

  go(shot: Shot): void {
    if (shot === this.shot && !this.fresh) return;
    this.from = { ...this.at };
    this.move = 0;
    const visit = typeof shot === 'number' || typeof this.shot === 'number';
    this.moveTime = this.still ? 0.01 : visit ? 1.5 : shot === 'show' ? 3.2 : 2;
    this.shot = shot;
  }

  /** Where the camera should be. */
  private goal(aspect: number): typeof this.at {
    const fr = framing(this.shot, this.f, aspect, this.still ? 0 : (this.last?.near ?? 0), this.last?.rise ?? 0);
    return { ...fr, eye: eyeFor(this.shot, this.f, fr) };
  }

  private aim(desk: Desk, dt: number, aspect: number): void {
    const to = this.goal(aspect);
    if (this.fresh && this.move >= 1) this.at = to;
    this.fresh = false;
    if (this.move < 1) {
      this.move = Math.min(1, this.move + dt / this.moveTime);
      const k = this.move < 0.5 ? 4 * this.move ** 3 : 1 - (-2 * this.move + 2) ** 3 / 2;
      const m = (a: number, b: number): number => a + (b - a) * k;
      // Zoom in even steps: twice as close takes as long everywhere.
      const h = Math.exp(m(Math.log(this.from.h), Math.log(to.h)));
      const q = Math.abs(to.h - this.from.h) > 0.5 ? (h - this.from.h) / (to.h - this.from.h) : k;
      this.at = { x: this.from.x + (to.x - this.from.x) * q, y: this.from.y + (to.y - this.from.y) * q, h, eye: this.from.eye + (to.eye - this.from.eye) * q };
    } else this.at = to;
    const calm = this.still || desk.calm;
    const m = this.mouse;
    m.sx += ((calm ? 0 : m.x) - m.sx) * Math.min(1, dt * 2.5);
    m.sy += ((calm ? 0 : m.y) - m.sy) * Math.min(1, dt * 2.5);
    const t = desk.time;
    const { x, y, h, eye } = this.at;
    const drift = calm ? 0 : h * 0.02;
    this.lookFrom(x + m.sx * h * 0.075 + Math.sin(t * 0.23) * drift * 2, eye - m.sy * h * 0.03 + Math.sin(t * 0.17 + 1) * drift, x, y, h, aspect);
  }

  /** The eye is at (ex, ey), and sees the rectangle (x, y, h) of the wall. */
  private lookFrom(ex: number, ey: number, x: number, y: number, h: number, aspect: number): void {
    const d = h / 2 / HALF;
    const c = this.camera;
    c.position.set(ex, Math.max(1, ey), d);
    c.updateMatrixWorld();
    const k = NEAR / d;
    const w = h * aspect;
    c.projectionMatrix.makePerspective((x - w / 2 - ex) * k, (x + w / 2 - ex) * k, (y + h / 2 - c.position.y) * k, (y - h / 2 - c.position.y) * k, NEAR, FAR);
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
  }

  frame(desk: Desk, dt: number): void {
    this.last = desk;
    const [w, h] = this.size();
    this.aim(desk, dt, w / h);
    this.signals.send(desk, this.f, this.g);
    this.rooms.update(desk, this.signals, dt);
    this.light.update(desk, this.f, this.canvas.height / 2 / HALF);
    this.draw();
    this.pace(dt);
  }

  private draw(): void {
    this.gl.info.reset();
    this.rooms.cast(this.gl);
    // From the third floor nobody sees the pavement.
    if (!this.o.low && this.at.y - this.at.h / 2 < 0) this.mirror.render(this.gl, this.scene, this.camera, [this.ground.mesh]);
    this.lens.render(this.gl, this.scene, this.camera, this.g['uTime']!.value as number);
  }

  /** Too slow? Fewer pixels, then a hint. */
  private pace(dt: number): void {
    if (dt <= 0 || dt > 0.4 || document.hidden) return;
    this.slow += (dt - this.slow) * 0.04;
    if (++this.frames < 90) return;
    if (this.slow > 0.03 && this.scale > 0.5) {
      this.scale = Math.max(0.5, this.scale * 0.82);
      this.frames = 0;
      this.slow = 1 / 60;
      this.resize();
    } else if (this.slow > 0.055 && !this.warned) {
      this.warned = true;
      this.onSlow();
    }
  }

  private toPage(x: number, y: number): [number, number] {
    const [w, h] = this.size();
    const a = this.at;
    return [((x - a.x) / (a.h * (w / h)) + 0.5) * w, (0.5 - (y - a.y) / a.h) * h];
  }

  hit(px: number, py: number): number {
    const [w, h] = this.size();
    const a = this.at;
    const x = (px / w - 0.5) * a.h * (w / h) + a.x;
    const y = (0.5 - py / h) * a.h + a.y;
    return this.f.at.findIndex(([u, v]) => Math.abs(x - u) < WIN_W / 2 + 0.15 && Math.abs(y - v) < WIN_H / 2 + 0.2);
  }

  spot(flat: number): Pane {
    const [x, y] = this.f.at[Math.max(0, Math.min(FLATS - 1, flat))]!;
    const [l, t] = this.toPage(x - WIN_W / 2, y + WIN_H / 2);
    const [r, b] = this.toPage(x + WIN_W / 2, y - WIN_H / 2);
    return { x: l, y: t, w: r - l, h: b - t };
  }

  picture(w: number, h: number): HTMLCanvasElement {
    const out = document.createElement('canvas');
    out.width = w;
    out.height = h;
    const desk = this.last;
    if (!desk) return out;
    const keep = { at: this.at, shot: this.shot, w: this.canvas.width, h: this.canvas.height };
    this.gl.setSize(w, h, false);
    this.lens.resize(w, h);
    this.wet(w, h);
    this.shot = 'show';
    this.at = this.goal(w / h);
    const { x, y, h: tall, eye } = this.at;
    this.lookFrom(x, eye, x, y, tall, w / h);
    this.draw();
    out.getContext('2d')!.drawImage(this.canvas, 0, 0);
    this.gl.setSize(keep.w, keep.h, false);
    this.lens.resize(keep.w, keep.h);
    this.wet(keep.w, keep.h);
    this.shot = keep.shot;
    this.at = keep.at;
    return out;
  }

  dispose(): void {
    this.off.abort();
    for (const x of [this.rooms, this.light, this.crowd, this.moon, this.mirror, this.signs as Texture]) x.dispose();
    for (const m of [this.wall, this.glass, this.ground.mesh, this.sky]) {
      m.geometry.dispose();
      (m.material as ShaderMaterial).dispose();
    }
    this.signals.texture.dispose();
    this.lens.dispose();
    this.gl.dispose();
    this.gl.forceContextLoss();
    this.canvas.remove();
  }
}
