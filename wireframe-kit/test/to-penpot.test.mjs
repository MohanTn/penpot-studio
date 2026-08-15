import test from 'node:test';
import assert from 'node:assert/strict';
import { recordGroup, groups, loadKit } from '../tools/record.mjs';
import { convertBoard, pageChanges, componentChanges, svgToPaths, fontVariant, ROOT_ID } from '../tools/to-penpot.mjs';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const HEX = /^#[0-9A-Fa-f]{6}$/;

function convertAll() {
  const pages = [];
  for (const group of groups()) {
    const recorded = recordGroup(group);
    const pageId = crypto.randomUUID();
    const { changes, frames } = pageChanges(pageId, recorded);
    pages.push({ group, pageId, changes, frames });
  }
  return pages;
}

test('a board converts to a frame that owns its children in paint order', () => {
  const { boards } = recordGroup('Data');
  const board = boards.find((b) => b.name === 'KPI/Card basic');
  const { frame, children } = convertBoard(board);
  assert.equal(frame.type, 'frame');
  assert.equal(frame.name, 'KPI/Card basic');
  assert.ok(children.length > 3);
  assert.deepEqual(frame.shapes, children.map((c) => c.id));
  assert.ok(children.every((c) => c.frameId === frame.id && c.parentId === frame.id));
  assert.equal(frame.showContent, false, 'boards clip their content');
});

test('board coordinates are rebased on the page origin', () => {
  const { boards } = recordGroup('Buttons');
  const { frame } = convertBoard(boards[0], { origin: { x: boards[0].x, y: boards[0].y } });
  assert.equal(frame.x, 0);
  assert.equal(frame.y, 0);
  assert.equal(frame.selrect.x1, 0);
});

test('rect radius never exceeds half the shorter side', () => {
  const pages = convertAll();
  const rects = pages.flatMap((p) => p.changes.map((c) => c.obj)).filter((o) => o.type === 'rect');
  assert.ok(rects.length > 300);
  for (const r of rects) {
    assert.ok(r.rx <= Math.min(r.width, r.height) / 2 + 0.01, `${r.name} rx ${r.rx} on ${r.width}x${r.height}`);
    assert.equal(r.rx, r.ry);
  }
});

test('font weights map onto real Source Sans variants', () => {
  assert.deepEqual(fontVariant('400'), { id: 'regular', weight: '400' });
  assert.deepEqual(fontVariant('500'), { id: '600', weight: '600' });
  assert.deepEqual(fontVariant('600'), { id: '600', weight: '600' });
  assert.deepEqual(fontVariant('700'), { id: 'bold', weight: '700' });
});

test('text shapes carry penpot rich text content', () => {
  const { boards } = recordGroup('Data');
  const { children } = convertBoard(boards.find((b) => b.name === 'KPI/Card basic'));
  const text = children.find((c) => c.type === 'text');
  const paragraph = text.content.children[0].children[0];
  const leaf = paragraph.children[0];
  assert.equal(text.content.type, 'root');
  assert.equal(text.content.children[0].type, 'paragraph-set');
  assert.equal(paragraph.type, 'paragraph');
  assert.ok(leaf.text.length > 0);
  assert.equal(leaf.fontFamily, 'sourcesanspro');
  assert.ok(HEX.test(leaf.fills[0].fillColor));
  assert.deepEqual(text.fills, [], 'colour lives on the text run, not the shape');
  assert.equal(text.growType, 'fixed');
});

test('an icon svg becomes a stroked path with no fill', () => {
  const markup = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none">' +
    '<path d="M3 6h18M3 12h18M3 18h18" fill="none" stroke="#64748B" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const [path] = svgToPaths({ markup, x: 100, y: 50, width: 24, height: 24, name: 'icon/menu' }, 'f', 'f');
  assert.equal(path.type, 'path');
  assert.deepEqual(path.fills, []);
  assert.equal(path.strokes[0].strokeColor, '#64748B');
  assert.equal(path.strokes[0].strokeCapStart, 'round');
  assert.equal(path.content[0].command, 'move-to');
  assert.deepEqual(path.content[0].params, { x: 103, y: 56 });
});

test('an svg is scaled from its viewBox to the drawn size', () => {
  const markup = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none">' +
    '<path d="M0 0L24 24" stroke="#000000" stroke-width="2"/></svg>';
  const [path] = svgToPaths({ markup, x: 0, y: 0, width: 12, height: 12, name: 'icon/x' }, 'f', 'f');
  assert.deepEqual(path.content[1].params, { x: 12, y: 12 });
});

test('a sparkline svg yields one path per drawn element', () => {
  const markup = '<svg width="80" height="30" viewBox="0 0 80 30" fill="none">' +
    '<polygon points="0,30 0,20 80,4 80,30" fill="#4F46E5" fill-opacity="0.14" stroke="none"/>' +
    '<polyline points="0,20 80,4" fill="none" stroke="#4F46E5" stroke-width="2"/></svg>';
  const paths = svgToPaths({ markup, x: 0, y: 0, width: 80, height: 30, name: 'chart' }, 'f', 'f');
  assert.equal(paths.length, 2);
  assert.equal(paths[0].fills[0].fillColor, '#4F46E5');
  assert.equal(paths[0].fills[0].fillOpacity, 0.14);
  assert.deepEqual(paths[0].strokes, []);
  assert.deepEqual(paths[1].fills, []);
  assert.equal(paths[1].content[paths[1].content.length - 1].command, 'line-to');
});

test('the whole catalog converts to valid penpot objects', () => {
  const pages = convertAll();
  const objects = pages.flatMap((p) => p.changes.map((c) => c.obj));
  // lower bound, not an exact count: the catalog is meant to grow one atom at a time
  assert.ok(objects.length > 1500, `catalog converts to ${objects.length} objects`);

  const allowed = new Set(['frame', 'rect', 'circle', 'text', 'path']);
  for (const o of objects) {
    assert.ok(UUID.test(o.id), `bad id on ${o.name}`);
    assert.ok(allowed.has(o.type), `unexpected type ${o.type}`);
    assert.ok(Number.isFinite(o.x) && Number.isFinite(o.y), `${o.name} has NaN position`);
    assert.ok(o.width > 0 && o.height > 0, `${o.name} is ${o.width}x${o.height}`);
    assert.ok(Math.abs((o.selrect.x2 - o.selrect.x1) - o.width) < 0.01, `${o.name} selrect width drift`);
    assert.equal(o.points.length, 4);
    for (const f of o.fills || []) assert.ok(HEX.test(f.fillColor), `${o.name} fill ${f.fillColor}`);
    for (const s of o.strokes || []) {
      assert.ok(HEX.test(s.strokeColor), `${o.name} stroke ${s.strokeColor}`);
      assert.ok(s.strokeWidth > 0);
    }
  }
});

test('no shape escapes the board it belongs to by more than a hair', () => {
  const pages = convertAll();
  for (const page of pages) {
    const frames = new Map(page.frames.map((f) => [f.id, f]));
    for (const change of page.changes) {
      const o = change.obj;
      const frame = frames.get(o.frameId);
      if (!frame || o.id === frame.id) continue;
      if (frame.name === 'Section/CTA band') continue; // decorative bleed, clipped on purpose
      assert.ok(o.x >= frame.x - 4 && o.y >= frame.y - 4, `${frame.name} :: ${o.name} starts outside`);
      assert.ok(
        o.x + o.width <= frame.x + frame.width + 4 && o.y + o.height <= frame.y + frame.height + 4,
        `${frame.name} :: ${o.name} overflows`
      );
    }
  }
});

test('every board on a page becomes a library component', () => {
  const recorded = recordGroup('Overlays');
  const pageId = crypto.randomUUID();
  const fileId = crypto.randomUUID();
  const { frames } = pageChanges(pageId, recorded);
  const comps = componentChanges(pageId, frames, fileId);
  assert.equal(comps.length, frames.length);
  for (const c of comps) {
    assert.equal(c.type, 'add-component');
    assert.equal(c.mainInstancePage, pageId);
    assert.ok(UUID.test(c.mainInstanceId));
    assert.ok(c.name.length > 0);
  }
  assert.ok(comps.some((c) => c.path === 'Overlay' || c.path === 'Feedback'), 'names split into library folders');
  for (const f of frames) {
    assert.ok(UUID.test(f.componentId));
    assert.equal(f.componentFile, fileId);
    assert.equal(f.componentRoot, true);
    assert.equal(f.mainInstance, true);
  }
});

test('page headings are added as page level text, not inside a board', () => {
  const recorded = recordGroup('Fields');
  const { changes } = pageChanges('page', recorded);
  const heading = changes.find((c) => c.obj.name.startsWith('kit heading'));
  assert.ok(heading, 'heading present');
  assert.equal(heading.parentId, ROOT_ID);
  assert.equal(heading.obj.type, 'text');
});

test('catalog board count matches what the plugin advertises', () => {
  const { kit } = loadKit();
  const frames = convertAll().flatMap((p) => p.frames);
  const catalogNames = Array.from(kit.CATALOG, (c) => c.name).sort();
  assert.equal(frames.length, catalogNames.length);
  assert.deepEqual(frames.map((f) => f.name).sort(), catalogNames);
});
