/* Runs plugin.js against a recording stand-in for the Penpot plugin API and
 * returns the shapes it drew, so the exact same component builders can be
 * replayed into a real .penpot file instead of a live canvas. */

import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const PLUGIN_PATH = path.join(here, '..', 'plugin.js');

function recorder() {
  const created = [];

  function shape(kind) {
    const s = {
      kind,
      parent: null,
      children: [],
      x: 0, y: 0, width: 0, height: 0,
      resize(w, h) { this.width = w; this.height = h; },
      appendChild(c) { c.parent = this; this.children.push(c); }
    };
    created.push(s);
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
    library: { local: { createComponent: () => ({}) } },
    ui: { open() {}, onMessage() {}, sendMessage() {} }
  };

  return { penpot, created };
}

export function loadKit() {
  const src = fs.readFileSync(PLUGIN_PATH, 'utf8');
  const { penpot, created } = recorder();
  const sandbox = { penpot, console };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(src, sandbox, { filename: 'plugin.js' });
  return { kit: sandbox.WIREFRAME_KIT, created };
}

/**
 * Draw one catalog group and return its roots.
 * Boards come back with their children in painter order (first drawn = back).
 * Page level texts (the group headings) come back separately.
 */
export function recordGroup(group) {
  const { kit, created } = loadKit();
  kit.buildKit({ groups: [group], asComponents: false });
  const boards = created.filter((s) => s.kind === 'board' && !s.parent);
  const labels = created.filter((s) => s.kind !== 'board' && !s.parent);
  return { boards, labels, kit };
}

export function groups() {
  return [...loadKit().kit.GROUPS];
}
