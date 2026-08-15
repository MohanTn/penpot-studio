import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parsePath, toPenpotContent, contentBounds } from '../tools/svg-path.mjs';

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
      appendChild(c) { c.parent = this; this.children.push(c); },
      addFlexLayout() { this.flex = {}; return this.flex; }
    };
    shapes.push(s);
    return s;
  }

  const pages = [{ name: 'Page 1' }];
  const penpot = {
    createPage: () => { const p = { name: 'Page ' + (pages.length + 1) }; pages.push(p); return p; },
    openPage: (p) => { penpot.currentPage = p; },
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

  return { penpot, shapes, components, sent, pages, fire: (m) => uiHandler && uiHandler(m) };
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
    ['Foundations', 'Text', 'Canvas', 'Base', 'Buttons', 'Badges', 'Avatars', 'Fields', 'Choice', 'Indicators',
      'Menu', 'Navigation', 'Data', 'Finance', 'Sections', 'Overlays', 'Feedback', 'Templates', 'Icons']
  );
});

test('composite sheets are split into one board per component', () => {
  const { kit } = load();
  const names = kit.CATALOG.map((c) => c.name);
  for (const atom of ['Button/Primary', 'Button/Secondary', 'Button/Icon only', 'Base/Card',
    'Checkbox/Checked', 'Radio/Checked', 'Toggle/On', 'Alert/Error', 'Toast/Success', 'Icon/search']) {
    assert.ok(names.includes(atom), `catalog exposes ${atom} on its own`);
  }
  const oneOrTwoShapes = kit.CATALOG.filter((c) => c.group === 'Buttons');
  assert.ok(oneOrTwoShapes.length >= 10, 'buttons are individually addressable');
});

test('name filter builds exactly the requested components', () => {
  const { kit, shapes } = load();
  const res = kit.buildKit({ names: ['Button/Primary', 'Base/Card'], asComponents: false });
  assert.equal(res.boards, 2);
  const boards = shapes.filter((s) => s.kind === 'board').map((b) => b.name).sort();
  assert.deepEqual(boards, ['Base/Card', 'Button/Primary']);
});

test('manifest describes every catalog entry for the ui', () => {
  const { kit } = load();
  const m = kit.manifest();
  assert.equal(m.length, kit.CATALOG.length);
  for (const e of m) {
    assert.equal(typeof e.group, 'string');
    assert.equal(typeof e.name, 'string');
    assert.ok(e.w > 0 && e.h > 0);
    assert.equal(e.draw, undefined, 'manifest carries no functions across the bridge');
  }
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

test('currency glyphs parse and sit inside the 24x24 icon grid', () => {
  const { kit } = load();
  const currency = Object.entries(kit.ICONS).filter(([key]) => key.startsWith('currency'));
  assert.ok(currency.length >= 26, `${currency.length} currency icons`);
  for (const [key, def] of currency) {
    const d = typeof def === 'string' ? def : def.d;
    const segs = parsePath(d);
    assert.ok(segs.length >= 2, `${key} has segments`);
    const b = contentBounds(toPenpotContent(segs));
    assert.ok(b.x >= -0.5 && b.y >= -0.5, `${key} starts inside the grid`);
    assert.ok(b.x + b.width <= 24.5 && b.y + b.height <= 24.5, `${key} fits the grid`);
    assert.ok(b.width >= 4 && b.height >= 8, `${key} fills the grid`);
  }
});

test('every currency glyph gets its own icon board', () => {
  const { kit, shapes } = load();
  kit.buildKit({ groups: ['Icons'], asComponents: false });
  const names = shapes.filter((s) => s.kind === 'board').map((s) => s.name);
  for (const key of Object.keys(kit.ICONS).filter((k) => k.startsWith('currency'))) {
    assert.ok(names.includes('Icon/' + key), `board for ${key}`);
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
  const res = kit.buildKit({ groups: ['Buttons'], asComponents: true });
  assert.equal(components.length, res.boards);
  assert.equal(res.components, res.boards);
});

test('page canvases are empty, fixed width and grow vertically', () => {
  const { kit, shapes } = load();
  kit.buildKit({ groups: ['Canvas'], asComponents: false });
  const canvas = shapes.find((s) => s.kind === 'board' && s.name === 'Canvas/Desktop 1440');
  assert.equal(canvas.width, 1440);
  assert.equal(canvas.children.length, 0, 'the shell ships empty');
  assert.deepEqual(canvas.flex, {
    dir: 'column',
    horizontalSizing: 'fix',
    verticalSizing: 'auto',
    alignItems: 'start',
    justifyContent: 'start',
    rowGap: 0,
    columnGap: 0,
    verticalPadding: 0,
    horizontalPadding: 0
  });

  const stack = shapes.find((s) => s.kind === 'board' && s.name === 'Canvas/Stack 360');
  assert.equal(stack.flex.rowGap, 16);
  assert.equal(stack.flex.horizontalPadding, 16);
});

test('a canvas still builds when the api has no flex layout', () => {
  const { kit, shapes, penpot } = load();
  const plain = penpot.createBoard;
  penpot.createBoard = () => { const b = plain(); delete b.addFlexLayout; return b; };
  assert.doesNotThrow(() => kit.buildKit({ names: ['Canvas/Mobile 390'] }));
  const canvas = shapes.find((s) => s.kind === 'board' && s.name === 'Canvas/Mobile 390');
  assert.equal(canvas.width, 390);
  assert.equal(canvas.flex, undefined);
});

test('the kit lands on a fresh page, named and opened', () => {
  const { kit, pages, penpot } = load();
  const res = kit.buildKit({ names: ['Button/Primary'], asComponents: false, pageName: 'Kit v1' });
  assert.equal(pages.length, 2, 'a page was created');
  assert.equal(pages[1].name, 'Kit v1');
  assert.equal(penpot.currentPage, pages[1], 'the new page is opened before drawing');
  assert.equal(res.page, 'Kit v1');
});

test('newPage false keeps drawing on the current page', () => {
  const { kit, pages } = load();
  const res = kit.buildKit({ names: ['Button/Primary'], newPage: false });
  assert.equal(pages.length, 1);
  assert.equal(res.page, null);
});

test('the page is never narrower than the widest component picked', () => {
  const { kit, shapes } = load();
  // a 1440 wide board with a 320 request: the row must still fit it
  kit.buildKit({ names: ['Nav/Header desktop', 'Button/Primary'], pageWidth: 320 });
  const boards = shapes.filter((s) => s.kind === 'board');
  const right = Math.max(...boards.map((b) => b.x + b.width));
  assert.ok(right >= 1440, `content spans ${right}px`);
  for (const b of boards) assert.ok(b.x >= 0, 'boards start on the page origin');
});

test('components pack into rows that fit the requested page width', () => {
  const { kit, shapes } = load();
  const width = 1440;
  const res = kit.buildKit({ groups: ['Buttons'], pageWidth: width });
  const boards = shapes.filter((s) => s.kind === 'board');
  for (const b of boards) {
    assert.ok(b.x + b.width <= width, `${b.name} ends at ${b.x + b.width}, past ${width}`);
  }
  assert.ok(res.width <= width && res.width > 0, `used width ${res.width}`);
});

test('ui bridge answers ready with the catalog and generate with a summary', () => {
  const ctx = load();
  ctx.fire({ type: 'ready' });
  const catalog = ctx.sent.find((m) => m.type === 'catalog');
  assert.equal(catalog.payload.length, ctx.kit.CATALOG.length);

  ctx.fire({ type: 'generate', names: ['Button/Primary', 'Button/Ghost'], asComponents: true, pageName: 'Kit v1' });
  const done = ctx.sent.find((m) => m.type === 'done');
  assert.match(done.payload, /Created 2 component boards on a new page "Kit v1", \d+×\d+ px, 2 registered in the library\./);
  assert.ok(!ctx.sent.some((m) => m.type === 'error'));
});
