// People who came to complain and stayed. They stand with their backs to you.
import { BufferAttribute, Mesh, type BufferGeometry, type ShaderMaterial } from 'three';
import type { Facade } from '../facade.ts';
import { rng as makeRng } from '../rng.ts';
import type { Globals } from './gl.ts';
import { ALWAYS } from './front.ts';
import { FUR, GLOW, KNIT, Kit, PAINT, PAPER, type Joint } from './kit.ts';
import { nightMaterial } from './night.ts';

const COATS = [0x8c2f3a, 0x2f4f7a, 0x3f5f44, 0xb8843a, 0x5a3a66, 0x2b2f3a, 0xa8552e, 0x76808c, 0x23605f, 0xc7b9a0];
const HATS = [0xd8433a, 0xf0e6d0, 0x3f8fc0, 0xe0a030, 0x55a06a, 0xb060b0];

/** Arms are joints 1 and 2: the shader waves them. */
function person(kit: Kit, k: number, rng: () => number): void {
  const j = kit.part(ALWAYS);
  const pick = <T>(l: readonly T[]): T => l[Math.floor(rng() * l.length)]!;
  const officer = k === 0;
  const coat = officer ? 0x1c2c52 : pick(COATS);
  const kind = !officer && rng() < 0.2 ? FUR : !officer && rng() < 0.2 ? KNIT : PAINT;
  const long = rng() < 0.45;
  for (const s of [-1, 1]) j.rod(0.085, 0.09, 0.62, 0x20222c, PAINT, { at: [s * 0.11, 0.36, 0], rough: 0.8 }).ball(0.1, 0x15151a, PAINT, { at: [s * 0.11, 0.06, 0.02], size: [0.9, 0.7, 1.4] });
  j.turned([[0.01, long ? 0.42 : 0.66], [long ? 0.33 : 0.27, long ? 0.44 : 0.68], [0.27, 0.9], [0.25, 1.15], [0.24, 1.32], [0.13, 1.45], [0.01, 1.47]], coat, kind, { size: [1.05, 1, 0.78], rough: 0.85 });
  j.box(0.5, 0.05, 0.4, officer ? 0x0d0f16 : 0x20222c, PAINT, { at: [0, 0.98, 0] });
  j.ball(0.165, pick([0xe8b48c, 0xc98a5e, 0xf0c8a4, 0x8a5a3c]), PAINT, { at: [0, 1.66, 0], size: [0.92, 1.08, 1] });
  const h = pick(HATS);
  if (officer) {
    j.rod(0.18, 0.2, 0.09, 0xf2f2ee, PAINT, { at: [0, 1.75, 0] }).rod(0.21, 0.24, 0.09, 0x1c2c52, PAINT, { at: [0, 1.83, 0] }).box(0.26, 0.02, 0.12, 0x0a0a10, PAINT, { at: [0, 1.72, -0.2], rough: 0.2 });
    j.box(0.2, 0.28, 0.03, 0xf4f0e0, PAPER, { at: [0.12, 1.26, -0.36], turn: [0.7, 0, 0] });
    j.box(0.42, 0.07, 0.02, 0xe8ecf0, PAINT, { at: [0, 1.22, 0.205] });
  } else {
    const style = Math.floor(rng() * 4);
    if (style === 0) j.ball(0.185, h, KNIT, { at: [0, 1.73, 0.01], size: [1, 0.85, 1] }).ball(0.07, 0xf6f2ea, FUR, { at: [0, 1.93, 0] });
    else if (style === 1) j.ball(0.185, pick([0x3a2214, 0x8a5a24, 0x17120f, 0xc9a050]), FUR, { at: [0, 1.7, 0.03], size: [1.05, 1.1, 1.02] }).ball(0.15, pick([0x3a2214, 0x8a5a24]), FUR, { at: [0, 1.5, 0.1], size: [1.1, 1.3, 0.6] });
    else if (style === 2) j.ball(0.19, 0x5a4634, FUR, { at: [0, 1.76, 0], size: [1, 0.7, 1] }).box(0.09, 0.2, 0.12, 0x5a4634, FUR, { at: [0.17, 1.62, 0] }).box(0.09, 0.2, 0.12, 0x5a4634, FUR, { at: [-0.17, 1.62, 0] });
    else j.cone(0.18, 0.42, h, KNIT, { at: [0.03, 1.94, 0.03], turn: [0.25, 0, -0.2] }).ring(0.165, 0.04, 0xf6f2ea, FUR, { at: [0, 1.75, 0], turn: [Math.PI / 2, 0, 0] });
    j.ring(0.15, 0.055, pick(HATS), KNIT, { at: [0, 1.47, 0], turn: [Math.PI / 2, 0, 0] });
    if (rng() < 0.5) j.box(0.12, 0.42, 0.05, pick(HATS), KNIT, { at: [0.08, 1.27, 0.2], turn: [0.1, 0, 0.1] });
  }
  const phone = !officer && rng() < 0.42;
  for (const s of [-1, 1]) {
    const a = kit.part(ALWAYS, s < 0 ? 1 : 2);
    // Built with the arms up. The shader lowers them.
    a.pill(0.072, 0.5, coat, kind, { at: [s * 0.27, 1.62, 0], rough: 0.85 }).ball(0.075, pick(HATS), KNIT, { at: [s * 0.27, 1.98, 0] });
    if (phone && s > 0) a.box(0.09, 0.17, 0.015, 0x101014, PAINT, { at: [s * 0.27, 2.12, 0.0] }).sheet(0.075, 0.15, 0xbfd8ff, GLOW, { at: [s * 0.27, 2.12, 0.012], rough: 1.5 });
  }
}

const MOVE = /* glsl */ `
  float who = aWho.z; vShow = smoothstep(who, who + .05, uCrowd); float f = fract(aWho.w * 7.31);
  float beat = uBars * 3.; float go = uSwing * uZest; float up = f > .45 ? smoothstep(.5, .95, uCrowd) : 0.; if (who < .5 && f < .001) up = 0.;
  if (aBone > .5) { float s = aBone < 1.5 ? -1. : 1.; vec2 h = vec2(s * .25, 1.38); float a = mix(2.85, .12 + .75 * fract(f * 5.7 + aBone * .37) + .30 * sin(beat * PI * .5 + f * 2.) * go, up * step(aBone < 1.5 ? .7 : 0., f)) * s;
    if (f < .001) a = 2.5 * s; vec2 q = p.xy - h; float c = cos(-a), k = sin(-a); p.xy = h + vec2(q.x * c - q.y * k, q.x * k + q.y * c); n.xy = vec2(n.x * c - n.y * k, n.x * k + n.y * c); if (f < .001) p.z -= .22 * step(p.y, 1.2); }
  float tall = .84 + .26 * fract(aWho.w * 3.7); p *= tall; float turn = (fract(aWho.w * 11.3) - .5) * 1.1; float c = cos(turn), k = sin(turn); p.xz = mat2(c, k, -k, c) * p.xz; n.xz = mat2(c, k, -k, c) * n.xz;
  p.x += sin(beat * PI * .333 + f * 1.5) * p.y * .055 * go; p.y += abs(sin(beat * PI * .5 + floor(f * 2.) * 1.57)) * .11 * go * step(.25, f);
  float walk = (1. - vShow); p.x += aWho.x + sign(aWho.x) * walk * 5.; p.y += walk * abs(sin(uTime * 7.)) * .06; p.z += aWho.y;
`;

export class Crowd {
  readonly mesh: Mesh;
  private readonly mat: ShaderMaterial;
  private geo: BufferGeometry | null = null;

  constructor(g: Globals, private readonly low: boolean) {
    this.mat = nightMaterial(g, low, MOVE);
    this.mesh = new Mesh(undefined, this.mat);
    this.mesh.frustumCulled = false;
  }

  plan(f: Facade): void {
    const rng = makeRng(7);
    const wide = f.cols > 4;
    const n = Math.round((wide ? 34 : 17) * (this.low ? 0.7 : 1));
    const kit = new Kit(this.low ? 0.4 : 0.62);
    const who: number[] = [];
    let from = 0;
    const span = wide ? 14 : 7;
    for (let k = 0; k < n; k++) {
      person(kit, k, rng);
      const count = kit.vertices;
      // Not in front of the gate: the big number has to stay in the picture.
      const u = ((k * 0.618 + 0.2) % 1) * 2 - 1;
      const x = k === 0 ? 1.7 : Math.sign(u) * (1.5 + Math.abs(u) * (span - 1.5));
      const z = k === 0 ? 4.6 : 5.9 + ((k * 0.377) % 1) * 2.6;
      // The first one is the officer, and the officer is always late.
      const order = k === 0 ? 0.93 : 0.1 + (k / n) * 0.82;
      for (let i = from; i < count; i++) who.push(x, z, order, k === 0 ? 0 : 0.03 + rng() * 0.0001 + ((k * 0.7549) % 0.96));
      from = count;
    }
    this.geo?.dispose();
    this.geo = kit.geometry();
    this.geo.setAttribute('aWho', new BufferAttribute(new Float32Array(who), 4));
    this.mesh.geometry = this.geo;
  }

  dispose(): void {
    this.geo?.dispose();
    this.mat.dispose();
  }
}
