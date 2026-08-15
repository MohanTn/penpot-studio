import test from 'node:test';
import assert from 'node:assert/strict';
import { loadKit, recordGroup, groups } from '../tools/record.mjs';
import { convertBoard, pageChanges } from '../tools/to-penpot.mjs';
import { buildColorAssets, colorChanges, buildTypographyAssets, typographyChanges, collectTypographyUsage } from '../tools/tokens.mjs';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

test('one library color per unique hex, not per token name', () => {
  const T = loadKit().kit.T;
  const { list, idByHex } = buildColorAssets(T);
  const uniqueHexes = new Set(Object.values(T).filter((v) => typeof v === 'string').map((v) => v.toUpperCase()));
  assert.equal(list.length, uniqueHexes.size);
  for (const hex of uniqueHexes) assert.match(idByHex.get(hex), UUID);
  assert.ok(list.every((c) => UUID.test(c.id) && /^#[0-9A-F]{6}$/.test(c.color)));
});

test('add-color changes carry the built color list verbatim', () => {
  const { list } = buildColorAssets(loadKit().kit.T);
  const changes = colorChanges({ list });
  assert.equal(changes.length, list.length);
  assert.ok(changes.every((c) => c.type === 'add-color'));
  assert.deepEqual(changes[0].color, list[0]);
});

test('typography assets keep only styles reused at least minUses times', () => {
  const usage = new Map([['14|400|1.4|0', 10], ['9|400|1.4|0', 1]]);
  const { list, idByTuple } = buildTypographyAssets(usage, { minUses: 5 });
  assert.equal(list.length, 1);
  assert.equal(list[0].fontSize, '14');
  assert.ok(idByTuple.has('14|400|1.4|0'));
  assert.ok(!idByTuple.has('9|400|1.4|0'));
});

test('typography asset names stay unique even on a key collision', () => {
  const usage = new Map([['14|400|1.4|0', 5], ['14|400|1.5|0', 5]]);
  const { list } = buildTypographyAssets(usage, { minUses: 5 });
  const names = list.map((t) => t.name);
  assert.equal(new Set(names).size, names.length);
});

test('collectTypographyUsage counts text shapes across nested children', () => {
  const roots = [{ kind: 'board', children: [{ kind: 'text', fontSize: 14, fontWeight: 400 }, { kind: 'rect' }] }];
  const usage = collectTypographyUsage(roots);
  assert.equal(usage.get('14|400|1.4|0'), 1);
});

test('a fill whose color matches a library asset gets a ref id', () => {
  const T = loadKit().kit.T;
  const colors = buildColorAssets(T);
  const assets = { fileId: 'file-1', colors };
  const { boards } = recordGroup('Buttons');
  const board = boards.find((b) => b.name === 'Button/Primary');
  const { children } = convertBoard(board, { assets });
  const linked = children.filter((c) => (c.fills || []).some((f) => f.fillColorRefId));
  assert.ok(linked.length > 0, 'at least one fill should link to a library color');
  for (const shape of linked) {
    for (const fill of shape.fills.filter((f) => f.fillColorRefId)) {
      assert.equal(fill.fillColorRefFile, 'file-1');
      const expectedId = colors.idByHex.get(fill.fillColor.toUpperCase());
      assert.equal(fill.fillColorRefId, expectedId);
    }
  }
});

test('text whose style matches a library typography gets a ref id', () => {
  const T = loadKit().kit.T;
  const colors = buildColorAssets(T);
  const allRoots = groups().flatMap((g) => {
    const r = recordGroup(g);
    return [...r.boards, ...r.labels];
  });
  const usage = collectTypographyUsage(allRoots);
  const typographies = buildTypographyAssets(usage);
  assert.ok(typographies.list.length > 0, 'expected a curated typography scale to exist');
  const assets = { fileId: 'file-1', colors, typographies };

  const { boards } = recordGroup('Data');
  const board = boards.find((b) => b.name === 'KPI/Card basic');
  const { children } = convertBoard(board, { assets });
  const texts = children.filter((c) => c.type === 'text');
  const leafOf = (t) => t.content.children[0].children[0].children[0];
  const linked = texts.filter((t) => leafOf(t).typographyRefId);
  assert.ok(linked.length > 0, 'at least one text shape should link to a library typography');
  for (const t of linked) {
    const leaf = leafOf(t);
    assert.equal(leaf.typographyRefFile, 'file-1');
  }
});

test('without assets, no ref ids are attached (backward compatible)', () => {
  const { boards } = recordGroup('Buttons');
  const board = boards.find((b) => b.name === 'Button/Primary');
  const { frame, children } = convertBoard(board);
  assert.equal((frame.fills || []).some((f) => f.fillColorRefId), false);
  assert.ok(children.every((c) => (c.fills || []).every((f) => !f.fillColorRefId)));
});
