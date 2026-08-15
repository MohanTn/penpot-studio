/* Renders the converted Penpot objects back out as SVG so the library can be
 * eyeballed without opening Penpot. Reads the same conversion the .penpot
 * build uses, so what you see here is the geometry stored in the file.
 *
 *   node tools/preview.mjs [--out dist/preview.html]
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { recordGroup, groups } from './record.mjs';
import { pageChanges } from './to-penpot.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const outFlag = args.indexOf('--out');
const OUT = outFlag !== -1 ? args[outFlag + 1] : path.join(here, '..', 'dist', 'preview.html');

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function paint(o) {
  const fill = (o.fills || [])[0];
  const stroke = (o.strokes || [])[0];
  const attrs = [];
  attrs.push(`fill="${fill ? fill.fillColor : 'none'}"`);
  if (fill && fill.fillOpacity !== 1) attrs.push(`fill-opacity="${fill.fillOpacity}"`);
  if (stroke) {
    attrs.push(`stroke="${stroke.strokeColor}"`);
    attrs.push(`stroke-width="${stroke.strokeWidth}"`);
    if (stroke.strokeStyle === 'dashed') attrs.push('stroke-dasharray="6 4"');
    if (stroke.strokeCapStart === 'round') attrs.push('stroke-linecap="round" stroke-linejoin="round"');
  }
  return attrs.join(' ');
}

function pathD(content) {
  return content.map((c) => {
    const p = c.params;
    if (c.command === 'move-to') return `M${p.x} ${p.y}`;
    if (c.command === 'line-to') return `L${p.x} ${p.y}`;
    if (c.command === 'curve-to') return `C${p.c1x} ${p.c1y} ${p.c2x} ${p.c2y} ${p.x} ${p.y}`;
    return 'Z';
  }).join(' ');
}

function wrap(text, width, size, weight) {
  const factor = weight >= 600 ? 0.58 : 0.53;
  const perLine = Math.max(1, Math.floor(width / (size * factor)));
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = '';
  for (const w of words) {
    const next = line ? line + ' ' + w : w;
    if (next.length > perLine && line) {
      lines.push(line);
      line = w;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

function renderText(o) {
  const para = o.content.children[0].children[0];
  const leaf = para.children[0];
  const size = parseFloat(leaf.fontSize);
  const weight = parseInt(leaf.fontWeight, 10);
  const color = leaf.fills[0].fillColor;
  const align = para.textAlign || 'left';
  const anchor = align === 'center' ? 'middle' : align === 'right' ? 'end' : 'start';
  const tx = align === 'center' ? o.x + o.width / 2 : align === 'right' ? o.x + o.width : o.x;
  const lh = size * parseFloat(leaf.lineHeight || 1.4);
  const lines = wrap(leaf.text, o.width, size, weight);
  const block = lines.length * lh;
  const top = o.verticalAlign === 'center'
    ? o.y + (o.height - block) / 2
    : o.verticalAlign === 'bottom' ? o.y + o.height - block : o.y;
  const spans = lines
    .map((l, i) => `<tspan x="${tx}" y="${(top + lh * i + size * 0.98).toFixed(1)}">${esc(l)}</tspan>`)
    .join('');
  return `<text font-family="Inter, system-ui, sans-serif" font-size="${size}" font-weight="${weight}" ` +
    `fill="${color}" text-anchor="${anchor}" letter-spacing="${leaf.letterSpacing || 0}">${spans}</text>`;
}

function renderShape(o) {
  if (o.type === 'rect' || o.type === 'frame') {
    return `<rect x="${o.x}" y="${o.y}" width="${o.width}" height="${o.height}" rx="${o.rx || 0}" ${paint(o)}/>`;
  }
  if (o.type === 'circle') {
    return `<ellipse cx="${o.x + o.width / 2}" cy="${o.y + o.height / 2}" rx="${o.width / 2}" ry="${o.height / 2}" ${paint(o)}/>`;
  }
  if (o.type === 'path') return `<path d="${pathD(o.content)}" ${paint(o)}/>`;
  if (o.type === 'text') return renderText(o);
  return '';
}

function boardSvg(frame, children) {
  const body = children.map(renderShape).join('\n    ');
  return `<svg viewBox="${frame.x} ${frame.y} ${frame.width} ${frame.height}" width="${frame.width}" height="${frame.height}" ` +
    `xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(frame.name)}">
    <rect x="${frame.x}" y="${frame.y}" width="${frame.width}" height="${frame.height}" ${paint(frame)}/>
    ${body}
  </svg>`;
}

function main() {
  const sections = [];
  let boards = 0;

  for (const group of groups()) {
    const recorded = recordGroup(group);
    const pageId = 'preview';
    const { changes, frames } = pageChanges(pageId, recorded);
    const byFrame = new Map(frames.map((f) => [f.id, []]));
    for (const c of changes) {
      if (byFrame.has(c.obj.frameId) && c.obj.id !== c.obj.frameId) byFrame.get(c.obj.frameId).push(c.obj);
    }
    const cards = frames.map((f) => {
      boards += 1;
      return `<figure class="board">
  <figcaption>${esc(f.name)}<span>${Math.round(f.width)} × ${Math.round(f.height)}</span></figcaption>
  <div class="canvas">${boardSvg(f, byFrame.get(f.id))}</div>
</figure>`;
    }).join('\n');
    sections.push(`<section id="${group.toLowerCase()}"><h2>${esc(group)}</h2><div class="grid">${cards}</div></section>`);
  }

  const nav = groups().map((g) => `<a href="#${g.toLowerCase()}">${esc(g)}</a>`).join('');
  const html = `<title>Modern Wireframe Kit</title>
<style>
  :root {
    --bg: #F7F4FA; --panel: #FFFFFF; --ink: #241F45; --muted: #7C7699;
    --line: #E7E1F0; --accent: #8B639B; --stage: #F1ECF5; --shadow: rgba(64, 61, 136, 0.16);
    --sans: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    --mono: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace;
    color-scheme: light;
  }
  @media (prefers-color-scheme: dark) {
    :root:not([data-theme="light"]) {
      --bg: #17142B; --panel: #201C3B; --ink: #EDE9F6; --muted: #A9A2C4;
      --line: #2E2952; --accent: #F8B2B2; --stage: #262143; --shadow: rgba(0, 0, 0, 0.45);
      color-scheme: dark;
    }
  }
  :root[data-theme="dark"] {
    --bg: #17142B; --panel: #201C3B; --ink: #EDE9F6; --muted: #A9A2C4;
    --line: #2E2952; --accent: #F8B2B2; --stage: #262143; --shadow: rgba(0, 0, 0, 0.45);
    color-scheme: dark;
  }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--bg); color: var(--ink); font-family: var(--sans);
         font-size: 15px; line-height: 1.55; -webkit-font-smoothing: antialiased; }
  a:focus-visible, summary:focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; }
  .wrap { max-width: 1360px; margin: 0 auto; padding: 0 28px; }
  header { padding: 56px 0 8px; }
  h1 { font-size: clamp(28px, 4vw, 38px); letter-spacing: -0.9px; margin: 0 0 8px; text-wrap: balance; }
  .lede { color: var(--muted); margin: 0 0 26px; max-width: 62ch; }
  .stats { display: flex; flex-wrap: wrap; gap: 10px; margin: 0 0 22px; padding: 0; list-style: none; }
  .stats li { font-family: var(--mono); font-size: 12px; font-variant-numeric: tabular-nums;
              border: 1px solid var(--line); background: var(--panel); border-radius: 8px; padding: 7px 12px; }
  .stats b { color: var(--accent); font-weight: 700; }
  nav { display: flex; flex-wrap: wrap; gap: 8px; padding-bottom: 8px; }
  nav a { font-family: var(--mono); font-size: 12px; text-decoration: none; color: var(--ink);
          border: 1px solid var(--line); background: var(--panel); border-radius: 999px; padding: 6px 13px; }
  nav a:hover { border-color: var(--accent); color: var(--accent); }
  main { padding-bottom: 72px; }
  section { padding-top: 44px; }
  h2 { font-family: var(--mono); font-size: 12px; letter-spacing: 1.6px; text-transform: uppercase;
       color: var(--muted); margin: 0 0 16px; padding-bottom: 10px; border-bottom: 1px solid var(--line); }
  .grid { display: flex; flex-wrap: wrap; gap: 20px; align-items: flex-start; }
  .board { margin: 0; background: var(--panel); border: 1px solid var(--line); border-radius: 12px;
           overflow: hidden; max-width: 100%; }
  figcaption { display: flex; justify-content: space-between; align-items: baseline; gap: 20px;
               font-size: 13px; font-weight: 600; padding: 11px 14px; border-bottom: 1px solid var(--line); }
  figcaption span { font-family: var(--mono); font-size: 11px; font-weight: 400; color: var(--muted);
                    font-variant-numeric: tabular-nums; }
  .canvas { overflow-x: auto; padding: 16px; background: var(--stage); }
  .canvas svg { display: block; max-width: none; box-shadow: 0 1px 3px var(--shadow); }
</style>
<header class="wrap">
  <h1>Modern Wireframe Kit</h1>
  <p class="lede">Every board in <code>modern-wireframe-kit.penpot</code>, drawn from the geometry stored in the
  file itself. Import the file into Penpot and each board below arrives as a reusable library component.</p>
  <ul class="stats">
    <li><b>${boards}</b> boards</li>
    <li><b>${groups().length}</b> pages</li>
    <li><b>50</b> components</li>
    <li>Penpot 2.16</li>
  </ul>
  <nav>${nav}</nav>
</header>
<main class="wrap">
${sections.join('\n')}
</main>`;

  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, html);
  console.log(`wrote ${OUT} (${boards} boards, ${(html.length / 1024).toFixed(0)} KB)`);
}

main();
