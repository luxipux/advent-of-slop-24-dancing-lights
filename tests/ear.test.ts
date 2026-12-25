import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Ear, pitch } from '../src/ear.ts';
import { hz, midiOf } from '../src/rules.ts';
import { RATE, SIZE, clapAt, during, evening, hum, noise, play, shhh, sum, whistle, type Wave } from './voices.ts';

const sample = (w: Wave): Float32Array => Float32Array.from({ length: SIZE }, (_, i) => w(i / RATE));
const room = noise(0.002);

function hear(w: Wave, seconds: number, own?: (t: number) => number) {
  const ear = new Ear();
  const out = { claps: 0, hushes: 0, notes: [] as number[], loud: 0, top: 0, frames: 0 };
  play(sum(room, w), seconds, (x, t) => {
    const h = ear.listen(x, RATE, 1 / 60, own?.(t) ?? 0);
    out.frames++;
    if (h.clap) out.claps++;
    if (h.hush) out.hushes++;
    if (h.midi !== null) out.notes.push(h.midi);
    if (h.level > 0.03) out.loud++;
    out.top = Math.max(out.top, h.level);
  });
  return out;
}

test('a hum is heard as the note it is, from a deep voice to a child', () => {
  for (const f of [80, 98, 130, 196, 247, 311, 440, 622, 880, 1000]) {
    const p = pitch(sample(hum(f)), RATE);
    assert.ok(Math.abs(midiOf(p.hz) - midiOf(f)) < 0.5, `${f} Hz heard as ${p.hz.toFixed(1)}`);
    assert.ok(p.clear > 0.85);
  }
});

test('a whistle counts too, however high', () => {
  for (const f of [700, 1200, 1800, 2300]) {
    const h = hear(during(0.6, 2, whistle(f)), 2.4);
    assert.ok(h.notes.length > 40, `${f} Hz: ${h.notes.length} windows`);
    assert.ok(h.notes.every((m) => Math.abs(m - midiOf(f)) < 0.6));
    assert.equal(h.hushes, 0);
  }
});

test('noise is not a note, and a quiet room is nothing at all', () => {
  assert.ok(pitch(sample(noise(0.2)), RATE).clear < 0.6);
  const h = hear(() => 0, 8);
  assert.equal(h.notes.length + h.claps + h.hushes, 0);
  assert.ok(h.loud < h.frames * 0.02, `${h.loud} of ${h.frames}`);
});

test('a room with a fan in it goes quiet after a moment', () => {
  const ear = new Ear();
  let late = 0;
  play(noise(0.02), 6, (x, t) => {
    const h = ear.listen(x, RATE, 1 / 60);
    if (t > 2 && h.level > 0.03) late++;
    assert.equal(h.hush && t > 1, false);
  });
  assert.equal(late, 0);
});

test('claps are counted once each, and a voice is not a clap', () => {
  const claps = hear(sum(clapAt(1), clapAt(1.6), clapAt(2.2, 0.4), clapAt(3)), 4);
  assert.equal(claps.claps, 4);
  assert.equal(claps.hushes, 0);
  const song = hear(sum(during(0.7, 1.5, hum(220)), during(1.7, 2.4, hum(294)), during(2.6, 3.4, hum(262))), 4);
  assert.equal(song.claps, 0);
});

test('shushing is noticed once per shush, and is not a clap', () => {
  const h = hear(sum(during(1, 1.9, shhh()), during(2.6, 3.4, shhh())), 4);
  assert.equal(h.hushes, 2);
  assert.equal(h.notes.length, 0);
  assert.equal(hear(during(1, 3, hum(200)), 4).hushes, 0);
});

test('the page does not wake the house with its own loudspeakers', () => {
  // A melody from our own speakers, a bit quieter in the microphone, while the page knows how loud it plays.
  const tune: Wave = (t) => hum(hz([67, 70, 74, 62][((Math.floor(t * 3) % 4) + 4) % 4]!), 0.12)(t) * Math.exp(-((t * 3) % 1) * 2);
  const own = (t: number): number => 0.09 * Math.exp(-((t * 3) % 1) * 2) + 0.01;
  const ear = new Ear();
  let woke = 0;
  play(sum(room, (t) => tune(t) * 0.5), 10, (x, t) => {
    const h = ear.listen(x, RATE, 1 / 60, own(t));
    if (t > 1.5 && (h.level > 0.1 || h.clap || h.hush)) woke++;
  });
  assert.ok(woke < 6, `${woke} windows out of 510`);
});

test('and still hears you hum over them', () => {
  const tune: Wave = (t) => hum(hz([67, 70, 74, 62][((Math.floor(t * 3) % 4) + 4) % 4]!), 0.12)(t) * Math.exp(-((t * 3) % 1) * 2) * 0.3;
  const own = (t: number): number => 0.09 * Math.exp(-((t * 3) % 1) * 2) + 0.01;
  const ear = new Ear();
  let right = 0;
  play(sum(room, tune, during(4, 6, hum(175, 0.2))), 7, (x, t) => {
    const h = ear.listen(x, RATE, 1 / 60, own(t));
    if (t > 4.2 && t < 6 && h.midi !== null && Math.abs(h.midi - midiOf(175)) < 0.7) right++;
  });
  assert.ok(right > 60, `${right} of 108 windows`);
});

const LINE = [57, 60, 64, 62, 60, 55, 57, 69, 67, 64];
/** Half a second of every note, and a breath after ten. */
const singer = (amp: number): Wave => (t) => {
  const k = Math.floor(t / 0.6);
  const u = t - k * 0.6;
  return t < 1 || u > 0.5 || k % 12 > 9 ? 0 : hum(hz(LINE[k % 12]!), amp)(t) * Math.min(1, u / 0.02, (0.5 - u) / 0.03);
};
for (const [where, leak, amp, enough] of [['with headphones', 0, 0.04, 0.95], ['with small loudspeakers', 0.2, 0.06, 0.8], ['next to a loud speaker', 0.8, 0, 0]] as const) {
  test(`${where}, the louder the band the harder it listens`, () => {
    const ear = new Ear();
    const got = { sung: 0, heard: 0, fake: 0 };
    let singing = 0;
    evening({ seconds: 26, leak, delay: 0.06, voice: amp ? singer(amp) : undefined }, (x, own, t) => {
      const h = ear.listen(x, RATE, 1 / 60, own);
      const k = Math.floor(t / 0.6);
      const u = t - k * 0.6;
      if (t > 8 && amp && k % 12 <= 9 && u > 0.1 && u < 0.48) {
        got.sung++;
        if (h.level > 0.05) got.heard++;
      } else if (t > 8 && !amp && (h.level > 0.05 || h.clap || h.hush)) got.fake++;
      singing = h.level > 0.08 ? 0.35 : Math.max(0, singing - 1 / 60);
      return { quieter: singing > 0 };
    });
    assert.ok(got.heard >= got.sung * enough, `${got.heard} of ${got.sung}`);
    assert.ok(got.fake < 10, `${got.fake} windows of nobody`);
  });
}
