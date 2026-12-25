import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Heard } from '../src/ear.ts';
import { facade, nearest } from '../src/facade.ts';
import { House, type Event } from '../src/house.ts';
import { ENOUGH, FLATS, PITCH, YOU } from '../src/rules.ts';

const quiet: Heard = { level: 0, midi: null, clap: false, hush: false };
type Bot = (t: number, h: House) => Heard;
const DT = 1 / 60;

function night(bot: Bot, most = 300, tall = false) {
  const h = new House(tall);
  const all: (Event & { t: number })[] = [];
  let self = 0;
  while (h.phase !== 'done' && h.t < most) {
    const t = h.t;
    for (const e of h.tick(DT, bot(t, h))) {
      all.push({ ...e, t });
      if (e.type === 'phase' && e.phase === 'alive') self = t;
    }
  }
  return { h, all, self };
}

const hum = (midi: number, on: number, off: number, level = 0.6): Bot => (t) => (t % (on + off) < on ? { ...quiet, level, midi } : quiet);
const TUNE = [57, 60, 64, 62, 60, 55, 57, 69, 67, 64, 62, 72, 52, 50, 59, 65];
const bots: Record<string, Bot> = {
  'hums one note': hum(57, 1.5, 0.5),
  'sings up and down': (t) => (t % 4 < 3.2 ? { ...quiet, level: 0.6, midi: 55 + 5 * Math.sin(t) } : quiet),
  'sings a tune all over the building': (t) => (t % 0.85 < 0.7 ? { ...quiet, level: 0.55, midi: TUNE[Math.floor(t / 0.85) % 16]! } : quiet),
  'hums quickly and quietly': (t) => (t % 0.42 < 0.33 ? { ...quiet, level: 0.35, midi: TUNE[Math.floor(t / 0.42) % 16]! } : quiet),
  'only claps': (t) => ({ ...quiet, level: t % 0.7 < 0.1 ? 0.4 : 0, clap: t % 0.7 < DT }),
  'whistles': hum(88, 0.8, 0.4, 0.5),
  'only shushes': (t) => ({ ...quiet, level: t % 1.4 < 0.7 ? 0.4 : 0, hush: t % 1.4 < DT }),
  'just talks': (t) => (t % 3 < 2.2 ? { ...quiet, level: 0.5 + 0.3 * Math.sin(t * 9) } : quiet),
  'taps windows': (t, h) => {
    if (t % 0.45 < DT) h.tap(Math.floor(t * 7.3) % YOU);
    return quiet;
  },
  'gives up at half time': (t, h) => (h.phase === 'waking' ? hum(62, 1, 1)(t, h) : quiet),
};

for (const [name, bot] of Object.entries(bots)) {
  test(`somebody who ${name} gets to the end in a few minutes`, () => {
    for (const tall of [false, true]) {
      const { h, all } = night(bot, 300, tall);
      assert.equal(h.phase, 'done');
      assert.ok(h.t > 60 && h.t < 160, `${h.t.toFixed(0)} s`);
      assert.equal(all.filter((e) => e.type === 'wake').length - all.filter((e) => e.type === 'sleep').length, YOU);
      assert.ok(h.tune.length >= 3);
    }
  });
}

test('nobody has to work for it: the first window soon, half of the building in half a minute', () => {
  for (const [name, bot] of Object.entries(bots)) {
    const h = new House(false);
    let first = 0;
    while (h.phase === 'waking' && h.t < 60) {
      h.tick(DT, bot(h.t, h));
      if (!first && h.awake) first = h.t;
    }
    assert.ok(first < 5, `${name}: first after ${first.toFixed(1)} s`);
    assert.ok(h.t > 12 && h.t < 32, `${name}: twelve after ${h.t.toFixed(1)} s`);
  }
});

test('without a sound nothing happens, ever', () => {
  const { h, all } = night(() => quiet, 200);
  assert.equal(h.phase, 'waking');
  assert.equal(h.awake, 0);
  assert.equal(all.length, 0);
});

test('from the twelfth on they do not need you', () => {
  const { h, all, self } = night(bots['gives up at half time']!);
  assert.equal(h.phase, 'done');
  const after = all.filter((e) => e.type === 'wake' && e.t > self);
  assert.equal(after.length, YOU - ENOUGH);
  assert.ok(after.every((e) => e.type === 'wake' && e.by === 'neighbours'));
  assert.equal(h.log.yours, ENOUGH);
});

test('laughing is allowed: a pause costs nothing, a long silence costs one window at a time, never all', () => {
  const h = new House(false);
  for (let t = 0; t < 40 && h.awake < 8; t += DT) h.tick(DT, hum(60, 1, 0.1)(t, h));
  assert.equal(h.awake, 8);
  let slept = 0;
  const run = (s: number): void => {
    for (let t = 0; t < s; t += DT) slept += h.tick(DT, quiet).filter((e) => e.type === 'sleep').length;
  };
  run(9);
  assert.equal(slept, 0);
  run(6);
  assert.equal(slept, 1);
  run(120);
  assert.equal(h.awake, 3);
});

test('one flat for every note, and a knock next door when somebody is already up', () => {
  const h = new House(false);
  const ev: Event[] = [];
  for (let t = 0; t < 6; t += DT) ev.push(...h.tick(DT, { ...quiet, level: 0.8, midi: PITCH[10]! }));
  const woke = ev.flatMap((e) => (e.type === 'wake' ? [e.flat] : []));
  assert.equal(woke[0], 10);
  assert.ok(woke.length >= 3);
  const f = facade(false);
  for (const i of woke) assert.ok(Math.hypot(f.at[i]![0] - f.at[10]![0], f.at[i]![1] - f.at[10]![1]) < 6);
  assert.ok(ev.some((e) => e.type === 'knock' && e.from === 10));
});

test('the first sound is answered at once', () => {
  const h = new House(false);
  const ev = h.tick(DT, { ...quiet, level: 0.3, midi: 60 });
  assert.ok(ev.some((e) => e.type === 'touch'));
});

test('flat 24 stays dark until the finale, whoever knocks', () => {
  const h = new House(false);
  for (let t = 0; t < 8; t += DT) {
    if (t % 0.4 < DT) h.tap(YOU);
    for (const e of h.tick(DT, quiet)) assert.ok(!(e.type === 'wake' && e.flat === YOU));
  }
  assert.ok(h.awake > 3);
  assert.equal(h.flats[YOU]!.awake, false);
});

test('a phrase comes back, and the finale opens with it', () => {
  const h = new House(false);
  const line = [55, 58, 62, 60, 58];
  const all: Event[] = [];
  for (let t = 0; t < 7; t += DT) {
    const i = Math.floor(t / 0.4);
    all.push(...h.tick(DT, t < 2 ? { ...quiet, level: 0.6, midi: line[i]! } : quiet));
  }
  const back = all.flatMap((e) => (e.type === 'echo' ? [PITCH[e.flat]!] : []));
  assert.deepEqual(back, line);
  assert.deepEqual(h.tune.map((n) => PITCH[n.flat]), line);
  let solo: number[] = [];
  while (h.phase !== 'done' && h.t < 300) {
    const heard = h.phase === 'waking' ? { ...quiet, level: 0.7, midi: 57 } : quiet;
    solo = solo.concat(h.tick(DT, heard).flatMap((e) => (e.type === 'echo' && e.solo ? [PITCH[e.flat]!] : [])));
  }
  assert.deepEqual(solo, line);
});

test('phases come in order and notes are never late', () => {
  const { all, h } = night(bots['sings up and down']!);
  assert.deepEqual(all.flatMap((e) => (e.type === 'phase' ? [e.phase] : [])), ['alive', 'dark', 'solo', 'answer', 'carol', 'done']);
  for (const e of all) if (e.type === 'note' || e.type === 'echo') assert.ok(e.wait >= 0 && e.wait < 0.12);
  assert.ok(h.log.longest > 0.2 && h.log.seconds > 50);
});

test('a slow computer gets the same night', () => {
  const h = new House(false);
  while (h.phase !== 'done' && h.t < 300) h.tick(0.1, { ...quiet, level: 0.7, midi: 57 });
  assert.equal(h.phase, 'done');
});

test('a song wakes everybody by itself, also a short one', () => {
  for (const s of [9, 40, 200]) {
    const h = new House(false, s);
    const bands = new Float32Array(FLATS);
    while (h.phase !== 'done' && h.t < 400) {
      for (let i = 0; i < FLATS; i++) bands[i] = Math.max(0, Math.sin(h.t * 5 + i)) * 0.7;
      h.tick(DT, quiet, bands);
    }
    assert.equal(h.phase, 'done');
    assert.ok(Math.abs(h.t - s) < 0.1);
    assert.equal(h.flats.filter((f, i) => f.awake && i !== YOU).length, YOU);
  }
});

test('you can skip to the paperwork at any time', () => {
  for (const at of [0, 5, 50, 80]) {
    const h = new House(true);
    while (h.t < at) h.tick(DT, { ...quiet, level: 0.7, midi: 57 });
    h.skip();
    assert.equal(h.phase, 'done');
    assert.ok(h.tune.length > 0);
  }
});

test('both facades have a window for everyone', () => {
  for (const tall of [false, true]) {
    const f = facade(tall);
    assert.equal(f.at.length, FLATS);
    assert.equal(new Set(f.at.map(String)).size, FLATS);
    assert.equal(nearest(f, 5, (i) => i === 9), 9);
    assert.equal(nearest(f, 5, () => false), -1);
  }
});
