import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const source = fs.readFileSync(path.join(here, '..', 'plugin.js'), 'utf8');

function mockPenpot() {
  const shapes = [];
  const components = [];
  let uiHandler = null;
  const sent = [];

  function shape(kind) {
    const s = {
      kind,
      x: 0,
      y: 0,
      width: 0,
      height: 0,
      children: [],
      resize(w, h) { this.width = w; this.height = h; },
      appendChild(c) { c.parent = this; this.children.push(c); }
    };
    shapes.push(s);
    return s;
  }

  const penpot = {
    createBoard: () => shape('board'),
    createRectangle: () => shape('rect'),
    createEllipse: () => shape('ellipse'),
    createText: (t) => { const s = shape('text'); s.characters = t; return s; },
    createShapeFromSvg: (markup) => { const s = shape('svg'); s.markup = markup; return s; },
    currentPage: { name: 'Page 1' },
    viewport: { center: { x: 0, y: 0 }, zoomIntoView() {} },
    library: { local: { createComponent(sel) { components.push(sel[0]); return { id: 'c' + components.length }; } } },
    ui: {
      open() {},
      onMessage(fn) { uiHandler = fn; },
      sendMessage(m) { sent.push(m); }
    }
  };

  return { penpot, shapes, components, sent, fire: (m) => uiHandler && uiHandler(m) };
}

function load() {
  const ctx = mockPenpot();
  const sandbox = { penpot: ctx.penpot, console };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(source, sandbox, { filename: 'plugin.js' });
  return { ...ctx, kit: sandbox.WIREFRAME_KIT };
}

test('exposes the kit api and a non trivial catalog', () => {
  const { kit } = load();
  assert.ok(kit, 'WIREFRAME_KIT is exported');
  assert.ok(kit.CATALOG.length >= 45, `catalog has ${kit.CATALOG.length} entries`);
  assert.deepEqual(
    [...kit.GROUPS],
    ['Foundations', 'Navigation', 'Inputs', 'Atoms', 'Data', 'Sections', 'Overlays', 'Templates']
  );
});

test('every catalog entry is well formed and unique', () => {
  const { kit } = load();
  const names = new Set();
  for (const c of kit.CATALOG) {
    assert.equal(typeof c.draw, 'function', `${c.name} has a draw function`);
    assert.ok(c.w > 0 && c.h > 0, `${c.name} has positive size`);
    assert.ok(!names.has(c.name), `${c.name} is unique`);
    names.add(c.name);
  }
});

test('covers the components asked for by name', () => {
  const { kit } = load();
  const names = kit.CATALOG.map((c) => c.name).join(' | ').toLowerCase();
  for (const needle of ['header', 'hamburger', 'dropdown', 'textarea', 'text field', 'kpi', 'hero', 'tabs', 'table', 'modal', 'footer']) {
    assert.ok(names.includes(needle), `catalog mentions ${needle}`);
  }
});

test('buildKit creates one board per catalog entry with sane geometry', () => {
  const { kit, shapes } = load();
  const res = kit.buildKit({ asComponents: false });
  assert.equal(res.boards, kit.CATALOG.length);

  const boards = shapes.filter((s) => s.kind === 'board');
  assert.equal(boards.length, kit.CATALOG.length);

  for (const s of shapes) {
    assert.ok(Number.isFinite(s.x) && Number.isFinite(s.y), 'shape has finite position');
    assert.ok(s.width >= 0 && s.height >= 0, 'shape has non negative size');
  }
  assert.ok(shapes.length > 1500, `kit draws ${shapes.length} shapes`);
});

test('no shape carries undefined text, name or svg markup', () => {
  const { kit, shapes } = load();
  kit.buildKit({ asComponents: false });
  for (const s of shapes) {
    if (s.name != null) assert.ok(!String(s.name).includes('undefined'), `name: ${s.name}`);
    if (s.characters != null) assert.ok(!s.characters.includes('undefined'), `text: ${s.characters}`);
    if (s.markup != null) {
      assert.ok(!s.markup.includes('undefined') && !s.markup.includes('NaN'), `svg: ${s.markup.slice(0, 120)}`);
      assert.ok(s.markup.startsWith('<svg') && s.markup.endsWith('</svg>'), 'svg is closed');
    }
  }
});

test('every icon name used in the kit resolves to a real path', () => {
  const { kit, shapes } = load();
  kit.buildKit({ asComponents: false });
  const paths = new Set(
    Object.values(kit.ICONS).map((v) => (typeof v === 'string' ? v : v.d))
  );
  const icons = shapes.filter((s) => s.kind === 'svg' && String(s.name).startsWith('icon/'));
  assert.ok(icons.length > 100, `kit uses ${icons.length} icons`);
  for (const i of icons) {
    const d = /d="([^"]+)"/.exec(i.markup);
    assert.ok(d && paths.has(d[1]), `${i.name} maps to a known path`);
  }
});

test('group filter only builds the requested sections', () => {
  const { kit, shapes } = load();
  const res = kit.buildKit({ groups: ['Data'], asComponents: false });
  const expected = kit.CATALOG.filter((c) => c.group === 'Data').length;
  assert.equal(res.boards, expected);
  const boards = shapes.filter((s) => s.kind === 'board');
  assert.ok(boards.every((b) => b.name.startsWith('KPI/') || b.name.startsWith('Data/')));
});

test('boards laid out in a row do not overlap horizontally', () => {
  const { kit, shapes } = load();
  kit.buildKit({ groups: ['Data'], asComponents: false });
  const boards = shapes.filter((s) => s.kind === 'board');
  for (const a of boards) {
    for (const b of boards) {
      if (a === b) continue;
      const overlapX = a.x < b.x + b.width && b.x < a.x + a.width;
      const overlapY = a.y < b.y + b.height && b.y < a.y + a.height;
      assert.ok(!(overlapX && overlapY), `${a.name} overlaps ${b.name}`);
    }
  }
});

test('asComponents registers every generated board', () => {
  const { kit, components } = load();
  const res = kit.buildKit({ groups: ['Atoms'], asComponents: true });
  assert.equal(components.length, res.boards);
  assert.equal(res.components, res.boards);
});

test('ui bridge answers ready with groups and generate with a summary', () => {
  const ctx = load();
  ctx.fire({ type: 'ready' });
  const groups = ctx.sent.find((m) => m.type === 'groups');
  assert.deepEqual([...groups.payload], [...ctx.kit.GROUPS]);

  ctx.fire({ type: 'generate', groups: ['Overlays'], asComponents: true });
  const done = ctx.sent.find((m) => m.type === 'done');
  assert.match(done.payload, /Created \d+ boards and registered \d+ components/);
  assert.ok(!ctx.sent.some((m) => m.type === 'error'));
});
