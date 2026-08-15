import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePath, parsePoints, toPenpotContent, contentBounds, arcToCurves } from '../tools/svg-path.mjs';

const near = (a, b, eps = 0.01) => Math.abs(a - b) <= eps;

test('parses absolute and relative line commands', () => {
  const segs = parsePath('M3 6h18M3 12h18');
  assert.deepEqual(segs, [
    { c: 'move', x: 3, y: 6 },
    { c: 'line', x: 21, y: 6 },
    { c: 'move', x: 3, y: 12 },
    { c: 'line', x: 21, y: 12 }
  ]);
});

test('implicit line-to after a move-to', () => {
  const segs = parsePath('M18 6 6 18');
  assert.deepEqual(segs, [{ c: 'move', x: 18, y: 6 }, { c: 'line', x: 6, y: 18 }]);
});

test('relative moves accumulate and close-path returns to the subpath start', () => {
  const segs = parsePath('M10 10l5 0v5z');
  assert.deepEqual(segs, [
    { c: 'move', x: 10, y: 10 },
    { c: 'line', x: 15, y: 10 },
    { c: 'line', x: 15, y: 15 },
    { c: 'close' }
  ]);
});

test('vertical and horizontal shorthands keep the other axis', () => {
  const segs = parsePath('M4 21v-7M12 21V3H2');
  assert.deepEqual(segs, [
    { c: 'move', x: 4, y: 21 },
    { c: 'line', x: 4, y: 14 },
    { c: 'move', x: 12, y: 21 },
    { c: 'line', x: 12, y: 3 },
    { c: 'line', x: 2, y: 3 }
  ]);
});

test('arcs become cubic curves that land on the arc endpoint', () => {
  // the search icon circle: a full circle written as one arc pair
  const segs = parsePath('M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z');
  const curves = segs.filter((s) => s.c === 'curve');
  assert.ok(curves.length >= 4, `expected several curves, got ${curves.length}`);
  const last = curves[curves.length - 1];
  assert.ok(near(last.x, 11) && near(last.y, 19), `ends at ${last.x},${last.y}`);
});

test('an arc stays inside the radius it was given', () => {
  const curves = arcToCurves({ x: 0, y: 0 }, { x: 10, y: 0 }, 5, 5, 0, 0, 1);
  const ys = curves.flatMap((c) => [c.y, c.c1.y, c.c2.y]);
  assert.ok(Math.max(...ys) <= 7.5, `arc bulge ${Math.max(...ys)}`);
  assert.ok(near(curves[curves.length - 1].x, 10));
});

test('degenerate arcs fall back to a straight line', () => {
  assert.deepEqual(arcToCurves({ x: 0, y: 0 }, { x: 4, y: 2 }, 0, 5, 0, 0, 1), [{ c: 'line', x: 4, y: 2 }]);
});

test('quadratic curves are promoted to cubics', () => {
  const segs = parsePath('M0 0Q5 10 10 0');
  assert.equal(segs.length, 2);
  assert.equal(segs[1].c, 'curve');
  assert.ok(near(segs[1].c1.x, 3.33) && near(segs[1].c1.y, 6.67));
});

test('penpot content is scaled and translated', () => {
  const content = toPenpotContent(parsePath('M0 0L24 24'), { scale: 0.5, dx: 100, dy: 50 });
  assert.deepEqual(content, [
    { command: 'move-to', params: { x: 100, y: 50 } },
    { command: 'line-to', params: { x: 112, y: 62 } }
  ]);
});

test('close-path survives conversion with empty params', () => {
  const content = toPenpotContent(parsePath('M0 0h4v4z'));
  assert.deepEqual(content[content.length - 1], { command: 'close-path', params: {} });
});

test('bounds cover control points as well as anchors', () => {
  const content = toPenpotContent(parsePath('M0 0C0 20 10 20 10 0'));
  const b = contentBounds(content);
  assert.deepEqual(b, { x: 0, y: 0, width: 10, height: 20 });
});

test('bounds never collapse to zero', () => {
  const b = contentBounds(toPenpotContent(parsePath('M5 5L5 5')));
  assert.ok(b.width > 0 && b.height > 0);
});

test('polyline and polygon points parse into segments', () => {
  assert.deepEqual(parsePoints('0,10 5,5 10,0'), [
    { c: 'move', x: 0, y: 10 },
    { c: 'line', x: 5, y: 5 },
    { c: 'line', x: 10, y: 0 }
  ]);
  const closed = parsePoints('0,0 4,0 4,4', { close: true });
  assert.equal(closed[closed.length - 1].c, 'close');
});

test('every icon path in the kit parses without throwing', async () => {
  const { loadKit } = await import('../tools/record.mjs');
  const { kit } = loadKit();
  for (const [name, def] of Object.entries(kit.ICONS)) {
    const d = typeof def === 'string' ? def : def.d;
    const segs = parsePath(d);
    assert.ok(segs.length > 0, `${name} produced no segments`);
    assert.ok(segs.every((s) => s.c === 'close' || (Number.isFinite(s.x) && Number.isFinite(s.y))), `${name} has NaN coordinates`);
    assert.equal(segs[0].c, 'move', `${name} does not start with a move`);
  }
});
