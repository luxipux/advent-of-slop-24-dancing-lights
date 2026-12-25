import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Desk } from '../src/desk.ts';
import type { Heard } from '../src/ear.ts';
import { House } from '../src/house.ts';
import { FLATS, YOU } from '../src/rules.ts';
import { framing } from '../src/view/framing.ts';

const DT = 1 / 60;
const quiet: Heard = { level: 0, midi: null, clap: false, hush: false };
const loud = (t: number): Heard => ({ ...quiet, level: t % 1.6 < 1.2 ? 0.7 : 0, midi: t % 1.6 < 1.2 ? 57 + 6 * Math.sin(t * 2) : null, clap: t % 0.4 < DT });

function* night(tall: boolean, calm: boolean): Generator<{ h: House; d: Desk }> {
  const h = new House(tall);
  const d = new Desk();
  d.calm = calm;
  const wave = new Float32Array(256);
  for (let after = 0; after < 6; ) {
    const x = h.phase === 'waking' ? loud(h.t) : quiet;
    for (let i = 0; i < wave.length; i++) wave[i] = 0.25 * x.level * Math.sin(i * 0.3 + h.t * 40);
    for (const e of h.tick(DT, x)) d.take(e);
    d.frame(h, DT, wave, x.level);
    if (h.phase === 'done') after += DT;
    yield { h, d };
  }
}

/** All the light in the picture, about as the eye would add it up: 1 is every window full on. */
function light(d: Desk): number {
  let s = 0;
  for (let i = 0; i < FLATS; i++) s += (Math.min(1, d.lamp[i]!) * 0.6 + Math.min(1, d.beam[i]!) * 0.4) / FLATS;
  return s;
}
/** The most flashes in any one second. A flash is there and back again by a tenth, as in the web guidelines. */
function flashes(xs: number[], by = 0.1): number {
  const turns: number[] = [];
  let low = xs[0]!;
  let high = xs[0]!;
  let up = 0;
  xs.forEach((x, i) => {
    low = Math.min(low, x);
    high = Math.max(high, x);
    if (up <= 0 && x - low >= by) {
      if (up) turns.push(i);
      up = 1;
      high = x;
    } else if (up >= 0 && high - x >= by) {
      if (up) turns.push(i);
      up = -1;
      low = x;
    }
  });
  return Math.max(0, ...turns.map((a) => turns.filter((b) => b >= a && b < a + 1 / DT).length)) / 2;
}

test('the flash counter can count', () => {
  const strobe = (hz: number): number[] => Array.from({ length: 300 }, (_, i) => ((i * DT * hz) % 1 < 0.5 ? 1 : 0));
  assert.ok(flashes(strobe(8)) >= 7);
  assert.ok(flashes(strobe(2)) <= 2.5);
  assert.equal(flashes(Array.from({ length: 300 }, (_, i) => i / 300)), 0);
});

test('a light show, but never a strobe: at most three flashes in a second, and hardly any when calm', () => {
  for (const tall of [false, true]) {
    const xs: number[] = [];
    const cs: number[] = [];
    for (const { d } of night(tall, false)) xs.push(light(d));
    for (const { d } of night(tall, true)) cs.push(light(d));
    assert.ok(flashes(xs) <= 3, `${flashes(xs)} flashes`);
    assert.ok(flashes(cs) <= 1, `${flashes(cs)} flashes when calm`);
    const restless = (a: number[]): number => a.reduce((s, x, i) => s + (i ? Math.abs(x - a[i - 1]!) : 0), 0);
    assert.ok(restless(cs) < restless(xs) * 0.8, 'calm lights move less');
  }
});

test('the desk never leaves its scales, and beams always point out of the window', () => {
  for (const { h, d } of night(false, false)) {
    for (let i = 0; i < FLATS; i++) {
      for (const a of [d.lamp, d.glow, d.open, d.hit, d.beam, d.flash]) assert.ok(a[i]! >= 0 && a[i]! < 1.9, `${a[i]} in ${h.phase}`);
      const [x, y, z] = d.aim.subarray(i * 3, i * 3 + 3);
      assert.ok(Math.abs(Math.hypot(x!, y!, z!) - 1) < 1e-3);
      assert.ok(z! > 0.05, `a beam goes into the wall in ${h.phase}`);
    }
    assert.ok(d.near >= 0 && d.near <= 1 && d.rise >= 0 && d.rise <= 1);
  }
});

test('in the dark only one window is left', () => {
  let seen = false;
  for (const { h, d } of night(false, false)) {
    if (h.phase !== 'solo' || h.music < 6) continue;
    seen = true;
    for (let i = 0; i < FLATS; i++) if (i !== YOU) assert.ok(d.lamp[i]! < 0.1, `flat ${i + 1}: ${d.lamp[i]}`);
    assert.ok(d.lamp[YOU]! > 0.5);
  }
  assert.ok(seen);
});

test('the camera does not jump', () => {
  for (const [tall, aspect] of [[false, 16 / 9], [true, 9 / 19]] as const) {
    let was: { x: number; y: number; h: number } | null = null;
    for (const { h, d } of night(tall, false)) {
      const f = framing('show', h.plan, aspect, d.near, d.rise);
      if (was) {
        const step = Math.max(Math.abs(f.x - was.x), Math.abs(f.y - was.y), Math.abs(f.h - was.h));
        assert.ok(step < 0.35, `${step.toFixed(2)} m in one frame, ${h.phase}`);
      }
      was = f;
    }
  }
});

/** Four bars of your own song, as 24 bands: `beat` times a second, all of them or one after the other. */
function song(beat: number, together: boolean, calm = false): { mean: number; one: number; d: Desk } {
  const h = new House(false, 20);
  const d = new Desk();
  d.calm = calm;
  h.flats.forEach((f) => (f.awake = true));
  const xs: number[] = [];
  const one: number[] = [];
  for (let t = 0; t < 12; t += DT) {
    const bands = Float32Array.from({ length: FLATS }, (_, i) => Math.exp(-(((t * beat + (together ? 0 : i / FLATS)) % 1) / beat) * 7));
    h.tick(DT, quiet, bands);
    d.frame(h, DT, null, 0, bands);
    if (t > 3) {
      xs.push(light(d));
      one.push(Math.min(1, d.lamp[5]!));
    }
  }
  return { mean: flashes(xs), one: Math.max(...one) - Math.min(...one), d };
}

test('your own song makes single windows jump, and the building never flashes with it', () => {
  for (const beat of [1.5, 2, 3, 4, 5, 6, 8]) {
    for (const together of [false, true]) {
      const s = song(beat, together);
      assert.ok(s.mean <= 3, `${s.mean} flashes at ${beat} a second`);
      if (!together && beat <= 3) assert.ok(s.one > 0.4, `a window moves by ${s.one.toFixed(2)} at ${beat}`);
      assert.ok(song(beat, together, true).mean <= 1.5, `calm, ${beat} a second`);
    }
  }
});

test('a new night: the last lights go out one after another, and stay out', () => {
  const before = new Desk();
  before.lamp.fill(0.8);
  before.open.fill(1);
  const d = new Desk();
  d.goodNight(before);
  const h = new House(false, 21);
  const out = new Set<string>();
  for (let t = 0; t < 5; t += DT) {
    h.tick(DT, quiet);
    d.frame(h, DT, null, 0);
    d.lamp.forEach((l, i) => l < 0.4 && !out.has(`${i}`) && out.add(`${i}`));
    if (t > 0.9 && t < 1.2) assert.ok(out.size > 2 && out.size < 20, `${out.size} dark after a second`);
  }
  assert.ok(Math.max(...d.lamp, ...d.open) < 0.03);
});
