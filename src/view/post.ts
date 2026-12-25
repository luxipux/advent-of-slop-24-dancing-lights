// The lens: light that spills over bright edges, film, dark corners.
import { HalfFloatType, LinearFilter, NoBlending, ShaderMaterial, Vector2, WebGLRenderTarget, type Camera, type Scene, type WebGLRenderer } from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const pass = (fragmentShader: string, uniforms: Record<string, unknown>): ShaderMaterial =>
  new ShaderMaterial({
    vertexShader: VERT, fragmentShader: `varying vec2 vUv;\n${fragmentShader}`, depthTest: false, depthWrite: false, blending: NoBlending,
    uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, { value }])),
  });
const LEVELS = 6;

export class Lens {
  exposure = 1;
  private readonly scene: WebGLRenderTarget;
  private readonly mips: WebGLRenderTarget[] = [];
  private readonly ups: WebGLRenderTarget[] = [];
  private readonly quad = new FullScreenQuad();

  private readonly down = pass(
    `uniform sampler2D tMap; uniform vec2 uTexel; uniform bool uFirst;
     vec3 at(vec2 o){ return min(texture2D(tMap, vUv + o * uTexel).rgb, vec3(30.)); }
     void main(){ vec3 c = at(vec2(0.)) * .25 + (at(vec2(-1.,-1.)) + at(vec2(1.,-1.)) + at(vec2(-1.,1.)) + at(vec2(1.,1.))) * .125
       + (at(vec2(-2.,0.)) + at(vec2(2.,0.)) + at(vec2(0.,-2.)) + at(vec2(0.,2.))) * .0625;
       if (uFirst) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(.55, 1.9, l); c = min(c, vec3(7.)); }
       gl_FragColor = vec4(c, 1.); }`,
    { tMap: null, uTexel: new Vector2(), uFirst: false },
  );
  private readonly up = pass(
    `uniform sampler2D tMap, tBase; uniform vec2 uTexel;
     vec3 at(vec2 o){ return texture2D(tMap, vUv + o * uTexel).rgb; }
     void main(){ vec3 c = (at(vec2(-1.,-1.)) + at(vec2(1.,-1.)) + at(vec2(-1.,1.)) + at(vec2(1.,1.))) * .0625
       + (at(vec2(-1.,0.)) + at(vec2(1.,0.)) + at(vec2(0.,-1.)) + at(vec2(0.,1.))) * .125 + at(vec2(0.)) * .25;
       gl_FragColor = vec4(c * .9 + texture2D(tBase, vUv).rgb, 1.); }`,
    { tMap: null, tBase: null, uTexel: new Vector2() },
  );
  private readonly film = pass(
    `uniform sampler2D tMap, tGlow; uniform float uTime, uExposure; uniform vec2 uSize;
     vec3 aces(vec3 x){ const mat3 a = mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777); const mat3 b = mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);
       x = a * x; x = (x * (x + .0245786) - .000090537) / (x * (.983729 * x + .4329510) + .238081); return clamp(b * x, 0., 1.); }
     float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
     void main(){
       vec2 d = vUv - .5; float r2 = dot(d, d); vec3 c;
       c.g = texture2D(tMap, vUv).g; c.r = texture2D(tMap, vUv - d * r2 * .004).r; c.b = texture2D(tMap, vUv + d * r2 * .004).b;
       c = min(c, vec3(30.)) + texture2D(tGlow, vUv).rgb * .11;
       c *= uExposure * (1. - smoothstep(.12, .6, r2 * 1.1) * .5);
       c = aces(c * 1.4); float l = dot(c, vec3(.2126,.7152,.0722)); c = mix(vec3(l), c, 1.1);
       c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.)), vec3(1. / 2.4)) - .055, step(.0031308, c));
       c += (hash(vUv * uSize + fract(uTime) * 91.) - .5) * mix(.026, .012, smoothstep(0., .4, l));
       gl_FragColor = vec4(c, 1.); }`,
    { tMap: null, tGlow: null, uTime: 0, uExposure: 1, uSize: new Vector2() },
  );

  constructor(samples: number) {
    const o = { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false } as const;
    this.scene = new WebGLRenderTarget(4, 4, { ...o, depthBuffer: true, samples });
    for (let i = 0; i < LEVELS; i++) {
      this.mips.push(new WebGLRenderTarget(4, 4, o));
      this.ups.push(new WebGLRenderTarget(4, 4, o));
    }
  }

  resize(w: number, h: number): void {
    this.scene.setSize(w, h);
    for (let i = 0; i < LEVELS; i++) {
      const [a, b] = [Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))];
      this.mips[i]!.setSize(a, b);
      this.ups[i]!.setSize(a, b);
    }
  }

  private run(gl: WebGLRenderer, m: ShaderMaterial, to: WebGLRenderTarget | null, set: Record<string, unknown>): void {
    for (const k in set) m.uniforms[k]!.value = set[k];
    this.quad.material = m;
    gl.setRenderTarget(to);
    this.quad.render(gl);
  }

  render(gl: WebGLRenderer, scene: Scene, camera: Camera, time: number): void {
    const { width: w, height: h } = this.scene;
    gl.setRenderTarget(this.scene);
    gl.clear();
    gl.render(scene, camera);
    let from = this.scene;
    for (let i = 0; i < LEVELS; i++) {
      this.run(gl, this.down, this.mips[i]!, { tMap: from.texture, uTexel: new Vector2(1 / from.width, 1 / from.height), uFirst: i === 0 });
      from = this.mips[i]!;
    }
    for (let i = LEVELS - 2; i >= 0; i--) {
      this.run(gl, this.up, this.ups[i]!, { tMap: from.texture, tBase: this.mips[i]!.texture, uTexel: new Vector2(1 / from.width, 1 / from.height) });
      from = this.ups[i]!;
    }
    this.run(gl, this.film, null, { tMap: this.scene.texture, tGlow: from.texture, uTime: time % 1000, uExposure: this.exposure, uSize: new Vector2(w, h) });
  }

  dispose(): void {
    for (const t of [this.scene, ...this.mips, ...this.ups]) t.dispose();
    for (const m of [this.down, this.up, this.film]) m.dispose();
    this.quad.dispose();
  }
}
