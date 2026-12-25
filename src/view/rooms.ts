// 24 rooms and the people in them, in one mesh. Every room has its own lamp, and every lamp its own shadows.
import {
  AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, DepthTexture, DoubleSide, Group, LessEqualCompare, LinearFilter, Mesh, OrthographicCamera, Scene, UnsignedIntType, WebGLRenderTarget,
  type ShaderMaterial, type WebGLRenderer,
} from 'three';
import type { Desk } from '../desk.ts';
import { FLATS } from '../rules.ts';
import { TENANTS } from '../tenants.ts';
import { CREW, type Cue } from './crew.ts';
import { BONE, CAST, NOISE, STUFF, material, uni, type Globals, type Signals } from './gl.ts';
import { Bones, FLOOR, GLOW, Kit, METAL, PAINT, WALL, WOOD, type Joint } from './kit.ts';

const DEPTH = 3;
const SIDE = 1.4;
const LOW = -0.55;
const HIGH = 2.78;

const LIT = /* glsl */ `
uniform sampler2DShadow tCast;
float shadowed(vec3 p, vec3 lamp, int room, float soft){
  vec4 q = seenBy(p, lamp); if (q.w < .11) return 1.; vec2 c = q.xy / q.w; if (max(abs(c.x), abs(c.y)) > .985) return 1.;
  float z = q.z / q.w * .5 + .5 - .0012; float a = hash12(gl_FragCoord.xy) * 6.283; float sum = 0.;
  for (int i = 0; i < TAPS; i++) { float r = sqrt((float(i) + .5) / float(TAPS)) * soft; float t = a + float(i) * 2.4; vec2 k = clamp(c + vec2(cos(t), sin(t)) * r, -.985, .985); sum += texture(tCast, vec3((cell(room) + k * .5 + .5) / CELLS, z)); }
  return sum / float(TAPS); }
`;

/** Paper for the wall. Nobody in this building has the same. */
const PAPER = /* glsl */ `
vec3 paper(int room, vec2 p, vec3 base){
  float l = dot(base, vec3(.3,.5,.2)); vec3 a = mix(vec3(l), base, .55) * .42 + .05; vec3 b = mix(vec3(l), base, .75) * .8 + .07; float k = 0.; int s = room % 8; vec2 q = p;
  if (s == 0) k = smoothstep(.45, .5, abs(fract(q.x * 2.6) - .5) * 1.0 + .0) + .5 * smoothstep(.47, .5, abs(fract(q.x * 2.6 + .12) - .5));
  else if (s == 1) { q = q * 3.2; q.x += .5 * mod(floor(q.y), 2.); vec2 f = fract(q) - .5; k = smoothstep(.2, .16, length(f)); }
  else if (s == 2) { q *= 2.3; vec2 f = abs(fract(q) - .5); k = smoothstep(.04, .0, abs(f.x + f.y - .42)) + smoothstep(.12, .08, f.x + f.y); }
  else if (s == 3) { vec2 f = fract(q * 2.2); k = .5 * step(.55, f.x) + .5 * step(.55, f.y); }
  else if (s == 4) { q = q * 2.6; q.x += .5 * mod(floor(q.y), 2.); vec2 f = fract(q) - .5; float t = atan(f.y, f.x); k = smoothstep(.02, -.02, length(f) - .2 - .11 * cos(t * 5. + 1.57)); }
  else if (s == 5) k = smoothstep(.1, .0, abs(fract(q.y * 2.4 + .16 * sin(q.x * 9.)) - .5) - .1);
  else if (s == 6) { q *= 3.; vec2 f = abs(fract(q) - .5); k = smoothstep(.06, .03, min(f.x, f.y)) * step(max(f.x, f.y), .24); }
  else { q *= 1.7; float r = length(fract(q) - .5); k = smoothstep(.06, .02, abs(r - .4)) + smoothstep(.06, .02, abs(r - .22)); }
  vec3 c = mix(a, b, clamp(k, 0., 1.));
  if (p.y < .28) c = vec3(.34, .26, .19) * (.75 + .25 * smoothstep(.02, .04, abs(fract(p.x * 2.4) - .5))); if (abs(p.y - .3) < .035) c = vec3(.5, .4, .3); return c; }
`;

const VARY = 'varying vec3 vO, vN0, vN, vL, vW, vCol; varying float vRough, vHit; flat varying int vKind, vRoom; flat varying vec3 vLamp, vLp, vBase; flat varying float vOpen;';
const VERT = /* glsl */ `
attribute vec3 color, aSurf; ${BONE} ${VARY}
void main(){ int room = int(aSurf.z + .5); vec4 a = sig(1, room), b = sig(2, room), c = sig(3, room); vRoom = room; vKind = int(aSurf.y + .5); vRough = aSurf.x; vLamp = a.rgb; vOpen = a.a; vLp = b.xyz; vHit = c.z; vBase = sig(4, room).rgb; vCol = color; vO = position; vN0 = normal;
  mat4 m = bone(); vL = (m * vec4(position, 1.)).xyz; vN = mat3(m) * normal; vW = vL + vec3(c.xy, 0.);
  gl_Position = a.a < .012 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(vW, 1.); }
`;

const FRAG = /* glsl */ `
${VARY} ${NOISE} ${STUFF} ${CAST} ${LIT} ${PAPER}
void main(){
  vec3 n = normalize(vN); vec3 v = normalize(cameraPosition - vW); vec3 o = vO, col = vCol; int kind = vKind; float rough = vRough;
  bool shell = kind == 9 || kind == 10; float ao = 1.;
  if (kind == 9) { vec2 p = abs(vN0.z) > .5 ? vL.xy : vec2(vL.z * abs(vN0.x) + 7., vL.y); if (abs(vN0.y) < .5) col = paper(vRoom, p, vBase); else col = vec3(.42, .39, .36); kind = 5; }
  if (kind == 10) { vec2 q = vL.xz * vec2(5., 1.6); q.y += floor(q.x) * .37; col = vec3(.30, .17, .085) * (.7 + .5 * hash12(floor(q))); vec2 f = abs(fract(q) - .5); col *= 1. - .5 * smoothstep(.45, .5, max(f.x, f.y)); kind = 1; }
  if (shell) { vec3 e = vec3(${SIDE} - abs(vL.x), vL.y - ${LOW}, vL.z + ${DEPTH}.); float t = ${HIGH} - vL.y; e = max(e, 0.); ao = (1. - .55 * exp(-e.x * 2.6) * step(abs(vN0.x), .5)) * (1. - .5 * exp(-e.z * 2.4) * step(abs(vN0.z), .5)) * (1. - .45 * exp(-t * 2.8) * step(abs(vN0.y), .5)) * (1. - .4 * exp(-e.y * 2.)); }
  Stuff s = stuff(kind, shell ? vL : o, vN0, col, rough);
  if (s.height > 0.) n = bumped(n, vW, s.height);
  if (dot(n, v) < 0.) n = normalize(n - 1.02 * dot(n, v) * v);
  float lum = dot(vLamp, vec3(.3, .55, .15)); float mx = max(vLamp.r, max(vLamp.g, vLamp.b));
  if (kind == 6) { float on = .12 + .9 * mx; gl_FragColor = vec4(vCol * vRough * (1.1 + 2.6 * vHit) * on * 1.6 + vCol * .02, 1.); return; }
  vec3 L = vLp - vL; float d2 = dot(L, L); L *= inversesqrt(d2);
  float sh = shadowed(vL + n * .025, vLp, vRoom, shell ? .055 : .018);
  vec3 key = (vec3(1., .78, .53) * (mx * .55 + lum * .3) + vLamp * .5);
  float wrap = .12 + .3 * s.fuzz; float nl = max(0., (dot(n, L) + wrap) / (1. + wrap));
  float fall = 3.1 / (.62 + d2); if (shell) fall = 2.3 / (.9 + d2 * .62);
  vec3 lit = key * nl * fall * sh;
  // The wall behind them shines back, and that is what draws their outline.
  float nv = max(dot(n, v), 0.); float back = clamp(-n.z * .6 + .5 + abs(n.x) * .25, 0., 1.);
  vec3 bounce = vLamp * (.26 + .30 * back + .10 * n.y) + vec3(.012, .016, .030);
  vec3 c = s.col * (lit + bounce * ao) * (1. - s.metal * .75);
  float f = .04 + .96 * pw(1. - nv, 5.); vec3 f0 = mix(vec3(.045), s.col, s.metal);
  c += (f0 + f * .3) * gloss(n, L, v, s.rough) * key * fall * sh * (shell ? .3 : 1.6);
  vec3 r = reflect(-v, n); float up = smoothstep(-.5, .9, r.y); vec3 env = vLamp * (.10 + 1.0 * up * up) + key * .5 * smoothstep(.55, .95, dot(r, normalize(vec3(-.5, .75, .45)))) + vec3(.05, .07, .14) * smoothstep(.5, 1., r.z);
  c += mix(vec3(f * .5), s.col, s.metal) * env * mix(1., .35, s.rough) * (shell ? .15 : 1.);
  if (!shell) c += pw(1. - nv, 2.6) * vLamp * (.55 + .8 * s.fuzz) * (.35 + .65 * clamp(n.y * .5 + .6, 0., 1.)) * mix(vec3(1.), s.col * 2., .5);
  if (kind == 11) c += s.col * vLamp * pow(max(0., dot(-L, v)), 2.) * .6;
  c += s.glow * key;
  gl_FragColor = vec4(c, 1.); }
`;

const GLASS = /* glsl */ `
${VARY}
void main(){ vec3 n = normalize(vN), v = normalize(cameraPosition - vW); float nv = abs(dot(n, v)); vec3 L = normalize(vLp - vL); float f = pw(1. - nv, 2.4);
  vec3 r = reflect(-v, faceforward(n, -v, n)); float spot = pow(max(0., dot(r, L)), 90.) * 5. + smoothstep(.93, .96, dot(r, normalize(vec3(-.55, .5, .67)))) * .5; float mx = max(vLamp.r, max(vLamp.g, vLamp.b));
  vec3 c = vCol * vLamp * (.05 + f * .85) + (vLamp * .4 + mx * .6) * spot; gl_FragColor = vec4(c, 1.); }
`;

const SHADE = /* glsl */ `
attribute vec3 aSurf; ${BONE} ${CAST} varying vec3 vC;
void main(){ int room = int(aSurf.z + .5); vec4 a = sig(1, room), b = sig(2, room); vec3 p = (bone() * vec4(position, 1.)).xyz; vec4 q = seenBy(p, b.xyz); vC = q.xyw;
  if (a.a < .012 && b.w < .01) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec2 k = cell(room); gl_Position = vec4((q.x * .5 + (.5 + k.x) * q.w) / 6. * 2. - q.w, (q.y * .5 + (.5 + k.y) * q.w) / 4. * 2. - q.w, q.z, q.w); }
`;

const DRAPE = /* glsl */ `
attribute vec3 aAt; varying vec3 vL, vN, vW, vLamp, vBase; varying vec2 vUv2; varying float vFold; flat varying int vRoom; flat varying vec3 vLp; flat varying float vOpen, vGlow, vFlash;
void main(){ int room = int(aAt.x + .5); float side = aAt.y; vec4 a = sig(1, room), b = sig(2, room), c = sig(3, room); vRoom = room; vLamp = a.rgb; vOpen = a.a; vLp = b.xyz; vGlow = b.w; vFlash = c.w; vBase = sig(4, room).rgb;
  float u = position.x, y = position.y; float o = smoothstep(0., 1., a.a); float tie = o * (.85 * smoothstep(.30, 1., y) + .4 * smoothstep(.30, 0., y));
  float w = mix(1.13, .19 * (1. + tie), o); float ph = u * 6.283 * 5.5 + float(room) * 1.7 + side; float amp = mix(.022, .05, o); float air = sin(uTime * .8 + float(room) + y * 2.) * .012 * (1. - y) + c.w * .03 * sin(uTime * 21. + y * 9.) * (1. - y);
  float z = -.44 + sin(ph) * amp + air; vFold = sin(ph); vUv2 = vec2(u * 1.1, y * 2.55); float slope = cos(ph) * amp * 6.283 * 5.5 / w;
  vN = normalize(vec3(-slope * -side, 0., 1.)); vL = vec3(side * (1.1 - w * (1. - u)), y * 2.7 - .06, z); vW = vL + vec3(c.xy, 0.);
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }
`;
const DRAPE_F = /* glsl */ `
varying vec3 vL, vN, vW, vLamp, vBase; varying vec2 vUv2; varying float vFold; flat varying int vRoom; flat varying vec3 vLp; flat varying float vOpen, vGlow, vFlash; ${NOISE} ${CAST} ${LIT}
void main(){ vec3 n = normalize(vN); float l = dot(vBase, vec3(.3,.5,.2)); vec3 cloth = mix(vec3(l), vBase, .8) * .55 + .06; if (vRoom % 3 == 1) cloth *= .72 + .5 * step(.5, fract(vUv2.x * 4.)); if (vRoom % 3 == 2) { vec2 f = fract(vUv2 * 5.) - .5; cloth = mix(cloth, cloth * 1.7 + .08, smoothstep(.2, .15, length(f))); }
  cloth *= .93 + .1 * vnoise(vUv2 * vec2(150., 30.)); float dense = .62 + .38 * vFold;
  // Outside there is only the moon.
  vec3 c = cloth * vec3(.055, .075, .15) * (.6 + .8 * max(0., dot(n, normalize(vec3(-.5, .4, .75))))) * dense;
  vec3 L = vLp - vL; float d2 = dot(L, L); L *= inversesqrt(d2);
  float shade = shadowed(vL, vLp, vRoom, vOpen < .12 ? .03 : .02); float hot = exp(-d2 * .22);
  // Somebody is awake in there: light comes through, except where they stand.
  float glow = vGlow * (1. - smoothstep(.1, .35, vOpen)); c += (cloth * 1.6 + vBase * .3) * mix(vec3(1., .8, .55), vBase, .55) * glow * (.16 + 1.5 * hot * shade) * (.65 + .5 * dense) * 1.5;
  c += cloth * vBase * vFlash * .9 * (1. - vOpen);
  float mx = max(vLamp.r, max(vLamp.g, vLamp.b)); vec3 key = vec3(1., .8, .55) * mx * .7 + vLamp * .6; c += cloth * key * (.22 + max(0., dot(n, L)) * 1.1 * shade + .3 * max(0., -dot(n, L))) * 1.8 / (.7 + d2) * smoothstep(.1, .3, vOpen) * dense;
  gl_FragColor = vec4(c, 1.); }
`;

export class Rooms {
  readonly group = new Group();
  readonly triangles: number;
  private readonly bones: Bones;
  private readonly moves: ((c: Cue) => void)[];
  private readonly eyes: { node: Joint; phase: number }[];
  private readonly pendants: Joint[] = [];
  private readonly atlas: WebGLRenderTarget;
  private readonly shade: ShaderMaterial;
  private readonly casters = new Scene();
  private readonly nobody = new OrthographicCamera();
  private readonly mats: ShaderMaterial[];

  constructor(private readonly g: Globals, low: boolean) {
    const kit = new Kit(low ? 0.6 : 1);
    kit.glass = new Kit(low ? 0.6 : 1);
    this.moves = CREW.map((build, i) => build(kit.root(i)));
    const cast = kit.triangles * 3;
    for (let i = 0; i < FLATS; i++) this.shell(kit, i);
    this.eyes = kit.eyes.map((node, i) => ({ node, phase: i * 1.37 }));
    this.bones = new Bones(kit.nodes);
    this.triangles = kit.triangles;

    const taps = { TAPS: low ? 4 : 9 };
    const own = { tBone: uni(this.bones.texture), tCast: uni<unknown>(null) };
    const solid = kit.geometry();
    const main = material(g, VERT, FRAG, { uniforms: own, defines: taps });
    const clear = material(g, VERT, GLASS, { uniforms: own, transparent: true, depthWrite: false, blending: AdditiveBlending });
    const drape = material(g, DRAPE, DRAPE_F, { uniforms: own, defines: taps, side: DoubleSide });
    this.shade = material(g, SHADE, 'varying vec3 vC; void main(){ if (max(abs(vC.x), abs(vC.y)) > vC.z) discard; gl_FragColor = vec4(1.); }', { uniforms: { tBone: own.tBone }, side: BackSide });
    this.mats = [main, clear, drape, this.shade];
    const people = new BufferGeometry();
    for (const k of ['position', 'aSurf', 'aBone']) people.setAttribute(k, solid.getAttribute(k));
    people.setIndex(solid.getIndex());
    people.setDrawRange(0, cast);
    this.casters.add(new Mesh(people, this.shade));
    this.group.add(new Mesh(solid, main), new Mesh(drapes(low ? 22 : 40), drape), new Mesh(kit.glass.geometry(), clear));
    this.group.children[2]!.renderOrder = 3;
    for (const m of [...this.group.children, ...this.casters.children]) m.frustumCulled = false;

    const size = low ? 256 : 512;
    this.atlas = new WebGLRenderTarget(size * 6, size * 4, { depthBuffer: true, minFilter: LinearFilter, magFilter: LinearFilter });
    const d = new DepthTexture(size * 6, size * 4, UnsignedIntType);
    d.compareFunction = LessEqualCompare;
    d.minFilter = d.magFilter = LinearFilter;
    this.atlas.depthTexture = d;
    own.tCast.value = d;
  }

  /** Walls, a floor, the inside of the window, and a lamp on a cord. */
  private shell(kit: Kit, i: number): void {
    const r = kit.root(i);
    const h = HIGH - LOW;
    const mid = (HIGH + LOW) / 2;
    r.sheet(SIDE * 2, h, 0xffffff, WALL, { at: [0, mid, -DEPTH] });
    for (const s of [-1, 1]) {
      r.sheet(DEPTH, h, 0xffffff, WALL, { at: [s * SIDE, mid, -DEPTH / 2], turn: [0, -s * (Math.PI / 2), 0] });
      r.sheet(0.4, 2.62, 0xe9e4da, PAINT, { at: [s * 1.0, 1.275, -0.17], turn: [0, -s * (Math.PI / 2), 0], rough: 0.6 });
    }
    r.sheet(SIDE * 2, DEPTH, 0xffffff, WALL, { at: [0, HIGH, -DEPTH / 2], turn: [Math.PI / 2, 0, 0] });
    r.sheet(SIDE * 2, DEPTH, 0xffffff, FLOOR, { at: [0, LOW, -DEPTH / 2], turn: [-Math.PI / 2, 0, 0] });
    r.box(2.06, 0.07, 0.5, 0xe9e4da, PAINT, { at: [0, -0.02, -0.24] }).sheet(2, 0.4, 0xe9e4da, PAINT, { at: [0, 2.55, -0.17], turn: [Math.PI / 2, 0, 0] });
    // Pictures of the family.
    const a = (i * 0.618) % 1;
    for (const [x, y, w, t] of [[-0.95, 1.75 + a * 0.2, 0.34, 0.44], [0.98, 1.55 + a * 0.3, 0.42, 0.34]] as const) {
      r.box(w, t, 0.04, i % 2 ? 0x8a5a30 : 0xc79a3c, i % 2 ? WOOD : METAL, { at: [x, y, -DEPTH + 0.03] }).box(w - 0.1, t - 0.1, 0.02, TENANTS[(i * 5 + 7) % FLATS]!.lamp, PAINT, { at: [x, y, -DEPTH + 0.055] });
      const who = [0xf0c8a0, 0xb9784c, 0xe8e2d6, 0xf0a860][(i + (x > 0 ? 2 : 0)) % 4]!;
      r.ball(0.05, who, PAINT, { at: [x, y + t * 0.09, -DEPTH + 0.07], size: [1, 1.2, 0.3] }).ball(0.09, [0x2b2f55, 0x7a2430, 0x2f5a44][(i * 2 + (x > 0 ? 1 : 0)) % 3]!, PAINT, { at: [x, y - t * 0.27, -DEPTH + 0.064], size: [1, 0.95, 0.12] });
    }
    const p = r.joint(0, 2.78, -0.66);
    p.rod(0.006, 0.006, 0.42, 0x15151c, PAINT, { at: [0, -0.21, 0] }).turned([[0.03, 0.1], [0.05, 0.06], [0.16, -0.03], [0.175, -0.05], [0.15, -0.04], [0.04, 0.03]], TENANTS[i]!.lamp, PAINT, { at: [0, -0.48, 0], rough: 0.25 }).ball(0.062, 0xffe6b8, GLOW, { at: [0, -0.52, 0], rough: 1.25 });
    this.pendants.push(p);
  }

  update(desk: Desk, s: Signals, dt: number): void {
    this.g['uTime']!.value += dt;
    const t = this.g['uTime']!.value as number;
    const zest = desk.calm ? 0.35 : 1;
    this.moves.forEach((move, i) => {
      if (desk.open[i]! < 0.012 && desk.glow[i]! < 0.01) return;
      move({ t: t + i * 0.7, beats: desk.bars * 3, hit: desk.hit[i]!, side: desk.count[i]! % 2 ? 1 : -1, note: desk.note[i]!, sway: Math.sin(desk.bars * Math.PI + (i % 3) * 0.5) * desk.swing * (0.3 + 0.7 * zest), zest });
      const l = s.lamps[i]!;
      this.pendants[i]!.turn.z = Math.atan2(l.x, 2.78 - l.y);
    });
    for (const e of this.eyes) {
      const k = (t + e.phase) % 3.7;
      e.node.size.y = k < 0.13 ? 0.12 : 1;
    }
    this.bones.send();
  }

  /** Shadows first. They are a picture of their own. */
  cast(gl: WebGLRenderer): void {
    gl.setRenderTarget(this.atlas);
    gl.clear();
    gl.render(this.casters, this.nobody);
  }

  dispose(): void {
    this.atlas.dispose();
    this.atlas.depthTexture?.dispose();
    this.bones.texture.dispose();
    for (const m of this.mats) m.dispose();
    for (const m of [...this.group.children, ...this.casters.children]) (m as Mesh).geometry.dispose();
  }
}

/** Two curtains for every window. */
function drapes(n: number): BufferGeometry {
  const pos: number[] = [];
  const at: number[] = [];
  const index: number[] = [];
  const m = 9;
  for (let i = 0; i < FLATS; i++)
    for (const side of [-1, 1]) {
      const from = pos.length / 3;
      for (let y = 0; y <= m; y++)
        for (let x = 0; x <= n; x++) {
          pos.push(x / n, y / m, 0);
          at.push(i, side, 0);
          if (x < n && y < m) {
            const a = from + y * (n + 1) + x;
            index.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1);
          }
        }
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('aAt', new BufferAttribute(new Float32Array(at), 3));
  g.setIndex(index);
  return g;
}
