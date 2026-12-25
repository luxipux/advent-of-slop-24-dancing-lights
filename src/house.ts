// The building at No. 24. It hears things, wakes up, and does not go back to sleep. No graphics and no sound in here.
import { SILENCE, type Heard } from './ear.ts';
import { facade, nearest, type Facade } from './facade.ts';
import { BAR, CLAP, DRIFT, ENOUGH, FLATS, HUSH, KEEP, PAUSE, PHRASE, PITCH, STEP, STEPS, TAP, THIN, WAKE, YAWN, YOU, flatOf } from './rules.ts';
import { CAROL_BARS, carol, loop, tease, type Note } from './score.ts';
import { lengthOf, settle, type Lit, type Sung } from './tune.ts';

/** waking: you do the work. alive: they do. Then the finale: dark, solo, answer, carol. */
export type Phase = 'waking' | 'alive' | 'song' | 'dark' | 'solo' | 'answer' | 'carol' | 'done';
export type Reason = 'voice' | 'clap' | 'hush' | 'tap' | 'neighbours' | 'song';

/** `wait` is how many seconds from now it should be heard and seen. */
export type Event =
  | { type: 'note'; note: Note; wait: number }
  | { type: 'echo'; flat: number; len: number; vel: number; wait: number; solo: boolean }
  | { type: 'touch'; flat: number; vel: number; sound: boolean }
  | { type: 'knock'; from: number; to: number }
  | { type: 'wake'; flat: number; by: Reason }
  | { type: 'sleep'; flat: number }
  | { type: 'clap' }
  | { type: 'hush' }
  | { type: 'phase'; phase: Phase }
  | { type: 'answering' };

export interface Flat {
  /** 0 fast asleep, 1 awake. */
  charge: number;
  awake: boolean;
  /** The how-manieth to wake up, from 1. */
  order: number;
}

/** What goes into the complaint. */
export interface Record {
  seconds: number;
  claps: number;
  hushes: number;
  notes: number;
  longest: number;
  /** Woken by you, not by the neighbours. */
  yours: number;
  loudest: number;
  first: number;
  last: number;
  song: boolean;
}

/** For people who clap but do not sing: the four notes everybody knows. */
export const KNOWN: readonly Lit[] = [
  { flat: 16, at: 0, len: 2 }, { flat: 15, at: 2, len: 1 }, { flat: 16, at: 3, len: 1 }, { flat: 14, at: 4, len: 2 },
  { flat: 16, at: 6, len: 2 }, { flat: 15, at: 8, len: 1 }, { flat: 16, at: 9, len: 1 }, { flat: 14, at: 10, len: 2 },
];
/** Notes are handed out this early, so the sound card can be on time. */
const AHEAD = 0.09;

export class House {
  phase: Phase = 'waking';
  t = 0;
  readonly flats: Flat[] = Array.from({ length: FLATS }, () => ({ charge: 0, awake: false, order: 0 }));
  readonly log: Record = { seconds: 0, claps: 0, hushes: 0, notes: 0, longest: 0, yours: 0, loudest: 0, first: -1, last: -1, song: false };
  /** The best phrase so far, in the key of the building. */
  tune: Lit[] = [];
  /** A key or a finger that is being held on a window. */
  finger: number | null = null;
  plan: Facade;
  /** Seconds since the band started, or since the finale did. */
  music = -1;
  /** In bars: where the solo, the answer and the carol begin. */
  marks = { solo: 2, answer: 3, carol: 4 };
  songLeft = 0;

  private step = 0;
  private out: Event[] = [];
  private silence = 0;
  private yawn = 0;
  private started = false;
  private aim = -1;
  private aimed = 0;
  private sung: Sung[] = [];
  private cur: { sum: number; n: number; at: number; end: number; tap: boolean } | null = null;
  private other = 0;
  private echoes: { at: number; lit: Lit }[] = [];
  private nextWake = 0;
  /** The bar in which the full band gives way to the finale. */
  private curtain = Infinity;

  constructor(tall: boolean, song = 0) {
    this.plan = facade(tall);
    if (song > 0) {
      this.phase = 'song';
      this.songLeft = song;
      this.log.song = true;
    }
  }

  get awake(): number {
    let k = 0;
    for (const f of this.flats) if (f.awake) k++;
    return k;
  }
  get bar(): number {
    return this.music < 0 ? 0 : Math.floor(this.music / BAR);
  }
  /** The bar of the carol itself, or -1. */
  get carolBar(): number {
    return this.phase === 'carol' ? this.bar - this.marks.carol : -1;
  }
  private get early(): boolean {
    return this.phase === 'waking' || this.phase === 'alive';
  }

  private wakeUp(i: number, by: Reason): void {
    const f = this.flats[i]!;
    if (f.awake || i === YOU) return;
    f.awake = true;
    f.charge = 1;
    f.order = this.awake;
    if (by !== 'neighbours') this.log.yours++;
    if (this.log.first < 0) this.log.first = i;
    this.log.last = i;
    this.out.push({ type: 'wake', flat: i, by });
    if (this.music < 0) {
      this.music = 0;
      this.step = 0;
    }
    if (this.phase === 'waking' && this.awake >= ENOUGH) {
      this.phase = 'alive';
      this.nextWake = this.music + 3 * BAR;
      this.out.push({ type: 'phase', phase: 'alive' });
    }
  }

  /** Whose door a sound at window `i` ends up at. */
  private door(i: number): number {
    if (i !== YOU && !this.flats[i]!.awake) return i;
    return nearest(this.plan, i, (k) => k !== YOU && !this.flats[k]!.awake);
  }

  /** The one who is closest to getting up. */
  private readiest(): number {
    let best = -1;
    let most = -1;
    this.flats.forEach((f, i) => {
      if (i === YOU || f.awake) return;
      // Somebody new each time, not always the ground floor.
      const c = f.charge + ((i * 7 + this.awake * 5) % FLATS) * 1e-3;
      if (c > most) {
        most = c;
        best = i;
      }
    });
    return best;
  }

  private charge(i: number, much: number, by: Reason): void {
    if (i < 0) return;
    const f = this.flats[i]!;
    f.charge = Math.min(1, f.charge + much);
    if (f.charge >= 1 && !f.awake) this.wakeUp(i, by);
  }

  /** A sound was made. The night has begun, and nobody is going to sleep for a while. */
  private stir(): void {
    this.silence = 0;
    this.yawn = 0;
    this.started = true;
  }

  /** A knock on a window, with a finger or a key. */
  tap(i: number): void {
    if (!this.early) return;
    this.stir();
    this.out.push({ type: 'touch', flat: i, vel: 0.8, sound: true });
    this.close();
    this.cur = { sum: PITCH[i]!, n: 1, at: this.t, end: this.t + 0.18, tap: true };
    this.log.notes++;
    const to = this.door(i);
    if (to >= 0 && to !== i) this.out.push({ type: 'knock', from: i, to });
    this.charge(to, TAP, 'tap');
  }

  clap(): void {
    if (!this.early) return;
    this.stir();
    this.log.claps++;
    this.out.push({ type: 'clap' });
    this.charge(this.readiest(), CLAP, 'clap');
  }

  /** "Shhh." As if that ever helped. */
  hush(): void {
    if (!this.early) return;
    this.stir();
    this.log.hushes++;
    this.out.push({ type: 'hush' });
    this.charge(this.readiest(), CLAP, 'hush');
  }

  private close(): void {
    const c = this.cur;
    this.cur = null;
    this.other = 0;
    if (!c) return;
    const len = c.end - c.at;
    if (len < 0.07) return;
    this.sung.push({ midi: c.sum / c.n, at: c.at, len });
    if (!c.tap) this.log.notes++;
    this.log.longest = Math.max(this.log.longest, len);
    if (this.sung.length > 40) this.sung.shift();
  }

  /** Cuts a hum into notes. */
  private write(midi: number | null, dt: number): void {
    const c = this.cur;
    if (midi === null) {
      if (c && this.t - c.end > 0.11) this.close();
      return;
    }
    if (c && Math.abs(midi - c.sum / c.n) > 0.7) {
      this.other += dt;
      if (this.other > 0.06) this.close();
      else return;
    }
    if (!this.cur) this.cur = { sum: midi, n: 1, at: this.t, end: this.t, tap: false };
    else {
      this.other = 0;
      this.cur.sum += midi;
      this.cur.n++;
    }
    this.cur.end = this.t + dt;
  }

  /** The phrase is over. If it was one, the building says it back. */
  private reply(): void {
    this.close();
    const said = this.sung;
    this.sung = [];
    if (said.length < PHRASE) return;
    const lit = settle(said);
    if (lit.length < PHRASE) return;
    if (lit.length >= this.tune.length) this.tune = lit;
    if (this.echoes.length > 0) return;
    const start = this.music < 0 ? this.t + 0.15 : this.t + BAR - (this.music % BAR);
    this.echoes = lit.map((l) => ({ at: start + l.at * STEP, lit: l }));
    this.out.push({ type: 'answering' });
  }

  private hear(h: Heard, dt: number): void {
    const held = this.finger;
    const midi = held === null ? h.midi : PITCH[held]!;
    const level = held === null ? h.level : 0.8;
    this.log.loudest = Math.max(this.log.loudest, h.level);
    if (h.clap) this.clap();
    if (h.hush) this.hush();
    if (held !== null && this.cur?.tap) this.cur.end = this.t + dt;
    else if (this.cur?.tap && midi === null) {
      if (this.t - this.cur.end > 0.02) this.close();
    } else this.write(midi, dt);

    if (level > 0.03) this.stir();
    else this.silence += dt;
    if (level <= 0.03) this.aim = -1;
    else if (midi !== null) {
      const at = flatOf(midi);
      const to = this.door(at);
      this.aimed += dt;
      if (at !== this.aim || this.aimed > 0.42) {
        if (held === null) this.out.push({ type: 'touch', flat: at, vel: level, sound: false });
        if (to >= 0 && to !== at) this.out.push({ type: 'knock', from: at, to });
        this.aim = at;
        this.aimed = 0;
      }
      const by = held === null ? 'voice' : 'tap';
      const much = (dt / WAKE) * (0.45 + 0.55 * level) * (this.music < 0 ? 1.5 : 1);
      this.charge(to, much, by);
      this.charge(this.readiest(), much * THIN, by);
    } else if (level > 0.2 && !h.clap) {
      // Talking, whistling out of tune, a hoover. It all counts, only slower.
      this.charge(this.readiest(), (dt / WAKE) * (0.35 + level), 'voice');
    }
    if (this.silence > PAUSE && (this.sung.length > 0 || this.cur)) this.reply();
  }

  /** Somebody sent a tune. The building already knows it by heart. */
  evidence(tune: readonly Lit[]): void {
    for (let i = 0; i < YOU; i++) this.wakeUp(i, 'neighbours');
    this.out = this.out.filter((e) => e.type !== 'wake');
    this.tune = [...tune];
    this.log.notes = tune.length;
    this.finale();
  }

  /** Jumps to the paperwork. */
  skip(): void {
    if (this.phase === 'done') return;
    for (let i = 0; i < YOU; i++) this.wakeUp(i, 'neighbours');
    this.finish();
  }

  private finish(): void {
    this.reply();
    this.echoes = [];
    if (this.tune.length === 0) this.tune = this.log.song ? [] : [...KNOWN];
    this.phase = 'done';
    this.out.push({ type: 'phase', phase: 'done' });
  }

  private finale(): void {
    this.reply();
    this.echoes = [];
    const tune = this.tune.length ? this.tune : KNOWN;
    this.tune = [...tune];
    const bars = Math.max(1, Math.ceil(lengthOf(tune) / STEPS));
    this.marks = { solo: 2, answer: 2 + bars, carol: 2 + 2 * bars };
    this.music = 0;
    this.step = 0;
    this.phase = 'dark';
    this.out.push({ type: 'phase', phase: 'dark' });
  }

  private play(at: number, wait: number): void {
    const bar = Math.floor(at / STEPS);
    const step = at % STEPS;
    const send = (note: Note): void => void this.out.push({ type: 'note', note, wait });
    if (this.phase === 'waking' || this.phase === 'alive') {
      const up = this.flats.flatMap((f, i) => (f.awake ? [i] : []));
      for (const i of up) loop(i, bar, step).forEach(send);
      if (up.length >= 17) {
        const t = tease(up, bar, step);
        if (t) send(t);
      }
      return;
    }
    const { solo, answer, carol: start } = this.marks;
    if (bar >= start) carol(bar - start, step).forEach(send);
    else if (bar >= solo) {
      const mine = bar < answer;
      const k = at - (mine ? solo : answer) * STEPS;
      for (const l of this.tune) if (l.at === k) this.out.push({ type: 'echo', flat: l.flat, len: l.len, vel: mine ? 0.9 : 0.8, wait, solo: mine });
    }
  }

  /** @param bands in song mode, how hard each of the 24 bands is hit right now, 0 to 1 */
  tick(dt: number, heard: Heard = SILENCE, bands?: Float32Array): Event[] {
    this.t += dt;
    if (this.phase === 'done') return this.flush();
    if (this.started || this.log.song || !this.early) this.log.seconds += dt;
    if (this.phase === 'song') {
      this.toSong(dt, bands);
      return this.flush();
    }
    if (this.early) {
      this.hear(heard, dt);
      this.flats.forEach((f) => {
        if (!f.awake) f.charge = Math.max(0, f.charge - DRIFT * dt);
      });
      this.snooze(dt);
    }
    for (let i = this.echoes.length - 1; i >= 0; i--) {
      const e = this.echoes[i]!;
      if (e.at > this.t + AHEAD) continue;
      this.echoes.splice(i, 1);
      this.out.push({ type: 'echo', flat: e.lit.flat, len: e.lit.len, vel: 0.7, wait: Math.max(0, e.at - this.t), solo: false });
    }
    if (this.music >= 0) this.band(dt);
    return this.flush();
  }

  /** Quiet for too long, and the last ones up go back to bed. Never when enough of them are up. */
  private snooze(dt: number): void {
    if (this.phase !== 'waking' || this.silence < HUSH || this.awake <= KEEP) return;
    this.yawn += dt;
    if (this.yawn < YAWN) return;
    this.yawn = 0;
    let last = -1;
    this.flats.forEach((f, i) => {
      if (f.awake && (last < 0 || f.order > this.flats[last]!.order)) last = i;
    });
    const f = this.flats[last]!;
    f.awake = false;
    f.charge = 0.5;
    this.out.push({ type: 'sleep', flat: last });
  }

  private band(dt: number): void {
    this.music += dt;
    while (this.step * STEP < this.music + AHEAD) {
      this.play(this.step, Math.max(0, this.step * STEP - this.music));
      this.step++;
    }
    if (this.phase === 'alive') {
      if (this.music >= this.nextWake) {
        this.nextWake += 2 * BAR;
        const to = this.readiest();
        if (to >= 0) this.wakeUp(to, 'neighbours');
      }
      // The last one up gets a few bars of the full band, then it goes dark.
      if (this.awake >= YOU && this.curtain === Infinity) this.curtain = this.bar + 5;
      if (this.bar >= this.curtain) this.finale();
      return;
    }
    if (this.phase === 'waking') return;
    const { solo, answer, carol: start } = this.marks;
    const b = this.bar;
    const next: Phase = b >= start + CAROL_BARS + 1 ? 'done' : b >= start ? 'carol' : b >= answer ? 'answer' : b >= solo ? 'solo' : 'dark';
    if (next === this.phase) return;
    if (next === 'solo') this.flats[YOU]!.awake = true;
    if (next === 'done') this.finish();
    else {
      this.phase = next;
      this.out.push({ type: 'phase', phase: next });
    }
  }

  private toSong(dt: number, bands?: Float32Array): void {
    this.songLeft -= dt;
    this.log.seconds = this.t;
    if (bands) {
      for (let i = 0; i < YOU; i++) {
        const b = bands[i]!;
        this.log.loudest = Math.max(this.log.loudest, b);
        // Nobody sleeps through the chorus, and hardly anybody through the first half minute.
        if (!this.flats[i]!.awake && b > 0.25) this.charge(i, dt * b * 0.5, 'song');
      }
      if (this.t > 24 || this.songLeft < 12) this.charge(this.readiest(), dt * 0.6, 'song');
      if (this.awake >= YOU && !this.flats[YOU]!.awake) this.flats[YOU]!.awake = true;
    }
    if (this.songLeft <= 0) {
      for (let i = 0; i < YOU; i++) this.wakeUp(i, 'song');
      this.finish();
    }
  }

  private flush(): Event[] {
    const o = this.out;
    this.out = [];
    return o;
  }
}
