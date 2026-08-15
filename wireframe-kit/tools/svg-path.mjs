/* Minimal SVG geometry -> Penpot path content converter.
 *
 * Penpot stores a path as an ordered vector of commands:
 *   { command: 'move-to',    params: { x, y } }
 *   { command: 'line-to',    params: { x, y } }
 *   { command: 'curve-to',   params: { x, y, c1x, c1y, c2x, c2y } }
 *   { command: 'close-path', params: {} }
 *
 * Only these four are emitted, so arcs and quadratic curves are converted to
 * cubic beziers here rather than relying on the renderer.
 */

const NUM = /[+-]?(\d*\.\d+|\d+\.?)([eE][+-]?\d+)?/g;

export function tokenize(d) {
  const out = [];
  const re = /([MmLlHhVvCcSsQqTtAaZz])|([+-]?(?:\d*\.\d+|\d+\.?)(?:[eE][+-]?\d+)?)/g;
  let m;
  while ((m = re.exec(d)) !== null) {
    if (m[1]) out.push({ t: 'cmd', v: m[1] });
    else out.push({ t: 'num', v: parseFloat(m[2]) });
  }
  return out;
}

const ARGS = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };

/** Parse a path `d` string into absolute segments: move/line/curve/close. */
export function parsePath(d) {
  const tokens = tokenize(d);
  const segs = [];
  let i = 0;
  let cur = { x: 0, y: 0 };
  let start = { x: 0, y: 0 };
  let prevCtrl = null;
  let prevCmd = null;
  let cmd = null;

  function num() { return tokens[i++].v; }

  while (i < tokens.length) {
    if (tokens[i].t === 'cmd') {
      cmd = tokens[i].v;
      i++;
    } else if (cmd === 'M') {
      cmd = 'L';
    } else if (cmd === 'm') {
      cmd = 'l';
    }
    if (cmd == null) throw new Error('path does not start with a command: ' + d.slice(0, 24));

    const up = cmd.toUpperCase();
    const rel = cmd !== up;
    const need = ARGS[up];
    if (need == null) throw new Error('unsupported path command: ' + cmd);
    if (need > 0 && (i + need > tokens.length)) break;

    if (up === 'Z') {
      segs.push({ c: 'close' });
      cur = { ...start };
      prevCtrl = null;
      prevCmd = up;
      continue;
    }

    if (up === 'M') {
      const x = num(), y = num();
      cur = rel ? { x: cur.x + x, y: cur.y + y } : { x, y };
      start = { ...cur };
      segs.push({ c: 'move', x: cur.x, y: cur.y });
      prevCtrl = null;
    } else if (up === 'L') {
      const x = num(), y = num();
      cur = rel ? { x: cur.x + x, y: cur.y + y } : { x, y };
      segs.push({ c: 'line', x: cur.x, y: cur.y });
      prevCtrl = null;
    } else if (up === 'H') {
      const x = num();
      cur = { x: rel ? cur.x + x : x, y: cur.y };
      segs.push({ c: 'line', x: cur.x, y: cur.y });
      prevCtrl = null;
    } else if (up === 'V') {
      const y = num();
      cur = { x: cur.x, y: rel ? cur.y + y : y };
      segs.push({ c: 'line', x: cur.x, y: cur.y });
      prevCtrl = null;
    } else if (up === 'C') {
      const a = num(), b = num(), c = num(), e = num(), f = num(), g = num();
      const c1 = rel ? { x: cur.x + a, y: cur.y + b } : { x: a, y: b };
      const c2 = rel ? { x: cur.x + c, y: cur.y + e } : { x: c, y: e };
      const end = rel ? { x: cur.x + f, y: cur.y + g } : { x: f, y: g };
      segs.push({ c: 'curve', c1, c2, x: end.x, y: end.y });
      prevCtrl = c2;
      cur = end;
    } else if (up === 'S') {
      const c = num(), e = num(), f = num(), g = num();
      const c1 = (prevCmd === 'C' || prevCmd === 'S') && prevCtrl
        ? { x: 2 * cur.x - prevCtrl.x, y: 2 * cur.y - prevCtrl.y }
        : { ...cur };
      const c2 = rel ? { x: cur.x + c, y: cur.y + e } : { x: c, y: e };
      const end = rel ? { x: cur.x + f, y: cur.y + g } : { x: f, y: g };
      segs.push({ c: 'curve', c1, c2, x: end.x, y: end.y });
      prevCtrl = c2;
      cur = end;
    } else if (up === 'Q' || up === 'T') {
      let q;
      if (up === 'Q') {
        const a = num(), b = num();
        q = rel ? { x: cur.x + a, y: cur.y + b } : { x: a, y: b };
      } else {
        q = (prevCmd === 'Q' || prevCmd === 'T') && prevCtrl
          ? { x: 2 * cur.x - prevCtrl.x, y: 2 * cur.y - prevCtrl.y }
          : { ...cur };
      }
      const f = num(), g = num();
      const end = rel ? { x: cur.x + f, y: cur.y + g } : { x: f, y: g };
      const c1 = { x: cur.x + (2 / 3) * (q.x - cur.x), y: cur.y + (2 / 3) * (q.y - cur.y) };
      const c2 = { x: end.x + (2 / 3) * (q.x - end.x), y: end.y + (2 / 3) * (q.y - end.y) };
      segs.push({ c: 'curve', c1, c2, x: end.x, y: end.y });
      prevCtrl = q;
      cur = end;
    } else if (up === 'A') {
      const rx = num(), ry = num(), rot = num(), laf = num(), sf = num();
      const px = num(), py = num();
      const end = rel ? { x: cur.x + px, y: cur.y + py } : { x: px, y: py };
      arcToCurves(cur, end, rx, ry, rot, laf, sf).forEach((s) => segs.push(s));
      cur = end;
      prevCtrl = null;
    }
    prevCmd = up;
  }
  return segs;
}

/** Endpoint-parameterised elliptical arc -> one or more cubic beziers. */
export function arcToCurves(from, to, rx, ry, rotDeg, largeArc, sweep) {
  if (rx === 0 || ry === 0) return [{ c: 'line', x: to.x, y: to.y }];
  rx = Math.abs(rx);
  ry = Math.abs(ry);
  const phi = (rotDeg * Math.PI) / 180;
  const cosP = Math.cos(phi);
  const sinP = Math.sin(phi);

  const dx2 = (from.x - to.x) / 2;
  const dy2 = (from.y - to.y) / 2;
  const x1p = cosP * dx2 + sinP * dy2;
  const y1p = -sinP * dx2 + cosP * dy2;

  const lambda = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
  if (lambda > 1) {
    const s = Math.sqrt(lambda);
    rx *= s;
    ry *= s;
  }

  const sign = largeArc === sweep ? -1 : 1;
  const num = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p;
  const den = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
  const co = sign * Math.sqrt(Math.max(0, num / den));
  const cxp = (co * rx * y1p) / ry;
  const cyp = (-co * ry * x1p) / rx;

  const cx = cosP * cxp - sinP * cyp + (from.x + to.x) / 2;
  const cy = sinP * cxp + cosP * cyp + (from.y + to.y) / 2;

  const angle = (ux, uy, vx, vy) => {
    const dot = ux * vx + uy * vy;
    const len = Math.sqrt(ux * ux + uy * uy) * Math.sqrt(vx * vx + vy * vy);
    let a = Math.acos(Math.min(1, Math.max(-1, dot / (len || 1))));
    if (ux * vy - uy * vx < 0) a = -a;
    return a;
  };

  const theta1 = angle(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
  let delta = angle((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
  if (!sweep && delta > 0) delta -= 2 * Math.PI;
  if (sweep && delta < 0) delta += 2 * Math.PI;

  const count = Math.ceil(Math.abs(delta / (Math.PI / 2)));
  const step = delta / count;
  const out = [];
  let th = theta1;

  for (let i = 0; i < count; i++) {
    const th2 = th + step;
    const t = (4 / 3) * Math.tan(step / 4);
    const p1 = { x: Math.cos(th), y: Math.sin(th) };
    const p2 = { x: Math.cos(th2), y: Math.sin(th2) };
    const map = (px, py) => ({
      x: cx + cosP * (rx * px) - sinP * (ry * py),
      y: cy + sinP * (rx * px) + cosP * (ry * py)
    });
    const c1 = map(p1.x - t * p1.y, p1.y + t * p1.x);
    const c2 = map(p2.x + t * p2.y, p2.y - t * p2.x);
    const end = map(p2.x, p2.y);
    out.push({ c: 'curve', c1, c2, x: end.x, y: end.y });
    th = th2;
  }
  return out;
}

/** Absolute segments -> Penpot content, applying scale + translate. */
export function toPenpotContent(segs, { scale = 1, dx = 0, dy = 0 } = {}) {
  const X = (v) => round(dx + v * scale);
  const Y = (v) => round(dy + v * scale);
  return segs.map((s) => {
    if (s.c === 'move') return { command: 'move-to', params: { x: X(s.x), y: Y(s.y) } };
    if (s.c === 'line') return { command: 'line-to', params: { x: X(s.x), y: Y(s.y) } };
    if (s.c === 'close') return { command: 'close-path', params: {} };
    return {
      command: 'curve-to',
      params: {
        x: X(s.x), y: Y(s.y),
        c1x: X(s.c1.x), c1y: Y(s.c1.y),
        c2x: X(s.c2.x), c2y: Y(s.c2.y)
      }
    };
  });
}

export function contentBounds(content) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const hit = (x, y) => {
    if (x == null || y == null) return;
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  };
  for (const c of content) {
    hit(c.params.x, c.params.y);
    hit(c.params.c1x, c.params.c1y);
    hit(c.params.c2x, c.params.c2y);
  }
  if (!Number.isFinite(minX)) return { x: 0, y: 0, width: 1, height: 1 };
  return {
    x: round(minX), y: round(minY),
    width: Math.max(0.01, round(maxX - minX)),
    height: Math.max(0.01, round(maxY - minY))
  };
}

/** Points attribute of <polyline>/<polygon> -> absolute segments. */
export function parsePoints(str, { close = false } = {}) {
  const nums = String(str).match(NUM);
  if (!nums) return [];
  const segs = [];
  for (let i = 0; i + 1 < nums.length; i += 2) {
    const x = parseFloat(nums[i]);
    const y = parseFloat(nums[i + 1]);
    segs.push({ c: segs.length === 0 ? 'move' : 'line', x, y });
  }
  if (close && segs.length) segs.push({ c: 'close' });
  return segs;
}

function round(v) {
  return Math.round(v * 100) / 100;
}
