import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ECHO, FLATS, PITCH, STEP, flatOf } from '../src/rules.ts';
import { Rng } from '../src/rng.ts';
import { keyShift, pack, readHash, settle, tuneHash, unpack, type Sung } from '../src/tune.ts';

const sing = (notes: [number, number][], shift = 0): Sung[] => {
  let at = 3.1;
  return notes.map(([midi, beats]) => {
    const n = { midi: midi + shift, at, len: beats * STEP * 0.9 };
    at += beats * STEP;
    return n;
  });
};
// Jingle Bells in C major, which is nobody's G minor.
const JINGLE: [number, number][] = [[64, 1], [64, 1], [64, 2], [64, 1], [64, 1], [64, 2], [64, 1], [67, 1], [60, 1], [62, 1], [64, 4]];

test('24 flats, 24 different notes, and every note finds its flat', () => {
  assert.equal(PITCH.length, FLATS);
  assert.equal(new Set(PITCH).size, FLATS);
  PITCH.forEach((m, i) => assert.equal(flatOf(m), i));
  assert.deepEqual(new Set(PITCH.map((m) => m % 12)), new Set([7, 9, 10, 0, 2, 3, 5]));
});

test('a voice outside the building is moved in by octaves', () => {
  for (const m of [20, 31, 95, 103.4]) {
    const got = PITCH[flatOf(m)]!;
    const d = (((got - m) % 12) + 12) % 12;
    assert.ok(Math.min(d, 12 - d) <= 1.01);
  }
});

test('a tune keeps its shape in whatever key you sing it', () => {
  const want = settle(sing(JINGLE)).map((n) => PITCH[n.flat]!);
  const steps = (a: number[]): number[] => a.slice(1).map((m, i) => m - a[i]!);
  assert.deepEqual(steps(want), steps(JINGLE.map((n) => n[0])), 'every interval survives');
  for (const s of [-5, -2, 0.4, 1, 3.7, 6, 12]) assert.deepEqual(steps(settle(sing(JINGLE, s)).map((n) => PITCH[n.flat]!)), steps(want), `moved by ${s}`);
});

test('the move is a small one', () => {
  for (let s = 0; s < 12; s++) assert.ok(Math.abs(keyShift(sing(JINGLE, s))) <= 6);
});

test('the rhythm is kept, in eighths', () => {
  assert.deepEqual(settle(sing(JINGLE)).map((n) => n.at), [0, 1, 2, 4, 5, 6, 8, 9, 10, 11, 12]);
  const long = settle(sing(Array.from({ length: 60 }, (_, i) => [60 + (i % 5), 1])));
  assert.ok(long.every((n) => n.at < ECHO && n.at + n.len <= ECHO));
});

test('a tune survives the trip through a link', () => {
  const r = new Rng(7);
  for (let k = 0; k < 200; k++) {
    let at = 0;
    const tune = Array.from({ length: 1 + r.int(16) }, () => {
      const len = 1 + r.int(4);
      const n = { flat: r.int(FLATS), at, len };
      at += len;
      return n;
    }).filter((n) => n.at + n.len <= ECHO);
    assert.deepEqual(unpack(pack(tune)), tune);
    const back = readHash(tuneHash(tune, '  Aunt \n Żaneta  '));
    assert.deepEqual(back.tune, tune);
    assert.equal(back.cc, 'Aunt Żaneta');
  }
});

test('a strange link does no harm', () => {
  for (const h of ['', '#', '#tune=', '#tune=zz9', '#tune=a0', '#tune=<script>', '#tune=a1&cc=%00%01', `#tune=${'a9'.repeat(400)}`, `#cc=${'x'.repeat(900)}`]) {
    const got = readHash(h);
    assert.ok(got.tune.every((n) => n.flat < FLATS && n.at < ECHO));
    assert.ok(got.cc.length <= 24);
  }
});
