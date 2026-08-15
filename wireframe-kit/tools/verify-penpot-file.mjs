/* Round trip check: import dist/modern-wireframe-kit.penpot back into the
 * running Penpot instance and assert the file Penpot reconstructs still holds
 * every page, board, component and shape kind we authored.
 *
 *   node tools/verify-penpot-file.mjs [path.penpot]
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Penpot } from './penpot-api.mjs';
import { loadKit } from './record.mjs';

/* expectations come from the catalog itself, so adding an atom never fails the round trip */
const KIT = loadKit().kit;
const KIT_GROUPS = [...KIT.GROUPS];
const KIT_BOARDS = KIT.CATALOG.length;
const KIT_SAMPLE = ['Nav/Header desktop', 'Nav/Header mobile hamburger', 'Dropdown/Open',
  'Button/Primary', 'KPI/Card basic', 'Hero/Split with visual', 'Overlay/Modal dialog', 'Page/Dashboard template'];

const here = path.dirname(fileURLToPath(import.meta.url));
const FILE = process.argv[2] || path.join(here, '..', 'dist', 'modern-wireframe-kit.penpot');

const CREDS = {
  email: process.env.PENPOT_EMAIL || 'kitbuilder@local.test',
  password: process.env.PENPOT_PASSWORD || 'kitbuilder1234',
  fullname: 'Kit Builder'
};

const problems = [];
function check(label, ok, detail) {
  if (ok) console.log(`  ok   ${label}`);
  else {
    console.log(`  FAIL ${label}${detail ? ' — ' + detail : ''}`);
    problems.push(label);
  }
}

async function main() {
  const buffer = fs.readFileSync(FILE);
  check('archive is a zip', buffer.slice(0, 2).toString('latin1') === 'PK', buffer.slice(0, 8).toString('hex'));

  const api = new Penpot();
  const profile = await api.loginOrRegister(CREDS);

  const before = await api.rpc('get-project-files', { projectId: profile.defaultProjectId });
  const beforeIds = new Set(before.map((f) => f.id));

  const stream = await api.importBinfile(profile.defaultProjectId, buffer, 'kit-verify');
  check('import-binfile completed', /event:\s*end/.test(stream), stream.slice(-200));

  const after = await api.rpc('get-project-files', { projectId: profile.defaultProjectId });
  const imported = after.find((f) => !beforeIds.has(f.id));
  if (!imported) {
    check('imported file appears in the project', false);
    return finish();
  }
  check('imported file appears in the project', true);

  const file = await api.getFile(imported.id);
  const pages = file.data.pagesIndex;
  const pageNames = Object.values(pages).map((p) => p.name);
  check(`${KIT_GROUPS.length} pages restored`, Object.keys(pages).length === KIT_GROUPS.length, pageNames.join(', '));
  check(
    'pages keep their group names',
    KIT_GROUPS.every((n) => pageNames.includes(n)),
    pageNames.join(', ')
  );

  const objects = Object.values(pages).flatMap((p) => Object.values(p.objects));
  const byType = objects.reduce((acc, o) => { acc[o.type] = (acc[o.type] || 0) + 1; return acc; }, {});
  console.log('  info shape types:', JSON.stringify(byType));

  const boards = objects.filter((o) => o.type === 'frame' && o.id !== '00000000-0000-0000-0000-000000000000');
  check(`${KIT_BOARDS} boards restored`, boards.length === KIT_BOARDS, String(boards.length));
  check('text shapes restored', (byType.text || 0) > 400, String(byType.text || 0));
  check('vector paths restored', (byType.path || 0) > 100, String(byType.path || 0));
  check('rects restored', (byType.rect || 0) > 350, String(byType.rect || 0));
  check('ellipses restored', (byType.circle || 0) > 40, String(byType.circle || 0));

  const components = Object.values(file.data.componentsV2 ? file.data.components : file.data.components || {});
  check(`${KIT_BOARDS} components in the library`, components.length === KIT_BOARDS, String(components.length));
  check('file is flagged as a shared library', imported.isShared === true, JSON.stringify(imported.isShared));

  const named = new Set(boards.map((b) => b.name));
  for (const want of KIT_SAMPLE) {
    check(`board present: ${want}`, named.has(want));
  }

  const sample = objects.find((o) => o.type === 'text' && o.content);
  const leaf = sample && sample.content.children[0].children[0].children[0];
  check('text keeps its characters', !!(leaf && typeof leaf.text === 'string' && leaf.text.length), JSON.stringify(leaf && leaf.text));
  check('text keeps a font size', !!(leaf && leaf.fontSize), JSON.stringify(leaf && leaf.fontSize));
  check('text keeps a colour fill', !!(leaf && leaf.fills && leaf.fills[0] && leaf.fills[0].fillColor));

  // With the fdata/path-data feature Penpot stores path content as an svg
  // path string; older files keep the command vector. Accept either.
  const paths = objects.filter((o) => o.type === 'path');
  const commandsOf = (p) => (typeof p.content === 'string'
    ? (p.content.match(/[A-Za-z]/g) || [])
    : p.content.map((c) => c.command));
  const cmds = commandsOf(paths[0] || { content: '' });
  check('paths keep drawing commands', cmds.length > 1, cmds.slice(0, 6).join(''));
  check('paths use only supported commands',
    paths.every((p) => commandsOf(p).every((c) => ['M', 'L', 'C', 'Z', 'move-to', 'line-to', 'curve-to', 'close-path'].includes(c))),
    [...new Set(paths.flatMap(commandsOf))].join(','));
  check('curved icons survive the arc conversion',
    paths.some((p) => commandsOf(p).includes('C') || commandsOf(p).includes('curve-to')));
  check('every path has geometry', paths.every((p) => p.selrect.width > 0 && p.selrect.height > 0));
  check('every path is painted', paths.every((p) => (p.strokes || []).length || (p.fills || []).length));

  const orphan = objects.find((o) => o.parentId && o.parentId !== '00000000-0000-0000-0000-000000000000' &&
    !objects.some((p) => p.id === o.parentId));
  check('no orphaned shapes', !orphan, orphan && orphan.name);

  await api.rpc('delete-file', { id: imported.id });
  console.log('  info removed the verification copy');
  finish();
}

function finish() {
  if (problems.length) {
    console.error(`\n${problems.length} check(s) failed`);
    process.exit(1);
  }
  console.log('\nall checks passed');
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
