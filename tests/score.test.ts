import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FLATS, STEPS, YOU } from '../src/rules.ts';
import { CAROL_BARS, CAROL_SECONDS, SECTIONS, carol, cast, loop, tease } from '../src/score.ts';

const NATURAL = new Set([7, 9, 10, 0, 2, 3, 5]);
/** Leontovych uses E natural and F sharp on the way up. */
const CHOIR = new Set([...NATURAL, 4, 6]);

test('every neighbour has a loop, in key, that fits its bar', () => {
  for (let who = 0; who < YOU; who++) {
    let notes = 0;
    for (let bar = 0; bar < 8; bar++)
      for (let s = 0; s < STEPS; s++)
        for (const n of loop(who, bar, s)) {
          notes++;
          assert.equal(n.who, who);
          assert.ok(n.vel > 0 && n.vel <= 1 && n.len > 0);
          if (n.midi > 20) assert.ok(NATURAL.has(n.midi % 12), `flat ${who + 1} plays ${n.midi}`);
        }
    assert.ok(notes > 0, `flat ${who + 1} is silent`);
  }
});

test('the carol is in key, everybody is in it, and it is about forty seconds long', () => {
  for (let b = 0; b < CAROL_BARS; b++)
    for (let s = 0; s < STEPS; s++)
      for (const n of carol(b, s)) if (n.midi > 20) assert.ok(CHOIR.has(n.midi % 12), `bar ${b}: ${n.midi}`);
  assert.equal(cast().size, FLATS);
  assert.ok(CAROL_SECONDS > 32 && CAROL_SECONDS < 42);
  assert.equal(SECTIONS.at(-1)!.from + SECTIONS.at(-1)!.bars, CAROL_BARS);
});

test('every bar of the melody is a full bar', () => {
  for (let b = 0; b < CAROL_BARS - 1; b++) {
    const top = Array.from({ length: STEPS }, (_, s) => carol(b, s)).flat();
    assert.ok(top.length > 0);
    assert.ok(carol(b, 0).length > 0, `bar ${b} starts with nothing`);
  }
});

test('the pigeon stops in the middle of a note', () => {
  const s = SECTIONS.find((x) => x.name === 'roar2')!;
  const last = Array.from({ length: STEPS }, (_, k) => carol(s.from + 3, k)).flat().filter((n) => n.who === 15);
  assert.equal(last.at(-1)!.len, 0.5);
});

test('the teaser is the four notes', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((s) => tease([1, 2, 3], 0, s)?.midi ?? 0), [70, 0, 69, 70, 67, 0]);
});
