// Everything that is only light: beams, bulbs, the star, knocks that fly from window to window, and the snow that shows them.
import { AdditiveBlending, BufferAttribute, BufferGeometry, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, Points, SphereGeometry, type ShaderMaterial, type ShaderMaterialParameters } from 'three';
import { BULBS, type Desk } from '../desk.ts';
import { bulb, type Facade } from '../facade.ts';
import { rng as makeRng } from '../rng.ts';
import { FLATS } from '../rules.ts';
import { NOISE, material, uni, type Globals } from './gl.ts';

const LONG = 34;
const ADD: ShaderMaterialParameters = { transparent: true, depthWrite: false, blending: AdditiveBlending, side: 2 };
const TAIL = 12;
const STREAKS = 12;

/** One quad each, and a number to tell them apart. */
function quads(n: number, w = 1, h = 1): InstancedBufferGeometry {
  const base = new PlaneGeometry(1, 1, w, h);
  const g = new InstancedBufferGeometry();
  g.setAttribute('position', base.getAttribute('position'));
  g.setIndex(base.getIndex());
  g.setAttribute('aId', new InstancedBufferAttribute(Float32Array.from({ length: n }, (_, i) => i), 1));
  g.instanceCount = n;
  return g;
}

export class Light {
  readonly group = new Group();
  private readonly mats: ShaderMaterial[] = [];
  private readonly geos: BufferGeometry[] = [];
  private readonly trail = new Float32Array(STREAKS * TAIL * 4);
  private readonly trails: BufferAttribute;
  private readonly bulbs: InstancedBufferGeometry;
  private readonly halos: InstancedBufferGeometry;
  private readonly smoke: InstancedBufferGeometry;
  private readonly flakes: Points;
  private readonly px = uni(1);
  /** A narrow house has all the beams in one place. */
  private readonly thin = uni(1);

  private put(g: BufferGeometry, vertex: string, fragment: string, order: number, o: ShaderMaterialParameters = ADD, points = false): Mesh | Points {
    const m = material(this.g, vertex, fragment, o);
    const mesh = points ? new Points(g, m) : new Mesh(g, m);
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    this.mats.push(m);
    this.geos.push(g);
    this.group.add(mesh);
    return mesh;
  }

  constructor(private readonly g: Globals, private readonly low: boolean) {
    // Beams. The notes travel along them.
    this.put(quads(FLATS, 1, 14), /* glsl */ `attribute float aId; varying vec2 vP; varying vec3 vC, vW; flat varying float vHit; flat varying vec2 vEnd;
      void main(){ int i = int(aId); vec4 o = sig(3, i), t = sig(6, i), a = sig(5, i), b = sig(4, i); float v = position.y + .5; vec3 from = vec3(o.x, o.y + 1.45, .35); vec3 q = uStar.xyz - from; float l = length(q); vEnd = vec2(l / ${LONG}., smoothstep(.992, .9995, dot(q / l, a.xyz)) * smoothstep(0., .3, uStar.w)); vec3 p = from + a.xyz * v * ${LONG}.; vec3 s = normalize(cross(a.xyz, cameraPosition - p)); float w = mix(.62, 2.5, v); p += s * position.x * w * 1.7;
        vP = vec2(position.x * 2., v); vC = t.rgb * b.a; vW = p; vHit = o.z; gl_Position = b.a < .004 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(p, 1.); }`,
      /* glsl */ `uniform float uThin; varying vec2 vP; varying vec3 vC, vW; flat varying float vHit; flat varying vec2 vEnd; ${NOISE}
      void main(){ float x = vP.x; float core = exp(-x * x * 22.), wide = pow(max(0., 1. - x * x * 1.9), 1.7); float v = vP.y; float fade = pw(1. - v, 1.7) * smoothstep(0., .02, v) * mix(.42, 1.25, smoothstep(.02, .34, v)); // Whoever hits the star stops there.
        fade *= 1. - vEnd.y * smoothstep(vEnd.x - .03, vEnd.x + .10, v) * .985; float dust = .62 + .75 * vnoise3(vW * vec3(.55, .55, .9) + vec3(uTime * .25, -uTime * .12, 0.)) * (.6 + .5 * vnoise3(vW * 2.3 - uTime * .3));
        float note = exp(-sq((v - (1. - vHit) * .85) * 9.)) * smoothstep(.02, .3, vHit) * .9 * uZest; vec3 c = mix(vC, vec3(dot(vC, vec3(.4))), .10 * core) * (core * .62 + wide * .46) * fade * dust * (1. + note) * 1.3 * uThin; gl_FragColor = vec4(c, 1.); }`, 10, { ...ADD, uniforms: { uThin: this.thin } });

    // A knock is a ring on the glass.
    this.put(quads(FLATS), /* glsl */ `attribute float aId; varying vec2 vP; varying vec3 vC; flat varying float vF; void main(){ int i = int(aId); vec4 o = sig(3, i); vF = o.w; vC = sig(4, i).rgb; vP = position.xy * 2.; vec3 p = vec3(o.x + position.x * 4.6, o.y + 1.28 + position.y * 4.6, .75); gl_Position = o.w < .03 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(p, 1.); }`,
      /* glsl */ `varying vec2 vP; varying vec3 vC; flat varying float vF; void main(){ float r = length(vP); float R = .25 + (1. - vF) * .72; float k = exp(-sq((r - R) / .055)) * vF * vF * 1.1 + exp(-r * r * 7.) * vF * vF * .30; gl_FragColor = vec4((vC * .8 + vec3(.25, .22, .16)) * k * mix(.5, 1., uZest) * smoothstep(1., .85, r), 1.); }`, 11);

    // The star.
    this.put(new PlaneGeometry(1, 1), /* glsl */ `varying vec2 vP; void main(){ vP = position.xy * 2.; vec3 p = uStar.xyz + vec3(position.xy * 17., 0.); gl_Position = uStar.w < .01 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(p, 1.); }`,
      /* glsl */ `varying vec2 vP; void main(){ float r = length(vP), a = atan(vP.y, vP.x); float turn = sin(uTime * .35) * .05; float ray = 0.; for (float i = 0.; i < 8.; i++) { float b = i * PI / 4. + turn; float long_ = mod(i, 2.) < .5 ? 1. : .52; if (i == 6.) long_ = 1.35; vec2 d = vec2(cos(b), sin(b)); float t = dot(vP, d); float s = abs(dot(vP, vec2(-d.y, d.x))); ray += step(0., t) * exp(-s * s / sq(.013 * (1. - t / long_) + .0015)) * smoothstep(long_ * .72, 0., t); }
        float glow = .012 / (r * r + .004) * smoothstep(1., .3, r); vec3 c = vec3(1., .80, .46) * ray * 2.4 + vec3(1., .62, .26) * glow * .55 + vec3(1., .95, .85) * exp(-r * r * 900.) * 9.; gl_FragColor = vec4(c * uStar.w * (.94 + .06 * sin(uTime * 5.)) * smoothstep(1., .7, r), 1.); }`, 12);

    // Bulbs on the strings.
    const ball = new SphereGeometry(1, low ? 6 : 10, low ? 5 : 8);
    this.bulbs = new InstancedBufferGeometry();
    for (const k of ['position', 'normal']) this.bulbs.setAttribute(k, ball.getAttribute(k));
    this.bulbs.setIndex(ball.getIndex());
    this.put(this.bulbs, /* glsl */ `attribute vec4 aAt; varying vec3 vN, vC, vW; varying float vV; void main(){ int i = int(aAt.w); float v = sig(0, i).r; vec3 cs[4] = vec3[4](vec3(1., .60, .16), vec3(1., .07, .04), vec3(.08, .85, .30), vec3(.08, .28, 1.)); vC = cs[i % 4]; vV = v; vN = normal; vec3 p = aAt.xyz + position * vec3(.068, .092, .068); vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
      /* glsl */ `varying vec3 vN, vC, vW; varying float vV; void main(){ vec3 v = normalize(cameraPosition - vW); float nv = max(0., dot(normalize(vN), v)); vec3 c = vC * (.05 + vV * (1.1 + 3.4 * nv * nv)) + vec3(.8, .75, .6) * vV * vV * pow(nv, 6.) * 1.1 + vec3(.2, .25, .35) * pow(max(0., dot(reflect(-v, normalize(vN)), normalize(vec3(-.5, .7, .5)))), 24.); gl_FragColor = vec4(c, 1.); }`, 2, {});

    // Haze around lamps.
    this.halos = quads(1);
    this.put(this.halos, /* glsl */ `attribute vec4 aAt; varying vec2 vP; void main(){ vP = position.xy * 2.; vec3 p = aAt.xyz + vec3(position.xy * aAt.w, .1); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
      /* glsl */ `varying vec2 vP; void main(){ float r = length(vP); float k = exp(-r * r * 9.) * .5 + exp(-r * 4.2) * .55 - .012; gl_FragColor = vec4(vec3(1., .50, .17) * max(0., k) * uPower * .55 * smoothstep(1., .7, r), 1.); }`, 9);

    // Smoke, because somebody is always baking.
    this.smoke = quads(1);
    this.put(this.smoke, /* glsl */ `attribute vec4 aAt; varying vec2 vP; varying float vA; void main(){ float t = fract(uTime * .045 + aAt.w); vP = position.xy * 2.; float s = mix(.9, 5., t); vec3 p = aAt.xyz + vec3(t * t * 5. + sin(t * 9. + aAt.w * 20.) * .4 + position.x * s, t * 7.5 + position.y * s, 0.); vA = smoothstep(0., .1, t) * (1. - t) * (1. - t); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
      /* glsl */ `varying vec2 vP; varying float vA; ${NOISE} void main(){ float r = length(vP); float n = fbm2(vP * 1.7 + vA * 3. + uTime * .05); float a = smoothstep(1., .2, r + (n - .5) * .9) * vA * .38; gl_FragColor = vec4((vec3(.075, .09, .16) + uSky * .5 + vec3(.5, .32, .14) * uStar.w * .3) * a, a); }`, 4, { transparent: true, depthWrite: false, blending: 5, blendSrc: 201, blendDst: 205, side: 2 });

    // Knocks that found nobody awake go next door.
    const s = new BufferGeometry();
    this.trails = new BufferAttribute(this.trail, 4).setUsage(DynamicDrawUsage);
    s.setAttribute('position', new BufferAttribute(new Float32Array(STREAKS * TAIL * 3), 3));
    s.setAttribute('aAt', this.trails);
    this.put(s, /* glsl */ `attribute vec4 aAt; uniform float uPx; varying float vA; void main(){ vA = aAt.w; gl_Position = aAt.w < .01 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(aAt.xyz, 1.); gl_PointSize = uPx * (.35 + .55 * aAt.w) * 2. / gl_Position.w; }`,
      /* glsl */ `varying float vA; void main(){ float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4((vec3(1., .72, .32) * exp(-r * r * 5.) + vec3(1.) * exp(-r * r * 40.) * 1.6) * vA * smoothstep(1., .8, r), 1.); }`, 13, { ...ADD, uniforms: { uPx: this.px } }, true);

    // Snow. Every flake asks every beam whether it is in it.
    const n = low ? 1100 : 3800;
    const r = makeRng(5);
    const f = new BufferGeometry();
    f.setAttribute('position', new BufferAttribute(Float32Array.from({ length: n * 3 }, () => r()), 3));
    f.setAttribute('aSeed', new BufferAttribute(Float32Array.from({ length: n * 2 }, () => r()), 2));
    this.flakes = this.put(f, /* glsl */ `attribute vec2 aSeed; uniform float uPx; uniform vec2 uBox; varying vec3 vC; void main(){ float t = uTime; vec3 p = position; float v = mix(.55, 1.15, aSeed.x); p.y = fract(p.y - t * v * .034) * uBox.y; p.x = (fract(p.x + t * .004) * 2. - 1.) * uBox.x + sin(t * (.5 + aSeed.y) + aSeed.x * 40.) * .35; p.z = .9 + position.z * position.z * 15.;
        vec3 c = vec3(.10, .135, .26); for (int i = 0; i < 24; i++) { vec4 o = sig(3, i), a = sig(5, i), e = sig(7, i); float b = sig(4, i).a; vec3 d = p - vec3(o.x, o.y + 1.45, .35); float l = dot(d, d); c += e.rgb * .55 / (1. + l * .7); if (b > .02) { float s = max(0., dot(d, a.xyz)); vec3 off = d - a.xyz * s; float w = .4 + s * .055; c += sig(6, i).rgb * b * 2.3 * exp(-dot(off, off) / (w * w)) * exp(-s * .055); } }
        vec3 q = uStar.xyz - p; c += vec3(1., .7, .35) * uStar.w * 3. / (1.5 + dot(q, q)); vC = c * (.5 + .5 * aSeed.y); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); gl_PointSize = max(1.6, uPx * mix(.020, .046, aSeed.x) / gl_Position.w * 2.); }`,
      /* glsl */ `varying vec3 vC; void main(){ float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC * smoothstep(1., .25, r), 1.); }`, 14, { ...ADD, uniforms: { uPx: this.px, uBox: uni([26, 27]) } }, true) as Points;
  }

  plan(f: Facade, lamps: [number, number, number][], chimneys: [number, number, number][]): void {
    const rows = f.rows + 1;
    const per = Math.floor(BULBS / rows);
    const n = per * rows;
    this.bulbs.setAttribute('aAt', new InstancedBufferAttribute(Float32Array.from({ length: n * 4 }, (_, k) => {
      const i = k >> 2;
      const [x, y] = bulb(f, i, per);
      return [x, y - 0.07, 0.27, i][k % 4]!;
    }), 4));
    this.bulbs.instanceCount = n;
    const spots = [...lamps.map((l) => [...l, 5.4]), [0, 2.3, 0.6, 3.6]];
    this.halos.setAttribute('aAt', new InstancedBufferAttribute(new Float32Array(spots.flat()), 4));
    this.halos.instanceCount = spots.length;
    const puffs = chimneys.flatMap((c, i) => Array.from({ length: this.low ? 4 : 7 }, (_, k) => [...c, k / (this.low ? 4 : 7) + i * 0.13]));
    this.smoke.setAttribute('aAt', new InstancedBufferAttribute(new Float32Array(puffs.flat()), 4));
    this.smoke.instanceCount = puffs.length;
    const box = (this.flakes.material as ShaderMaterial).uniforms['uBox']!;
    box.value = f.cols > 4 ? [27, 27] : [11, 42];
    this.thin.value = f.cols > 4 ? 1 : 0.62;
  }

  /** @param px pixels for one metre, one metre away */
  update(desk: Desk, f: Facade, px: number): void {
    this.px.value = px;
    this.trail.fill(0);
    desk.streaks.slice(-STREAKS).forEach((s, n) => {
      const a = f.at[s.from]!;
      const b = f.at[s.to]!;
      for (let k = 0; k < TAIL; k++) {
        const t = s.age / 0.45 - k * 0.045;
        if (t < 0 || t > 1.02) continue;
        this.trail.set([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + Math.sin(t * Math.PI) * 0.8, 0.9 + Math.sin(t * Math.PI) * 1.3, (1 - k / TAIL) ** 1.6], (n * TAIL + k) * 4);
      }
    });
    this.trails.needsUpdate = true;
  }

  dispose(): void {
    for (const m of this.mats) m.dispose();
    for (const g of this.geos) g.dispose();
  }
}
