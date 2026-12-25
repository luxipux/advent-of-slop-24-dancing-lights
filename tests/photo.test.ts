import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { facade } from '../src/facade.ts';
import { FLATS } from '../src/rules.ts';
import { ALBUM, floors, STREET, TILE, tileAt, type Rect } from '../src/view/photo.ts';

/** The size of a WebP picture, from its first bytes. */
function size(name: string): [number, number] {
  const b = readFileSync(new URL(`../src/view/photos/${name}.webp`, import.meta.url));
  const kind = b.toString('latin1', 12, 16);
  if (kind === 'VP8X') return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
  if (kind === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  const n = b.readUInt32LE(21);
  return [(n & 0x3fff) + 1, ((n >> 14) & 0x3fff) + 1];
}
const near = (a: number, b: number): void => assert.ok(Math.abs(a - b) <= 2, `${a} is not ${b}`);
const inside = (a: Rect, x: number, y: number): boolean => x >= a.x0 && x <= a.x0 + a.w && y >= a.y0 && y <= a.y0 + a.h;

for (const name of ['wide', 'tall'] as const) {
  test(`the ${name} photographs fit the building they are glued to`, () => {
    const a = ALBUM[name];
    const f = facade(name === 'tall');
    const fl = floors(f);
    const night = size(`${name}-night`);
    near(night[0], a.w * a.px);
    near(night[1], a.h * a.px);
    const open = size(`${name}-open`);
    near(open[0] / open[1], fl.w / fl.h);
    const lit = size(`${name}-lit`);
    near(lit[0], TILE.cols * TILE.w * TILE.px);
    near(lit[1], Math.ceil((FLATS * 2) / TILE.cols) * TILE.h * TILE.px);
    const street = size(`${name}-street`);
    near(street[0], a.w * a.px);
    assert.equal(street[1] % 3, 0);
    near(street[1] / 3, (STREET - a.y0) * a.px);
    for (const [x, y] of f.at) {
      const [tx, ty] = tileAt(a, x, y);
      assert.ok(Math.hypot(tx - x, ty - y) < 0.35);
      for (const [dx, dy] of [[-1, -1], [1, 1]] as const) assert.ok(inside(a, tx + (dx * TILE.w) / 2, ty + (dy * TILE.h) / 2));
    }
  });
}
