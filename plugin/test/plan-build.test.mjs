import test from 'node:test';
import assert from 'node:assert/strict';
import { planBuild, validate, pascal } from '../tools/plan-build.mjs';

const contract = {
  version: 1,
  app: { name: 'Orders', lang: 'typescript', outDir: 'src' },
  auth: { mode: 'session', publicRoutes: ['/login'] },
  entities: {
    Order: { collection: 'orders', key: 'string', fields: { id: 'string', total: 'number' } }
  },
  endpoints: [
    {
      method: 'POST',
      path: '/orders',
      entity: 'Order',
      auth: 'session',
      request: { email: 'string' },
      response: { id: 'string' },
      rules: ['rate-limit=5/min']
    }
  ]
};

const spec = {
  version: 1,
  screens: [
    {
      id: 'dashboard',
      name: 'Dashboard',
      route: '/dash',
      penpotId: 'b1',
      regions: [{ name: 'body' }],
      components: [],
      fields: [{ name: 'email', type: 'email', rules: ['required'], penpotId: 's1' }],
      actions: [{ id: 'new', method: 'POST', path: '/orders', penpotId: 's2', navigatesTo: null }],
      data: [{ collection: 'orders', columns: ['id'], penpotId: 's3' }],
      states: [],
      notes: []
    }
  ],
  flows: [],
  warnings: []
};

const clone = (v) => JSON.parse(JSON.stringify(v));

test('pascal normalises names for template data', () => {
  assert.equal(pascal('order detail'), 'OrderDetail');
  assert.equal(pascal('POST /sessions/{id}'), 'POSTSessionsId');
});

test('planBuild emits one scaffold step per boilerplate artifact', () => {
  const plan = planBuild(spec, contract);
  const kinds = plan.steps.map((s) => s.kind);

  assert.deepEqual(kinds, ['repository', 'request', 'validator', 'response', 'handler', 'controller', 'controller-member']);
  assert.deepEqual(plan.steps.map((s) => s.order), [1, 2, 3, 4, 5, 6, 7]);
  assert.equal(plan.errors.length, 0);
});

test('steps carry runnable generator arguments', () => {
  const plan = planBuild(spec, contract);
  const repo = plan.steps.find((s) => s.kind === 'repository');

  assert.equal(repo.tool, 'scaffold_create');
  assert.equal(repo.args.template, 'repository');
  assert.equal(repo.args.out, 'src/data/Order.repository.ts');
  assert.deepEqual(repo.args.data, { EntityName: 'Order', KeyType: 'string' });
  assert.match(repo.cli, /--lang typescript --template repository/);

  const member = plan.steps.find((s) => s.kind === 'controller-member');
  assert.equal(member.tool, 'scaffold_inject');
  assert.equal(member.args.out, 'src/api/Order.controller.ts');
  assert.match(member.cli, /--inject/);
});

test('csharp plans get a namespace and C# signatures', () => {
  const cs = clone(contract);
  cs.app.lang = 'csharp';
  const plan = planBuild(spec, cs);

  assert.equal(plan.steps[0].args.data.Namespace, 'Orders');
  assert.equal(plan.steps[0].args.out, 'src/data/Order.repository.cs');
  assert.match(plan.steps.find((s) => s.kind === 'controller-member').args.data.Signature, /Task<IActionResult>/);
});

test('wireframe field rules reach the validator step', () => {
  const plan = planBuild(spec, contract);
  const validator = plan.steps.find((s) => s.kind === 'validator');

  assert.deepEqual(validator.source.fieldRules, { email: ['required'] });
  assert.deepEqual(validator.source.rules, ['rate-limit=5/min']);
});

test('handler steps record which screens use them', () => {
  const plan = planBuild(spec, contract);
  const handler = plan.steps.find((s) => s.kind === 'handler');

  assert.deepEqual(handler.source.usedBy, [{ screen: 'dashboard', action: 'new', penpotId: 's2' }]);
});

test('screens resolve collections to entities and actions to endpoints', () => {
  const plan = planBuild(spec, contract);
  const screen = plan.screens[0];

  assert.equal(screen.data[0].entity, 'Order');
  assert.equal(screen.actions[0].endpoint, 'POST /orders');
  assert.equal(screen.penpotId, 'b1');
});

test('validate rejects an action pointing at an unknown endpoint', () => {
  const broken = clone(spec);
  broken.screens[0].actions[0].path = '/nope';

  const { errors } = validate(broken, contract);
  assert.equal(errors.length, 1);
  assert.match(errors[0], /unknown endpoint POST \/nope/);
});

test('validate rejects data bound to no entity', () => {
  const broken = clone(spec);
  broken.screens[0].data[0].collection = 'invoices';

  const { errors } = validate(broken, contract);
  assert.ok(errors.some((e) => /matches no entity collection/.test(e)));
});

test('validate rejects duplicate routes and a missing lang', () => {
  const dup = clone(spec);
  dup.screens.push({ ...clone(spec.screens[0]), id: 'other' });
  assert.ok(validate(dup, contract).errors.some((e) => /claimed by both/.test(e)));

  const noLang = clone(contract);
  delete noLang.app.lang;
  assert.ok(validate(spec, noLang).errors.some((e) => /app\.lang is required/.test(e)));
});

test('validate warns about unbound actions, dead endpoints and inference', () => {
  const loose = clone(spec);
  loose.screens[0].actions = [{ id: 'cancel', method: null, path: null, inferred: true, penpotId: 's9' }];

  const { errors, warnings } = validate(loose, contract);
  assert.equal(errors.length, 0);
  assert.ok(warnings.some((w) => /action "cancel" has no endpoint/.test(w)));
  assert.ok(warnings.some((w) => /POST \/orders is not reachable/.test(w)));
  assert.ok(warnings.some((w) => /inferred from kit names/.test(w)));
});

test('export warnings are carried into the plan', () => {
  const noisy = clone(spec);
  noisy.warnings = ['duplicate screen id "home"'];

  assert.ok(planBuild(noisy, contract).warnings.some((w) => /^export: duplicate screen id/.test(w)));
});
