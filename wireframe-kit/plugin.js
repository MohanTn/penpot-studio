/* Penpot plugin: Modern Wireframe Kit.
 *
 * Generates a full library of modern-style UI wireframe components (header,
 * hamburger nav, dropdowns, inputs, KPI cards, hero sections, tabs, tables,
 * charts, modals, page templates...) directly on the current Penpot page,
 * optionally registering each board in the file's local component library.
 *
 * API surface used (Penpot plugin API 2.x):
 *   penpot.createBoard/createRectangle/createEllipse/createText/createShapeFromSvg
 *   shape.resize(w,h), shape.x/y, shape.fills/strokes/borderRadius, board.appendChild
 *   penpot.library.local.createComponent([shape])
 *   penpot.ui.open/onMessage/sendMessage
 *
 * Everything is drawn with absolute coordinates relative to the owning board,
 * so any component can be re-drawn inside a bigger board (see page templates).
 */
(function (global) {
  'use strict';

  /* ---------------------------------------------------------------- tokens */

  /* Pastel palette. The four brand hues are #F8B2B2 blush, #AF719D rose,
   * #8B639B orchid and #403D88 indigo; neutrals are biased toward the indigo
   * so greys sit in the same family instead of reading as leftover slate. */
  var T = {
    ink: '#241F45',
    body: '#4A4470',
    muted: '#7C7699',
    faint: '#ABA4C4',
    line: '#E6E1F0',
    lineSoft: '#F3F0F8',
    surface: '#FFFFFF',
    canvas: '#FAF8FC',
    raised: '#F3F0F8',
    primary: '#403D88',
    primarySoft: '#EAE9F5',
    orchid: '#8B639B',
    orchidSoft: '#F2EBF5',
    rose: '#AF719D',
    roseSoft: '#F8EEF4',
    blush: '#F8B2B2',
    blushSoft: '#FDEEEE',
    success: '#4E8A76',
    successSoft: '#E8F3EF',
    danger: '#C25B72',
    dangerSoft: '#FBECEF',
    warn: '#B4793F',
    warnSoft: '#FAF0E4',
    info: '#5B6BB0',
    infoSoft: '#EDEFF9',
    white: '#FFFFFF',
    R: { sm: 6, md: 10, lg: 14, xl: 20, pill: 999 }
  };

  /* ----------------------------------------------------------------- icons */

  var ICONS = {
    menu: 'M3 6h18M3 12h18M3 18h18',
    x: 'M18 6 6 18M6 6l12 12',
    chevronDown: 'M6 9l6 6 6-6',
    chevronUp: 'M18 15l-6-6-6 6',
    chevronRight: 'M9 6l6 6-6 6',
    chevronLeft: 'M15 6l-6 6 6 6',
    search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3',
    bell: 'M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0',
    user: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
    users: 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
    arrowRight: 'M5 12h14M13 6l6 6-6 6',
    arrowUpRight: 'M7 17 17 7M7 7h10v10',
    check: 'M20 6 9 17l-5-5',
    plus: 'M12 5v14M5 12h14',
    minus: 'M5 12h14',
    filter: 'M22 3H2l8 9.5V19l4 2v-8.5L22 3z',
    calendar: 'M19 4H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zM16 2v4M8 2v4M3 10h18',
    upload: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12',
    trendUp: 'M23 6l-9.5 9.5-5-5L1 18M17 6h6v6',
    trendDown: 'M23 18l-9.5-9.5-5 5L1 6M17 18h6v-6',
    star: 'M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8l-6.2 3.2L7 14.2 2 9.3l6.9-1L12 2z',
    mail: 'M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM22 6l-10 7L2 6',
    lock: 'M19 11H5a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2zM7 11V7a5 5 0 0 1 10 0v4',
    eye: 'M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8zM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
    home: 'M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM9 22V12h6v10',
    grid: 'M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z',
    chart: 'M18 20V10M12 20V4M6 20v-6',
    cart: 'M9 22a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM20 22a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM1 1h4l2.7 13.4a2 2 0 0 0 2 1.6h9.7a2 2 0 0 0 2-1.6L23 6H6',
    card: 'M21 4H3a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h18a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zM1 10h22',
    zap: 'M13 2 3 14h9l-1 8 10-12h-9l1-8z',
    shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z',
    globe: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM2 12h20M12 2a15 15 0 0 1 0 20 15 15 0 0 1 0-20z',
    image: 'M19 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zM8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM21 15l-5-5L5 21',
    inbox: 'M22 12h-6l-2 3h-4l-2-3H2M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.8 4H7.2a2 2 0 0 0-1.7 1.1z',
    alert: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 8v4M12 16h.01',
    checkCircle: 'M22 11.1V12a10 10 0 1 1-5.9-9.1M22 4 12 14l-3-3',
    info: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 16v-4M12 8h.01',
    settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1A1.7 1.7 0 0 0 9 19.4a1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
    logout: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
    more: { d: 'M12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM12 6a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM12 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2z', fill: true },
    quote: { d: 'M7 7H3v6h4v6H1V9a6 6 0 0 1 6-6zm14 0h-4v6h4v6h-6V9a6 6 0 0 1 6-6z', fill: true },
    play: { d: 'M6 4l14 8-14 8z', fill: true }
  };

  /* ------------------------------------------------------------- utilities */

  function n(v) { return Math.round(v * 100) / 100; }

  function fills(color, opacity) {
    return [{ fillColor: color, fillOpacity: opacity == null ? 1 : opacity }];
  }

  function strokes(color, width, style) {
    return [{
      strokeColor: color,
      strokeStyle: style || 'solid',
      strokeWidth: width || 1,
      strokeAlignment: 'center',
      strokeOpacity: 1
    }];
  }

  function hasBorder(o) {
    return !!o.border && o.border !== 'none';
  }

  function place(b, s, x, y, w, h) {
    s.resize(Math.max(1, n(w)), Math.max(1, n(h)));
    b.appendChild(s);
    s.x = n(b.x + x);
    s.y = n(b.y + y);
    return s;
  }

  var U = {};

  U.measure = function (label, size, weight) {
    var f = (weight || 400) >= 600 ? 0.6 : 0.55;
    return String(label == null ? '' : label).length * size * f;
  };

  U.rect = function (b, x, y, w, h, o) {
    o = o || {};
    var r = penpot.createRectangle();
    r.name = o.name || 'box';
    place(b, r, x, y, w, h);
    r.borderRadius = o.radius || 0;
    r.fills = o.fill === 'none' ? [] : fills(o.fill || T.surface, o.opacity);
    r.strokes = hasBorder(o) ? strokes(o.border, o.borderWidth, o.borderStyle) : [];
    return r;
  };

  U.ellipse = function (b, x, y, w, h, o) {
    o = o || {};
    var e = penpot.createEllipse();
    e.name = o.name || 'ellipse';
    place(b, e, x, y, w, h);
    e.fills = o.fill === 'none' ? [] : fills(o.fill || T.line, o.opacity);
    e.strokes = hasBorder(o) ? strokes(o.border, o.borderWidth, o.borderStyle) : [];
    return e;
  };

  U.text = function (b, x, y, w, h, str, o) {
    o = o || {};
    var value = str == null ? '' : String(str);
    var t = penpot.createText(value);
    if (!t) return null;
    t.name = o.name || ('txt: ' + value.slice(0, 22));
    t.growType = 'fixed';
    t.fontSize = String(o.size || 14);
    t.fontWeight = String(o.weight || 400);
    t.lineHeight = String(o.leading || 1.4);
    t.letterSpacing = String(o.tracking || 0);
    t.align = o.align || 'left';
    t.verticalAlign = o.valign || 'center';
    t.fills = fills(o.color || T.ink);
    place(b, t, x, y, w, h);
    return t;
  };

  U.svg = function (b, x, y, w, h, markup, name) {
    try {
      var g = penpot.createShapeFromSvg(markup);
      if (g) {
        g.name = name || 'svg';
        place(b, g, x, y, w, h);
        return g;
      }
    } catch (e) { /* fall through to placeholder */ }
    return null;
  };

  U.icon = function (b, x, y, size, name, color, o) {
    o = o || {};
    var def = ICONS[name];
    if (!def) def = ICONS.grid;
    var d = typeof def === 'string' ? def : def.d;
    var filled = typeof def === 'object' && def.fill;
    var c = color || T.muted;
    var body = filled
      ? '<path d="' + d + '" fill="' + c + '" stroke="none"/>'
      : '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + (o.weight || 1.8) +
        '" stroke-linecap="round" stroke-linejoin="round"/>';
    var markup = '<svg xmlns="http://www.w3.org/2000/svg" width="' + n(size) + '" height="' + n(size) +
      '" viewBox="0 0 24 24" fill="none">' + body + '</svg>';
    var g = U.svg(b, x, y, size, size, markup, 'icon/' + name);
    if (g) return g;
    return U.rect(b, x, y, size, size, { fill: 'none', border: c, radius: 4, name: 'icon/' + name });
  };

  U.line = function (b, x, y, w, color) {
    return U.rect(b, x, y, w, 1, { fill: color || T.line, name: 'divider' });
  };

  U.vline = function (b, x, y, h, color) {
    return U.rect(b, x, y, 1, h, { fill: color || T.line, name: 'divider-v' });
  };

  U.card = function (b, x, y, w, h, o) {
    o = o || {};
    return U.rect(b, x, y, w, h, {
      radius: o.radius == null ? T.R.lg : o.radius,
      fill: o.fill || T.surface,
      border: o.border === 'none' ? null : (o.border || T.line),
      name: o.name || 'card'
    });
  };

  U.pill = function (b, x, y, label, o) {
    o = o || {};
    var size = o.size || 12;
    var padX = o.padX == null ? 10 : o.padX;
    var h = o.height || 24;
    var iconW = o.icon ? size + 8 : 0;
    var w = o.width || Math.max(o.min || 0, U.measure(label, size, 600) + padX * 2 + iconW);
    U.rect(b, x, y, w, h, {
      radius: o.radius == null ? T.R.pill : o.radius,
      fill: o.bg || T.lineSoft,
      border: o.border || null,
      name: 'pill: ' + label
    });
    var tx = x;
    if (o.icon) {
      U.icon(b, x + padX, y + (h - size) / 2, size, o.icon, o.fg || T.body);
      tx = x + iconW;
    }
    U.text(b, tx, y, w - iconW, h, label, {
      size: size, weight: o.weight || 600, color: o.fg || T.body, align: o.icon ? 'left' : 'center'
    });
    if (o.icon) {
      // keep label padded from the icon
    }
    return w;
  };

  U.button = function (b, x, y, label, o) {
    o = o || {};
    var size = o.size || 'md';
    var h = o.height || (size === 'lg' ? 52 : size === 'sm' ? 34 : 44);
    var fs = size === 'lg' ? 16 : size === 'sm' ? 13 : 14;
    var padX = size === 'lg' ? 26 : size === 'sm' ? 14 : 20;
    var iconW = o.icon ? fs + 10 : 0;
    var w = o.width || Math.max(o.min || 0, U.measure(label, fs, 600) + padX * 2 + iconW);
    var v = o.variant || 'primary';
    var skins = {
      primary: { bg: T.primary, fg: T.white, bd: null },
      secondary: { bg: T.surface, fg: T.body, bd: T.line },
      ghost: { bg: 'none', fg: T.primary, bd: null },
      soft: { bg: T.primarySoft, fg: T.primary, bd: null },
      danger: { bg: T.danger, fg: T.white, bd: null },
      dark: { bg: T.ink, fg: T.white, bd: null },
      light: { bg: T.white, fg: T.primary, bd: null }
    };
    var s = skins[v] || skins.primary;
    var off = !!o.disabled;
    U.rect(b, x, y, w, h, {
      radius: o.radius == null ? T.R.md : o.radius,
      fill: off ? T.lineSoft : s.bg,
      border: off ? T.line : s.bd,
      name: 'button/' + v + ': ' + label
    });
    var fg = off ? T.faint : s.fg;
    if (o.icon && o.iconSide !== 'right') {
      U.icon(b, x + padX, y + (h - fs - 4) / 2, fs + 4, o.icon, fg);
      U.text(b, x + padX + iconW, y, w - padX * 2 - iconW, h, label, { size: fs, weight: 600, color: fg, align: 'left' });
    } else if (o.icon) {
      U.text(b, x + padX, y, w - padX * 2 - iconW, h, label, { size: fs, weight: 600, color: fg, align: 'left' });
      U.icon(b, x + w - padX - fs - 4, y + (h - fs - 4) / 2, fs + 4, o.icon, fg);
    } else {
      U.text(b, x, y, w, h, label, { size: fs, weight: 600, color: fg, align: 'center' });
    }
    return w;
  };

  U.iconButton = function (b, x, y, size, name, o) {
    o = o || {};
    U.rect(b, x, y, size, size, {
      radius: o.radius == null ? T.R.md : o.radius,
      fill: o.bg || T.surface,
      border: o.border === 'none' ? null : (o.border || T.line),
      name: 'icon-button/' + name
    });
    U.icon(b, x + (size - (o.icon || 18)) / 2, y + (size - (o.icon || 18)) / 2, o.icon || 18, name, o.fg || T.body);
    return size;
  };

  U.avatar = function (b, x, y, size, o) {
    o = o || {};
    var tones = [T.primarySoft, T.orchidSoft, T.roseSoft, T.blushSoft, T.infoSoft];
    var inks = [T.primary, T.orchid, T.rose, T.danger, T.info];
    var i = (o.tone == null ? 0 : o.tone) % tones.length;
    U.ellipse(b, x, y, size, size, { fill: o.bg || tones[i], border: o.ring ? T.white : null, borderWidth: 2, name: 'avatar' });
    U.text(b, x, y, size, size, o.initials || 'AB', {
      size: Math.max(9, Math.round(size * 0.38)), weight: 700, color: o.fg || inks[i], align: 'center'
    });
    return size;
  };

  U.polyline = function (b, x, y, w, h, values, o) {
    o = o || {};
    var max = Math.max.apply(null, values);
    var min = Math.min.apply(null, values);
    var span = (max - min) || 1;
    var pts = values.map(function (v, i) {
      var px = (i / Math.max(1, values.length - 1)) * w;
      var py = h - ((v - min) / span) * (h - 4) - 2;
      return n(px) + ',' + n(py);
    }).join(' ');
    var color = o.color || T.primary;
    var area = o.area
      ? '<polygon points="0,' + n(h) + ' ' + pts + ' ' + n(w) + ',' + n(h) + '" fill="' + color + '" fill-opacity="0.14" stroke="none"/>'
      : '';
    var markup = '<svg xmlns="http://www.w3.org/2000/svg" width="' + n(w) + '" height="' + n(h) +
      '" viewBox="0 0 ' + n(w) + ' ' + n(h) + '" fill="none">' + area +
      '<polyline points="' + pts + '" fill="none" stroke="' + color + '" stroke-width="' + (o.width || 2) +
      '" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    var g = U.svg(b, x, y, w, h, markup, o.name || 'chart/line');
    if (g) return g;
    return U.rect(b, x, y, w, h, { fill: T.lineSoft, radius: T.R.sm, name: 'chart/line-fallback' });
  };

  U.bars = function (b, x, y, w, h, values, o) {
    o = o || {};
    var gap = o.gap == null ? 12 : o.gap;
    var bw = (w - gap * (values.length - 1)) / values.length;
    var max = Math.max.apply(null, values) || 1;
    values.forEach(function (v, i) {
      var bh = Math.max(4, (v / max) * h);
      var bx = x + i * (bw + gap);
      if (o.track) U.rect(b, bx, y, bw, h, { fill: T.lineSoft, radius: T.R.sm, name: 'bar-track' });
      U.rect(b, bx, y + h - bh, bw, bh, {
        radius: o.radius == null ? T.R.sm : o.radius,
        fill: (o.highlight === i ? (o.highlightColor || T.primary) : (o.color || T.primarySoft)),
        name: 'bar'
      });
    });
    return bw;
  };

  U.imageBox = function (b, x, y, w, h, o) {
    o = o || {};
    U.rect(b, x, y, w, h, {
      radius: o.radius == null ? T.R.lg : o.radius,
      fill: o.fill || T.raised,
      border: o.border || T.line,
      name: o.name || 'image placeholder'
    });
    var s = Math.min(40, Math.max(20, Math.round(Math.min(w, h) * 0.22)));
    U.icon(b, x + (w - s) / 2, y + (h - s) / 2 - (o.label ? 10 : 0), s, o.icon || 'image', T.faint);
    if (o.label) U.text(b, x, y + (h + s) / 2 - 2, w, 18, o.label, { size: 12, color: T.faint, align: 'center' });
    return h;
  };

  U.field = function (b, x, y, w, o) {
    o = o || {};
    var state = o.state || 'default';
    var cy = y;
    if (o.label) {
      U.text(b, x, cy, w, 18, o.label, { size: 13, weight: 600, color: T.body });
      cy += 24;
    }
    var h = o.height || 44;
    if (state === 'focus') {
      U.rect(b, x - 3, cy - 3, w + 6, h + 6, { radius: T.R.md + 3, fill: T.primarySoft, name: 'focus ring' });
    }
    var bd = state === 'error' ? T.danger : state === 'focus' ? T.primary : T.line;
    U.rect(b, x, cy, w, h, {
      radius: o.radius == null ? T.R.md : o.radius,
      fill: state === 'disabled' ? T.lineSoft : T.surface,
      border: bd,
      borderWidth: state === 'default' || state === 'disabled' ? 1 : 1.5,
      name: 'input/' + state
    });
    var tx = x + 14;
    if (o.icon) {
      U.icon(b, tx, cy + (h - 18) / 2, 18, o.icon, T.faint);
      tx += 28;
    }
    var trailing = o.trailingIcon ? 40 : 14;
    var val = o.value != null ? o.value : (o.placeholder || '');
    U.text(b, tx, cy, Math.max(20, w - (tx - x) - trailing), h, val, {
      size: 14,
      color: o.value != null ? (state === 'disabled' ? T.faint : T.ink) : T.faint,
      valign: o.multiline ? 'top' : 'center'
    });
    if (o.value != null && state === 'focus') {
      U.rect(b, tx + U.measure(o.value, 14, 400) + 1, cy + (h - 20) / 2, 1.5, 20, { fill: T.primary, name: 'caret' });
    }
    if (o.trailingIcon) U.icon(b, x + w - 34, cy + (h - 18) / 2, 18, o.trailingIcon, T.faint);
    cy += h;
    if (o.helper) {
      U.text(b, x, cy + 6, w, 16, o.helper, { size: 12, color: state === 'error' ? T.danger : T.muted });
      cy += 22;
    }
    return cy - y;
  };

  U.checkbox = function (b, x, y, label, o) {
    o = o || {};
    var s = 20;
    var on = o.state === 'checked' || o.state === 'mixed';
    U.rect(b, x, y, s, s, {
      radius: T.R.sm,
      fill: on ? T.primary : (o.state === 'disabled' ? T.lineSoft : T.surface),
      border: on ? null : T.line,
      borderWidth: 1.5,
      name: 'checkbox/' + (o.state || 'default')
    });
    if (o.state === 'checked') U.icon(b, x + 3, y + 3, 14, 'check', T.white, { weight: 2.6 });
    if (o.state === 'mixed') U.rect(b, x + 5, y + 9, 10, 2, { fill: T.white, radius: 2, name: 'mixed' });
    if (label) U.text(b, x + s + 12, y, o.width || 220, s, label, {
      size: 14, color: o.state === 'disabled' ? T.faint : T.body
    });
    return s;
  };

  U.radio = function (b, x, y, label, o) {
    o = o || {};
    var s = 20;
    var on = o.state === 'checked';
    U.ellipse(b, x, y, s, s, {
      fill: on ? T.white : (o.state === 'disabled' ? T.lineSoft : T.surface),
      border: on ? T.primary : T.line,
      borderWidth: on ? 6 : 1.5,
      name: 'radio/' + (o.state || 'default')
    });
    if (label) U.text(b, x + s + 12, y, o.width || 220, s, label, {
      size: 14, color: o.state === 'disabled' ? T.faint : T.body
    });
    return s;
  };

  U.toggle = function (b, x, y, o) {
    o = o || {};
    var w = 44, h = 24;
    var on = !!o.on;
    U.rect(b, x, y, w, h, { radius: T.R.pill, fill: on ? T.primary : T.line, name: 'toggle/' + (on ? 'on' : 'off') });
    U.ellipse(b, x + (on ? w - 21 : 3), y + 3, 18, 18, { fill: T.white, name: 'knob' });
    if (o.label) U.text(b, x + w + 12, y, o.width || 200, h, o.label, { size: 14, color: T.body });
    return w;
  };

  U.progress = function (b, x, y, w, pct, o) {
    o = o || {};
    var h = o.height || 8;
    U.rect(b, x, y, w, h, { radius: T.R.pill, fill: o.track || T.lineSoft, name: 'progress track' });
    U.rect(b, x, y, Math.max(h, w * pct), h, { radius: T.R.pill, fill: o.color || T.primary, name: 'progress fill' });
    return h;
  };

  U.sectionHeading = function (b, x, y, w, eyebrow, title, sub, align) {
    var cy = y;
    if (eyebrow) {
      U.text(b, x, cy, w, 18, eyebrow.toUpperCase(), {
        size: 12, weight: 700, color: T.primary, tracking: 1.2, align: align || 'left'
      });
      cy += 24;
    }
    U.text(b, x, cy, w, 42, title, { size: 32, weight: 700, color: T.ink, align: align || 'left', tracking: -0.5, leading: 1.2 });
    cy += 48;
    if (sub) {
      U.text(b, x, cy, w, 44, sub, { size: 16, color: T.muted, leading: 1.5, align: align || 'left' });
      cy += 50;
    }
    return cy - y;
  };

  /* ------------------------------------------------------------ components */

  var K = {};

  K.colorStyles = function (b, x, y, w) {
    U.text(b, x + 24, y + 22, w - 48, 24, 'Color styles', { size: 18, weight: 700 });
    U.text(b, x + 24, y + 46, w - 48, 18, 'Pastel brand hues above, indigo biased neutrals below', { size: 13, color: T.muted });
    var rows = [
      [['indigo', T.primary], ['orchid', T.orchid], ['rose', T.rose], ['blush', T.blush], ['success', T.success], ['danger', T.danger]],
      [['ink', T.ink], ['body', T.body], ['muted', T.muted], ['faint', T.faint], ['line', T.line], ['canvas', T.canvas]]
    ];
    rows.forEach(function (row, r) {
      row.forEach(function (c, i) {
        var cx = x + 24 + i * 96;
        var cy = y + 86 + r * 110;
        U.rect(b, cx, cy, 80, 56, { fill: c[1], radius: T.R.md, border: T.line, name: 'swatch/' + c[0] });
        U.text(b, cx, cy + 62, 80, 16, c[0], { size: 11, weight: 600, color: T.body });
        U.text(b, cx, cy + 78, 80, 16, c[1], { size: 10, color: T.faint });
      });
    });
  };

  K.typeStyles = function (b, x, y, w) {
    U.text(b, x + 24, y + 22, w - 48, 24, 'Typography scale', { size: 18, weight: 700 });
    var specs = [
      ['Display', 48, 700, 'Build faster'],
      ['H1', 32, 700, 'Section headline'],
      ['H2', 24, 700, 'Subsection headline'],
      ['H3', 18, 600, 'Card title'],
      ['Body L', 16, 400, 'Comfortable reading size for marketing copy.'],
      ['Body', 14, 400, 'Default UI text used across the product surface.'],
      ['Caption', 12, 500, 'Helper text and metadata'],
      ['Overline', 11, 700, 'EYEBROW LABEL']
    ];
    var cy = y + 60;
    specs.forEach(function (s) {
      U.text(b, x + 24, cy, 110, s[1] * 1.4, s[0] + ' / ' + s[1], { size: 11, color: T.faint, weight: 600 });
      U.text(b, x + 150, cy, w - 174, s[1] * 1.4, s[3], {
        size: s[1], weight: s[2], color: T.ink, tracking: s[1] > 24 ? -0.8 : 0
      });
      cy += s[1] * 1.4 + 12;
    });
  };

  K.spacingStyles = function (b, x, y, w) {
    U.text(b, x + 24, y + 22, w - 48, 24, 'Spacing, radius, elevation', { size: 18, weight: 700 });
    var steps = [4, 8, 12, 16, 24, 32, 48];
    steps.forEach(function (s, i) {
      var cx = x + 24 + i * 76;
      U.rect(b, cx, y + 68 + (48 - s), s, s, { fill: T.primary, radius: 2, name: 'space/' + s });
      U.text(b, cx, y + 124, 60, 16, s + 'px', { size: 11, color: T.muted });
    });
    var radii = [['sm', T.R.sm], ['md', T.R.md], ['lg', T.R.lg], ['xl', T.R.xl], ['pill', T.R.pill]];
    radii.forEach(function (r, i) {
      var cx = x + 24 + i * 76;
      U.rect(b, cx, y + 160, 56, 44, { fill: T.lineSoft, border: T.line, radius: r[1], name: 'radius/' + r[0] });
      U.text(b, cx, y + 208, 60, 16, r[0], { size: 11, color: T.muted });
    });
  };

  K.headerDesktop = function (b, x, y, w, h) {
    U.rect(b, x, y, w, h, { fill: T.surface, name: 'header surface' });
    U.line(b, x, y + h - 1, w);
    U.rect(b, x + 32, y + (h - 32) / 2, 32, 32, { fill: T.primary, radius: T.R.md, name: 'logo mark' });
    U.text(b, x + 46, y + (h - 32) / 2, 32, 32, 'N', { size: 16, weight: 700, color: T.white, align: 'left' });
    U.text(b, x + 74, y, 120, h, 'Northwind', { size: 17, weight: 700, color: T.ink, tracking: -0.3 });
    var links = ['Product', 'Solutions', 'Pricing', 'Docs'];
    var lx = x + 210;
    links.forEach(function (l, i) {
      var lw = U.measure(l, 14, 500) + 8;
      U.text(b, lx, y, lw, h, l, { size: 14, weight: i === 0 ? 600 : 500, color: i === 0 ? T.ink : T.muted });
      if (i === 0) U.rect(b, lx, y + h - 3, lw - 8, 2, { fill: T.primary, radius: 2, name: 'active underline' });
      lx += lw + 28;
    });
    var rx = x + w - 32;
    var btnW = U.button(b, rx - 132, y + (h - 40) / 2, 'Get started', { width: 132, height: 40, variant: 'primary' });
    rx -= btnW + 16;
    U.avatar(b, rx - 36, y + (h - 36) / 2, 36, { initials: 'MT', tone: 0 });
    rx -= 36 + 16;
    U.icon(b, rx - 20, y + (h - 20) / 2, 20, 'bell', T.muted);
    U.ellipse(b, rx - 6, y + (h - 20) / 2 - 1, 7, 7, { fill: T.danger, name: 'badge dot' });
    rx -= 20 + 20;
    U.icon(b, rx - 20, y + (h - 20) / 2, 20, 'search', T.muted);
  };

  K.headerMobile = function (b, x, y, w, h) {
    U.rect(b, x, y, w, h, { fill: T.surface, name: 'header surface' });
    U.line(b, x, y + h - 1, w);
    U.rect(b, x + 20, y + (h - 28) / 2, 28, 28, { fill: T.primary, radius: T.R.sm, name: 'logo mark' });
    U.text(b, x + 20, y + (h - 28) / 2, 28, 28, 'N', { size: 14, weight: 700, color: T.white, align: 'center' });
    U.text(b, x + 56, y, 140, h, 'Northwind', { size: 16, weight: 700 });
    U.icon(b, x + w - 88, y + (h - 22) / 2, 22, 'search', T.body);
    U.icon(b, x + w - 48, y + (h - 24) / 2, 24, 'menu', T.ink, { weight: 2 });
    U.text(b, x + w - 48, y + h - 14, 24, 12, 'menu', { size: 8, color: T.faint, align: 'center' });
  };

  K.mobileDrawer = function (b, x, y, w, h) {
    U.rect(b, x, y, w, h, { fill: T.surface, name: 'drawer surface' });
    U.rect(b, x + 20, y + 18, 28, 28, { fill: T.primary, radius: T.R.sm, name: 'logo mark' });
    U.text(b, x + 20, y + 18, 28, 28, 'N', { size: 14, weight: 700, color: T.white, align: 'center' });
    U.text(b, x + 56, y + 18, 140, 28, 'Northwind', { size: 16, weight: 700 });
    U.iconButton(b, x + w - 56, y + 16, 32, 'x', { border: 'none', bg: T.lineSoft, icon: 16 });
    U.line(b, x, y + 64, w);
    var items = [['Dashboard', 'home'], ['Analytics', 'chart'], ['Orders', 'cart'], ['Customers', 'users'], ['Billing', 'card'], ['Settings', 'settings']];
    items.forEach(function (it, i) {
      var iy = y + 84 + i * 56;
      if (i === 0) U.rect(b, x + 12, iy - 6, w - 24, 48, { fill: T.primarySoft, radius: T.R.md, name: 'active item' });
      U.icon(b, x + 28, iy + 6, 20, it[1], i === 0 ? T.primary : T.muted);
      U.text(b, x + 60, iy, 200, 36, it[0], { size: 15, weight: i === 0 ? 600 : 500, color: i === 0 ? T.primary : T.body });
      U.icon(b, x + w - 44, iy + 8, 18, 'chevronRight', T.faint);
    });
    U.line(b, x + 20, y + h - 132, w - 40);
    U.button(b, x + 20, y + h - 108, 'Get started', { width: w - 40, variant: 'primary' });
    U.button(b, x + 20, y + h - 56, 'Sign in', { width: w - 40, variant: 'secondary' });
  };

  K.sidebar = function (b, x, y, w, h) {
    U.rect(b, x, y, w, h, { fill: T.surface, name: 'sidebar surface' });
    U.vline(b, x + w - 1, y, h);
    U.rect(b, x + 20, y + 22, 32, 32, { fill: T.primary, radius: T.R.md, name: 'logo mark' });
    U.text(b, x + 20, y + 22, 32, 32, 'N', { size: 15, weight: 700, color: T.white, align: 'center' });
    U.text(b, x + 62, y + 22, 140, 32, 'Northwind', { size: 16, weight: 700 });
    U.text(b, x + 20, y + 78, 200, 16, 'MAIN', { size: 10, weight: 700, color: T.faint, tracking: 1.2 });
    var main = [['Dashboard', 'home', 1], ['Analytics', 'chart', 0], ['Orders', 'cart', 0], ['Customers', 'users', 0], ['Products', 'grid', 0]];
    main.forEach(function (it, i) {
      var iy = y + 104 + i * 44;
      if (it[2]) U.rect(b, x + 12, iy, w - 24, 40, { fill: T.primarySoft, radius: T.R.md, name: 'active item' });
      U.icon(b, x + 26, iy + 11, 18, it[1], it[2] ? T.primary : T.muted);
      U.text(b, x + 56, iy, w - 80, 40, it[0], { size: 14, weight: it[2] ? 600 : 500, color: it[2] ? T.primary : T.body });
      if (i === 2) U.pill(b, x + w - 58, iy + 10, '12', { bg: T.dangerSoft, fg: T.danger, size: 11, height: 20, padX: 8 });
    });
    U.text(b, x + 20, y + 344, 200, 16, 'WORKSPACE', { size: 10, weight: 700, color: T.faint, tracking: 1.2 });
    var more = [['Billing', 'card'], ['Team', 'user'], ['Settings', 'settings']];
    more.forEach(function (it, i) {
      var iy = y + 370 + i * 44;
      U.icon(b, x + 26, iy + 11, 18, it[1], T.muted);
      U.text(b, x + 56, iy, w - 80, 40, it[0], { size: 14, weight: 500, color: T.body });
    });
    U.card(b, x + 12, y + h - 92, w - 24, 72, { fill: T.canvas, name: 'user card' });
    U.avatar(b, x + 24, y + h - 78, 40, { initials: 'MT', tone: 0 });
    U.text(b, x + 72, y + h - 80, w - 100, 18, 'Mohan T', { size: 13, weight: 600 });
    U.text(b, x + 72, y + h - 62, w - 100, 16, 'Admin', { size: 11, color: T.muted });
    U.icon(b, x + w - 44, y + h - 66, 18, 'logout', T.faint);
  };

  K.tabsUnderline = function (b, x, y, w, h) {
    U.rect(b, x, y, w, h, { fill: T.surface, name: 'tabs surface' });
    U.line(b, x, y + h - 1, w);
    var tabs = [['Overview', null], ['Analytics', null], ['Reports', '4'], ['Settings', null]];
    var tx = x + 4;
    tabs.forEach(function (t, i) {
      var tw = U.measure(t[0], 14, 600) + 28 + (t[1] ? 30 : 0);
      U.text(b, tx, y, tw, h - 2, t[0], {
        size: 14, weight: i === 0 ? 600 : 500, color: i === 0 ? T.primary : T.muted, align: 'center'
      });
      if (t[1]) U.pill(b, tx + tw - 34, y + (h - 20) / 2, t[1], { bg: T.lineSoft, fg: T.muted, size: 11, height: 20, padX: 7 });
      if (i === 0) U.rect(b, tx + 8, y + h - 3, tw - 16, 3, { fill: T.primary, radius: 2, name: 'active indicator' });
      tx += tw;
    });
  };

  K.tabsSegmented = function (b, x, y, w, h) {
    U.rect(b, x, y, w, h, { fill: T.raised, radius: T.R.md, name: 'segmented track' });
    var segs = ['Day', 'Week', 'Month'];
    var sw = (w - 8) / segs.length;
    segs.forEach(function (s, i) {
      var sx = x + 4 + i * sw;
      if (i === 1) U.rect(b, sx, y + 4, sw, h - 8, { fill: T.surface, radius: T.R.sm, border: T.line, name: 'active segment' });
      U.text(b, sx, y + 4, sw, h - 8, s, {
        size: 13, weight: i === 1 ? 600 : 500, color: i === 1 ? T.ink : T.muted, align: 'center'
      });
    });
  };

  K.breadcrumbs = function (b, x, y, w, h) {
    var parts = ['Home', 'Analytics', 'Reports'];
    var cx = x;
    parts.forEach(function (p, i) {
      var last = i === parts.length - 1;
      var pw = U.measure(p, 13, last ? 600 : 400) + 6;
      U.text(b, cx, y, pw, h, p, { size: 13, weight: last ? 600 : 400, color: last ? T.ink : T.muted });
      cx += pw;
      if (!last) {
        U.icon(b, cx + 4, y + (h - 14) / 2, 14, 'chevronRight', T.faint);
        cx += 24;
      }
    });
  };

  K.pagination = function (b, x, y, w, h) {
    U.iconButton(b, x, y, h, 'chevronLeft', { icon: 16, fg: T.faint });
    var pages = ['1', '2', '3', '...', '12'];
    var cx = x + h + 8;
    pages.forEach(function (p, i) {
      if (p !== '...') {
        U.rect(b, cx, y, h, h, {
          radius: T.R.md, fill: i === 1 ? T.primary : T.surface, border: i === 1 ? null : T.line, name: 'page ' + p
        });
      }
      U.text(b, cx, y, h, h, p, { size: 13, weight: i === 1 ? 600 : 500, color: i === 1 ? T.white : T.body, align: 'center' });
      cx += h + 8;
    });
    U.iconButton(b, cx, y, h, 'chevronRight', { icon: 16, fg: T.body });
  };

  K.footer = function (b, x, y, w, h) {
    U.rect(b, x, y, w, h, { fill: T.canvas, name: 'footer surface' });
    U.line(b, x, y, w);
    U.rect(b, x + 80, y + 56, 32, 32, { fill: T.primary, radius: T.R.md, name: 'logo mark' });
    U.text(b, x + 80, y + 56, 32, 32, 'N', { size: 15, weight: 700, color: T.white, align: 'center' });
    U.text(b, x + 122, y + 56, 160, 32, 'Northwind', { size: 17, weight: 700 });
    U.text(b, x + 80, y + 100, 260, 44, 'The workspace where product teams ship faster together.', { size: 13, color: T.muted, leading: 1.5 });
    ['globe', 'mail', 'users'].forEach(function (ic, i) {
      U.ellipse(b, x + 80 + i * 44, y + 156, 36, 36, { fill: T.surface, border: T.line, name: 'social' });
      U.icon(b, x + 89 + i * 44, y + 165, 18, ic, T.muted);
    });
    var cols = [
      ['Product', ['Overview', 'Features', 'Pricing', 'Changelog']],
      ['Company', ['About', 'Careers', 'Blog', 'Contact']],
      ['Resources', ['Docs', 'API', 'Guides', 'Status']],
      ['Legal', ['Privacy', 'Terms', 'Security', 'DPA']]
    ];
    cols.forEach(function (c, i) {
      var cx = x + 560 + i * 200;
      U.text(b, cx, y + 56, 180, 20, c[0], { size: 13, weight: 700, color: T.ink });
      c[1].forEach(function (l, j) {
        U.text(b, cx, y + 88 + j * 30, 180, 20, l, { size: 13, color: T.muted });
      });
    });
    U.line(b, x + 80, y + h - 60, w - 160);
    U.text(b, x + 80, y + h - 44, 400, 20, '© 2026 Northwind Labs, Inc.', { size: 12, color: T.faint });
    U.text(b, x + w - 400, y + h - 44, 320, 20, 'Privacy  ·  Terms  ·  Cookies', { size: 12, color: T.faint, align: 'right' });
  };

  K.inputStates = function (b, x, y, w) {
    U.text(b, x + 24, y + 22, w - 48, 24, 'Text field states', { size: 18, weight: 700 });
    var col = (w - 72) / 2;
    var specs = [
      { label: 'Default', placeholder: 'you@company.com', helper: 'We never share your email' },
      { label: 'Focused', value: 'mohan@northwind.io', state: 'focus', helper: 'Typing…' },
      { label: 'Filled', value: 'mohan@northwind.io', helper: ' ' },
      { label: 'Error', value: 'mohan@', state: 'error', helper: 'Enter a valid email address' },
      { label: 'Disabled', value: 'locked@company.com', state: 'disabled', helper: 'Managed by your admin' },
      { label: 'With icon + action', placeholder: 'Search customers', icon: 'search', trailingIcon: 'x', helper: 'Leading and trailing slots' }
    ];
    specs.forEach(function (s, i) {
      var cx = x + 24 + (i % 2) * (col + 24);
      var cy = y + 64 + Math.floor(i / 2) * 116;
      U.field(b, cx, cy, col, s);
    });
  };

  K.textarea = function (b, x, y, w, h) {
    U.text(b, x + 20, y + 18, w - 40, 18, 'Description', { size: 13, weight: 600, color: T.body });
    U.rect(b, x + 20, y + 42, w - 40, h - 96, { radius: T.R.md, fill: T.surface, border: T.line, name: 'textarea' });
    U.text(b, x + 34, y + 56, w - 68, 72,
      'Multi line text box for longer form content. Placeholder copy shows the expected tone and length.',
      { size: 14, color: T.faint, valign: 'top', leading: 1.5 });
    U.rect(b, x + w - 40, y + h - 62, 12, 12, { fill: 'none', border: T.line, radius: 2, name: 'resize handle' });
    U.text(b, x + 20, y + h - 42, w - 140, 16, 'Markdown supported', { size: 12, color: T.muted });
    U.text(b, x + w - 120, y + h - 42, 100, 16, '128 / 500', { size: 12, color: T.faint, align: 'right' });
  };

  K.dropdownClosed = function (b, x, y, w, h) {
    U.text(b, x + 20, y + 16, w - 40, 18, 'Country', { size: 13, weight: 600, color: T.body });
    U.rect(b, x + 20, y + 40, w - 40, 44, { radius: T.R.md, fill: T.surface, border: T.line, name: 'select control' });
    U.text(b, x + 34, y + 40, w - 90, 44, 'Select a country', { size: 14, color: T.faint });
    U.icon(b, x + w - 46, y + 53, 18, 'chevronDown', T.muted);
  };

  K.dropdownOpen = function (b, x, y, w, h) {
    U.text(b, x + 20, y + 16, w - 40, 18, 'Country', { size: 13, weight: 600, color: T.body });
    U.rect(b, x + 17, y + 37, w - 34, 50, { radius: T.R.md + 3, fill: T.primarySoft, name: 'focus ring' });
    U.rect(b, x + 20, y + 40, w - 40, 44, { radius: T.R.md, fill: T.surface, border: T.primary, borderWidth: 1.5, name: 'select control' });
    U.text(b, x + 34, y + 40, w - 90, 44, 'India', { size: 14, color: T.ink });
    U.icon(b, x + w - 46, y + 53, 18, 'chevronUp', T.primary);
    var my = y + 94;
    var mh = h - (my - y) - 20;
    U.card(b, x + 20, my, w - 40, mh, { radius: T.R.md, name: 'menu panel' });
    U.rect(b, x + 30, my + 10, w - 60, 34, { radius: T.R.sm, fill: T.lineSoft, name: 'menu search' });
    U.icon(b, x + 40, my + 18, 16, 'search', T.faint);
    U.text(b, x + 62, my + 10, w - 100, 34, 'Filter…', { size: 13, color: T.faint });
    var opts = ['Australia', 'Brazil', 'India', 'Germany', 'United States'];
    opts.forEach(function (o, i) {
      var oy = my + 54 + i * 38;
      if (i === 2) U.rect(b, x + 26, oy, w - 52, 34, { radius: T.R.sm, fill: T.primarySoft, name: 'option selected' });
      if (i === 3) U.rect(b, x + 26, oy, w - 52, 34, { radius: T.R.sm, fill: T.lineSoft, name: 'option hover' });
      U.text(b, x + 38, oy, w - 90, 34, o, { size: 14, weight: i === 2 ? 600 : 400, color: i === 2 ? T.primary : T.body });
      if (i === 2) U.icon(b, x + w - 56, oy + 9, 16, 'check', T.primary);
    });
  };

  K.searchBar = function (b, x, y, w, h) {
    U.rect(b, x + 16, y + (h - 48) / 2, w - 32, 48, { radius: T.R.pill, fill: T.surface, border: T.line, name: 'search control' });
    U.icon(b, x + 36, y + (h - 20) / 2, 20, 'search', T.faint);
    U.text(b, x + 66, y, w - 200, h, 'Search customers, orders, invoices…', { size: 14, color: T.faint });
    U.pill(b, x + w - 108, y + (h - 24) / 2, 'Ctrl K', { bg: T.lineSoft, fg: T.muted, size: 11, height: 24 });
  };

  K.choiceControls = function (b, x, y, w) {
    U.text(b, x + 24, y + 20, w - 48, 20, 'Checkbox', { size: 13, weight: 700, color: T.faint, tracking: 0.6 });
    U.checkbox(b, x + 24, y + 48, 'Email notifications', { state: 'checked' });
    U.checkbox(b, x + 24, y + 84, 'SMS notifications', { state: 'default' });
    U.checkbox(b, x + 24, y + 120, 'Select all (partial)', { state: 'mixed' });
    U.checkbox(b, x + 24, y + 156, 'Locked option', { state: 'disabled' });
    U.text(b, x + 24, y + 196, w - 48, 20, 'Radio', { size: 13, weight: 700, color: T.faint, tracking: 0.6 });
    U.radio(b, x + 24, y + 224, 'Monthly billing', { state: 'checked' });
    U.radio(b, x + 24, y + 260, 'Annual billing (save 20%)', { state: 'default' });
    U.radio(b, x + 24, y + 296, 'Custom invoice', { state: 'disabled' });
  };

  K.toggleSlider = function (b, x, y, w) {
    U.text(b, x + 24, y + 20, w - 48, 20, 'Toggle', { size: 13, weight: 700, color: T.faint, tracking: 0.6 });
    U.toggle(b, x + 24, y + 48, { on: true, label: 'Two factor auth' });
    U.toggle(b, x + 24, y + 88, { on: false, label: 'Beta features' });
    U.text(b, x + 24, y + 132, w - 48, 20, 'Slider', { size: 13, weight: 700, color: T.faint, tracking: 0.6 });
    var sw = w - 48;
    U.rect(b, x + 24, y + 168, sw, 6, { radius: T.R.pill, fill: T.lineSoft, name: 'slider track' });
    U.rect(b, x + 24, y + 168, sw * 0.62, 6, { radius: T.R.pill, fill: T.primary, name: 'slider fill' });
    U.ellipse(b, x + 24 + sw * 0.62 - 11, y + 160, 22, 22, { fill: T.white, border: T.primary, borderWidth: 2, name: 'slider knob' });
    U.text(b, x + 24, y + 186, sw, 18, '$0', { size: 12, color: T.muted });
    U.text(b, x + 24, y + 186, sw, 18, '$620 / mo', { size: 12, weight: 600, color: T.ink, align: 'center' });
    U.text(b, x + 24, y + 186, sw, 18, '$1,000', { size: 12, color: T.muted, align: 'right' });
  };

  K.datePicker = function (b, x, y, w, h) {
    U.card(b, x + 12, y + 12, w - 24, h - 24, { name: 'date picker' });
    U.icon(b, x + 32, y + 34, 18, 'chevronLeft', T.muted);
    U.text(b, x + 12, y + 28, w - 24, 28, 'March 2026', { size: 14, weight: 700, align: 'center' });
    U.icon(b, x + w - 50, y + 34, 18, 'chevronRight', T.muted);
    var days = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
    var cell = (w - 56) / 7;
    days.forEach(function (d, i) {
      U.text(b, x + 28 + i * cell, y + 68, cell, 20, d, { size: 11, weight: 700, color: T.faint, align: 'center' });
    });
    var start = 3;
    for (var i = 0; i < 35; i++) {
      var day = i - start + 1;
      if (day < 1 || day > 31) continue;
      var cx = x + 28 + (i % 7) * cell;
      var cy = y + 94 + Math.floor(i / 7) * (cell - 2);
      var selected = day === 14;
      var inRange = day > 14 && day < 20;
      var end = day === 20;
      if (inRange) U.rect(b, cx, cy, cell, cell - 6, { fill: T.primarySoft, name: 'range' });
      if (selected || end) U.ellipse(b, cx + 2, cy, cell - 4, cell - 6, { fill: T.primary, name: 'day selected' });
      U.text(b, cx, cy, cell, cell - 6, String(day), {
        size: 12, weight: selected || end ? 700 : 400,
        color: selected || end ? T.white : (inRange ? T.primary : T.body), align: 'center'
      });
    }
    U.line(b, x + 28, y + h - 60, w - 56);
    U.text(b, x + 28, y + h - 48, 140, 32, 'Mar 14 – Mar 20', { size: 12, color: T.muted });
    U.button(b, x + w - 116, y + h - 52, 'Apply', { size: 'sm', width: 88 });
  };

  K.uploadZone = function (b, x, y, w, h) {
    U.rect(b, x + 20, y + 20, w - 40, h - 40, {
      radius: T.R.lg, fill: T.canvas, border: T.line, borderWidth: 2, borderStyle: 'dashed', name: 'dropzone'
    });
    U.ellipse(b, x + w / 2 - 26, y + 48, 52, 52, { fill: T.primarySoft, name: 'icon circle' });
    U.icon(b, x + w / 2 - 13, y + 61, 26, 'upload', T.primary);
    U.text(b, x + 40, y + 112, w - 80, 22, 'Drag and drop files here', { size: 15, weight: 600, align: 'center' });
    U.text(b, x + 40, y + 136, w - 80, 20, 'PNG, JPG or PDF up to 10 MB', { size: 12, color: T.muted, align: 'center' });
    var bw = U.measure('Browse files', 13, 600) + 28;
    U.button(b, x + (w - bw) / 2 - 14, y + 164, 'Browse files', { size: 'sm', variant: 'secondary' });
  };

  K.loginForm = function (b, x, y, w, h) {
    U.card(b, x + 20, y + 20, w - 40, h - 40, { name: 'auth card' });
    var cx = x + 52;
    var cw = w - 104;
    U.rect(b, cx, y + 52, 40, 40, { fill: T.primary, radius: T.R.md, name: 'logo mark' });
    U.text(b, cx, y + 52, 40, 40, 'N', { size: 18, weight: 700, color: T.white, align: 'center' });
    U.text(b, cx, y + 106, cw, 34, 'Welcome back', { size: 24, weight: 700, tracking: -0.4, leading: 1.2 });
    U.text(b, cx, y + 140, cw, 20, 'Sign in to your Northwind workspace', { size: 13, color: T.muted });
    U.field(b, cx, y + 178, cw, { label: 'Email', placeholder: 'you@company.com', icon: 'mail' });
    U.field(b, cx, y + 262, cw, { label: 'Password', value: '••••••••••', icon: 'lock', trailingIcon: 'eye' });
    U.checkbox(b, cx, y + 348, 'Remember me', {});
    U.text(b, cx, y + 348, cw, 20, 'Forgot password?', { size: 13, weight: 600, color: T.primary, align: 'right' });
    U.button(b, cx, y + 386, 'Sign in', { width: cw });
    U.line(b, cx, y + 452, cw);
    U.rect(b, cx + cw / 2 - 22, y + 442, 44, 20, { fill: T.surface, name: 'divider label bg' });
    U.text(b, cx, y + 442, cw, 20, 'or', { size: 12, color: T.faint, align: 'center' });
    U.button(b, cx, y + 476, 'Continue with Google', { width: cw, variant: 'secondary', icon: 'globe' });
    U.text(b, cx, y + h - 60, cw, 20, 'No account?  Create one', { size: 13, color: T.muted, align: 'center' });
  };

  K.buttons = function (b, x, y, w) {
    U.text(b, x + 24, y + 20, w - 48, 20, 'Variants', { size: 13, weight: 700, color: T.faint, tracking: 0.6 });
    var cx = x + 24;
    [['Primary', 'primary'], ['Secondary', 'secondary'], ['Soft', 'soft'], ['Ghost', 'ghost'], ['Danger', 'danger']].forEach(function (v) {
      cx += U.button(b, cx, y + 48, v[0], { variant: v[1] }) + 12;
    });
    U.text(b, x + 24, y + 108, w - 48, 20, 'With icon, icon only, disabled', { size: 13, weight: 700, color: T.faint, tracking: 0.6 });
    cx = x + 24;
    cx += U.button(b, cx, y + 136, 'New report', { icon: 'plus' }) + 12;
    cx += U.button(b, cx, y + 136, 'Continue', { variant: 'secondary', icon: 'arrowRight', iconSide: 'right' }) + 12;
    cx += U.iconButton(b, cx, y + 136, 44, 'settings', {}) + 12;
    cx += U.iconButton(b, cx, y + 136, 44, 'more', {}) + 12;
    U.button(b, cx, y + 136, 'Disabled', { disabled: true });
    U.text(b, x + 24, y + 196, w - 48, 20, 'Sizes', { size: 13, weight: 700, color: T.faint, tracking: 0.6 });
    cx = x + 24;
    cx += U.button(b, cx, y + 228, 'Small', { size: 'sm' }) + 12;
    cx += U.button(b, cx, y + 223, 'Medium', { size: 'md' }) + 12;
    U.button(b, cx, y + 219, 'Large', { size: 'lg' });
  };

  K.badges = function (b, x, y, w) {
    U.text(b, x + 24, y + 20, w - 48, 20, 'Status pills', { size: 13, weight: 700, color: T.faint, tracking: 0.6 });
    var cx = x + 24;
    [['Active', T.successSoft, T.success], ['Pending', T.warnSoft, T.warn], ['Failed', T.dangerSoft, T.danger],
     ['Draft', T.lineSoft, T.muted], ['New', T.primarySoft, T.primary]].forEach(function (p) {
      cx += U.pill(b, cx, y + 48, p[0], { bg: p[1], fg: p[2], height: 26 }) + 10;
    });
    U.text(b, x + 24, y + 90, w - 48, 20, 'Counters and tags', { size: 13, weight: 700, color: T.faint, tracking: 0.6 });
    cx = x + 24;
    cx += U.pill(b, cx, y + 118, '3', { bg: T.danger, fg: T.white, width: 26, height: 26, radius: T.R.pill }) + 10;
    cx += U.pill(b, cx, y + 118, '99+', { bg: T.primary, fg: T.white, height: 26 }) + 10;
    cx += U.pill(b, cx, y + 118, 'Design', { bg: T.surface, fg: T.body, border: T.line, height: 26, radius: T.R.sm }) + 10;
    cx += U.pill(b, cx, y + 118, 'Engineering', { bg: T.surface, fg: T.body, border: T.line, height: 26, radius: T.R.sm }) + 10;
    var tw = U.pill(b, cx, y + 118, 'Removable', { bg: T.lineSoft, fg: T.body, height: 26, radius: T.R.sm, padX: 12, width: 108 });
    U.icon(b, cx + tw - 22, y + 124, 14, 'x', T.muted);
    U.text(b, x + 24, y + 160, w - 48, 20, 'Trend deltas', { size: 13, weight: 700, color: T.faint, tracking: 0.6 });
    cx = x + 24;
    cx += U.pill(b, cx, y + 188, '+12.4%', { bg: T.successSoft, fg: T.success, height: 26, icon: 'trendUp', padX: 8 }) + 10;
    U.pill(b, cx, y + 188, '-3.1%', { bg: T.dangerSoft, fg: T.danger, height: 26, icon: 'trendDown', padX: 8 });
  };

  K.avatars = function (b, x, y, w) {
    U.text(b, x + 24, y + 20, w - 48, 20, 'Sizes', { size: 13, weight: 700, color: T.faint, tracking: 0.6 });
    var cx = x + 24;
    [24, 32, 40, 48].forEach(function (s, i) {
      U.avatar(b, cx, y + 48 + (48 - s) / 2, s, { initials: 'MT', tone: i });
      cx += s + 14;
    });
    U.text(b, cx + 10, y + 48, 120, 48, 'Initials', { size: 12, color: T.muted });
    U.text(b, x + 24, y + 116, w - 48, 20, 'Stacked group and presence', { size: 13, weight: 700, color: T.faint, tracking: 0.6 });
    cx = x + 24;
    ['AB', 'CD', 'EF'].forEach(function (t, i) {
      U.avatar(b, cx + i * 26, y + 146, 36, { initials: t, tone: i + 1, ring: true });
    });
    U.ellipse(b, cx + 78, y + 146, 36, 36, { fill: T.lineSoft, border: T.white, borderWidth: 2, name: 'overflow' });
    U.text(b, cx + 78, y + 146, 36, 36, '+8', { size: 12, weight: 700, color: T.muted, align: 'center' });
    U.avatar(b, cx + 150, y + 146, 36, { initials: 'MT', tone: 0 });
    U.ellipse(b, cx + 176, y + 172, 12, 12, { fill: T.success, border: T.white, borderWidth: 2, name: 'presence' });
  };

  K.progressStepper = function (b, x, y, w) {
    U.text(b, x + 24, y + 20, w - 48, 20, 'Progress', { size: 13, weight: 700, color: T.faint, tracking: 0.6 });
    U.progress(b, x + 24, y + 52, w - 48, 0.68);
    U.text(b, x + 24, y + 68, w - 48, 18, 'Storage 68% used', { size: 12, color: T.muted });
    U.text(b, x + 24, y + 68, w - 48, 18, '6.8 / 10 GB', { size: 12, color: T.faint, align: 'right' });
    U.text(b, x + 24, y + 106, w - 48, 20, 'Stepper', { size: 13, weight: 700, color: T.faint, tracking: 0.6 });
    var steps = ['Account', 'Workspace', 'Invite team'];
    var gap = (w - 96) / (steps.length - 1);
    steps.forEach(function (s, i) {
      var sx = x + 48 + i * gap;
      if (i < steps.length - 1) {
        U.rect(b, sx + 16, y + 149, gap - 32, 3, { fill: i === 0 ? T.primary : T.line, radius: 2, name: 'connector' });
      }
      var done = i === 0, current = i === 1;
      U.ellipse(b, sx - 16, y + 134, 32, 32, {
        fill: done ? T.primary : current ? T.white : T.lineSoft,
        border: current ? T.primary : null, borderWidth: 2, name: 'step ' + (i + 1)
      });
      if (done) U.icon(b, sx - 8, y + 142, 16, 'check', T.white, { weight: 2.6 });
      else U.text(b, sx - 16, y + 134, 32, 32, String(i + 1), {
        size: 13, weight: 700, color: current ? T.primary : T.faint, align: 'center'
      });
      U.text(b, sx - 48, y + 174, 96, 18, s, {
        size: 12, weight: current ? 600 : 500, color: current ? T.ink : T.muted, align: 'center'
      });
    });
  };

  K.tooltipPopover = function (b, x, y, w) {
    U.text(b, x + 24, y + 20, w - 48, 20, 'Tooltip', { size: 13, weight: 700, color: T.faint, tracking: 0.6 });
    U.rect(b, x + 24, y + 48, 168, 34, { radius: T.R.sm, fill: T.ink, name: 'tooltip' });
    U.text(b, x + 24, y + 48, 168, 34, 'Copy invite link', { size: 12, weight: 500, color: T.white, align: 'center' });
    U.rect(b, x + 100, y + 78, 12, 12, { fill: T.ink, name: 'tooltip arrow' });
    U.iconButton(b, x + 90, y + 96, 36, 'plus', {});
    U.text(b, x + 240, y + 20, w - 264, 20, 'Popover', { size: 13, weight: 700, color: T.faint, tracking: 0.6 });
    U.card(b, x + 240, y + 48, 224, 148, { name: 'popover' });
    U.text(b, x + 256, y + 62, 192, 20, 'Share this report', { size: 14, weight: 700 });
    U.text(b, x + 256, y + 84, 192, 36, 'Anyone with the link can view this dashboard.', { size: 12, color: T.muted, leading: 1.5, valign: 'top' });
    U.rect(b, x + 256, y + 124, 192, 34, { radius: T.R.sm, fill: T.lineSoft, name: 'link box' });
    U.text(b, x + 266, y + 124, 140, 34, 'nwind.io/r/8fj2', { size: 12, color: T.body });
    U.text(b, x + 396, y + 124, 44, 34, 'Copy', { size: 12, weight: 600, color: T.primary, align: 'center' });
    U.button(b, x + 256, y + 166, 'Done', { size: 'sm', width: 192 });
  };

  K.kpiBasic = function (b, x, y, w, h) {
    U.card(b, x, y, w, h, { name: 'kpi card' });
    U.text(b, x + 20, y + 20, w - 40, 18, 'Total revenue', { size: 13, weight: 500, color: T.muted });
    U.text(b, x + 20, y + 44, w - 40, 40, '$48,290', { size: 30, weight: 700, color: T.ink, tracking: -0.8 });
    U.pill(b, x + 20, y + 92, '+12.4%', { bg: T.successSoft, fg: T.success, height: 24, icon: 'trendUp', padX: 8 });
    U.text(b, x + 100, y + 92, w - 120, 24, 'vs last month', { size: 12, color: T.faint });
  };

  K.kpiSparkline = function (b, x, y, w, h) {
    U.card(b, x, y, w, h, { name: 'kpi card sparkline' });
    U.text(b, x + 20, y + 20, w - 40, 18, 'Active users', { size: 13, weight: 500, color: T.muted });
    U.text(b, x + 20, y + 42, w - 40, 38, '12,847', { size: 28, weight: 700, tracking: -0.8 });
    U.pill(b, x + 20, y + 84, '+8.2%', { bg: T.successSoft, fg: T.success, height: 24, icon: 'trendUp', padX: 8 });
    U.polyline(b, x + 20, y + h - 56, w - 40, 40, [4, 6, 5, 9, 7, 12, 10, 15, 14, 18], { color: T.primary, area: true, name: 'sparkline' });
  };

  K.kpiIcon = function (b, x, y, w, h) {
    U.card(b, x, y, w, h, { name: 'kpi card icon' });
    U.rect(b, x + 20, y + 20, 44, 44, { radius: T.R.md, fill: T.primarySoft, name: 'icon tile' });
    U.icon(b, x + 33, y + 33, 18, 'cart', T.primary);
    U.text(b, x + 78, y + 20, w - 98, 18, 'Orders today', { size: 13, weight: 500, color: T.muted });
    U.text(b, x + 78, y + 37, w - 98, 32, '1,284', { size: 24, weight: 700, tracking: -0.6, leading: 1.2 });
    U.line(b, x + 20, y + h - 44, w - 40);
    U.pill(b, x + 20, y + h - 34, '-3.1%', { bg: T.dangerSoft, fg: T.danger, height: 24, icon: 'trendDown', padX: 8 });
    U.text(b, x + 96, y + h - 34, w - 116, 24, 'vs yesterday', { size: 12, color: T.faint });
  };

  K.kpiRow = function (b, x, y, w, h) {
    var gap = 20;
    var cw = (w - gap * 3) / 4;
    var data = [
      ['Total revenue', '$48,290', '+12.4%', true, 'card', [3, 5, 4, 8, 7, 11, 13]],
      ['Active users', '12,847', '+8.2%', true, 'users', [5, 4, 7, 6, 9, 8, 12]],
      ['Conversion', '3.84%', '-0.6%', false, 'zap', [9, 8, 8, 6, 7, 5, 6]],
      ['Avg order value', '$137.20', '+4.1%', true, 'chart', [4, 6, 6, 9, 8, 10, 12]]
    ];
    var tiles = [[T.primarySoft, T.primary], [T.orchidSoft, T.orchid], [T.roseSoft, T.rose], [T.blushSoft, T.danger]];
    data.forEach(function (d, i) {
      var cx = x + i * (cw + gap);
      var tile = tiles[i % tiles.length];
      U.card(b, cx, y, cw, h, { name: 'kpi ' + d[0] });
      U.rect(b, cx + 18, y + 18, 36, 36, { radius: T.R.sm, fill: tile[0], name: 'icon tile' });
      U.icon(b, cx + 27, y + 27, 18, d[4], tile[1]);
      U.text(b, cx + 64, y + 18, cw - 84, 36, d[0], { size: 13, weight: 500, color: T.muted });
      U.text(b, cx + 18, y + 62, cw - 36, 36, d[1], { size: 26, weight: 700, tracking: -0.8 });
      U.pill(b, cx + 18, y + 102, d[2], {
        bg: d[3] ? T.successSoft : T.dangerSoft, fg: d[3] ? T.success : T.danger,
        height: 24, icon: d[3] ? 'trendUp' : 'trendDown', padX: 8
      });
      U.polyline(b, cx + cw - 96, y + 104, 78, 24, d[5], { color: d[3] ? T.success : T.danger, width: 1.8, name: 'sparkline' });
    });
  };

  K.table = function (b, x, y, w, h) {
    U.card(b, x, y, w, h, { name: 'table card' });
    U.text(b, x + 20, y + 20, 240, 24, 'Customers', { size: 16, weight: 700 });
    U.pill(b, x + 118, y + 24, '248', { bg: T.lineSoft, fg: T.muted, height: 20, size: 11 });
    U.rect(b, x + w - 372, y + 18, 200, 36, { radius: T.R.md, fill: T.surface, border: T.line, name: 'table search' });
    U.icon(b, x + w - 360, y + 27, 16, 'search', T.faint);
    U.text(b, x + w - 336, y + 18, 150, 36, 'Search', { size: 13, color: T.faint });
    var addW = 78;
    var filterW = 104;
    U.button(b, x + w - 20 - addW, y + 18, 'Add', { size: 'sm', height: 36, icon: 'plus', width: addW });
    U.button(b, x + w - 30 - addW - filterW, y + 18, 'Filter', {
      size: 'sm', height: 36, variant: 'secondary', icon: 'filter', width: filterW
    });
    var hy = y + 70;
    U.rect(b, x + 1, hy, w - 2, 40, { fill: T.canvas, name: 'table header' });
    U.line(b, x, hy + 40, w);
    var cols = [
      { label: '', x: 20, w: 28 },
      { label: 'Customer', x: 56, w: 220 },
      { label: 'Plan', x: 300, w: 110 },
      { label: 'Status', x: 420, w: 110 },
      { label: 'MRR', x: 550, w: 100 },
      { label: 'Created', x: 670, w: 120 },
      { label: '', x: w - 56, w: 36 }
    ];
    U.checkbox(b, x + 20, hy + 10, '', { state: 'mixed' });
    cols.forEach(function (c) {
      if (c.label) U.text(b, x + c.x, hy, c.w, 40, c.label, { size: 12, weight: 700, color: T.muted, tracking: 0.4 });
    });
    U.icon(b, x + 128, hy + 12, 14, 'chevronDown', T.faint);
    var rows = [
      ['AB', 'Acme Corp', 'ada@acme.io', 'Scale', 'Active', '$1,240', 'Mar 02, 2026'],
      ['GL', 'Globex', 'lee@globex.com', 'Growth', 'Active', '$680', 'Feb 24, 2026'],
      ['IN', 'Initech', 'sam@initech.dev', 'Starter', 'Pending', '$120', 'Feb 11, 2026'],
      ['UM', 'Umbrella', 'ops@umbrella.co', 'Scale', 'Failed', '$1,980', 'Jan 30, 2026'],
      ['VH', 'Vehement', 'mo@vehement.io', 'Growth', 'Draft', '$0', 'Jan 18, 2026']
    ];
    var tone = { Active: [T.successSoft, T.success], Pending: [T.warnSoft, T.warn], Failed: [T.dangerSoft, T.danger], Draft: [T.lineSoft, T.muted] };
    rows.forEach(function (r, i) {
      var ry = hy + 41 + i * 56;
      if (i === 1) U.rect(b, x + 1, ry, w - 2, 56, { fill: T.canvas, name: 'row hover' });
      U.checkbox(b, x + 20, ry + 18, '', { state: i === 1 ? 'checked' : 'default' });
      U.avatar(b, x + 56, ry + 12, 32, { initials: r[0], tone: i });
      U.text(b, x + 96, ry + 12, 180, 18, r[1], { size: 13, weight: 600 });
      U.text(b, x + 96, ry + 30, 180, 16, r[2], { size: 12, color: T.muted });
      U.text(b, x + 300, ry, 110, 56, r[3], { size: 13, color: T.body });
      var t = tone[r[4]];
      U.pill(b, x + 420, ry + 16, r[4], { bg: t[0], fg: t[1], height: 24 });
      U.text(b, x + 550, ry, 100, 56, r[5], { size: 13, weight: 600 });
      U.text(b, x + 670, ry, 120, 56, r[6], { size: 13, color: T.muted });
      U.icon(b, x + w - 48, ry + 20, 18, 'more', T.faint);
      U.line(b, x + 1, ry + 56, w - 2);
    });
    U.text(b, x + 20, y + h - 48, 300, 32, 'Showing 1–5 of 248', { size: 12, color: T.muted });
    K.pagination(b, x + w - 316, y + h - 48, 300, 32);
  };

  K.chartBar = function (b, x, y, w, h) {
    U.card(b, x, y, w, h, { name: 'bar chart card' });
    U.text(b, x + 20, y + 20, 260, 22, 'Revenue by week', { size: 16, weight: 700 });
    U.text(b, x + 20, y + 42, 260, 18, 'Last 7 weeks', { size: 12, color: T.muted });
    K.tabsSegmented(b, x + w - 200, y + 18, 180, 34);
    var plotX = x + 52, plotY = y + 86, plotW = w - 76, plotH = h - 150;
    [0, 0.25, 0.5, 0.75, 1].forEach(function (g, i) {
      var gy = plotY + plotH * g;
      U.line(b, plotX, gy, plotW, i === 4 ? T.line : T.lineSoft);
      U.text(b, x + 12, gy - 8, 34, 16, ['40k', '30k', '20k', '10k', '0'][i], { size: 10, color: T.faint, align: 'right' });
    });
    var vals = [22, 28, 24, 33, 30, 38, 36];
    var bw = U.bars(b, plotX, plotY, plotW, plotH, vals, { highlight: 5, color: T.blush, highlightColor: T.primary, gap: 18 });
    ['W1', 'W2', 'W3', 'W4', 'W5', 'W6', 'W7'].forEach(function (l, i) {
      U.text(b, plotX + i * (bw + 18), plotY + plotH + 8, bw, 16, l, { size: 11, color: T.muted, align: 'center' });
    });
    U.ellipse(b, x + 20, y + h - 30, 8, 8, { fill: T.primary, name: 'legend dot' });
    U.text(b, x + 34, y + h - 34, 120, 16, 'This period', { size: 12, color: T.muted });
    U.ellipse(b, x + 130, y + h - 30, 8, 8, { fill: T.blush, name: 'legend dot' });
    U.text(b, x + 144, y + h - 34, 120, 16, 'Previous', { size: 12, color: T.muted });
  };

  K.chartLine = function (b, x, y, w, h) {
    U.card(b, x, y, w, h, { name: 'line chart card' });
    U.text(b, x + 20, y + 20, 260, 22, 'Signups', { size: 16, weight: 700 });
    U.text(b, x + 20, y + 42, 260, 18, 'Daily, last 30 days', { size: 12, color: T.muted });
    U.pill(b, x + w - 108, y + 24, '+18.6%', { bg: T.successSoft, fg: T.success, height: 26, icon: 'trendUp', padX: 8 });
    var plotX = x + 52, plotY = y + 86, plotW = w - 76, plotH = h - 150;
    [0, 0.25, 0.5, 0.75, 1].forEach(function (g, i) {
      var gy = plotY + plotH * g;
      U.line(b, plotX, gy, plotW, i === 4 ? T.line : T.lineSoft);
      U.text(b, x + 12, gy - 8, 34, 16, ['800', '600', '400', '200', '0'][i], { size: 10, color: T.faint, align: 'right' });
    });
    U.polyline(b, plotX, plotY, plotW, plotH, [3, 5, 4, 7, 6, 9, 8, 12, 10, 14, 13, 17], { color: T.primary, area: true, width: 2.5 });
    U.polyline(b, plotX, plotY, plotW, plotH, [2, 3, 3, 4, 5, 5, 6, 6, 7, 8, 8, 9], { color: T.rose, width: 1.6, name: 'chart/line prev' });
    ['Mar 1', 'Mar 8', 'Mar 15', 'Mar 22', 'Mar 29'].forEach(function (l, i) {
      var lx = Math.min(Math.max(plotX + i * (plotW / 4) - 26, x + 8), x + w - 60);
      U.text(b, lx, plotY + plotH + 8, 52, 16, l, { size: 11, color: T.muted, align: 'center' });
    });
    U.ellipse(b, x + 20, y + h - 30, 8, 8, { fill: T.primary, name: 'legend dot' });
    U.text(b, x + 34, y + h - 34, 120, 16, 'Signups', { size: 12, color: T.muted });
    U.ellipse(b, x + 118, y + h - 30, 8, 8, { fill: T.rose, name: 'legend dot' });
    U.text(b, x + 132, y + h - 34, 120, 16, 'Last period', { size: 12, color: T.muted });
  };

  K.activityFeed = function (b, x, y, w, h) {
    U.card(b, x, y, w, h, { name: 'activity card' });
    U.text(b, x + 20, y + 20, w - 80, 24, 'Recent activity', { size: 16, weight: 700 });
    U.text(b, x + w - 80, y + 20, 60, 24, 'View all', { size: 12, weight: 600, color: T.primary, align: 'right' });
    var items = [
      ['AB', 'Ada Byron', 'approved invoice #2481', '2m'],
      ['GL', 'Grace L.', 'added 3 customers to Scale', '18m'],
      ['IN', 'Ivan N.', 'commented on Q1 forecast', '1h'],
      ['UM', 'Uma R.', 'exported the revenue report', '3h']
    ];
    items.forEach(function (it, i) {
      var iy = y + 60 + i * 62;
      U.avatar(b, x + 20, iy + 6, 34, { initials: it[0], tone: i });
      U.text(b, x + 64, iy + 4, w - 120, 18, it[1], { size: 13, weight: 600 });
      U.text(b, x + 64, iy + 22, w - 120, 18, it[2], { size: 12, color: T.muted });
      U.text(b, x + w - 52, iy + 4, 32, 18, it[3], { size: 11, color: T.faint, align: 'right' });
      if (i < items.length - 1) U.line(b, x + 20, iy + 50, w - 40, T.lineSoft);
    });
  };

  K.emptyState = function (b, x, y, w, h) {
    U.card(b, x, y, w, h, { fill: T.canvas, name: 'empty state' });
    U.ellipse(b, x + w / 2 - 34, y + 48, 68, 68, { fill: T.primarySoft, name: 'icon circle' });
    U.icon(b, x + w / 2 - 16, y + 66, 32, 'inbox', T.primary);
    U.text(b, x + 40, y + 132, w - 80, 26, 'No reports yet', { size: 19, weight: 700, align: 'center' });
    U.text(b, x + 80, y + 160, w - 160, 44,
      'Create your first report to track revenue, churn and product usage in one place.',
      { size: 13, color: T.muted, align: 'center', leading: 1.55, valign: 'top' });
    var bw = 152;
    U.button(b, x + w / 2 - bw - 6, y + 216, 'New report', { width: bw, icon: 'plus' });
    U.button(b, x + w / 2 + 6, y + 216, 'Read the docs', { width: bw, variant: 'secondary' });
  };

  K.heroSplit = function (b, x, y, w, h) {
    U.rect(b, x, y, w, h, { fill: T.canvas, name: 'hero surface' });
    var lx = x + 80;
    var lw = Math.min(560, w * 0.42);
    U.pill(b, lx, y + 96, 'New · Realtime analytics', {
      bg: T.blushSoft, fg: T.rose, height: 30, size: 12, padX: 14
    });
    U.text(b, lx, y + 138, lw, 172, 'Ship the product your customers keep coming back to.',
      { size: 44, weight: 700, color: T.ink, tracking: -1.2, leading: 1.16, valign: 'top' });
    U.text(b, lx, y + 316, lw - 40, 64,
      'One workspace for analytics, billing and customer messaging, wired together so your team stops guessing.',
      { size: 17, color: T.muted, leading: 1.6, valign: 'top' });
    var ctaW = U.button(b, lx, y + 392, 'Start free trial', { size: 'lg', icon: 'arrowRight', iconSide: 'right' });
    U.button(b, lx + ctaW + 16, y + 392, 'Book a demo', { size: 'lg', variant: 'secondary', icon: 'play' });
    ['AB', 'CD', 'EF', 'GH'].forEach(function (t, i) {
      U.avatar(b, lx + i * 26, y + 470, 34, { initials: t, tone: i, ring: true });
    });
    U.text(b, lx + 132, y + 470, 320, 34, 'Trusted by 4,000+ product teams', { size: 13, color: T.muted });
    var rx = x + w * 0.52;
    var rw = w - (rx - x) - 80;
    U.imageBox(b, rx, y + 96, rw, h - 192, { radius: T.R.xl, label: 'Product screenshot 16:10' });
    U.card(b, rx - 48, y + h - 240, 240, 116, { name: 'floating kpi' });
    U.text(b, rx - 28, y + h - 220, 200, 18, 'Monthly revenue', { size: 12, color: T.muted });
    U.text(b, rx - 28, y + h - 198, 200, 36, '$48,290', { size: 26, weight: 700, tracking: -0.8, leading: 1.2 });
    U.pill(b, rx - 28, y + h - 156, '+12.4%', { bg: T.successSoft, fg: T.success, height: 24, icon: 'trendUp', padX: 8 });
    U.polyline(b, rx + 92, y + h - 158, 76, 26, [3, 5, 4, 8, 7, 11, 13], { color: T.success, width: 2 });
  };

  K.heroCentered = function (b, x, y, w, h) {
    U.rect(b, x, y, w, h, { fill: T.surface, name: 'hero surface' });
    var cw = Math.min(760, w - 160);
    var cx = x + (w - cw) / 2;
    var pw = U.measure('Backed by Sequoia', 12, 600) + 28;
    U.pill(b, x + (w - pw) / 2, y + 72, 'Backed by Sequoia', { bg: T.lineSoft, fg: T.body, height: 30, size: 12, padX: 14 });
    U.text(b, cx, y + 120, cw, 132, 'Analytics that answer the question before you ask it.',
      { size: 46, weight: 700, tracking: -1.2, leading: 1.18, align: 'center', valign: 'top' });
    U.text(b, cx + 60, y + 262, cw - 120, 56,
      'Connect your data once and get dashboards, alerts and forecasts your whole company can read.',
      { size: 17, color: T.muted, leading: 1.6, align: 'center', valign: 'top' });
    U.button(b, x + w / 2 - 208, y + 338, 'Get started free', { size: 'lg', width: 200 });
    U.button(b, x + w / 2 + 8, y + 338, 'Talk to sales', { size: 'lg', width: 200, variant: 'secondary' });
    U.text(b, cx, y + 408, cw, 18, 'TRUSTED BY TEAMS AT', { size: 11, weight: 700, color: T.faint, tracking: 1.4, align: 'center' });
    for (var i = 0; i < 5; i++) {
      U.rect(b, x + w / 2 - 350 + i * 145, y + 438, 110, 26, { fill: T.lineSoft, radius: T.R.sm, name: 'logo placeholder' });
    }
  };

  K.featureGrid = function (b, x, y, w, h) {
    U.rect(b, x, y, w, h, { fill: T.surface, name: 'section surface' });
    U.sectionHeading(b, x + 80, y + 40, w - 160, 'Why teams switch', 'Everything in one workspace', null, 'center');
    var items = [
      ['zap', 'Realtime pipelines', 'Events land in your dashboards within two seconds, no batch jobs to babysit.'],
      ['shield', 'Governed by default', 'Row level permissions, audit trails and SSO on every plan we ship.'],
      ['globe', 'Works with your stack', 'Sixty native connectors plus a typed SDK for anything custom.']
    ];
    var gap = 24;
    var cw = (w - 160 - gap * 2) / 3;
    var tiles = [[T.primarySoft, T.primary], [T.orchidSoft, T.orchid], [T.blushSoft, T.rose]];
    items.forEach(function (it, i) {
      var cx = x + 80 + i * (cw + gap);
      var cy = y + 150;
      U.card(b, cx, cy, cw, h - 190, { name: 'feature card' });
      U.rect(b, cx + 24, cy + 24, 48, 48, { radius: T.R.md, fill: tiles[i % tiles.length][0], name: 'icon tile' });
      U.icon(b, cx + 39, cy + 39, 18, it[0], tiles[i % tiles.length][1]);
      U.text(b, cx + 24, cy + 88, cw - 48, 24, it[1], { size: 17, weight: 700 });
      U.text(b, cx + 24, cy + 118, cw - 48, 64, it[2], { size: 14, color: T.muted, leading: 1.6, valign: 'top' });
      U.text(b, cx + 24, cy + h - 250, 120, 20, 'Learn more', { size: 13, weight: 600, color: T.primary });
      U.icon(b, cx + 108, cy + h - 248, 16, 'arrowRight', T.primary);
    });
  };

  K.contentCard = function (b, x, y, w, h) {
    U.card(b, x + 12, y + 12, w - 24, h - 24, { name: 'content card' });
    U.imageBox(b, x + 12, y + 12, w - 24, 180, { radius: T.R.lg, border: 'none' });
    U.pill(b, x + 32, y + 208, 'Product', { bg: T.primarySoft, fg: T.primary, height: 24 });
    U.text(b, x + 32, y + 244, w - 64, 52, 'How we cut dashboard load time by 4x',
      { size: 19, weight: 700, leading: 1.3, valign: 'top', tracking: -0.3 });
    U.text(b, x + 32, y + 302, w - 64, 44, 'A deep dive into caching, column pruning and the query planner rewrite.',
      { size: 13, color: T.muted, leading: 1.55, valign: 'top' });
    U.line(b, x + 32, y + h - 78, w - 64);
    U.avatar(b, x + 32, y + h - 60, 32, { initials: 'AB', tone: 1 });
    U.text(b, x + 72, y + h - 62, 160, 16, 'Ada Byron', { size: 12, weight: 600 });
    U.text(b, x + 72, y + h - 46, 160, 16, 'Mar 12 · 6 min read', { size: 11, color: T.faint });
    U.icon(b, x + w - 52, y + h - 54, 18, 'arrowUpRight', T.faint);
  };

  K.pricingCard = function (b, x, y, w, h) {
    U.card(b, x + 12, y + 12, w - 24, h - 24, { border: T.orchid, name: 'pricing card' });
    U.rect(b, x + 12, y + 12, w - 24, 4, { fill: T.orchid, radius: 2, name: 'accent bar' });
    U.pill(b, x + w - 116, y + 32, 'Most popular', { bg: T.blushSoft, fg: T.rose, height: 24, size: 11 });
    U.text(b, x + 32, y + 36, 160, 24, 'Growth', { size: 17, weight: 700 });
    U.text(b, x + 32, y + 68, w - 64, 44, '$49', { size: 38, weight: 700, tracking: -1.2, leading: 1.1 });
    U.text(b, x + 96, y + 82, 120, 24, '/ user / mo', { size: 13, color: T.muted });
    U.text(b, x + 32, y + 118, w - 64, 20, 'Billed annually, cancel anytime', { size: 12, color: T.faint });
    U.button(b, x + 32, y + 152, 'Start free trial', { width: w - 64 });
    U.line(b, x + 32, y + 216, w - 64);
    ['Unlimited dashboards', 'Realtime sync', '10 seats included', 'Audit log + SSO', 'Priority support'].forEach(function (f, i) {
      var fy = y + 240 + i * 34;
      U.ellipse(b, x + 32, fy + 2, 18, 18, { fill: T.successSoft, name: 'check circle' });
      U.icon(b, x + 35, fy + 5, 12, 'check', T.success, { weight: 2.6 });
      U.text(b, x + 60, fy, w - 92, 22, f, { size: 13, color: T.body });
    });
  };

  K.testimonial = function (b, x, y, w, h) {
    U.card(b, x + 12, y + 12, w - 24, h - 24, { fill: T.canvas, name: 'testimonial card' });
    U.icon(b, x + 32, y + 34, 26, 'quote', T.blush);
    for (var i = 0; i < 5; i++) U.icon(b, x + w - 132 + i * 22, y + 36, 18, 'star', T.warn);
    U.text(b, x + 32, y + 76, w - 64, 76,
      '“We replaced three tools with Northwind in a week. Our weekly business review now takes 20 minutes instead of two days.”',
      { size: 15, color: T.body, leading: 1.6, valign: 'top' });
    U.avatar(b, x + 32, y + h - 84, 40, { initials: 'GL', tone: 2 });
    U.text(b, x + 82, y + h - 84, w - 120, 20, 'Grace Lovelace', { size: 13, weight: 600 });
    U.text(b, x + 82, y + h - 64, w - 120, 20, 'VP Product, Globex', { size: 12, color: T.muted });
  };

  K.ctaBand = function (b, x, y, w, h) {
    U.rect(b, x, y, w, h, { fill: T.primary, radius: T.R.xl, name: 'cta band' });
    U.ellipse(b, x + w - 180, y - 80, 260, 260, { fill: T.white, opacity: 0.06, name: 'decor' });
    U.text(b, x + 56, y + 54, w * 0.6, 40, 'Ready to see your data clearly?',
      { size: 30, weight: 700, color: T.white, tracking: -0.8, leading: 1.2 });
    U.text(b, x + 56, y + 100, w * 0.5, 24, 'Free for 14 days. No credit card required.',
      { size: 15, color: T.white, opacity: 0.9 });
    U.button(b, x + w - 372, y + (h - 52) / 2, 'Start free trial', { size: 'lg', variant: 'light', width: 190 });
    U.button(b, x + w - 168, y + (h - 52) / 2, 'Contact sales', { size: 'lg', variant: 'ghost', width: 160 });
    U.rect(b, x + w - 168, y + (h - 52) / 2, 160, 52, { fill: 'none', border: T.white, radius: T.R.md, name: 'ghost outline' });
    U.text(b, x + w - 168, y + (h - 52) / 2, 160, 52, 'Contact sales', { size: 16, weight: 600, color: T.white, align: 'center' });
  };

  K.accordion = function (b, x, y, w, h) {
    U.text(b, x + 24, y + 20, w - 48, 28, 'Frequently asked', { size: 20, weight: 700, tracking: -0.4 });
    var items = [
      ['Can I change plans later?', 'Yes. Upgrades apply immediately and downgrades take effect at the end of the billing period, prorated automatically.'],
      ['Do you offer a free trial?', null],
      ['How does per seat billing work?', null],
      ['Where is my data stored?', null]
    ];
    var cy = y + 64;
    items.forEach(function (it, i) {
      var open = i === 0;
      var ih = open ? 128 : 56;
      U.rect(b, x + 24, cy, w - 48, ih, {
        radius: T.R.md, fill: open ? T.canvas : T.surface, border: T.line, name: 'accordion item'
      });
      U.text(b, x + 44, cy, w - 120, 56, it[0], { size: 15, weight: 600, color: open ? T.ink : T.body });
      U.icon(b, x + w - 64, cy + 19, 18, open ? 'chevronUp' : 'chevronDown', open ? T.primary : T.faint);
      if (open) U.text(b, x + 44, cy + 56, w - 108, 56, it[1], { size: 13, color: T.muted, leading: 1.6, valign: 'top' });
      cy += ih + 12;
    });
  };

  K.modal = function (b, x, y, w, h) {
    U.rect(b, x, y, w, h, { fill: T.ink, opacity: 0.35, name: 'scrim' });
    var mw = w - 80, mh = h - 60;
    var mx = x + 40, my = y + 30;
    U.card(b, mx, my, mw, mh, { name: 'modal' });
    U.ellipse(b, mx + 24, my + 24, 44, 44, { fill: T.dangerSoft, name: 'icon circle' });
    U.icon(b, mx + 35, my + 35, 22, 'alert', T.danger);
    U.text(b, mx + 80, my + 26, mw - 140, 24, 'Delete workspace', { size: 18, weight: 700 });
    U.text(b, mx + 80, my + 54, mw - 140, 48,
      'This permanently removes all dashboards, connections and history for 12 members. This cannot be undone.',
      { size: 13, color: T.muted, leading: 1.6, valign: 'top' });
    U.iconButton(b, mx + mw - 52, my + 20, 32, 'x', { border: 'none', bg: T.lineSoft, icon: 16 });
    U.field(b, mx + 80, my + 116, mw - 140, { placeholder: 'Type DELETE to confirm', height: 42 });
    U.line(b, mx, my + mh - 76, mw);
    U.button(b, mx + mw - 232, my + mh - 60, 'Cancel', { variant: 'secondary', width: 96 });
    U.button(b, mx + mw - 124, my + mh - 60, 'Delete', { variant: 'danger', width: 100 });
  };

  K.alerts = function (b, x, y, w) {
    var kinds = [
      ['info', T.infoSoft, T.info, 'Scheduled maintenance', 'Northwind will be read only on Sunday 02:00–03:00 UTC.'],
      ['checkCircle', T.successSoft, T.success, 'Payment received', 'Invoice #2481 was paid. A receipt is on its way to your inbox.'],
      ['alert', T.warnSoft, T.warn, 'Usage at 92%', 'You are close to your monthly event limit. Consider upgrading.'],
      ['x', T.dangerSoft, T.danger, 'Sync failed', 'We could not reach the Postgres source. Check credentials and retry.']
    ];
    kinds.forEach(function (k, i) {
      var ay = y + 20 + i * 84;
      U.rect(b, x + 20, ay, w - 40, 72, { radius: T.R.md, fill: k[1], name: 'alert ' + k[0] });
      U.rect(b, x + 20, ay, 4, 72, { fill: k[2], name: 'accent' });
      U.icon(b, x + 40, ay + 16, 20, k[0], k[2]);
      U.text(b, x + 72, ay + 14, w - 140, 20, k[3], { size: 14, weight: 700, color: T.ink });
      U.text(b, x + 72, ay + 34, w - 140, 36, k[4], { size: 12, color: T.body, leading: 1.5, valign: 'top' });
      U.icon(b, x + w - 48, ay + 16, 16, 'x', T.muted);
    });
  };

  K.toasts = function (b, x, y, w) {
    var toasts = [
      ['checkCircle', T.success, 'Report exported', 'revenue-q1.csv is ready to download.'],
      ['info', T.info, 'Invite sent', 'grace@globex.com will get access shortly.'],
      ['alert', T.danger, 'Upload failed', 'File exceeds the 10 MB limit.']
    ];
    toasts.forEach(function (t, i) {
      var ty = y + 20 + i * 92;
      U.card(b, x + 20, ty, w - 40, 76, { radius: T.R.md, name: 'toast' });
      U.rect(b, x + 20, ty, w - 40, 3, { fill: t[1], radius: 2, name: 'timer bar' });
      U.icon(b, x + 40, ty + 20, 20, t[0], t[1]);
      U.text(b, x + 72, ty + 16, w - 140, 20, t[2], { size: 13, weight: 700 });
      U.text(b, x + 72, ty + 36, w - 140, 34, t[3], { size: 12, color: T.muted, leading: 1.5, valign: 'top' });
      U.icon(b, x + w - 48, ty + 20, 16, 'x', T.faint);
    });
  };

  K.commandPalette = function (b, x, y, w, h) {
    U.rect(b, x, y, w, h, { fill: T.ink, opacity: 0.3, name: 'scrim' });
    var pw = w - 60, px = x + 30, py = y + 28, ph = h - 56;
    U.card(b, px, py, pw, ph, { radius: T.R.lg, name: 'command palette' });
    U.icon(b, px + 20, py + 20, 20, 'search', T.faint);
    U.text(b, px + 52, py + 12, pw - 140, 36, 'Type a command or search…', { size: 15, color: T.faint });
    U.pill(b, px + pw - 60, py + 18, 'esc', { bg: T.lineSoft, fg: T.muted, size: 11, height: 22 });
    U.line(b, px, py + 60, pw);
    U.text(b, px + 20, py + 72, 200, 18, 'QUICK ACTIONS', { size: 10, weight: 700, color: T.faint, tracking: 1.2 });
    var rows = [
      ['plus', 'Create new report', 'C then R'],
      ['users', 'Invite teammate', 'I'],
      ['chart', 'Open revenue dashboard', 'G then D'],
      ['settings', 'Workspace settings', ','],
      ['logout', 'Sign out', null]
    ];
    rows.forEach(function (r, i) {
      var ry = py + 96 + i * 44;
      if (i === 0) U.rect(b, px + 10, ry, pw - 20, 40, { radius: T.R.sm, fill: T.primarySoft, name: 'row active' });
      U.icon(b, px + 26, ry + 11, 18, r[0], i === 0 ? T.primary : T.muted);
      U.text(b, px + 56, ry, pw - 160, 40, r[1], { size: 14, weight: i === 0 ? 600 : 400, color: i === 0 ? T.primary : T.body });
      if (r[2]) U.pill(b, px + pw - 100, ry + 9, r[2], { bg: T.lineSoft, fg: T.muted, size: 11, height: 22 });
    });
    U.line(b, px, py + ph - 40, pw);
    U.text(b, px + 20, py + ph - 36, pw - 40, 32, '↑↓ to navigate    ↵ to select    esc to close', { size: 11, color: T.faint });
  };

  K.dashboardTemplate = function (b, x, y, w, h) {
    U.rect(b, x, y, w, h, { fill: T.canvas, name: 'app background' });
    var sw = 260;
    K.sidebar(b, x, y, sw, h);
    K.headerDesktop(b, x + sw, y, w - sw, 72);
    var cx = x + sw + 32;
    var cw = w - sw - 64;
    U.text(b, cx, y + 103, 400, 36, 'Dashboard', { size: 26, weight: 700, tracking: -0.6, leading: 1.2 });
    U.text(b, cx, y + 138, 480, 20, 'Revenue, users and orders for the current period', { size: 13, color: T.muted });
    K.tabsSegmented(b, cx + cw - 340, y + 112, 180, 38);
    U.button(b, cx + cw - 148, y + 112, 'Export', { height: 38, variant: 'secondary', icon: 'upload', width: 148 });
    K.kpiRow(b, cx, y + 176, cw, 150);
    K.chartBar(b, cx, y + 350, cw * 0.62 - 12, 340);
    K.activityFeed(b, cx + cw * 0.62 + 12, y + 350, cw * 0.38 - 12, 340);
    K.table(b, cx, y + 714, cw, h - 746);
  };

  K.landingTemplate = function (b, x, y, w, h) {
    U.rect(b, x, y, w, h, { fill: T.surface, name: 'page background' });
    K.headerDesktop(b, x, y, w, 72);
    K.heroSplit(b, x, y + 72, w, 560);
    K.featureGrid(b, x, y + 632, w, 380);
    var py = y + 1052;
    U.rect(b, x, py - 40, w, 560, { fill: T.canvas, name: 'pricing surface' });
    U.sectionHeading(b, x + 80, py, w - 160, 'Pricing', 'Simple, per seat pricing', null, 'center');
    var pw = 320, gap = 24;
    var startX = x + (w - (pw * 3 + gap * 2)) / 2;
    [0, 1, 2].forEach(function (i) {
      K.pricingCard(b, startX + i * (pw + gap), py + 110, pw, 400);
    });
    K.ctaBand(b, x + 120, y + 1660, w - 240, 220);
    K.footer(b, x, y + 1940, w, 300);
  };

  /* --------------------------------------------------------------- catalog */

  var CATALOG = [
    { group: 'Foundations', name: 'Foundations/Color styles', w: 640, h: 320, bg: T.surface, draw: K.colorStyles },
    { group: 'Foundations', name: 'Foundations/Typography', w: 640, h: 440, bg: T.surface, draw: K.typeStyles },
    { group: 'Foundations', name: 'Foundations/Spacing and radius', w: 640, h: 260, bg: T.surface, draw: K.spacingStyles },

    { group: 'Navigation', name: 'Nav/Header desktop', w: 1440, h: 72, bg: T.surface, draw: K.headerDesktop },
    { group: 'Navigation', name: 'Nav/Header mobile hamburger', w: 390, h: 64, bg: T.surface, draw: K.headerMobile },
    { group: 'Navigation', name: 'Nav/Mobile drawer open', w: 390, h: 640, bg: T.surface, draw: K.mobileDrawer },
    { group: 'Navigation', name: 'Nav/Sidebar', w: 260, h: 640, bg: T.surface, draw: K.sidebar },
    { group: 'Navigation', name: 'Nav/Tabs underline', w: 560, h: 56, bg: T.surface, draw: K.tabsUnderline },
    { group: 'Navigation', name: 'Nav/Tabs segmented', w: 360, h: 44, bg: T.surface, draw: K.tabsSegmented },
    { group: 'Navigation', name: 'Nav/Breadcrumbs', w: 420, h: 32, bg: T.surface, draw: K.breadcrumbs },
    { group: 'Navigation', name: 'Nav/Pagination', w: 380, h: 40, bg: T.surface, draw: K.pagination },
    { group: 'Navigation', name: 'Nav/Footer', w: 1440, h: 320, bg: T.canvas, draw: K.footer },

    { group: 'Inputs', name: 'Input/Text field states', w: 660, h: 420, bg: T.surface, draw: K.inputStates },
    { group: 'Inputs', name: 'Input/Textarea', w: 420, h: 220, bg: T.surface, draw: K.textarea },
    { group: 'Inputs', name: 'Input/Dropdown closed', w: 320, h: 104, bg: T.surface, draw: K.dropdownClosed },
    { group: 'Inputs', name: 'Input/Dropdown open (DDL)', w: 320, h: 380, bg: T.surface, draw: K.dropdownOpen },
    { group: 'Inputs', name: 'Input/Search bar', w: 480, h: 80, bg: T.surface, draw: K.searchBar },
    { group: 'Inputs', name: 'Input/Checkbox and radio', w: 320, h: 340, bg: T.surface, draw: K.choiceControls },
    { group: 'Inputs', name: 'Input/Toggle and slider', w: 400, h: 230, bg: T.surface, draw: K.toggleSlider },
    { group: 'Inputs', name: 'Input/Date picker', w: 340, h: 380, bg: T.canvas, draw: K.datePicker },
    { group: 'Inputs', name: 'Input/Upload dropzone', w: 480, h: 240, bg: T.surface, draw: K.uploadZone },
    { group: 'Inputs', name: 'Input/Login form', w: 440, h: 620, bg: T.canvas, draw: K.loginForm },

    { group: 'Atoms', name: 'Atom/Buttons', w: 660, h: 300, bg: T.surface, draw: K.buttons },
    { group: 'Atoms', name: 'Atom/Badges chips tags', w: 620, h: 240, bg: T.surface, draw: K.badges },
    { group: 'Atoms', name: 'Atom/Avatars', w: 480, h: 210, bg: T.surface, draw: K.avatars },
    { group: 'Atoms', name: 'Atom/Progress and stepper', w: 520, h: 220, bg: T.surface, draw: K.progressStepper },
    { group: 'Atoms', name: 'Atom/Tooltip and popover', w: 500, h: 220, bg: T.surface, draw: K.tooltipPopover },

    { group: 'Data', name: 'KPI/Card basic', w: 280, h: 132, bg: T.canvas, draw: K.kpiBasic },
    { group: 'Data', name: 'KPI/Card sparkline', w: 280, h: 170, bg: T.canvas, draw: K.kpiSparkline },
    { group: 'Data', name: 'KPI/Card with icon', w: 300, h: 150, bg: T.canvas, draw: K.kpiIcon },
    { group: 'Data', name: 'KPI/Row of four', w: 1160, h: 150, bg: T.canvas, draw: K.kpiRow },
    { group: 'Data', name: 'Data/Table', w: 940, h: 440, bg: T.canvas, draw: K.table },
    { group: 'Data', name: 'Data/Bar chart card', w: 560, h: 340, bg: T.canvas, draw: K.chartBar },
    { group: 'Data', name: 'Data/Line chart card', w: 560, h: 340, bg: T.canvas, draw: K.chartLine },
    { group: 'Data', name: 'Data/Activity feed', w: 400, h: 320, bg: T.canvas, draw: K.activityFeed },
    { group: 'Data', name: 'Data/Empty state', w: 560, h: 300, bg: T.surface, draw: K.emptyState },

    { group: 'Sections', name: 'Hero/Split with visual', w: 1440, h: 560, bg: T.canvas, draw: K.heroSplit },
    { group: 'Sections', name: 'Hero/Centered', w: 1440, h: 500, bg: T.surface, draw: K.heroCentered },
    { group: 'Sections', name: 'Section/Feature grid', w: 1200, h: 400, bg: T.surface, draw: K.featureGrid },
    { group: 'Sections', name: 'Card/Content card', w: 360, h: 420, bg: T.canvas, draw: K.contentCard },
    { group: 'Sections', name: 'Card/Pricing', w: 320, h: 420, bg: T.canvas, draw: K.pricingCard },
    { group: 'Sections', name: 'Card/Testimonial', w: 420, h: 260, bg: T.surface, draw: K.testimonial },
    { group: 'Sections', name: 'Section/CTA band', w: 1080, h: 200, bg: T.surface, draw: K.ctaBand },
    { group: 'Sections', name: 'Section/FAQ accordion', w: 720, h: 420, bg: T.surface, draw: K.accordion },

    { group: 'Overlays', name: 'Overlay/Modal dialog', w: 600, h: 360, bg: T.canvas, draw: K.modal },
    { group: 'Overlays', name: 'Feedback/Alert banners', w: 560, h: 380, bg: T.surface, draw: K.alerts },
    { group: 'Overlays', name: 'Feedback/Toasts', w: 400, h: 320, bg: T.canvas, draw: K.toasts },
    { group: 'Overlays', name: 'Overlay/Command palette', w: 620, h: 400, bg: T.canvas, draw: K.commandPalette },

    { group: 'Templates', name: 'Page/Dashboard template', w: 1440, h: 1180, bg: T.canvas, draw: K.dashboardTemplate },
    { group: 'Templates', name: 'Page/Landing template', w: 1440, h: 2240, bg: T.surface, draw: K.landingTemplate }
  ];

  var GROUPS = CATALOG.reduce(function (acc, c) {
    if (acc.indexOf(c.group) === -1) acc.push(c.group);
    return acc;
  }, []);

  /* ---------------------------------------------------------------- runner */

  function originPoint() {
    try {
      var c = penpot.viewport && penpot.viewport.center;
      if (c && typeof c.x === 'number') return { x: Math.round(c.x), y: Math.round(c.y) };
    } catch (e) { /* default below */ }
    return { x: 0, y: 0 };
  }

  function buildKit(options) {
    options = options || {};
    var wanted = options.groups && options.groups.length ? options.groups : GROUPS;
    var origin = options.origin || originPoint();
    var maxRowWidth = options.maxRowWidth || 4400;
    var gap = 72;
    var made = [];
    var components = 0;
    var cursorY = origin.y;

    GROUPS.forEach(function (group) {
      if (wanted.indexOf(group) === -1) return;
      var entries = CATALOG.filter(function (c) { return c.group === group; });

      var label = penpot.createText(group.toUpperCase());
      if (label) {
        label.name = 'kit heading: ' + group;
        label.growType = 'fixed';
        label.fontSize = '20';
        label.fontWeight = '700';
        label.letterSpacing = '2';
        label.fills = fills(T.faint);
        label.resize(600, 28);
        label.x = origin.x;
        label.y = cursorY;
      }
      cursorY += 44;

      var cx = origin.x;
      var rowH = 0;
      entries.forEach(function (entry) {
        if (cx !== origin.x && (cx - origin.x) + entry.w > maxRowWidth) {
          cx = origin.x;
          cursorY += rowH + gap;
          rowH = 0;
        }
        var board = penpot.createBoard();
        board.name = entry.name;
        board.resize(entry.w, entry.h);
        board.x = cx;
        board.y = cursorY;
        board.fills = fills(entry.bg || T.surface);
        try { board.clipContent = true; } catch (e) { /* older api */ }
        entry.draw(board, 0, 0, entry.w, entry.h);
        made.push(board);
        cx += entry.w + gap;
        rowH = Math.max(rowH, entry.h);
      });
      cursorY += rowH + gap * 2;
    });

    if (options.asComponents) {
      made.forEach(function (board) {
        try {
          penpot.library.local.createComponent([board]);
          components += 1;
        } catch (e) { /* library write not permitted */ }
      });
    }

    try { if (penpot.viewport && penpot.viewport.zoomIntoView) penpot.viewport.zoomIntoView(made); } catch (e) { /* noop */ }

    return { boards: made.length, components: components, groups: wanted.slice() };
  }

  global.WIREFRAME_KIT = { T: T, ICONS: ICONS, U: U, K: K, CATALOG: CATALOG, GROUPS: GROUPS, buildKit: buildKit };

  /* --------------------------------------------------------------- bridge */

  if (typeof penpot !== 'undefined' && penpot && penpot.ui) {
    penpot.ui.open('Modern Wireframe Kit', 'ui.html', { width: 400, height: 620 });

    penpot.ui.onMessage(function (msg) {
      if (!msg) return;
      if (msg.type === 'ready') {
        penpot.ui.sendMessage({ type: 'groups', payload: GROUPS });
        return;
      }
      if (msg.type !== 'generate') return;
      try {
        var res = buildKit({ groups: msg.groups, asComponents: !!msg.asComponents });
        penpot.ui.sendMessage({
          type: 'done',
          payload: 'Created ' + res.boards + ' boards' +
            (res.components ? ' and registered ' + res.components + ' components' : '') +
            ' across ' + res.groups.length + ' groups.'
        });
      } catch (err) {
        penpot.ui.sendMessage({ type: 'error', payload: String((err && err.message) || err) });
      }
    });

    penpot.ui.sendMessage({ type: 'groups', payload: GROUPS });
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
