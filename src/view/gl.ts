// What all the shaders share: the state of the building in one small texture, noise, and what things are made of.
import { DataTexture, FloatType, NearestFilter, RGBAFormat, ShaderMaterial, Vector2, Vector3, Vector4, type IUniform, type ShaderMaterialParameters, type Texture } from 'three';
import { BASE, BULBS, type Desk } from '../desk.ts';
import { GAP_X, WIN_H, type Facade } from '../facade.ts';
import { FLATS } from '../rules.ts';

const ROWS = 8;
export const COLS = 8;

/** Shared by reference: change the value once and every material sees it. */
export const makeGlobals = (): Record<string, IUniform> => ({
  uTime: { value: 0 },
  uPower: { value: 1 },
  uClap: { value: 0 },
  uSwing: { value: 0 },
  uBars: { value: 0 },
  uCrowd: { value: 0 },
  uZest: { value: 1 },
  tSig: { value: null },
  /** Columns, rows, and the middle of the first window. */
  uGrid: { value: new Vector4(8, 3, 0, 0) },
  /** Half the wall, and the eaves. */
  uWall: { value: new Vector2(12.75, 15.7) },
  /** The light that leaves the building, one sum for each column of windows. */
  uCols: { value: Array.from({ length: COLS }, () => new Vector3()) },
  /** What the beams make together. */
  uSky: { value: new Vector3() },
  uStar: { value: new Vector4(0, 22, 6, 0) },
});
export type Globals = ReturnType<typeof makeGlobals>;

/** Everything the desk says, as texels. */
export class Signals {
  private readonly data = new Float32Array(BULBS * ROWS * 4);
  readonly texture = new DataTexture(this.data, BULBS, ROWS, RGBAFormat, FloatType);
  /** Where the lamp of each room hangs right now. */
  readonly lamps = Array.from({ length: FLATS }, () => new Vector3());

  constructor() {
    this.texture.minFilter = this.texture.magFilter = NearestFilter;
  }

  send(desk: Desk, f: Facade, g: Globals): void {
    const d = this.data;
    const put = (row: number, i: number, x: number, y: number, z: number, w: number): void => {
      const o = (row * BULBS + i) * 4;
      d[o] = x;
      d[o + 1] = y;
      d[o + 2] = z;
      d[o + 3] = w;
    };
    for (let i = 0; i < BULBS; i++) put(0, i, desk.bulbs[i]!, 0, 0, 0);
    const cols = g['uCols']!.value as Vector3[];
    const sky = g['uSky']!.value as Vector3;
    cols.forEach((c) => c.set(0, 0, 0));
    sky.set(0, 0, 0);
    for (let i = 0; i < FLATS; i++) {
      const [r, gr, b] = BASE[i]!;
      const lamp = desk.lamp[i]!;
      const open = desk.open[i]!;
      const glow = desk.glow[i]!;
      const flash = desk.flash[i]!;
      const o = i * 3;
      const [tr, tg, tb] = [desk.tint[o]!, desk.tint[o + 1]!, desk.tint[o + 2]!];
      const p = this.lamps[i]!;
      // Closed curtains are lit from behind, so that you see who is there.
      if (open < 0.12) p.set(0.5 * Math.sin(i * 1.7), 1.7, -2.75);
      else {
        const a = Math.sin(desk.bars * Math.PI + i * 1.3) * (0.1 + 0.42 * desk.swing) * (desk.calm ? 0.4 : 1) + (i % 2 ? 0.2 : -0.2);
        p.set(Math.sin(a) * 0.62, 2.78 - Math.cos(a) * 0.62, -0.66);
      }
      put(1, i, tr * lamp, tg * lamp, tb * lamp, open);
      put(2, i, p.x, p.y, p.z, glow);
      put(3, i, f.at[i]![0], f.at[i]![1] - WIN_H / 2, desk.hit[i]!, flash);
      put(4, i, r, gr, b, desk.beam[i]!);
      put(5, i, desk.aim[o]!, desk.aim[o + 1]!, desk.aim[o + 2]!, desk.over === i ? 1 : 0);
      put(6, i, tr, tg, tb, 0);
      const k = 0.35;
      const w = lamp * open * 1.05 + glow * 0.4 + flash * 0.35;
      const out = [(tr * (1 - k) + k * (tr + 0.55) * 0.6) * w, (tg * (1 - k) + k * (tg + 0.42) * 0.6) * w, (tb * (1 - k) + k * (tb + 0.26) * 0.6) * w] as const;
      put(7, i, ...out, w);
      cols[i % f.cols]!.add(new Vector3(...out).multiplyScalar(1 / (1 + 0.55 * Math.floor(i / f.cols))));
      sky.add(new Vector3(tr, tg, tb).multiplyScalar(desk.beam[i]! / FLATS));
    }
    this.texture.needsUpdate = true;
    g['tSig']!.value = this.texture;
    g['uPower']!.value = desk.power;
    g['uClap']!.value = desk.clap;
    g['uSwing']!.value = desk.swing;
    g['uBars']!.value = desk.bars;
    g['uCrowd']!.value = desk.crowd;
    g['uZest']!.value = desk.calm ? 0.35 : 1;
    (g['uGrid']!.value as Vector4).set(f.cols, f.rows, f.at[0]![0], f.at[0]![1]);
    (g['uWall']!.value as Vector2).set(f.half, f.eaves);
    (g['uStar']!.value as Vector4).set(...desk.starAt, desk.star);
  }
}

export const NOISE = /* glsl */ `
float hash12(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float hash13(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash12(i), hash12(i+vec2(1,0)), f.x), mix(hash12(i+vec2(0,1)), hash12(i+vec2(1,1)), f.x), f.y); }
float vnoise3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(mix(hash13(i), hash13(i+vec3(1,0,0)), f.x), mix(hash13(i+vec3(0,1,0)), hash13(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(hash13(i+vec3(0,0,1)), hash13(i+vec3(1,0,1)), f.x), mix(hash13(i+vec3(0,1,1)), hash13(i+vec3(1,1,1)), f.x), f.y), f.z); }
float fbm2(vec2 p){ float s = 0., a = .5; for(int i=0;i<4;i++){ s += a*vnoise(p); p = p*2.03 + 17.1; a *= .5; } return s; }
`;

/** Uniforms everybody has, and how to read the signals. */
export const HEAD = /* glsl */ `
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow;
uniform float uTime, uPower, uClap, uSwing, uBars, uCrowd, uZest; uniform sampler2D tSig; uniform vec4 uGrid, uStar; uniform vec2 uWall; uniform vec3 uCols[${COLS}], uSky;
#define PI 3.14159265
#define GAP vec2(${GAP_X.toFixed(1)}, 3.9)
vec4 sig(int row, int i){ return texelFetch(tSig, ivec2(i, row), 0); }
// Some drivers answer a power of a negative number with a very bright pixel.
float pw(float x, float k){ return pow(max(x, 0.), k); }
float sq(float x){ return x * x; }
`;

/** Moves the vertex with its joint. */
export const BONE = /* glsl */ `
uniform sampler2D tBone; attribute float aBone;
mat4 bone(){ int i = int(aBone + .5) * 4; ivec2 o = ivec2(i % 256, i / 256); return mat4(texelFetch(tBone, o, 0), texelFetch(tBone, o + ivec2(1,0), 0), texelFetch(tBone, o + ivec2(2,0), 0), texelFetch(tBone, o + ivec2(3,0), 0)); }
`;

/** Grain, stitches and sparkles. `o` and `on` do not move with the joints, so the pattern stays on the thing. */
export const STUFF = /* glsl */ `
struct Stuff { vec3 col; float rough, metal, fuzz, height, glow; };
vec2 side(vec3 o, vec3 n){ vec3 a = abs(n); return a.z >= a.x && a.z >= a.y ? o.xy : a.x > a.y ? o.zy : o.xz; }
float seen(vec2 p){ vec2 w = fwidth(p); return smoothstep(.75, .2, max(w.x, w.y)); }
Stuff stuff(int kind, vec3 o, vec3 on, vec3 col, float rough){
  Stuff s = Stuff(col, rough, 0., 0., 0., 0.); vec2 p = side(o, on);
  if (kind == 1) { float g = vnoise(vec2(p.x * 46., p.y * 5.) + floor(o.z * 9.) * 3.1); float r = fbm2(vec2(p.x * 7., p.y * 1.3) + 4.); s.col *= .62 + .32 * g + .38 * r; s.height = g * .0012 * seen(p * 46.); }
  else if (kind == 2) { vec2 q = p * vec2(26., 30.); q.y += abs(fract(q.x) - .5) * 1.1; float k = seen(q); float w = sin(fract(q.y) * PI) * (.55 + .45 * sin(fract(q.x) * PI)); s.col *= mix(.82, .55 + .6 * w, k); s.height = w * .008 * k; s.fuzz = .7; }
  else if (kind == 3) { float g = vnoise(p * vec2(120., 34.)) * .6 + vnoise(p * vec2(60., 17.) + 9.) * .4; s.col *= .72 + .5 * g; s.height = g * .006 * seen(p * 60.); s.fuzz = 1.; }
  else if (kind == 4) { float g = vnoise3(o * 34.); s.col *= .9 + .16 * g; s.height = g * .004 * seen(p * 34.); s.fuzz = .45; s.glow = step(.985, hash13(floor(o * 90.))) * .5 * seen(p * 90.); }
  else if (kind == 5) { s.col *= .9 + .16 * vnoise(p * 70.) - .06 * vnoise(p * 9.); s.fuzz = .3; }
  else if (kind == 7) { s.metal = 1.; s.col *= .94 + .08 * vnoise(p * vec2(8., 90.)); }
  else if (kind == 8) { float g = fbm2(p * 6. + o.z); s.col *= .68 + .6 * g; s.height = (g + vnoise(p * 40.) * .25) * .01; }
  else if (kind == 11) { s.col *= .72 + .5 * vnoise3(o * 13.); s.fuzz = .6; }
  else if (kind == 0) s.col *= .96 + .07 * vnoise3(o * 11.);
  return s; }
vec3 bumped(vec3 n, vec3 w, float h){ vec3 sx = dFdx(w), sy = dFdy(w); vec3 r1 = cross(sy, n), r2 = cross(n, sx); float det = dot(sx, r1); vec2 dh = clamp(vec2(dFdx(h), dFdy(h)), -.02, .02);
  return normalize(abs(det) * n - sign(det) * (dh.x * r1 + dh.y * r2)); }
float gloss(vec3 n, vec3 l, vec3 v, float rough){ vec3 h = normalize(l + v); float a = max(.02, rough * rough), a2 = a * a; float nh = max(dot(n, h), 0.), nl = max(dot(n, l), 0.), nv = max(dot(n, v), .05); float d = nh * nh * (a2 - 1.) + 1.;
  float k = (rough + 1.) * (rough + 1.) / 8.; return a2 / (PI * d * d) * nl / (4. * (nl * (1. - k) + k) * (nv * (1. - k) + k)); }
`;

/** The shadows of the neighbours: one cell of an atlas per flat, seen from the lamp of that flat. */
export const CAST = /* glsl */ `
#define CELLS vec2(6., 4.)
// Where a point of a room is on the picture its lamp takes. xy in the cell from -1 to 1, z is depth, w is distance.
vec4 seenBy(vec3 p, vec3 lamp){ float s = lamp.z < -2. ? 1. : -1.; float tilt = s > 0. ? .12 : .62; vec3 q = p - lamp; q.xz *= s;
  float c = cos(tilt), z = sin(tilt); vec3 e = vec3(q.x, q.y * c + q.z * z, q.z * c - q.y * z);
  return vec4(e.x / (s > 0. ? .62 : 1.25), e.y / (s > 0. ? .72 : 1.35), (e.z * (5.5 + .1) - 2. * 5.5 * .1) / (5.5 - .1), e.z); }
vec2 cell(int room){ return vec2(float(room % 6), float(room / 6)); }
`;

const plain = { transparent: false, depthWrite: true };
/** A material that knows about the building. */
export function material(g: Globals, vertexShader: string, fragmentShader: string, o: ShaderMaterialParameters = {}): ShaderMaterial {
  const { uniforms, ...rest } = o;
  return new ShaderMaterial({ ...plain, ...rest, vertexShader: `${HEAD}${vertexShader}`, fragmentShader: `${HEAD}${fragmentShader}`, uniforms: { ...g, ...uniforms } });
}
export const uni = <T>(value: T): IUniform<T> => ({ value });
export type Tex = Texture | null;
