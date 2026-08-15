/* Converts recorded plugin shapes into Penpot file objects + update-file changes. */

import { parsePath, parsePoints, toPenpotContent, contentBounds } from './svg-path.mjs';

export const ROOT_ID = '00000000-0000-0000-0000-000000000000';

const uuid = () => crypto.randomUUID();
const r2 = (v) => Math.round(v * 100) / 100;

function selrect(x, y, w, h) {
  return { x: r2(x), y: r2(y), width: r2(w), height: r2(h), x1: r2(x), y1: r2(y), x2: r2(x + w), y2: r2(y + h) };
}

function points(x, y, w, h) {
  return [{ x: r2(x), y: r2(y) }, { x: r2(x + w), y: r2(y) }, { x: r2(x + w), y: r2(y + h) }, { x: r2(x), y: r2(y + h) }];
}

function common(id, type, name, x, y, w, h, frameId, parentId) {
  const width = Math.max(0.01, r2(w));
  const height = Math.max(0.01, r2(h));
  return {
    id, type, name: name || type,
    x: r2(x), y: r2(y), width, height,
    rotation: 0,
    selrect: selrect(x, y, width, height),
    points: points(x, y, width, height),
    transform: { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 },
    transformInverse: { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 },
    flipX: null, flipY: null,
    proportion: 1, proportionLock: false,
    frameId, parentId,
    hidden: false, blocked: false
  };
}

/** Library color id for a hex value, if the build wired up color assets. */
function colorRef(hex, assets) {
  if (!assets || !assets.colors) return null;
  const id = assets.colors.idByHex.get(String(hex).toUpperCase());
  return id ? { id, file: assets.fileId } : null;
}

function cleanFills(fills, assets) {
  if (!Array.isArray(fills)) return [];
  return fills
    .filter((f) => f && f.fillColor && f.fillColor !== 'none')
    .map((f) => {
      const ref = colorRef(f.fillColor, assets);
      return {
        fillColor: f.fillColor,
        fillOpacity: f.fillOpacity == null ? 1 : f.fillOpacity,
        ...(ref ? { fillColorRefId: ref.id, fillColorRefFile: ref.file } : {})
      };
    });
}

function cleanStrokes(strokes, assets) {
  if (!Array.isArray(strokes)) return [];
  return strokes
    .filter((s) => s && s.strokeColor && s.strokeColor !== 'none')
    .map((s) => {
      const ref = colorRef(s.strokeColor, assets);
      return {
        strokeColor: s.strokeColor,
        strokeOpacity: s.strokeOpacity == null ? 1 : s.strokeOpacity,
        strokeStyle: s.strokeStyle || 'solid',
        strokeWidth: s.strokeWidth || 1,
        strokeAlignment: s.strokeAlignment || 'center',
        ...(ref ? { strokeColorRefId: ref.id, strokeColorRefFile: ref.file } : {})
      };
    });
}

export function fontVariant(weight) {
  const w = parseInt(weight, 10) || 400;
  if (w >= 700) return { id: 'bold', weight: '700' };
  if (w >= 500) return { id: '600', weight: '600' };
  return { id: 'regular', weight: '400' };
}

/** The lookup key a text shape maps to in the typography asset table. */
export function typographyKey(shape) {
  const variant = fontVariant(shape.fontWeight);
  return [
    String(shape.fontSize || 14),
    variant.weight,
    String(shape.lineHeight || 1.4),
    String(shape.letterSpacing || 0)
  ].join('|');
}

function textContent(shape, assets) {
  const color = cleanFills(shape.fills, assets)[0] || { fillColor: '#0F172A', fillOpacity: 1 };
  const variant = fontVariant(shape.fontWeight);
  const typographyId = assets && assets.typographies
    ? assets.typographies.idByTuple.get(typographyKey(shape))
    : null;
  const typography = {
    fontId: 'sourcesanspro',
    fontFamily: 'sourcesanspro',
    fontVariantId: variant.id,
    fontSize: String(shape.fontSize || 14),
    fontStyle: 'normal',
    fontWeight: variant.weight,
    lineHeight: String(shape.lineHeight || 1.4),
    letterSpacing: String(shape.letterSpacing || 0),
    textDecoration: 'none',
    textTransform: 'none',
    direction: 'ltr',
    textAlign: shape.align || 'left',
    fills: [color],
    ...(typographyId ? { typographyRefId: typographyId, typographyRefFile: assets.fileId } : {})
  };
  const leaf = { text: String(shape.characters == null ? '' : shape.characters), ...typography };
  return {
    type: 'root',
    verticalAlign: shape.verticalAlign || 'top',
    children: [{
      type: 'paragraph-set',
      children: [{ type: 'paragraph', key: uuid().slice(0, 8), ...typography, children: [leaf] }]
    }]
  };
}

/* ------------------------------------------------------------------ svg */

function attr(tag, name) {
  const m = new RegExp(name + '="([^"]*)"').exec(tag);
  return m ? m[1] : null;
}

/** Split the generated markup into drawable elements. */
export function svgElements(markup) {
  return markup.match(/<(path|polyline|polygon)\b[^>]*\/?>/g) || [];
}

/**
 * A recorded createShapeFromSvg shape -> a flat list of Penpot path shapes.
 * The kit only ever produces single viewBox svgs holding paths/polylines.
 */
export function svgToPaths(shape, frameId, parentId, assets) {
  const markup = shape.markup || '';
  const vb = (attr(markup, 'viewBox') || '0 0 24 24').trim().split(/[\s,]+/).map(Number);
  const vbW = vb[2] || 24;
  const vbH = vb[3] || 24;
  const scale = Math.min((shape.width || vbW) / vbW, (shape.height || vbH) / vbH);
  const dx = shape.x - vb[0] * scale;
  const dy = shape.y - vb[1] * scale;

  const out = [];
  for (const tag of svgElements(markup)) {
    const kind = /^<(\w+)/.exec(tag)[1];
    let segs;
    if (kind === 'path') segs = parsePath(attr(tag, 'd') || '');
    else segs = parsePoints(attr(tag, 'points') || '', { close: kind === 'polygon' });
    if (!segs.length) continue;

    const content = toPenpotContent(segs, { scale, dx, dy });
    const box = contentBounds(content);
    const stroke = attr(tag, 'stroke');
    const fill = attr(tag, 'fill');
    const strokeWidth = parseFloat(attr(tag, 'stroke-width') || '0') || 0;

    const id = uuid();
    const fillRef = fill && fill !== 'none' ? colorRef(fill, assets) : null;
    const strokeRef = stroke && stroke !== 'none' ? colorRef(stroke, assets) : null;
    out.push({
      ...common(id, 'path', shape.name || 'path', box.x, box.y, box.width, box.height, frameId, parentId),
      content,
      fills: fill && fill !== 'none'
        ? [{
            fillColor: fill,
            fillOpacity: parseFloat(attr(tag, 'fill-opacity') || '1'),
            ...(fillRef ? { fillColorRefId: fillRef.id, fillColorRefFile: fillRef.file } : {})
          }]
        : [],
      strokes: stroke && stroke !== 'none'
        ? [{
            strokeColor: stroke,
            strokeOpacity: 1,
            strokeStyle: 'solid',
            strokeWidth: strokeWidth || 1,
            strokeAlignment: 'center',
            strokeCapStart: 'round',
            strokeCapEnd: 'round',
            ...(strokeRef ? { strokeColorRefId: strokeRef.id, strokeColorRefFile: strokeRef.file } : {})
          }]
        : []
    });
  }
  return out;
}

/* -------------------------------------------------------------- shapes */

function convertLeaf(shape, frameId, parentId, assets) {
  const id = uuid();
  const c = common(id, 'rect', shape.name, shape.x, shape.y, shape.width, shape.height, frameId, parentId);

  if (shape.kind === 'rect') {
    const radius = Math.min(shape.borderRadius || 0, Math.min(c.width, c.height) / 2);
    return [{ ...c, rx: r2(radius), ry: r2(radius), fills: cleanFills(shape.fills, assets), strokes: cleanStrokes(shape.strokes, assets) }];
  }
  if (shape.kind === 'ellipse') {
    return [{ ...c, type: 'circle', fills: cleanFills(shape.fills, assets), strokes: cleanStrokes(shape.strokes, assets) }];
  }
  if (shape.kind === 'text') {
    return [{
      ...c, type: 'text',
      fills: [], strokes: [],
      growType: shape.growType || 'fixed',
      verticalAlign: shape.verticalAlign || 'top',
      content: textContent(shape, assets)
    }];
  }
  if (shape.kind === 'svg') {
    return svgToPaths(shape, frameId, parentId, assets);
  }
  return [];
}

/**
 * Convert one recorded board (with its children) into Penpot objects.
 * Returns { frame, children } where children are already in paint order.
 */
export function convertBoard(board, { origin = { x: 0, y: 0 }, assets } = {}) {
  const frameId = uuid();
  const ox = -origin.x;
  const oy = -origin.y;
  const frame = {
    ...common(frameId, 'frame', board.name, board.x + ox, board.y + oy, board.width, board.height, ROOT_ID, ROOT_ID),
    shapes: [],
    fills: cleanFills(board.fills, assets),
    strokes: [],
    showContent: false,
    hideInViewer: false
  };

  const children = [];
  for (const child of board.children) {
    const moved = { ...child, x: child.x + ox, y: child.y + oy };
    for (const obj of convertLeaf(moved, frameId, frameId, assets)) {
      children.push(obj);
      frame.shapes.push(obj.id);
    }
  }
  return { frame, children };
}

export function convertLabel(label, { origin = { x: 0, y: 0 }, assets } = {}) {
  const moved = { ...label, x: label.x - origin.x, y: label.y - origin.y };
  return convertLeaf(moved, ROOT_ID, ROOT_ID, assets);
}

/** Build the add-obj changes for a page from recorded roots. */
export function pageChanges(pageId, { boards, labels }, { origin = { x: 0, y: 0 }, assets } = {}) {
  const changes = [];
  const frames = [];

  for (const label of labels) {
    for (const obj of convertLabel(label, { origin, assets })) {
      changes.push({ type: 'add-obj', id: obj.id, pageId, frameId: ROOT_ID, parentId: ROOT_ID, obj });
    }
  }

  for (const board of boards) {
    const { frame, children } = convertBoard(board, { origin, assets });
    changes.push({ type: 'add-obj', id: frame.id, pageId, frameId: ROOT_ID, parentId: ROOT_ID, obj: frame });
    for (const child of children) {
      changes.push({ type: 'add-obj', id: child.id, pageId, frameId: frame.id, parentId: frame.id, obj: child });
    }
    frames.push(frame);
  }

  return { changes, frames };
}

/** Turn every board on a page into a main component instance. */
export function componentChanges(pageId, frames, fileId) {
  const changes = [];
  for (const frame of frames) {
    const componentId = uuid();
    const slash = frame.name.lastIndexOf('/');
    const path = slash === -1 ? '' : frame.name.slice(0, slash);
    const name = slash === -1 ? frame.name : frame.name.slice(slash + 1);
    changes.push({
      type: 'add-component',
      id: componentId,
      name,
      path,
      mainInstanceId: frame.id,
      mainInstancePage: pageId
    });
    frame.componentId = componentId;
    frame.componentFile = fileId;
    frame.componentRoot = true;
    frame.mainInstance = true;
  }
  return changes;
}
