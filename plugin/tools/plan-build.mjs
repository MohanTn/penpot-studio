#!/usr/bin/env node
/* Merges ui-spec.json (structure, exported from Penpot) with
 * app-contract.json (behavior, hand-written) into build-plan.json: an ordered
 * list of scaffold generator calls plus the screen manifest the UI layer is
 * built from.
 *
 * The plan is the handoff artifact. Every step names the exact template and
 * data the generator needs, so stage 3 of the build is mechanical and every
 * generated file can be traced back to the Penpot shape that caused it.
 *
 * Usage:
 *   node tools/plan-build.mjs ui-spec.json app-contract.json [-o build-plan.json]
 */

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const PLAN_VERSION = 1;

export function pascal(text) {
  return String(text || '')
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join('');
}

function endpointKey(method, routePath) {
  return `${String(method || '').toUpperCase()} ${routePath || ''}`;
}

/** "POST /sessions" -> "PostSessions", used to name request/response types. */
function endpointName(ep) {
  return pascal(`${ep.method} ${ep.path}`.replace(/[/{}]/g, ' '));
}

function outPath(outDir, lang, ...segments) {
  const ext = { typescript: 'ts', javascript: 'js', csharp: 'cs', python: 'py', go: 'go' }[lang] || 'ts';
  return path.posix.join(outDir, ...segments) + '.' + ext;
}

function step(order, kind, tool, lang, template, out, data, source) {
  const args = { lang, template, out, data };
  return {
    order,
    kind,
    tool,
    args,
    cli:
      `node ~/.agents/boilerplats/scaffold.js --lang ${lang} --template ${template} ` +
      `--out ${out} --data '${JSON.stringify(data)}'` +
      (tool === 'scaffold_inject' ? ' --inject' : '') +
      ' --json',
    source
  };
}

/**
 * Cross-checks the wireframe against the contract. Errors mean the plan is not
 * buildable as-is, warnings mean it is buildable but under-specified.
 */
export function validate(spec, contract) {
  const errors = [];
  const warnings = [];

  const endpoints = contract.endpoints || [];
  const known = new Set(endpoints.map((e) => endpointKey(e.method, e.path)));
  const used = new Set();

  const collections = new Map();
  for (const [name, entity] of Object.entries(contract.entities || {})) {
    if (entity.collection) collections.set(entity.collection, name);
  }

  if (!contract.app || !contract.app.lang) errors.push('contract.app.lang is required');

  const seenRoutes = new Map();
  for (const screen of spec.screens || []) {
    if (seenRoutes.has(screen.route)) {
      errors.push(`route "${screen.route}" is claimed by both "${seenRoutes.get(screen.route)}" and "${screen.id}"`);
    }
    seenRoutes.set(screen.route, screen.id);

    for (const action of screen.actions || []) {
      if (!action.method || !action.path) {
        warnings.push(`${screen.id}: action "${action.id}" has no endpoint, name it "action:${action.id} -> POST /path"`);
        continue;
      }
      const key = endpointKey(action.method, action.path);
      if (!known.has(key)) errors.push(`${screen.id}: action "${action.id}" points at unknown endpoint ${key}`);
      else used.add(key);
    }

    for (const data of screen.data || []) {
      if (!collections.has(data.collection)) {
        errors.push(`${screen.id}: data "${data.collection}" matches no entity collection in the contract`);
      }
    }

    const inferred = [...(screen.actions || []), ...(screen.fields || []), ...(screen.data || [])].filter((n) => n.inferred);
    if (inferred.length) {
      warnings.push(`${screen.id}: ${inferred.length} node(s) inferred from kit names, annotate them for exact code`);
    }
  }

  for (const ep of endpoints) {
    const key = endpointKey(ep.method, ep.path);
    if (!used.has(key)) warnings.push(`endpoint ${key} is not reachable from any screen`);
  }

  for (const w of spec.warnings || []) warnings.push(`export: ${w}`);

  return { errors, warnings };
}

export function planBuild(spec, contract) {
  const { errors, warnings } = validate(spec, contract);
  const app = contract.app || {};
  const lang = app.lang || 'typescript';
  const outDir = app.outDir || 'src';
  const ns = pascal(app.name || 'App');
  const csharp = lang === 'csharp';
  const withNs = (data) => (csharp ? { Namespace: ns, ...data } : data);

  const steps = [];
  let order = 0;
  const next = () => ++order;

  for (const [name, entity] of Object.entries(contract.entities || {})) {
    steps.push(
      step(
        next(),
        'repository',
        'scaffold_create',
        lang,
        'repository',
        outPath(outDir, lang, 'data', `${name}.repository`),
        withNs({ EntityName: name, KeyType: entity.key || 'string' }),
        { entity: name, collection: entity.collection || null }
      )
    );
  }

  const byEntity = new Map();
  for (const ep of contract.endpoints || []) {
    const owner = ep.entity || pascal(String(ep.path || '').split('/').filter(Boolean)[0] || 'Root');
    if (!byEntity.has(owner)) byEntity.set(owner, []);
    byEntity.get(owner).push(ep);

    const base = endpointName(ep);
    const usedBy = (spec.screens || []).flatMap((s) =>
      (s.actions || [])
        .filter((a) => endpointKey(a.method, a.path) === endpointKey(ep.method, ep.path))
        .map((a) => ({ screen: s.id, action: a.id, penpotId: a.penpotId }))
    );
    const source = { endpoint: endpointKey(ep.method, ep.path), rules: ep.rules || [], auth: ep.auth || null, usedBy };

    if (ep.request && Object.keys(ep.request).length) {
      steps.push(
        step(next(), 'request', 'scaffold_create', lang, 'request', outPath(outDir, lang, 'contracts', `${base}.request`), withNs({ RequestName: `${base}Request` }), {
          ...source,
          fields: ep.request
        })
      );
      steps.push(
        step(next(), 'validator', 'scaffold_create', lang, 'validator', outPath(outDir, lang, 'validation', `${base}.validator`), withNs({ TargetType: `${base}Request` }), {
          ...source,
          fields: ep.request,
          fieldRules: fieldRulesFor(spec, ep)
        })
      );
    }
    if (ep.response && Object.keys(ep.response).length) {
      steps.push(
        step(next(), 'response', 'scaffold_create', lang, 'response', outPath(outDir, lang, 'contracts', `${base}.response`), withNs({ ResponseName: `${base}Response` }), {
          ...source,
          fields: ep.response
        })
      );
    }
    steps.push(
      step(
        next(),
        'handler',
        'scaffold_create',
        lang,
        'handler',
        outPath(outDir, lang, 'handlers', `${base}.handler`),
        withNs({ HandlerName: `${base}Handler`, RequestType: `${base}Request`, ResponseType: `${base}Response` }),
        source
      )
    );
  }

  for (const [owner, eps] of byEntity) {
    const controllerOut = outPath(outDir, lang, 'api', `${owner}.controller`);
    const routeBase = '/' + String(eps[0].path || '/').split('/').filter(Boolean)[0];
    steps.push(
      step(
        next(),
        'controller',
        'scaffold_create',
        lang,
        'controller',
        controllerOut,
        withNs({ EntityName: owner, RouteBase: routeBase, ServiceType: `I${owner}Service`, ServiceParam: `${owner.toLowerCase()}Service` }),
        { entity: owner, endpoints: eps.map((e) => endpointKey(e.method, e.path)) }
      )
    );
    for (const ep of eps) {
      const base = endpointName(ep);
      steps.push(
        step(
          next(),
          'controller-member',
          'scaffold_inject',
          lang,
          'member',
          controllerOut,
          csharp
            ? { Signature: `async Task<IActionResult> ${base}(${base}Request request, CancellationToken ct)` }
            : { Signature: `async function ${base.charAt(0).toLowerCase() + base.slice(1)}(req: ${base}Request): Promise<${base}Response>` },
          { endpoint: endpointKey(ep.method, ep.path), rules: ep.rules || [] }
        )
      );
    }
  }

  const screens = (spec.screens || []).map((s) => ({
    id: s.id,
    name: s.name,
    route: s.route,
    penpotId: s.penpotId,
    regions: s.regions || [],
    components: s.components || [],
    fields: s.fields || [],
    data: (s.data || []).map((d) => ({ ...d, entity: entityForCollection(contract, d.collection) })),
    actions: (s.actions || []).map((a) => ({ ...a, endpoint: a.method && a.path ? endpointKey(a.method, a.path) : null })),
    states: s.states || [],
    notes: s.notes || []
  }));

  return {
    version: PLAN_VERSION,
    generatedAt: new Date().toISOString(),
    app: { name: app.name || 'App', lang, outDir },
    auth: contract.auth || null,
    tokens: spec.tokens || { colors: [], typographies: [] },
    steps,
    screens,
    flows: spec.flows || [],
    errors,
    warnings
  };
}

function entityForCollection(contract, collection) {
  for (const [name, entity] of Object.entries(contract.entities || {})) {
    if (entity.collection === collection) return name;
  }
  return null;
}

/** Validation rules a designer put on the wireframe, carried to the validator. */
function fieldRulesFor(spec, ep) {
  const out = {};
  for (const screen of spec.screens || []) {
    const hits = (screen.actions || []).some((a) => endpointKey(a.method, a.path) === endpointKey(ep.method, ep.path));
    if (!hits) continue;
    for (const field of screen.fields || []) {
      if (!ep.request || !(field.name in ep.request)) continue;
      out[field.name] = [...new Set([...(out[field.name] || []), ...(field.rules || [])])];
    }
  }
  return out;
}

/* ----------------------------------------------------------------------- cli */

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function main(argv) {
  const args = argv.slice(2);
  const oIndex = args.findIndex((a) => a === '-o' || a === '--out');
  const out = oIndex === -1 ? null : args[oIndex + 1];
  const positional = args.filter((a, i) => i !== oIndex && i !== oIndex + 1 && !a.startsWith('-'));

  if (positional.length < 2) {
    process.stderr.write('usage: plan-build.mjs <ui-spec.json> <app-contract.json> [-o build-plan.json]\n');
    process.exit(2);
  }

  const plan = planBuild(readJson(positional[0]), readJson(positional[1]));
  const text = JSON.stringify(plan, null, 2);
  if (out) fs.writeFileSync(out, text + '\n');
  else process.stdout.write(text + '\n');

  for (const w of plan.warnings) process.stderr.write(`warn  ${w}\n`);
  for (const e of plan.errors) process.stderr.write(`ERROR ${e}\n`);
  process.stderr.write(`${plan.steps.length} step(s), ${plan.screens.length} screen(s)\n`);
  process.exit(plan.errors.length ? 1 : 0);
}

if (process.argv[1] && process.argv[1].endsWith('plan-build.mjs')) main(process.argv);
