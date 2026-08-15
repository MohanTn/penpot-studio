import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const source = fs.readFileSync(path.join(here, '..', 'plugin.js'), 'utf8');

// Values built inside the vm carry that realm's prototypes, so deepStrictEqual
// would reject them on identity alone. Round-trip through JSON first.
function deepEqual(actual, expected) {
  assert.deepStrictEqual(JSON.parse(JSON.stringify(actual)), expected);
}

let nextId = 0;
function shape(name, extra = {}) {
  return { id: 's' + ++nextId, name, type: 'rect', children: [], interactions: [], ...extra };
}
function board(name, children, extra = {}) {
  return { id: 'b' + ++nextId, name, type: 'board', width: 1440, height: 900, children, interactions: [], ...extra };
}

/** Loads plugin.js into a fresh context with a mock Penpot host. */
function load(boards, library = { colors: [], typographies: [] }) {
  const ctx = {
    console,
    penpot: {
      currentPage: { name: 'Page 1', findShapes: () => boards },
      library: { local: library },
      ui: {}
    }
  };
  vm.runInNewContext(source, ctx);
  return ctx;
}

test('parseName reads every explicit kind', () => {
  const { parseName } = load([]);

  deepEqual(parseName('screen:Dashboard'), { kind: 'screen', name: 'Dashboard', route: '/dashboard' });
  deepEqual(parseName('screen:Dashboard@/admin/dash'), { kind: 'screen', name: 'Dashboard', route: '/admin/dash' });
  deepEqual(parseName('region:header'), { kind: 'region', name: 'header' });
  deepEqual(parseName('comp:KpiCard'), { kind: 'comp', name: 'KpiCard' });
  deepEqual(parseName('field:email:email:required:max=120'), {
    kind: 'field',
    name: 'email',
    type: 'email',
    rules: ['required', 'max=120']
  });
  deepEqual(parseName('action:submit -> POST /sessions'), {
    kind: 'action',
    id: 'submit',
    method: 'POST',
    path: '/sessions'
  });
  deepEqual(parseName('data:orders[id, total, status]'), {
    kind: 'data',
    collection: 'orders',
    columns: ['id', 'total', 'status']
  });
  deepEqual(parseName('data:orders[]'), { kind: 'data', collection: 'orders', columns: [] });
  deepEqual(parseName('state:empty'), { kind: 'state', name: 'empty' });
});

test('parseName defaults a field type and ignores meaningless names', () => {
  const { parseName } = load([]);
  assert.equal(parseName('field:name').type, 'text');
  assert.equal(parseName(''), null);
  assert.equal(parseName('Rectangle 12'), null);
  assert.equal(parseName(null), null);
});

test('parseName infers kinds from wireframe-kit names', () => {
  const { parseName } = load([]);

  const action = parseName('button/primary: Sign in');
  assert.equal(action.kind, 'action');
  assert.equal(action.id, 'sign-in');
  assert.equal(action.inferred, true);

  assert.equal(parseName('Input/Default').kind, 'field');
  assert.equal(parseName('checkbox/checked').type, 'boolean');
  assert.equal(parseName('Table/Basic').kind, 'data');
  assert.equal(parseName('Header/Simple').kind, 'region');
  assert.equal(parseName('Card/Raised').kind, 'comp');
});

test('an explicit prefix beats inference', () => {
  const { parseName } = load([]);
  const node = parseName('field:button/primary:text:required');
  assert.equal(node.kind, 'field');
  assert.equal(node.name, 'button/primary');
});

function fixture() {
  const detail = board('screen:Order detail', []);
  const submit = shape('action:new -> POST /orders', {
    interactions: [{ trigger: 'click', action: { type: 'navigate-to', destination: detail } }]
  });
  const header = shape('region:header', {
    children: [submit, shape('comp:KpiCard')]
  });
  const body = shape('region:body', {
    children: [
      shape('field:email:email:required'),
      shape('data:orders[id,total,status]'),
      shape('button/ghost: Cancel'),
      shape('Some label', { characters: 'Orders' })
    ]
  });
  const dash = board('screen:Dashboard@/dash', [header, body]);
  return { dash, detail };
}

test('buildUiSpec maps regions, fields, actions and data', () => {
  const { dash, detail } = fixture();
  const { buildUiSpec } = load([dash, detail]);
  const spec = buildUiSpec();

  assert.equal(spec.version, 1);
  assert.equal(spec.screens.length, 2);

  const screen = spec.screens[0];
  assert.equal(screen.id, 'dashboard');
  assert.equal(screen.route, '/dash');
  deepEqual(screen.regions.map((r) => r.name), ['header', 'body']);
  deepEqual(screen.components.map((c) => c.name), ['KpiCard']);

  assert.equal(screen.fields.length, 1);
  assert.equal(screen.fields[0].region, 'body');
  deepEqual(screen.fields[0].rules, ['required']);

  const explicit = screen.actions.find((a) => a.id === 'new');
  assert.equal(explicit.method, 'POST');
  assert.equal(explicit.path, '/orders');
  assert.equal(explicit.navigatesTo, 'order-detail');
  assert.equal(explicit.region, 'header');

  const inferred = screen.actions.find((a) => a.id === 'cancel');
  assert.equal(inferred.inferred, true);
  assert.equal(inferred.method, null);

  deepEqual(screen.data[0], {
    collection: 'orders',
    columns: ['id', 'total', 'status'],
    region: 'body',
    penpotId: screen.data[0].penpotId,
    inferred: false
  });
});

test('buildUiSpec carries penpot ids for the round trip', () => {
  const { dash, detail } = fixture();
  const { buildUiSpec } = load([dash, detail]);
  const screen = buildUiSpec().screens[0];

  assert.equal(screen.penpotId, dash.id);
  for (const node of [...screen.fields, ...screen.actions, ...screen.data, ...screen.components]) {
    assert.match(node.penpotId, /^s\d+$/);
  }
});

test('buildUiSpec exports library tokens', () => {
  const { dash, detail } = fixture();
  const { buildUiSpec } = load([dash, detail], {
    colors: [{ name: 'primary', color: '#4B3FA7' }],
    typographies: [{ name: 'H1', fontFamily: 'Inter', fontSize: '32', fontWeight: '700' }]
  });
  const spec = buildUiSpec();

  deepEqual(spec.tokens.colors, [{ name: 'primary', value: '#4B3FA7' }]);
  assert.equal(spec.tokens.typographies[0].fontFamily, 'Inter');
});

test('buildUiSpec warns on empty screens and duplicate ids', () => {
  const a = board('screen:Home', []);
  const b = board('screen:Home', []);
  const { buildUiSpec } = load([a, b]);
  const spec = buildUiSpec();

  assert.ok(spec.warnings.some((w) => w.includes('nothing to generate')));
  assert.ok(spec.warnings.some((w) => w.includes('duplicate screen id')));
});

test('buildUiSpec records flows between boards', () => {
  const { dash, detail } = fixture();
  const { buildUiSpec } = load([dash, detail]);
  const spec = buildUiSpec();

  assert.equal(spec.flows.length, 1);
  assert.equal(spec.flows[0].from, 'dashboard');
  assert.equal(spec.flows[0].to, 'order-detail');
  assert.equal(spec.flows[0].via, 'new');
  assert.equal(spec.flows[0].trigger, 'click');
});

test('buildMermaid still emits the navigation flowchart', () => {
  const { dash, detail } = fixture();
  const { buildMermaid } = load([dash, detail]);
  const mmd = buildMermaid();

  assert.match(mmd, /^flowchart TD/);
  assert.match(mmd, /S0\["screen:Dashboard@\/dash"\]/);
  assert.match(mmd, /S0 -->\|"action:new -> POST \/orders \/ click"\| S1/);
});
