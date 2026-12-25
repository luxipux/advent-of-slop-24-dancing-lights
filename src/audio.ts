// 24 instruments, none of them recorded. Also the microphone, which nobody records either.
import { FLATS, PITCH, STEP, YOU, hz } from './rules.ts';

type Param = AudioParam;
interface Tone {
  wave?: OscillatorType;
  attack?: number;
  /** Frequency at the end. */
  to?: number;
  /** Seconds the glide takes, the whole note if missing. */
  glide?: number;
  /** Low-pass, and where it ends up. */
  cut?: number;
  cutTo?: number;
  q?: number;
  /** Depth of the vibrato in Hz, and when it starts. */
  vibrato?: number;
  detune?: number;
  /** Stays loud to the end instead of dying away. */
  hold?: boolean;
  wet?: number;
}
interface Noise {
  type?: BiquadFilterType;
  to?: number;
  attack?: number;
  wet?: number;
}

const LOUD = 0.75;

export class Sound {
  on = true;
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private band!: GainNode;
  private hall!: GainNode;
  private hiss!: AudioBuffer;
  private fuzz!: WaveShaperNode;
  private meter!: AnalyserNode;
  /** What the page itself is playing. */
  readonly wave = new Float32Array(1024);
  private pans: StereoPannerNode[] = [];
  private theremin = hz(74);

  private mic: { stream: MediaStream; node: MediaStreamAudioSourceNode; ear: AnalyserNode } | null = null;
  readonly heard = new Float32Array(2048);

  private song: { node: AudioBufferSourceNode; gain: GainNode; ear: AnalyserNode } | null = null;
  private readonly spectrum = new Uint8Array(2048);
  private readonly peak = new Float32Array(FLATS).fill(60);
  private readonly slow = new Float32Array(FLATS);
  readonly bands = new Float32Array(FLATS);

  get rate(): number {
    return this.ctx?.sampleRate ?? 48000;
  }
  get now(): number {
    return this.ctx?.currentTime ?? 0;
  }

  /** Browsers only allow this after a click. */
  wake(): void {
    if (typeof AudioContext === 'undefined') return;
    if (!this.ctx) this.build(new AudioContext({ latencyHint: 'interactive' }));
    if (!document.hidden) void this.ctx!.resume().catch(() => undefined);
  }

  private build(ctx: AudioContext): void {
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.on ? LOUD : 0;
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -14;
    limit.ratio.value = 5;
    limit.attack.value = 0.004;
    limit.release.value = 0.16;
    this.meter = ctx.createAnalyser();
    this.meter.fftSize = 1024;
    this.master.connect(limit).connect(ctx.destination);
    limit.connect(this.meter);
    this.band = ctx.createGain();
    this.band.connect(this.master);
    this.hiss = this.make(2, () => 1);
    // A courtyard full of snow: short, soft, no slap back.
    const yard = ctx.createConvolver();
    yard.buffer = this.make(2.6, (t) => Math.exp(-t * 2.7) * (1 - Math.exp(-t * 90)) * 0.42);
    const warm = ctx.createBiquadFilter();
    warm.type = 'lowpass';
    warm.frequency.value = 4200;
    this.hall = ctx.createGain();
    this.hall.gain.value = 0.55;
    this.hall.connect(warm).connect(yard).connect(this.band);
    this.fuzz = ctx.createWaveShaper();
    this.fuzz.curve = Float32Array.from({ length: 1024 }, (_, i) => Math.tanh((i / 511.5 - 1) * 9));
    const amp = ctx.createBiquadFilter();
    amp.type = 'lowpass';
    amp.frequency.value = 2600;
    const quiet = ctx.createGain();
    quiet.gain.value = 0.13;
    this.fuzz.connect(amp).connect(quiet).connect(this.band);
    quiet.connect(this.hall);
    this.pans = Array.from({ length: FLATS }, () => {
      const p = ctx.createStereoPanner();
      p.connect(this.band);
      return p;
    });
  }

  /** Every flat sounds from where its window is. */
  place(x: readonly number[]): void {
    const most = Math.max(...x.map(Math.abs)) || 1;
    this.pans.forEach((p, i) => (p.pan.value = (x[i]! / most) * 0.7));
  }

  private make(seconds: number, shape: (t: number) => number): AudioBuffer {
    const ctx = this.ctx!;
    const b = ctx.createBuffer(2, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * shape(i / ctx.sampleRate);
    }
    return b;
  }

  set(on: boolean): void {
    this.on = on;
    this.wake();
    if (this.ctx) this.master.gain.setTargetAtTime(on ? LOUD : 0, this.now, 0.03);
  }

  pause(hidden: boolean): void {
    if (this.ctx) void (hidden ? this.ctx.suspend() : this.ctx.resume()).catch(() => undefined);
  }

  /** The band steps back while somebody sings. */
  duck(much: number): void {
    if (this.ctx) this.band.gain.setTargetAtTime(1 - 0.62 * much, this.now, much > 0 ? 0.05 : 0.35);
  }

  /** How loud the page is right now. */
  own(): number {
    if (!this.ctx || !this.on) return 0;
    this.meter.getFloatTimeDomainData(this.wave);
    let s = 0;
    for (const v of this.wave) s += v * v;
    return Math.sqrt(s / this.wave.length);
  }

  // The microphone

  async openMic(): Promise<void> {
    this.wake();
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false } });
    const ctx = this.ctx!;
    const node = ctx.createMediaStreamSource(stream);
    const ear = ctx.createAnalyser();
    ear.fftSize = 2048;
    node.connect(ear);
    this.closeMic();
    this.mic = { stream, node, ear };
  }

  closeMic(): void {
    this.mic?.node.disconnect();
    this.mic?.stream.getTracks().forEach((t) => t.stop());
    this.mic = null;
  }

  /** The last 2048 samples, or null without a microphone. They are looked at and forgotten. */
  samples(): Float32Array | null {
    if (!this.mic) return null;
    this.mic.ear.getFloatTimeDomainData(this.heard);
    return this.heard;
  }

  // A song from a file

  /** Returns how long it is, in seconds. */
  async load(file: ArrayBuffer): Promise<() => number> {
    this.wake();
    const ctx = this.ctx!;
    const buffer = await ctx.decodeAudioData(file);
    return () => {
      this.stopSong();
      const node = ctx.createBufferSource();
      node.buffer = buffer;
      const gain = ctx.createGain();
      const ear = ctx.createAnalyser();
      ear.fftSize = 4096;
      ear.smoothingTimeConstant = 0.35;
      node.connect(gain).connect(this.master);
      node.connect(ear);
      node.start();
      this.song = { node, gain, ear };
      this.peak.fill(60);
      this.slow.fill(0);
      return buffer.duration;
    };
  }

  stopSong(): void {
    if (!this.song) return;
    const { node, gain } = this.song;
    gain.gain.setTargetAtTime(0, this.now, 0.25);
    node.stop(this.now + 1.2);
    this.song = null;
  }

  /** The song in 24 bands, each measured against its own loudest moment. */
  listen(dt: number): Float32Array {
    if (!this.song) return this.bands.fill(0);
    this.song.ear.getByteFrequencyData(this.spectrum);
    const bin = this.rate / 4096;
    for (let i = 0; i < FLATS; i++) {
      const lo = 45 * 200 ** (i / FLATS);
      const hi = 45 * 200 ** ((i + 1) / FLATS);
      let m = 0;
      for (let k = Math.max(1, Math.floor(lo / bin)); k <= Math.max(lo / bin, hi / bin - 0.5); k++) m = Math.max(m, this.spectrum[k]!);
      this.peak[i] = Math.max(50, m, this.peak[i]! - dt * 4);
      this.slow[i]! += (m - this.slow[i]!) * (1 - Math.exp(-dt * 2.2));
      // Half how loud it is, half how much louder than a moment ago.
      const now = Math.max(0, m / this.peak[i]! - 0.45) / 0.55;
      const news = Math.max(0, m - this.slow[i]!) / 46;
      const v = Math.min(1, now * now * 0.55 + news * 0.75);
      this.bands[i] = Math.max(v, this.bands[i]! * Math.exp(-dt * 7));
    }
    return this.bands;
  }

  // Making sounds

  private env(g: Param, at: number, len: number, gain: number, attack: number, hold: boolean): void {
    g.setValueAtTime(0.0001, at);
    g.exponentialRampToValueAtTime(Math.max(0.0002, gain), at + attack);
    if (hold) {
      g.setValueAtTime(Math.max(0.0002, gain), at + Math.max(attack, len - 0.07));
      g.exponentialRampToValueAtTime(0.0001, at + len + 0.05);
    } else g.exponentialRampToValueAtTime(0.0001, at + len);
  }

  private tone(to: AudioNode, at: number, f: number, len: number, gain: number, o: Tone = {}): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = o.wave ?? 'sine';
    osc.frequency.setValueAtTime(f, at);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, at + (o.glide ?? len));
    if (o.detune) osc.detune.value = o.detune;
    const end = at + len + 0.08;
    if (o.vibrato) {
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 5.6;
      const depth = ctx.createGain();
      depth.gain.setValueAtTime(0, at);
      depth.gain.linearRampToValueAtTime(o.vibrato, at + Math.min(0.4, len * 0.6));
      lfo.connect(depth).connect(osc.frequency);
      lfo.start(at);
      lfo.stop(end);
    }
    const g = ctx.createGain();
    this.env(g.gain, at, len, gain, o.attack ?? 0.004, o.hold ?? false);
    let last: AudioNode = osc;
    if (o.cut) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.Q.value = o.q ?? 0.8;
      lp.frequency.setValueAtTime(o.cut, at);
      if (o.cutTo) lp.frequency.exponentialRampToValueAtTime(o.cutTo, at + len * 0.8);
      last = last.connect(lp);
    }
    last.connect(g).connect(to);
    if (o.wet !== 0) this.send(g, o.wet ?? 0.35);
    osc.start(at);
    osc.stop(end);
  }

  private send(from: AudioNode, wet: number): void {
    const g = this.ctx!.createGain();
    g.gain.value = wet;
    from.connect(g).connect(this.hall);
  }

  private puff(to: AudioNode, at: number, f: number, q: number, len: number, gain: number, o: Noise = {}): void {
    const ctx = this.ctx!;
    const s = ctx.createBufferSource();
    s.buffer = this.hiss;
    s.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = o.type ?? 'bandpass';
    bp.Q.value = q;
    bp.frequency.setValueAtTime(f, at);
    if (o.to) bp.frequency.exponentialRampToValueAtTime(o.to, at + len);
    const g = ctx.createGain();
    this.env(g.gain, at, len, gain, o.attack ?? 0.002, false);
    s.connect(bp).connect(g).connect(to);
    if (o.wet !== 0) this.send(g, o.wet ?? 0.3);
    s.start(at, Math.random() * 1.8);
    s.stop(at + len + 0.05);
  }

  /** A throat: a buzz through three resonances. Vowels are [F1, F2, F3], from one to another. */
  private throat(to: AudioNode, at: number, f: number, len: number, gain: number, a: number[], b: number[], o: Tone = {}): void {
    const ctx = this.ctx!;
    const mix = ctx.createGain();
    this.env(mix.gain, at, len, gain, o.attack ?? 0.04, o.hold ?? true);
    const buzz = ctx.createGain();
    for (const cents of [-7, 6]) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.detune.value = cents;
      osc.frequency.setValueAtTime(f, at);
      if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, at + len);
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 5.3 + cents * 0.03;
      const depth = ctx.createGain();
      depth.gain.setValueAtTime(0, at);
      depth.gain.linearRampToValueAtTime(o.vibrato ?? f * 0.008, at + Math.min(0.5, len * 0.7));
      lfo.connect(depth).connect(osc.frequency);
      osc.connect(buzz);
      for (const x of [osc, lfo]) {
        x.start(at);
        x.stop(at + len + 0.1);
      }
    }
    a.forEach((from, i) => {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = [5, 9, 11][i]!;
      bp.frequency.setValueAtTime(from, at);
      bp.frequency.linearRampToValueAtTime(b[i]!, at + len * 0.7);
      const g = ctx.createGain();
      g.gain.value = [1, 0.62, 0.3][i]!;
      buzz.connect(bp).connect(g).connect(mix);
    });
    mix.connect(to);
    this.send(mix, o.wet ?? 0.5);
  }

  /** One note by one neighbour. `wait` is seconds from now. */
  play(who: number, midi: number, len: number, vel: number, wait: number): void {
    if (!this.ctx || !this.on) return;
    const at = this.now + wait + 0.005;
    const out = this.pans[who]!;
    const f = hz(midi);
    const d = len * STEP;
    switch (who) {
      case 0: // The fish: a round, wet bass.
        this.tone(out, at, f * 1.5, d + 0.1, vel * 0.42, { to: f, glide: 0.05, attack: 0.012, wet: 0.05 });
        return this.tone(out, at, f, d, vel * 0.2, { wave: 'triangle', cut: 500, wet: 0.05 });
      case 1: // Two steel needles.
        this.puff(out, at, 5200, 9, 0.035, vel * 0.5, { wet: 0.1 });
        return this.tone(out, at, 2300 + Math.random() * 300, 0.03, vel * 0.05, { wave: 'square', wet: 0.1 });
      case 2: // A celesta made of ice.
        this.tone(out, at, f, 0.9, vel * 0.2, { wet: 0.8 });
        this.tone(out, at, f * 4, 0.35, vel * 0.05, { wet: 0.8 });
        return this.tone(out, at, f * 2.01, 0.6, vel * 0.06, { wet: 0.8 });
      case 3: // The lid of the pot.
        for (const [k, g] of [[1, 0.05], [1.47, 0.045], [2.09, 0.035], [2.56, 0.03]] as const) this.tone(out, at, 640 * k, 0.16, vel * g, { wave: 'square', cut: 5200 });
        return this.puff(out, at + 0.035, 3400, 3, 0.05, vel * 0.16);
      case 4: // A bicycle bell.
        for (const k of [0, 0.075]) {
          this.tone(out, at + k, 2093, 0.7, vel * 0.09, { wet: 0.5 });
          this.tone(out, at + k, 2093 * 2.76, 0.3, vel * 0.03, { wet: 0.5 });
        }
        return;
      case 5: // Marbles on wood.
        this.tone(out, at, f, 0.32, vel * 0.42, { wet: 0.25 });
        this.tone(out, at, f * 3.95, 0.09, vel * 0.13, { wet: 0.2 });
        return this.puff(out, at, 1900, 2, 0.02, vel * 0.2);
      case 6: // The chillies grow in slow chords.
        for (const c of [-9, 8]) this.tone(out, at, f, d, vel * 0.055, { wave: 'sawtooth', detune: c, attack: Math.min(0.22, d * 0.4), cut: 1700, hold: true, vibrato: f * 0.006, wet: 0.7 });
        return;
      case 7: // Zug.
        this.puff(out, at, 4200, 2, 0.06, vel * 0.16);
        this.throat(out, at + 0.03, hz(midi), Math.max(0.16, d * 0.85), vel * 0.75, [320, 800, 2200], [430, 950, 2300], { attack: 0.02, wet: 0.2 });
        return this.puff(out, at + 0.04 + Math.max(0.16, d * 0.85), 900, 2, 0.03, vel * 0.14);
      case 8: // Meow, in tune by accident.
        return this.throat(out, at, f * 0.86, Math.max(0.42, d), vel * 0.62, [420, 1900, 2900], [900, 1250, 2700], { to: f * 0.97, attack: 0.09, vibrato: f * 0.018 });
      case 9: // A power chord through a tired amplifier.
        for (const k of [1, 1.5, 2]) this.tone(this.fuzz, at, (f < 90 ? f * 2 : f) * k, Math.max(0.12, d * 0.9), vel * 0.24, { wave: 'sawtooth', cut: 2400, cutTo: d < 0.25 ? 500 : 1500, hold: d > 0.25, wet: 0 });
        return;
      case 10: // A chisel on marble.
        this.tone(out, at, 3120, 0.13, vel * 0.09, { wet: 0.6 });
        this.tone(out, at, 4710, 0.08, vel * 0.06, { wet: 0.6 });
        return this.puff(out, at, 2600, 1.5, 0.03, vel * 0.3);
      case 11: // The left hook.
        this.tone(out, at, 165, 0.26, vel * 0.85, { to: 43, glide: 0.09, attack: 0.002, wet: 0.08 });
        return this.puff(out, at, 1200, 0.8, 0.02, vel * 0.25, { wet: 0 });
      case 12: // 140 percent.
        this.tone(out, at, f, 0.2, vel * 0.15, { wave: 'sawtooth', cut: 3800, cutTo: 400, q: 7, wet: 0.45 });
        return this.tone(out, at + STEP * 0.75, f, 0.12, vel * 0.05, { wave: 'square', cut: 2200, cutTo: 500, wet: 0.7 });
      case 13: // A kazoo in the back seat.
        this.throat(out, at, f, d * 0.92, vel * 0.5, [900, 1900, 3200], [980, 2100, 3300], { attack: 0.02, vibrato: f * 0.012, wet: 0.2 });
        return this.tone(out, at, f, d * 0.92, vel * 0.05, { wave: 'square', hold: true, cut: 3000 });
      case 14: // A double bass in a raincoat.
        this.tone(out, at, f * 1.02, 0.55, vel * 0.5, { wave: 'triangle', to: f, glide: 0.04, cut: 900, cutTo: 180, wet: 0.12 });
        return this.puff(out, at, 700, 2, 0.03, vel * 0.16, { wet: 0 });
      case 15: // The trumpet call from the tower. It just stops.
        for (const c of [-4, 5]) this.tone(out, at, f, d, vel * 0.1, { wave: 'sawtooth', detune: c, attack: 0.03, cut: 900, cutTo: 4200, q: 1.6, hold: true, vibrato: f * 0.007, wet: 0.7 });
        return;
      case 16: // Ten metres, one splash.
        this.puff(out, at, 900, 0.7, Math.min(1.3, 0.25 + d), vel * 0.34, { to: 5200, attack: 0.03, wet: 0.6 });
        return this.tone(out, at, 260, 0.2, vel * 0.18, { to: 90 });
      case 17: // A wooden spoon.
        this.puff(out, at, 2400, 0.9, 0.11, vel * 0.42);
        return this.tone(out, at, 410, 0.06, vel * 0.22, { wave: 'triangle', to: 300 });
      case 18: // A drop, falling into the bath.
        this.tone(out, at, f, 0.11, vel * 0.26, { to: f * 2.1, glide: 0.09, wet: 0.9 });
        return this.tone(out, at + 0.06, f * 2.1, 0.07, vel * 0.08, { to: f * 2.8, wet: 0.9 });
      case 19: // Aah.
        return this.throat(out, at, f, d, vel * 0.55, [700, 1150, 2700], [760, 1220, 2800], { attack: Math.min(0.14, d * 0.3), wet: 0.95 });
      case 20: // The stone that rings once a year.
        for (const [k, g, l] of [[0.5, 0.16, 4.4], [1, 0.2, 3.4], [1.19, 0.09, 2.4], [1.5, 0.06, 2], [2, 0.07, 1.6], [2.74, 0.04, 0.9]] as const) this.tone(out, at, f * k, l * Math.min(1, 0.4 + d / 3), vel * g, { wet: 0.8 });
        return;
      case 21: // Tick, tock.
        this.puff(out, at, midi === 0 ? 3300 : 2300, 8, 0.03, vel * 0.55);
        return this.tone(out, at, midi === 0 ? 1650 : 1180, 0.025, vel * 0.08, { wave: 'square' });
      case 22: {
        // Two arms and no keyboard, so it slides.
        const from = this.theremin;
        this.theremin = f;
        this.tone(out, at, from, d + 0.1, vel * 0.14, { to: f, glide: 0.12, attack: 0.1, hold: true, vibrato: f * 0.014, wet: 0.9 });
        return this.tone(out, at, from * 2, d + 0.1, vel * 0.025, { to: f * 2, glide: 0.12, attack: 0.1, hold: true, vibrato: f * 0.02, wet: 0.9 });
      }
      default: // You, the way you sound in your head.
        this.throat(out, at, f, d, vel * 0.5, [360, 900, 2300], [420, 1000, 2400], { attack: 0.05, wet: 0.7 });
        return this.tone(out, at, f, d, vel * 0.16, { wave: 'triangle', attack: 0.04, hold: true, vibrato: f * 0.01, wet: 0.7 });
    }
  }

  /** The building repeats you, as a music box would. */
  echo(flat: number, len: number, vel: number, wait: number, solo: boolean): void {
    if (!this.ctx || !this.on) return;
    if (solo) return this.play(YOU, PITCH[flat]!, len, vel, wait);
    const at = this.now + wait + 0.005;
    const f = hz(PITCH[flat]!);
    const out = this.pans[flat]!;
    this.tone(out, at, f, 0.7 + len * 0.1, vel * 0.26, { wet: 0.8 });
    this.tone(out, at, f * 3, 0.3, vel * 0.07, { wet: 0.8 });
    this.tone(out, at, f * 2, 0.5, vel * 0.08, { wave: 'triangle', wet: 0.8 });
  }

  /** A finger on a window pane. */
  touch(flat: number, vel: number): void {
    if (!this.ctx || !this.on) return;
    const at = this.now;
    const f = hz(PITCH[flat]!);
    this.puff(this.pans[flat]!, at, 1800, 3, 0.03, vel * 0.3);
    this.tone(this.pans[flat]!, at, f, 0.7, vel * 0.26, { wave: 'triangle', cut: 3000, cutTo: 600, wet: 0.6 });
  }

  /** A switch, a curtain, and a lamp that hums for a moment. */
  lamp(flat: number): void {
    if (!this.ctx || !this.on) return;
    const at = this.now;
    const out = this.pans[flat]!;
    this.puff(out, at, 3000, 4, 0.02, 0.5);
    this.puff(out, at + 0.05, 700, 0.8, 0.45, 0.1, { to: 2600, attack: 0.18 });
    [0, 4, 7, 12].forEach((k, i) => this.tone(out, at + 0.06 + i * 0.045, hz(PITCH[flat]! + (k === 4 ? 3 : k) + (PITCH[flat]! < 55 ? 12 : 0)), 0.5, 0.075, { wet: 0.9 }));
  }

  yawn(flat: number): void {
    if (!this.ctx || !this.on) return;
    this.throat(this.pans[flat]!, this.now, 330, 0.9, 0.3, [700, 1200, 2600], [350, 900, 2200], { to: 150, attack: 0.25 });
  }

  /** The buttons for people without a microphone. */
  hands(): void {
    if (!this.ctx || !this.on) return;
    for (const k of [0, 0.011, 0.024]) this.puff(this.band, this.now + k, 1500, 1.1, k ? 0.13 : 0.02, 0.6, { wet: 0.5 });
  }
  finger(): void {
    if (!this.ctx || !this.on) return;
    this.puff(this.band, this.now, 5200, 0.7, 0.7, 0.2, { attack: 0.09 });
  }

  /** The fuse box gives up. */
  blackout(): void {
    if (!this.ctx) return;
    this.duck(0);
    if (!this.on) return;
    this.tone(this.band, this.now, 220, 1.5, 0.4, { wave: 'sawtooth', to: 28, cut: 1400, cutTo: 60, wet: 0.6 });
    this.puff(this.band, this.now, 2000, 1, 0.05, 0.6);
  }

  knock(): void {
    if (!this.ctx || !this.on) return;
    for (const k of [0, 0.2, 0.4]) {
      this.tone(this.band, this.now + k, 190, 0.12, 0.7, { to: 90, glide: 0.05, wet: 0.5 });
      this.puff(this.band, this.now + k, 700, 1.2, 0.05, 0.6);
    }
  }

  stamp(): void {
    if (!this.ctx || !this.on) return;
    this.tone(this.band, this.now, 120, 0.2, 0.9, { to: 50, wet: 0.2 });
    this.puff(this.band, this.now, 500, 0.8, 0.09, 0.8);
  }
}
