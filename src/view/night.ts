// The light outside: the moon with its shadows, street lamps, strings of bulbs, and whatever falls out of the windows.
import { DepthTexture, LessEqualCompare, LinearFilter, Matrix4, Mesh, OrthographicCamera, Scene, ShaderMaterial, UnsignedIntType, Vector3, Vector4, WebGLRenderTarget, type BufferGeometry, type Side, type WebGLRenderer } from 'three';
import type { Facade } from '../facade.ts';
import { NOISE, STUFF, material, uni, type Globals } from './gl.ts';

export const LAMPS = 4;
const MOON = new Vector3(-0.56, 0.6, 0.57).normalize();

export const nightUniforms = {
  tMoon: uni<unknown>(null),
  uMoonM: uni(new Matrix4()),
  /** Where the street lamps are. */
  uLamp: uni(Array.from({ length: LAMPS }, () => new Vector4(0, -99, 0, 0))),
  tSign: uni<unknown>(null),
};

export const NIGHT = /* glsl */ `
uniform sampler2DShadow tMoon; uniform mat4 uMoonM; uniform vec4 uLamp[${LAMPS}];
#define MOON vec3(${MOON.toArray().map((x) => x.toFixed(4)).join(', ')})
#define MOONLIGHT vec3(.215, .31, .60)
const vec3 BULB[4] = vec3[4](vec3(1., .62, .17), vec3(1., .075, .045), vec3(.10, .85, .33), vec3(.10, .30, 1.));
float moonlit(vec3 p){ vec3 s = (uMoonM * vec4(p, 1.)).xyz; if (any(greaterThan(abs(s.xy - .5), vec2(.495)))) return 1.; float a = hash12(gl_FragCoord.xy) * 6.283, sum = 0.;
  for (int i = 0; i < TAPS; i++) { float r = sqrt((float(i) + .5) / float(TAPS)) * .0014; float t = a + float(i) * 2.4; sum += texture(tMoon, vec3(s.xy + vec2(cos(t), sin(t)) * r, s.z - .0016)); } return sum / float(TAPS); }
// The nearest windows, one by one. Good on the wall and on what is fixed to it.
vec3 near(vec3 p, vec3 n){ vec3 c = vec3(0.); ivec2 at = ivec2(floor((p.xy - uGrid.zw) / GAP + .5)); int cols = int(uGrid.x), rows = int(uGrid.y);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { ivec2 k = at + ivec2(x, y); if (k.x < 0 || k.y < 0 || k.x >= cols || k.y >= rows) continue;
    vec4 e = sig(7, k.y * cols + k.x); if (e.w < .004) continue; vec2 m = uGrid.zw + vec2(k) * GAP; vec2 q = clamp(p.xy, m - vec2(1., 1.275), m + vec2(1., 1.275)); vec2 o = q - p.xy; float d = length(o);
    float nl = max(0., dot(n, normalize(vec3(mix(o, m - p.xy, .15), .35 - p.z)))); c += e.rgb * (nl * 1.15 / (.55 + d * d * 5.) + .19 * exp(-d * 1.9)); }
  return c; }
vec3 bulbs(vec3 p, vec3 n){ float rows = uGrid.y + 1.; float per = floor(96. / rows); float r = clamp(floor((p.y - uGrid.w + 1.86) / 3.9 + .5), 0., uGrid.y); float y = r < uGrid.y ? uGrid.w + r * 3.9 - 1.86 : uWall.y - .35; if (abs(p.y - y) > 1.7) return vec3(0.);
  float u = (p.x / uWall.x * .5 + .5) * per - .5; float i0 = floor(u); vec3 c = vec3(0.);
  for (float k = -1.; k <= 2.; k++) { float i = i0 + k; if (i < 0. || i >= per) continue; float x = ((i + .5) / per * 2. - 1.) * uWall.x; float sag = fract((x + uWall.x) / 3.); vec3 L = vec3(x, y - sin(sag * PI) * .16, .27) - p; float d2 = dot(L, L); int id = int(r * per + i);
    float v = sig(0, id).r; c += BULB[id % 4] * v * max(0., dot(n, L) / sqrt(d2) * .85 + .15) * .085 / (.035 + d2); }
  return c; }
vec3 lamps(vec3 p, vec3 n){ vec3 c = vec3(0.); for (int i = 0; i < ${LAMPS}; i++) { vec3 L = uLamp[i].xyz - p; float d2 = dot(L, L); c += max(0., dot(n, L) / sqrt(d2) * .8 + .2) / (1.3 + d2) ; } return c * vec3(1., .56, .22) * 7.5 * uPower; }
vec3 starlight(vec3 p, vec3 n){ vec3 L = uStar.xyz - p; float d2 = dot(L, L); return vec3(1., .74, .38) * uStar.w * max(0., dot(n, L) / sqrt(d2) * .75 + .25) * 26. / (18. + d2); }
vec3 skylight(vec3 n){ return mix(vec3(.018, .022, .040), vec3(.040, .058, .125), n.y * .5 + .5) + uSky * (.05 + .10 * max(0., n.y)); }
`;

/** All the windows at once, for things on the street. Works at the corners of a mesh, not in every pixel. */
export const FARLIGHT = /* glsl */ `
vec3 farlight(vec3 p, vec3 n){ vec3 c = vec3(0.); for (int i = 0; i < 24; i++) { vec4 e = sig(7, i); if (e.w < .004) continue; vec3 o = sig(3, i).xyz; vec3 L = vec3(o.x, o.y + 1.3, .3) - p; float d2 = dot(L, L); L *= inversesqrt(d2); c += e.rgb * max(0., dot(n, L) * .8 + .2) * max(.12, -L.z) / (3. + d2); }
  return c * 7.; }
`;

const VERT = /* glsl */ `
attribute vec3 color, aSurf; attribute float aBone; varying vec3 vO, vN0, vN, vW, vCol, vFar; varying float vRough; flat varying int vKind, vRoom; ${FARLIGHT}
#ifdef PEOPLE
attribute vec4 aWho; varying float vShow;
#endif
void main(){ vCol = color; vRough = aSurf.x; vKind = int(aSurf.y + .5); vRoom = int(aSurf.z + .5); vO = position; vN0 = normal; vec3 p = position, n = normal;
#ifdef PEOPLE
  PEOPLE
#else
  // Two casements for every window. They open to the street like the doors of an Advent calendar.
  if (aBone > .5) { vec4 a = sig(1, vRoom), c = sig(3, vRoom); float s = aBone < 1.5 ? -1. : 1.; float w = a.a * (1.95 + .10 * sin(uTime * 1.3 + float(vRoom) * 2. + s)) + c.w * .05 * (1. - a.a) * sin(uTime * 34.) ; vec2 h = vec2(c.x + s, .03); float l = (p.x - h.x) * -s, z = p.z - h.y; float ca = cos(w), sa = sin(w);
    p.x = h.x - s * (l * ca - z * sa); p.z = h.y + l * sa + z * ca; float nl = n.x * -s, nz = n.z; n.x = -s * (nl * ca - nz * sa); n.z = nl * sa + nz * ca; }
#endif
  vW = p; vN = n; vFar = p.z > .95 ? farlight(p, n) : vec3(0.); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }
`;

const FRAG = /* glsl */ `
varying vec3 vO, vN0, vN, vW, vCol, vFar; varying float vRough; flat varying int vKind, vRoom; uniform sampler2D tSign; ${NOISE} ${STUFF} ${NIGHT}
#ifdef PEOPLE
varying float vShow;
#endif
// The plaster of an old house: patches, stains under every ledge, and bricks where it gave up.
Stuff plaster(vec3 w, vec3 col){ Stuff s = Stuff(col, .9, 0., 0., 0., 0.); float big = fbm2(w.xy * .42 + 3.7), fine = fbm2(w.xy * 5.3); s.col *= .70 + .38 * big + .22 * fine; s.height = fine * .012 + vnoise(w.xy * 34.) * .002;
  float gone = smoothstep(.595, .625, fbm2(w.xy * .8 + 11.) * .75 + fine * .25); if (gone > 0.) { vec2 q = w.xy * vec2(3.6, 11.); q.x += .5 * mod(floor(q.y), 2.); vec2 f = fract(q); float m = smoothstep(.0, .06, f.x) * smoothstep(1., .94, f.x) * smoothstep(.0, .14, f.y) * smoothstep(1., .86, f.y); vec3 brick = vec3(.36, .14, .085) * (.6 + .8 * hash12(floor(q)));
    s.col = mix(s.col, mix(vec3(.26, .23, .2), brick, m), gone); s.height += gone * (m * .012 - .03); }
  float drip = vnoise(vec2(w.x * 7., w.y * .35)) * vnoise(vec2(w.x * 2.1 + 5., 3.)); s.col *= 1. - .34 * drip; return s; }
void main(){ vec3 n = normalize(vN), v = normalize(cameraPosition - vW); int kind = vKind; vec3 w = vW; bool main_ = abs(w.x) < uWall.x + .02; float ao = 1.;
  if (!gl_FrontFacing) n = -n;
#ifdef PEOPLE
  if (vShow < .02) discard;
#endif
  if (kind == 6) { float on = 1.; if (vRoom < 24) { vec4 e = sig(7, vRoom); on = .04 + min(1.3, e.w * 1.3); } else if (vRoom == 24) on = uPower * 1.0 + .02; else if (vRoom == 25) on = .05 + 1.8 * uClap; else if (vRoom == 27) on = .5 + .5 * uPower; gl_FragColor = vec4(vCol * vRough * on, 1.); return; }
  Stuff s; float wet = 0.;
  if (kind == 9) { if (main_) { vec2 q = abs(w.xy - uGrid.zw - floor((w.xy - uGrid.zw) / GAP + .5) * GAP); vec2 k = (w.xy - uGrid.zw) / GAP; if (q.x < 1. && q.y < 1.275 && k.x > -.5 && k.y > -.5 && k.x < uGrid.x - .5 && k.y < uGrid.y - .5) discard;
      if (abs(w.x) < 1.15 && w.y < 1.85 + sqrt(max(0., 1.3225 - w.x * w.x))) discard; ao = 1. - .35 * exp(-max(q.x - 1., 0.) * 5. - max(q.y - 1.275, 0.) * 5.); ao *= 1. - .5 * exp(-(uWall.y - w.y) * 1.6); }
    s = plaster(w, vCol); }
  else if (kind == 12) { vec4 t = texture2D(tSign, vCol.xy); if (t.a < .5) discard; s = Stuff(t.rgb * t.rgb, .3, 0., 0., 0., 0.); }
  else if (kind == 13) { vec2 p = vCol.xy; float r = fract(vCol.z * 7.13); float lit = step(1. - .16 - .35 * uCrowd, r) * uPower; vec3 warm = mix(vec3(1., .62, .26), vec3(.45, .7, 1.), step(.93, fract(vCol.z * 3.7)) * (.7 + .3 * sin(uTime * 7. + vCol.z * 40.) * sin(uTime * 3.1))); float cur = smoothstep(.52, .40, abs(p.x - .5) * (.8 + .5 * p.y)); float fold = .75 + .25 * sin(p.x * 60.);
    vec3 c = warm * lit * mix(.18 * fold, .55 + .5 * smoothstep(.3, .9, p.y), cur) * .9; c *= 1. - .8 * smoothstep(.08, .05, length((p - vec2(.42, .16 + .1 * r)) * vec2(1., 1.5)) - .06) * step(.86, fract(vCol.z * 5.1)); vec3 q = reflect(-v, n); c += vec3(.028, .042, .085) * (.5 + .9 * p.y) + vec3(.10, .13, .2) * smoothstep(.02, .0, abs(p.x * .7 - p.y + .25 + .1 * r) - .07) * .25; gl_FragColor = vec4(c, 1.); return; }
  else s = stuff(kind, vO, vN0, vCol, vRough);
  // Whatever looks up has snow on it.
  float up = smoothstep(.62, .86, n.y + (fbm2(w.xz * 7.) - .45) * .25); if (kind != 12 && kind != 2 && kind != 3) { s.col = mix(s.col, vec3(.80, .85, .94), up); s.rough = mix(s.rough, .8, up); s.metal *= 1. - up; }
  if (kind == 4) { s.col = vec3(.80, .85, .94); up = 1.; }
  if (s.height > 0.) n = bumped(n, w, s.height);
  float nv = max(dot(n, v), 0.); float m = max(0., dot(n, MOON)); float sh = m > 0. && w.z > -8. ? moonlit(w + n * .05) : 1.; vec3 moon = MOONLIGHT * 1.25 * sh;
  vec3 glow = w.z > .95 ? vFar : near(w, n); vec3 str = w.z < .95 && main_ ? bulbs(w, n) : vec3(0.); vec3 warm = lamps(w, n); vec3 gold = starlight(w, n);
  vec3 light = moon * m + skylight(n) * ao * 1.35 + glow * 1.25 + str + warm + gold + uClap * vec3(.10, .11, .14);
  vec3 c = s.col * light * (1. - .8 * s.metal);
  float f = .04 + .96 * pw(1. - nv, 5.); vec3 f0 = mix(vec3(.04), s.col, s.metal); c += (f0 + f * .2) * gloss(n, MOON, v, max(.2, s.rough)) * moon * 1.6;
  vec3 r = reflect(-v, n); vec3 env = vec3(.03, .045, .10) * (.6 + r.y) + warm * .4 + glow * .5 + str * .3; c += mix(vec3(f * .4), s.col, s.metal) * env * (1. - .6 * s.rough);
  c += pw(1. - nv, 3.) * (vec3(.05, .07, .15) + glow * .5 + warm * .2) * (.35 + s.fuzz) * mix(vec3(1.), s.col * 2., .5);
  // Snow glitters.
  if (up > .3) { float g = step(.9925, hash13(floor(w * 46.) + floor(dot(v, vec3(19., 7., 23.)) * 5.))); c += g * up * (light + .05) * 1.4 * seen(w.xy * 46.); }
  gl_FragColor = vec4(c, 1.); }
`;

/** Glass and ice: you only see what they reflect. */
const CLEAR = /* glsl */ `
varying vec3 vO, vN0, vN, vW, vCol, vFar; varying float vRough; flat varying int vKind, vRoom; ${NOISE} ${STUFF} ${NIGHT}
void main(){ vec3 n = normalize(vN), v = normalize(cameraPosition - vW); float nv = abs(dot(n, v)); if (dot(n, v) < 0.) n = -n; vec3 r = reflect(-v, n); float f = .05 + .95 * pw(1. - nv, 4.); vec3 glow = near(vW, n), warm = lamps(vW, r);
  vec3 c = vCol * f * (vec3(.05, .08, .17) * (.8 + r.y) + glow * .7 + warm * .4); c += vCol * pow(max(0., dot(r, MOON)), 60.) * vec3(.5, .7, 1.2) * 1.5;
  if (vKind == 0) { c += vCol * (glow * .45 + bulbs(vW, n) * .5 + vec3(.05, .07, .13)) * .9; }
  // Frost in the corners.
  else { vec2 q = abs(vO.xy - uGrid.zw - floor((vO.xy - uGrid.zw) / GAP + .5) * GAP) / vec2(1., 1.275); float ice = smoothstep(1.25, 1.75, q.x + q.y + fbm2(vO.xy * 9.) * .35); c += ice * vec3(.35, .45, .6) * (vec3(.10, .13, .2) + glow * .6) * .6; }
  gl_FragColor = vec4(c, 1.); }
`;

export function nightMaterial(g: Globals, low: boolean, people?: string, side?: Side): ShaderMaterial {
  return material(g, VERT, FRAG, { uniforms: nightUniforms, defines: { TAPS: low ? 3 : 7, ...(people ? { PEOPLE: people.replace(/\s*\n\s*/g, ' ') } : {}) }, ...(side === undefined ? {} : { side }) });
}
export function clearMaterial(g: Globals): ShaderMaterial {
  return material(g, VERT, CLEAR, { uniforms: nightUniforms, defines: { TAPS: 1 }, transparent: true, depthWrite: false, blending: 2, side: 2 });
}

/** The shadows of everything that stands still. Taken once, because the moon is in no hurry. */
export class Moon {
  private readonly map: WebGLRenderTarget;
  private readonly eye = new OrthographicCamera();
  private readonly mat = new ShaderMaterial({ vertexShader: 'void main(){ gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }', fragmentShader: 'void main(){ gl_FragColor = vec4(1.); }' });

  constructor(low: boolean) {
    const n = low ? 1536 : 3072;
    this.map = new WebGLRenderTarget(n, n, { depthBuffer: true });
    const d = new DepthTexture(n, n, UnsignedIntType);
    d.compareFunction = LessEqualCompare;
    d.minFilter = d.magFilter = LinearFilter;
    this.map.depthTexture = d;
    nightUniforms.tMoon.value = d;
  }

  /** @param count only the first indices: casements move, so they cast nothing */
  take(gl: WebGLRenderer, g: BufferGeometry, count: number, f: Facade): void {
    const c = this.eye;
    const mid = new Vector3(0, f.eaves * 0.5 + 0.5, 1);
    const r = Math.max(f.half + 2.5, f.eaves * 0.62 + 2);
    [c.left, c.right, c.bottom, c.top, c.near, c.far] = [-r, r, -r, r, 1, 90];
    c.position.copy(mid).addScaledVector(MOON, 45);
    c.lookAt(mid);
    c.updateMatrixWorld();
    c.updateProjectionMatrix();
    nightUniforms.uMoonM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    const scene = new Scene();
    const range = { ...g.drawRange };
    g.setDrawRange(0, count);
    const m = new Mesh(g, this.mat);
    m.frustumCulled = false;
    scene.add(m);
    gl.setRenderTarget(this.map);
    gl.clear();
    gl.render(scene, c);
    g.setDrawRange(range.start, range.count);
    gl.setRenderTarget(null);
  }

  dispose(): void {
    this.map.dispose();
    this.map.depthTexture?.dispose();
    this.mat.dispose();
  }
}
