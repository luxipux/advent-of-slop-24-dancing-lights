// A box of building blocks. A neighbour, a room or a whole front is put together from many small parts
// and leaves here as one mesh. Parts hang on joints, and the joints travel to the graphics card in a texture.
import {
  BoxGeometry, BufferAttribute, BufferGeometry, CapsuleGeometry, CatmullRomCurve3, Color, ConeGeometry, CylinderGeometry, DataTexture, Euler, ExtrudeGeometry, FloatType, LatheGeometry,
  Matrix4, NearestFilter, Object3D, PlaneGeometry, Quaternion, RGBAFormat, Shape, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3,
} from 'three';

/** What a part is made of. The shaders draw the grain, the stitches and the snow. */
export const PAINT = 0;
export const WOOD = 1;
export const KNIT = 2;
export const FUR = 3;
export const SUGAR = 4;
export const PAPER = 5;
/** Shines by itself. `rough` is how much. */
export const GLOW = 6;
export const METAL = 7;
export const STONE = 8;
export const WALL = 9;
export const FLOOR = 10;
export const LEAF = 11;
/** A piece of a picture. The colour holds the place in the picture instead. */
export const SIGN = 12;
/** Somebody else's window: place on the glass, and a number that says who lives there. */
export const PANE = 13;

export type V3 = [number, number, number];
export interface Put {
  at?: V3;
  turn?: V3;
  size?: V3 | number;
  rough?: number;
}
const ROUGH = [0.42, 0.55, 0.95, 1, 0.6, 0.7, 0.35, 0.25, 0.8, 0.85, 0.4, 0.6, 0.3, 0.1];
const vec = (t: V3): Vector3 => new Vector3(...t);

/** Collects geometry. Everything it holds becomes a single draw call. */
export class Kit {
  readonly nodes: Object3D[] = [];
  /** Eyes that blink, with the flat they live in. */
  readonly eyes: Joint[] = [];
  /** Bowls, globes and bubbles. Drawn last, and you can see through them. */
  glass: Kit | null = null;
  private readonly pos: number[] = [];
  private readonly nor: number[] = [];
  private readonly col: number[] = [];
  private readonly surf: number[] = [];
  private readonly bone: number[] = [];
  private readonly index: number[] = [];

  /** @param fine 1 for a good graphics card, less for a phone */
  constructor(readonly fine = 1) {}

  root(room: number): Joint {
    return new Joint(this, room, null);
  }

  /** Something without a joint of its own. The shader decides what the number means. */
  part(room: number, bone = 0): Joint {
    return new Joint(this, room, null, [0, 0, 0], bone);
  }

  push(g: BufferGeometry, color: number, kind: number, put: Put, bone: number, room: number): void {
    const s = typeof put.size === 'number' ? new Vector3(put.size, put.size, put.size) : vec(put.size ?? [1, 1, 1]);
    g.applyMatrix4(new Matrix4().compose(vec(put.at ?? [0, 0, 0]), new Quaternion().setFromEuler(new Euler(...(put.turn ?? [0, 0, 0]))), s));
    const from = this.pos.length / 3;
    const p = g.getAttribute('position');
    const n = g.getAttribute('normal');
    const c = new Color(color);
    const rough = put.rough ?? ROUGH[kind]!;
    for (let i = 0; i < p.count; i++) {
      this.pos.push(p.getX(i), p.getY(i), p.getZ(i));
      this.nor.push(n.getX(i), n.getY(i), n.getZ(i));
      this.col.push(c.r, c.g, c.b);
      this.surf.push(rough, kind, room);
      this.bone.push(bone);
    }
    const flip = s.x * s.y * s.z < 0;
    const count = g.index ? g.index.count : p.count;
    for (let i = 0; i < count; i += 3) {
      const [a, b, d] = [0, 1, 2].map((k) => from + (g.index ? g.index.getX(i + k) : i + k)) as V3;
      if (flip) this.index.push(a, d, b);
      else this.index.push(a, b, d);
    }
    g.dispose();
  }

  /** Gives the last four corners their own numbers instead of a colour. */
  mark(corners: V3[]): void {
    corners.forEach((c, i) => this.col.splice(this.col.length - 12 + i * 3, 3, ...c));
  }

  get vertices(): number {
    return this.bone.length;
  }

  geometry(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(this.nor), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(this.col), 3));
    g.setAttribute('aSurf', new BufferAttribute(new Float32Array(this.surf), 3));
    g.setAttribute('aBone', new BufferAttribute(new Float32Array(this.bone), 1));
    g.setIndex(this.index);
    return g;
  }

  get triangles(): number {
    return this.index.length / 3;
  }
}

/** Something that can turn, with parts screwed to it. */
export class Joint {
  readonly node = new Object3D();
  private readonly id: number;

  constructor(private readonly kit: Kit, readonly room: number, parent: Joint | null, at: V3 = [0, 0, 0], bone = -1) {
    this.id = bone >= 0 ? bone : kit.nodes.push(this.node) - 1;
    this.node.position.set(...at);
    parent?.node.add(this.node);
  }
  joint(...at: V3): Joint {
    return new Joint(this.kit, this.room, this, at);
  }
  get turn(): Euler {
    return this.node.rotation;
  }
  get at(): Vector3 {
    return this.node.position;
  }
  get size(): Vector3 {
    return this.node.scale;
  }

  add(g: BufferGeometry, color: number, kind = PAINT, put: Put = {}): this {
    this.kit.push(g, color, kind, put, this.id, this.room);
    return this;
  }
  /** The same, but see-through. */
  clear(g: BufferGeometry, color: number, put: Put = {}): this {
    this.kit.glass!.push(g, color, PAINT, put, this.id, this.room);
    return this;
  }
  /** Two eyes that look at the street. They blink by themselves. */
  eyes(gap: number, y: number, z: number, r: number, look: V3 = [0, 0, 1], white = 0xffffff): Joint {
    const e = this.joint(0, y, z);
    for (const s of [-1, 1]) {
      e.ball(r, white, PAINT, { at: [s * gap, 0, 0], rough: 0.2 });
      e.ball(r * 0.56, 0x0a0a10, PAINT, { at: [s * gap + look[0] * r * 0.55, look[1] * r * 0.55, look[2] * r * 0.62], rough: 0.1 });
      e.ball(r * 0.16, 0xffffff, GLOW, { at: [s * gap + r * 0.3, r * 0.34, r * 1.06], rough: 0.5 });
    }
    this.kit.eyes.push(e);
    return e;
  }
  private seg(r: number, least: number, most: number): number {
    return Math.max(least, Math.round(Math.min(most, least + r * 42) * this.kit.fine));
  }
  box(w: number, h: number, d: number, color: number, kind?: number, put?: Put): this {
    return this.add(softBox(w, h, d), color, kind, put);
  }
  ball(r: number, color: number, kind?: number, put: Put = {}): this {
    const big = typeof put.size === 'number' ? put.size : Math.max(...(put.size ?? [1]));
    const n = this.seg(r * big, 8, 30);
    return this.add(new SphereGeometry(r, n, Math.round(n * 0.7)), color, kind, put);
  }
  rod(r0: number, r1: number, h: number, color: number, kind?: number, put?: Put): this {
    return this.add(new CylinderGeometry(r1, r0, h, this.seg(Math.max(r0, r1), 8, 32), 1), color, kind, put);
  }
  cone(r: number, h: number, color: number, kind?: number, put?: Put): this {
    return this.add(new ConeGeometry(r, h, this.seg(r, 8, 28), 1), color, kind, put);
  }
  pill(r: number, h: number, color: number, kind?: number, put?: Put): this {
    return this.add(new CapsuleGeometry(r, h, 4, this.seg(r, 8, 22)), color, kind, put);
  }
  ring(r: number, tube: number, color: number, kind?: number, put?: Put, arc = Math.PI * 2): this {
    return this.add(new TorusGeometry(r, tube, this.seg(tube, 6, 12), this.seg(r * 1.5, 14, 44), arc), color, kind, put);
  }
  /** Turned on a lathe: pairs of radius and height. */
  turned(profile: [number, number][], color: number, kind?: number, put?: Put): this {
    return this.add(new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), this.seg(Math.max(...profile.map((p) => p[0])), 12, 36)), color, kind, put);
  }
  rope(points: V3[], r: number, color: number, kind?: number, put?: Put, closed = false): this {
    return this.add(new TubeGeometry(new CatmullRomCurve3(points.map(vec), closed), Math.round(points.length * 7 * this.kit.fine), r, 7, closed), color, kind, put);
  }
  /** A flat shape with some thickness, given by its outline. */
  slab(outline: [number, number][], depth: number, color: number, kind?: number, put?: Put, smooth = false): this {
    const s = new Shape();
    if (smooth) s.setFromPoints(new CatmullRomCurve3(outline.map(([x, y]) => new Vector3(x, y, 0)), true).getPoints(Math.round(outline.length * 7 * this.kit.fine)).map((p) => new Vector2(p.x, p.y)));
    else s.setFromPoints(outline.map(([x, y]) => new Vector2(x, y)));
    const b = Math.min(depth * 0.3, 0.02);
    const g = new ExtrudeGeometry(s, { depth: depth - b * 2, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 2, curveSegments: 6 });
    g.translate(0, 0, -depth / 2 + b);
    return this.add(g, color, kind, put);
  }
  sheet(w: number, h: number, color: number, kind?: number, put?: Put): this {
    return this.add(new PlaneGeometry(w, h), color, kind, put);
  }
  /** A sheet that carries a place, from (u0, v0) to (u1, v1), and one more number. */
  sign(w: number, h: number, [u0, v0, u1, v1]: [number, number, number, number], kind: number, extra: number, put?: Put): this {
    // Pictures are painted from the top, windows are built from the bottom.
    const [a, b] = kind === SIGN ? [v0, v1] : [v1, v0];
    this.sheet(w, h, 0, kind, put);
    this.kit.mark([[u0, a, extra], [u1, a, extra], [u0, b, extra], [u1, b, extra]]);
    return this;
  }
}

/** Two bones and a hand that goes where it is told. */
export class Arm {
  readonly up: Joint;
  readonly low: Joint;
  readonly hand: Joint;

  constructor(
    parent: Joint, at: V3, private readonly a: number, private readonly b: number, r: number, sleeve: number, kind: number, skin: number, fist = r * 1.45,
  ) {
    this.up = parent.joint(...at);
    this.up.pill(r, a, sleeve, kind, { at: [0, -a / 2, 0] });
    this.low = this.up.joint(0, -a, 0);
    this.low.pill(r * 0.88, b * 0.86, sleeve, kind, { at: [0, -b * 0.42, 0] });
    this.hand = this.low.joint(0, -b, 0);
    if (fist > 0) this.hand.ball(fist, skin, skin === sleeve ? kind : PAINT, { at: [0, -fist * 0.5, 0], size: [0.9, 1.05, 0.75] });
  }

  /** Both points are in the space of the parent. The elbow bends towards `pole`. */
  reach(x: number, y: number, z: number, pole: V3 = [0, -1, -0.3]): void {
    const { a, b } = this;
    const d = new Vector3(x, y, z).sub(this.up.at);
    const l = Math.min(a + b - 1e-3, Math.max(Math.abs(a - b) + 1e-3, d.length()));
    d.normalize();
    const p = vec(pole);
    p.addScaledVector(d, -p.dot(d)).normalize();
    const cos = (a * a + l * l - b * b) / (2 * a * l);
    const u = d.clone().multiplyScalar(cos).addScaledVector(p, Math.sqrt(Math.max(0, 1 - cos * cos)));
    const w = d.clone().multiplyScalar(l).addScaledVector(u, -a).normalize();
    const n = new Vector3().crossVectors(d, p).normalize();
    const by = u.clone().negate();
    const bz = new Vector3().crossVectors(n, by);
    this.up.node.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(n, by, bz));
    this.low.node.rotation.set(Math.atan2(-w.dot(bz), w.dot(u)), 0, 0);
  }
}

/** The joints of everybody, four texels each. */
export class Bones {
  readonly texture: DataTexture;
  private readonly data: Float32Array;
  readonly width = 256;

  constructor(private readonly nodes: readonly Object3D[]) {
    const rows = Math.ceil((nodes.length * 4) / this.width);
    this.data = new Float32Array(this.width * rows * 4);
    this.texture = new DataTexture(this.data, this.width, rows, RGBAFormat, FloatType);
    this.texture.minFilter = this.texture.magFilter = NearestFilter;
  }
  send(): void {
    for (const n of this.nodes) if (!n.parent) n.updateMatrixWorld(true);
    this.nodes.forEach((n, i) => n.matrixWorld.toArray(this.data, i * 16));
    this.texture.needsUpdate = true;
  }
}

/** A box whose edges catch the light. */
export function softBox(w: number, h: number, d: number, r = Math.min(w, h, d, 0.5) * 0.14): BufferGeometry {
  const g = new BoxGeometry(w, h, d, 3, 3, 3);
  const p = g.getAttribute('position') as BufferAttribute;
  const n = g.getAttribute('normal') as BufferAttribute;
  const half = [w / 2, h / 2, d / 2];
  const a = new Vector3();
  const core = new Vector3();
  for (let i = 0; i < p.count; i++) {
    a.fromBufferAttribute(p, i);
    // The inner rows of the grid move out to where the rounding starts.
    a.fromArray(a.toArray().map((x, k) => (Math.abs(x) > half[k]! - 1e-6 ? x : Math.sign(x) * (half[k]! - r))));
    core.fromArray(a.toArray().map((x, k) => Math.sign(x) * Math.min(Math.abs(x), half[k]! - r)));
    const out = a.clone().sub(core);
    const hit = out.toArray().filter((x) => Math.abs(x) > 1e-6).length;
    if (hit > 1) {
      out.normalize();
      n.setXYZ(i, out.x, out.y, out.z);
      out.multiplyScalar(r).add(core);
    } else out.add(core);
    p.setXYZ(i, out.x, out.y, out.z);
  }
  return g;
}
