// The ground and the sky. The ground is wet, so everything above it happens twice.
import { BufferAttribute, BufferGeometry, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, PerspectiveCamera, PlaneGeometry, Vector2, WebGLRenderTarget, type Scene, type ShaderMaterial, type WebGLRenderer } from 'three';
import { NOISE, STUFF, material, uni, type Globals } from './gl.ts';
import { FARLIGHT, NIGHT, nightUniforms } from './night.ts';

const FLIP = new Matrix4().makeScale(1, -1, 1);

/** The same street upside down. */
export class Mirror {
  readonly target = new WebGLRenderTarget(4, 4, { type: HalfFloatType, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true });
  private readonly eye = new PerspectiveCamera();

  constructor() {
    this.eye.matrixWorldAutoUpdate = false;
  }
  resize(w: number, h: number): void {
    this.target.setSize(Math.max(4, w >> 1), Math.max(4, h >> 1));
  }
  render(gl: WebGLRenderer, scene: Scene, from: PerspectiveCamera, hide: readonly Mesh[]): void {
    const e = this.eye;
    e.matrixWorld.multiplyMatrices(FLIP, from.matrixWorld);
    e.matrixWorldInverse.copy(e.matrixWorld).invert();
    e.projectionMatrix.copy(from.projectionMatrix);
    e.projectionMatrixInverse.copy(from.projectionMatrixInverse);
    const was = hide.map((m) => m.visible);
    hide.forEach((m) => (m.visible = false));
    // The shaders place things by themselves. This only tells the driver that left is right.
    scene.traverse((o) => void o.matrixWorld.copy(FLIP));
    gl.setRenderTarget(this.target);
    gl.clear();
    gl.render(scene, e);
    scene.traverse((o) => void o.matrixWorld.identity());
    hide.forEach((m, i) => (m.visible = was[i]!));
  }
  dispose(): void {
    this.target.dispose();
  }
}

const GROUND = /* glsl */ `
varying vec3 vW, vFar; uniform sampler2D tMirror; uniform vec2 uSize; uniform float uReal; ${NOISE} ${STUFF} ${NIGHT}
void main(){ vec3 w = vW; vec3 v = normalize(cameraPosition - w); vec2 p = w.xz; float far = length(fwidth(p));
  // Cobbles in arcs, like in every old town.
  vec2 q = p * 5.2; q.y += .35 * sin(p.x * 1.1); q.x += .5 * mod(floor(q.y), 2.); vec2 id = floor(q); vec2 f = fract(q) - .5; float r = length(max(abs(f) - .22, 0.)); float stone = smoothstep(.30, .16, r); float k = smoothstep(.55, .2, far * 5.2); float h = hash12(id);
  bool walk = p.y < 3.5; vec2 s = vec2(p.x * 1.1, p.y * 1.4); vec2 sf = abs(fract(s) - .5);
  vec3 col = walk ? vec3(.17, .165, .17) * (.8 + .4 * hash12(floor(s))) * (1. - .5 * smoothstep(.47, .5, max(sf.x, sf.y))) : mix(vec3(.030), vec3(.115, .112, .12) * (.6 + .8 * h), mix(.75, stone, k));
  float height = walk ? 0. : (stone * .018 + h * .006) * k;
  // Snow, minus the steps of everybody who came to listen, minus two wheels.
  float n = fbm2(p * .9 + 2.), fine = fbm2(p * 5.); float track = exp(-sq((p.y - 6.9) / .28)) + exp(-sq((p.y - 8.4) / .28)); float gate = exp(-p.x * p.x * .35) * (1. - smoothstep(4., 9., p.y));
  float cover = walk ? n + .16 - gate * .55 : n * 1.05 - track * .45 - gate * .22 - .02; float white = smoothstep(.40, .56, cover + (fine - .45) * .45); float steps = vnoise(p * vec2(5., 3.4)); white *= 1. - .35 * smoothstep(.62, .75, steps);
  col = mix(col, vec3(.70, .76, .87) * (.82 + .25 * fine), white); height += white * (.02 + fine * .03);
  vec3 g = normalize(vec3(0., 1., 0.)); vec3 nn = bumped(g, w, height); float puddle = (1. - white) * smoothstep(.52, .40, fbm2(p * .55 + 9.)); nn = normalize(mix(nn, g, puddle * .85));
  float sh = moonlit(w + vec3(0., .06, 0.)); vec3 light = MOONLIGHT * 1.15 * max(0., dot(nn, MOON)) * sh + skylight(nn) * 1.2 + vFar * 1.35 + lamps(w, nn) + starlight(w, nn) + uClap * .08;
  vec3 c = col * light; float gl = step(.994, hash12(floor(p * 60.) + floor(v.xy * 40.))); c += white * gl * light * 1.6 * smoothstep(1., .2, far * 60.);
  // What the ice gives back.
  float nv = max(.02, dot(g, v)); float fres = .035 + .965 * pw(1. - nv, 5.); float amount = (1. - white) * mix(.55, 1., puddle) * min(1., fres * 1.9 + .06) + white * .05;
  vec3 back = vec3(0.); vec2 uv = gl_FragCoord.xy / uSize; vec2 wob = (nn.xz - g.xz) * vec2(.05, .11);
  if (uReal > .5) { float a = hash12(gl_FragCoord.xy); for (int i = 0; i < 6; i++) { float t = (float(i) + a) / 6. - .5; back += textureLod(tMirror, uv + wob + vec2(0., t * mix(.075, .012, puddle)), mix(2.4, .8, puddle)).rgb; } back /= 6.; }
  else { float u = (p.x - uGrid.z) / 3.; int cols = int(uGrid.x); for (int i = 0; i < 8; i++) { if (i >= cols) break; float d = (u - float(i)) * 1.9 + wob.x * 14.; back += uCols[i] * exp(-d * d * 1.6) * .5; } }
  c += min(back, vec3(7.)) * amount; float fog = smoothstep(26., 60., abs(p.x)); c = mix(c, vec3(.010, .015, .036), fog); gl_FragColor = vec4(c, 1.); }
`;

export function ground(g: Globals, mirror: Mirror, low: boolean): { mesh: Mesh; mat: ShaderMaterial; size: Vector2 } {
  const size = new Vector2(1, 1);
  const mat = material(g, /* glsl */ `varying vec3 vW, vFar; ${FARLIGHT} void main(){ vW = position; vFar = farlight(position, vec3(0., 1., 0.)); gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`, GROUND, {
    uniforms: { ...nightUniforms, tMirror: uni(mirror.target.texture), uSize: uni(size), uReal: uni(low ? 0 : 1) }, defines: { TAPS: low ? 3 : 7 },
  });
  const geo = new PlaneGeometry(150, 34, 150, 34);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, 16);
  const mesh = new Mesh(geo, mat);
  mesh.frustumCulled = false;
  return { mesh, mat, size };
}

/** St Mary's church, painted at the back. One tower is taller, and there is a legend about that. */
const SKY = /* glsl */ `
varying vec3 vW; ${NOISE}
float box(vec2 p, vec2 c, vec2 b){ vec2 d = abs(p - c) - b; return max(d.x, d.y); }
float spire(vec2 p, float x, float y0, float y1, float w){ float k = clamp((y1 - p.y) / (y1 - y0), 0., 1.); return max(abs(p.x - x) - w * k, max(y0 - p.y, p.y - y1)); }
float church(vec2 p){ float d = box(p, vec2(-62., 20.), vec2(4.6, 24.)); d = min(d, spire(p, -62., 44., 63., 2.2)); d = min(d, spire(p, -62., 44., 50., 5.4)); for (float i = -1.; i < 2.; i += 1.) d = min(d, spire(p, -62. + i * 4.2, 43., 53., .8));
  d = min(d, box(p, vec2(-62., 55.3), vec2(1.5, .35))); d = min(d, box(p, vec2(-46., 16.), vec2(4.6, 22.))); d = min(d, max(length((p - vec2(-46., 38.)) * vec2(1., .8)) - 4.2, 38. - p.y)); d = min(d, spire(p, -46., 41., 48., 1.1)); d = min(d, spire(p, -54., 24., 36., 16.)); return d; }
void main(){ vec2 p = vW.xy; float y = clamp(p.y / 90., 0., 1.); vec3 c = mix(vec3(.022, .032, .078), vec3(.004, .007, .022), pow(y, .6)); c += vec3(.050, .030, .022) * exp(-max(p.y, 0.) * .06) * uPower;
  float cloud = fbm2(p * vec2(.018, .045) + vec2(uTime * .006, 0.)); cloud = smoothstep(.42, .78, cloud); c = mix(c, vec3(.030, .038, .070) + uSky * .16 * exp(-abs(p.y - 55.) * .02), cloud * .75);
  // Low clouds, which is where a light show goes when it leaves the roof.
  vec3 E = cameraPosition; vec2 q0 = E.xy + (vW.xy - E.xy) * E.z / (E.z - vW.z); vec3 lit = vec3(0.);
  for (int i = 0; i < 24; i++) { float b = sig(4, i).a; if (b < .03) continue; vec4 o = sig(3, i); vec3 P = vec3(o.x, o.y + 1.45, .35) + sig(5, i).xyz * 22.; vec2 p0 = o.xy + vec2(0., 1.45), d = E.xy + (P.xy - E.xy) * E.z / (E.z - P.z) - p0; d = normalize(d); vec2 r = q0 - p0; float s = dot(r, d), e = dot(r, vec2(-d.y, d.x)), w = .9 + max(0., s) * .085; lit += sig(6, i).rgb * b * exp(-e * e / (w * w)) * smoothstep(1., 9., s); }
  float low = fbm2(q0 * vec2(.11, .19) + vec2(uTime * .035, uTime * .008)); low = smoothstep(.34, .80, low); vec2 sp = E.xy + (uStar.xy - E.xy) * E.z / (E.z - uStar.z); vec2 off = (q0 - sp) * vec2(.16, 1.); lit *= 1. - .9 * min(1., uStar.w) * smoothstep(-1.5, 2., off.y) * exp(-off.x * off.x); lit /= 1. + .35 * max(lit.r, max(lit.g, lit.b)); c += lit * (.012 + low * .17) * smoothstep(8., 20., q0.y);
  vec2 s = p * .62; float h = hash12(floor(s)); vec2 q = fract(s) - .5; float star = step(.955, h) * smoothstep(.16, .0, length(q - (hash12(floor(s) + 7.) - .5) * .5)); c += star * (.5 + .5 * sin(uTime * (1. + h * 3.) + h * 90.)) * vec3(.8, .9, 1.2) * (1. - cloud) * smoothstep(8., 40., p.y) * 1.1;
  vec3 L = uStar.xyz; c += vec3(.5, .30, .12) * uStar.w * .10 * exp(-length(p - vec2(0., 62.)) * .03);
  float d = church(p); float w = fwidth(p.x); vec3 stone = vec3(.013, .017, .038) * (.8 + .5 * vnoise(p * vec2(.6, .3))) + vec3(.010, .015, .03) * smoothstep(1.5, 0., abs(d)) ; vec2 g = vec2(abs(abs(p.x + 62.) - 1.7), mod(p.y, 7.) - 3.5); float slit = step(g.x, .42) * step(abs(g.y), 1.7) * step(p.y, 43.) * step(abs(p.x + 62.), 4.);
  vec2 g2 = vec2(abs(abs(p.x + 46.) - 1.7), mod(p.y, 7.) - 3.5); slit = max(slit, step(g2.x, .42) * step(abs(g2.y), 1.7) * step(p.y, 36.) * step(abs(p.x + 46.), 4.)); stone += slit * vec3(.02, .015, .012); vec2 bugle = vec2(p.x + 62., p.y - 47.2); stone += vec3(1.4, .8, .3) * step(abs(bugle.x), .5) * step(abs(bugle.y), .8) * uPower;
  c = mix(c, stone, smoothstep(w, -w, d)); gl_FragColor = vec4(c, 1.); }
`;

export function sky(g: Globals): Mesh {
  const mat = material(g, 'varying vec3 vW; void main(){ vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }', SKY);
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array([-420, -60, -110, 420, -60, -110, 420, 260, -110, -420, 260, -110]), 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  const mesh = new Mesh(geo, mat);
  mesh.frustumCulled = false;
  return mesh;
}
