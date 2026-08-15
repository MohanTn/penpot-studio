/* Builds dist/modern-wireframe-kit.penpot.
 *
 * The component drawings come from plugin.js (one source of truth), are
 * replayed into a real file on a running Penpot instance through the RPC API,
 * and Penpot itself writes the .penpot archive via export-binfile. That keeps
 * the archive format authoritative instead of hand rolled.
 *
 *   node tools/build-penpot-file.mjs [--out path] [--keep]
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Penpot } from './penpot-api.mjs';
import { recordGroup, groups, loadKit } from './record.mjs';
import { pageChanges, componentChanges } from './to-penpot.mjs';
import { buildColorAssets, colorChanges, buildTypographyAssets, typographyChanges, collectTypographyUsage } from './tokens.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const outFlag = args.indexOf('--out');
const OUT = outFlag !== -1 ? args[outFlag + 1] : path.join(here, '..', 'dist', 'modern-wireframe-kit.penpot');
const KEEP = args.includes('--keep');

const CREDS = {
  email: process.env.PENPOT_EMAIL || 'kitbuilder@local.test',
  password: process.env.PENPOT_PASSWORD || 'kitbuilder1234',
  fullname: 'Kit Builder'
};

const CHUNK = 300;

function chunk(list, size) {
  const out = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

function boundsOf(roots) {
  let minX = Infinity, minY = Infinity;
  for (const r of roots) {
    minX = Math.min(minX, r.x);
    minY = Math.min(minY, r.y);
  }
  return { x: Number.isFinite(minX) ? minX : 0, y: Number.isFinite(minY) ? minY : 0 };
}

async function main() {
  const api = new Penpot();
  const profile = await api.loginOrRegister(CREDS);
  console.log(`· signed in as ${profile.email}`);

  const fileId = crypto.randomUUID();
  await api.createFile({
    name: 'Modern Wireframe Kit',
    projectId: profile.defaultProjectId,
    id: fileId,
    isShared: true
  });
  const file = await api.getFile(fileId);
  let revn = file.revn;
  const firstPageId = Object.keys(file.data.pagesIndex)[0];
  console.log(`· created file ${fileId}`);

  const names = groups();
  const pageIds = [firstPageId];
  const pageSetup = [{ type: 'mod-page', id: firstPageId, name: names[0] }];
  for (const name of names.slice(1)) {
    const id = crypto.randomUUID();
    pageIds.push(id);
    pageSetup.push({ type: 'add-page', id, name });
  }
  revn = await api.update(fileId, revn, pageSetup);

  // Record every group once up front: the same recording drives both the
  // typography-usage scan below and the per-page conversion in the main loop.
  const recordedByGroup = names.map((name) => recordGroup(name));

  // Library colors: one per unique hex in the kit's shared token table, so
  // editing a color asset in Penpot updates every component that uses it.
  const T = loadKit().kit.T;
  const colors = buildColorAssets(T);
  revn = await api.update(fileId, revn, colorChanges(colors));
  console.log(`· ${colors.list.length} library colors`);

  // Library typographies: only text styles reused often enough to count as
  // a scale (see tools/tokens.mjs), so the asset panel isn't 50 one-offs.
  const usage = collectTypographyUsage(recordedByGroup.flatMap((r) => [...r.boards, ...r.labels]));
  const typographies = buildTypographyAssets(usage);
  revn = await api.update(fileId, revn, typographyChanges(typographies));
  console.log(`· ${typographies.list.length} library typographies`);

  const assets = { fileId, colors, typographies };

  let boardCount = 0;
  let shapeCount = 0;
  let componentCount = 0;

  for (let i = 0; i < names.length; i++) {
    const group = names[i];
    const pageId = pageIds[i];
    const recorded = recordedByGroup[i];
    const origin = boundsOf([...recorded.boards, ...recorded.labels]);
    const { changes, frames } = pageChanges(pageId, recorded, {
      origin: { x: origin.x - 80, y: origin.y - 80 },
      assets
    });
    const comps = componentChanges(pageId, frames, fileId);

    for (const part of chunk(changes, CHUNK)) revn = await api.update(fileId, revn, part);
    for (const part of chunk(comps, CHUNK)) revn = await api.update(fileId, revn, part);

    boardCount += frames.length;
    shapeCount += changes.length;
    componentCount += comps.length;
    console.log(`· ${group}: ${frames.length} boards, ${changes.length} objects, ${comps.length} components`);
  }

  const buffer = await api.exportBinfile(fileId, { includeLibraries: false, embedAssets: true });
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, buffer);
  console.log(`· wrote ${OUT} (${(buffer.length / 1024).toFixed(1)} KB)`);

  const summary = {
    file: OUT,
    bytes: buffer.length,
    pages: names.length,
    boards: boardCount,
    objects: shapeCount,
    components: componentCount,
    sourceFileId: fileId
  };
  fs.writeFileSync(path.join(path.dirname(OUT), 'build-summary.json'), JSON.stringify(summary, null, 2));

  if (!KEEP) {
    try {
      await api.rpc('delete-file', { id: fileId });
      console.log('· removed the scratch file from the workspace');
    } catch (err) {
      console.log(`· could not remove scratch file: ${err.message.slice(0, 120)}`);
    }
  }

  console.log(JSON.stringify(summary, null, 2));
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
