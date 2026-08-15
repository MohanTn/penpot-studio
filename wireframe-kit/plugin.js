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
    play: { d: 'M6 4l14 8-14 8z', fill: true },

    /* Currency glyphs, drawn as strokes on the same 24x24 grid as the icons
     * above so they inherit U.icon's colour, size and stroke weight instead of
     * being typed as text in whatever font the board happens to use. */
    currencyDollar: 'M12 2.5v19M17 6.5H10a3.5 3.5 0 0 0 0 7h4a3.5 3.5 0 0 1 0 7H7',
    currencyCent: 'M16.5 8.6a5 5 0 1 0 0 6.8M12 3v18',
    currencyEuro: 'M18 7.2a7 7 0 1 0 0 9.6M4.5 10.5h9.5M4.5 14h8.5',
    currencyPound: 'M17 6.4A3.7 3.7 0 0 0 10.2 8.2v7.4A3.9 3.9 0 0 1 7 19.4M6.5 12.4h7M7 19.4h11',
    currencyYen: 'M6 4.5l6 8 6-8M12 12.5v7M7.5 13.8h9M7.5 17.2h9',
    currencyRupee: 'M6 4.5h12M6 9h12M15 4.5c0 4.8-3.6 6.8-9 6.8l8.5 8.2',
    currencyWon: 'M4 5l3.5 14L12 8l4.5 11L20 5M5.5 10.5h13M6.5 14h11',
    currencyRuble: 'M9.5 20V4.5h4a4.2 4.2 0 0 1 0 8.4h-4M6 16.5h8',
    currencyLira: 'M11 20.5V4M6.5 10l7-3.5M6.5 14l7-3.5M11 20.5a7 7 0 0 0 7-7',
    currencyShekel: 'M5 5.5h6.5v13M13 5.5h6v13',
    currencyPeso: 'M9.5 20V4.5h4a4.2 4.2 0 0 1 0 8.4h-4M6 8h11M6 11h11',
    currencyFranc: 'M18 4.5H9.5v15M9.5 11.5h6.5M6.5 15.5h8',
    currencyNaira: 'M6 20V4l12 16V4M4.5 10h15M4.5 14h15',
    currencyHryvnia: 'M17 7.5A4.6 4.6 0 0 0 9 9.2c0 4.3 7 3.4 7 7.3a4.2 4.2 0 0 1-7 2.6M5 10.5h14M5 14h14',
    currencyTenge: 'M5 4.5h14M5 9h14M12 9v11',
    currencyLari: 'M16.5 8.4a6 6 0 1 0 0 7.2M12 3v9M5.5 20.5h13',
    currencyManat: 'M12 3v18M6 20.5v-6a6 6 0 0 1 12 0v6',
    currencyCedi: 'M17.5 8.2a6.5 6.5 0 1 0 0 7.6M13.5 3l-3 18',
    currencyBaht: 'M12 2.5v19M8.5 6h5a3.2 3.2 0 0 1 0 6.4H8.5M8.5 12.4h5.5a3.4 3.4 0 0 1 0 6.8H8.5V6',
    currencyKip: 'M8.5 4.5v15M16 4.5l-7.5 7.5 7.5 7.5M5.5 9h8',
    currencyTugrik: 'M5 5h14M12 5v14.5M8.5 10h7',
    currencyGuarani: 'M18 8.2A6.5 6.5 0 1 0 18 16.5V13h-3.5M12 3v18',
    currencyColon: 'M17 8.4a6.5 6.5 0 1 0 0 7.2M14.5 3.5l-4.5 17M10.5 3.5l-4.5 17',
    currencyDong: 'M15.5 15a4 4 0 1 0-8 0 4 4 0 0 0 8 0M15.5 4.5V19M12.5 7.5h6M7 21.5h11',
    currencyBitcoin: 'M9 5.5h5a3.2 3.2 0 0 1 0 6.3H9M9 11.8h5.8a3.4 3.4 0 0 1 0 6.7H9V5.5M11.5 3v2.5M15 3v2.5M11.5 18.5V21M15 18.5V21',
    currencyGeneric: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8M15.2 8.8 18 6M8.8 8.8 6 6M15.2 15.2 18 18M8.8 15.2 6 18'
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

  /* validation and interaction states share one accent colour across controls */
  U.stateColor = function (state) {
    if (state === 'error') return T.danger;
    if (state === 'warning') return T.warn;
    if (state === 'success') return T.success;
    if (state === 'focus') return T.primary;
    return null;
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
    var bd = U.stateColor(state) || T.line;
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
    /* validation states get their own trailing affordance unless one is set */
    var trailIcon = o.trailingIcon ||
      (state === 'success' ? 'checkCircle' : (state === 'error' || state === 'warning') ? 'alert' : null);
    var trailing = trailIcon ? 40 : 14;
    var val = o.value != null ? o.value : (o.placeholder || '');
    U.text(b, tx, cy, Math.max(20, w - (tx - x) - trailing), h, val, {
      size: 14,
      color: o.value != null ? (state === 'disabled' ? T.faint : T.ink) : T.faint,
      valign: o.multiline ? 'top' : 'center'
    });
    if (o.value != null && state === 'focus') {
      U.rect(b, tx + U.measure(o.value, 14, 400) + 1, cy + (h - 20) / 2, 1.5, 20, { fill: T.primary, name: 'caret' });
    }
    if (trailIcon) U.icon(b, x + w - 34, cy + (h - 18) / 2, 18, trailIcon, U.stateColor(state) || T.faint);
    cy += h;
    if (o.helper) {
      U.text(b, x, cy + 6, w, 16, o.helper, { size: 12, color: U.stateColor(state) || T.muted });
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

  U.money = function (v, o) {
    o = o || {};
    var neg = v < 0;
    var n0 = Math.round(Math.abs(v));
    var s = String(n0);
    var out = '';
    while (s.length > 3) {
      out = ',' + s.slice(-3) + out;
      s = s.slice(0, -3);
    }
    out = s + out;
    return (neg ? '-' : '') + (o.symbol == null ? '$' : o.symbol) + out;
  };

  U.pct = function (part, total) {
    return total ? Math.round((part / total) * 100) : 0;
  };

  /* Donut segments are emitted as filled arc paths: the .penpot exporter
   * understands path arcs, but not <circle> with a dash array. */
  U.donut = function (b, x, y, size, segments, o) {
    o = o || {};
    var total = segments.reduce(function (s, g) { return s + g.value; }, 0) || 1;
    var r = size / 2;
    var ir = r - (o.thickness || Math.max(14, size * 0.16));
    var body = '';
    var a = -Math.PI / 2;
    var pad = segments.length > 1 ? (o.gapAngle == null ? 0.02 : o.gapAngle) : 0;
    segments.forEach(function (g) {
      var span = (g.value / total) * Math.PI * 2;
      var a0 = a + pad / 2;
      var a1 = a + span - pad / 2;
      a += span;
      if (a1 <= a0) return;
      var big = (a1 - a0) > Math.PI ? 1 : 0;
      body += '<path d="M' + n(r + r * Math.cos(a0)) + ' ' + n(r + r * Math.sin(a0)) +
        'A' + n(r) + ' ' + n(r) + ' 0 ' + big + ' 1 ' + n(r + r * Math.cos(a1)) + ' ' + n(r + r * Math.sin(a1)) +
        'L' + n(r + ir * Math.cos(a1)) + ' ' + n(r + ir * Math.sin(a1)) +
        'A' + n(ir) + ' ' + n(ir) + ' 0 ' + big + ' 0 ' + n(r + ir * Math.cos(a0)) + ' ' + n(r + ir * Math.sin(a0)) +
        'Z" fill="' + g.color + '" stroke="none"/>';
    });
    var markup = '<svg xmlns="http://www.w3.org/2000/svg" width="' + n(size) + '" height="' + n(size) +
      '" viewBox="0 0 ' + n(size) + ' ' + n(size) + '" fill="none">' + body + '</svg>';
    var g2 = U.svg(b, x, y, size, size, markup, o.name || 'chart/donut');
    if (g2) return g2;
    return U.ellipse(b, x, y, size, size, { fill: 'none', border: T.line, borderWidth: 16, name: 'chart/donut-fallback' });
  };

  /* one horizontal bar split by category */
  U.stackedBar = function (b, x, y, w, h, segments, o) {
    o = o || {};
    var total = segments.reduce(function (s, g) { return s + g.value; }, 0) || 1;
    var cx = x;
    segments.forEach(function (g, i) {
      var sw = (g.value / total) * w;
      if (i === segments.length - 1) sw = x + w - cx;
      U.rect(b, cx, y, Math.max(2, sw), h, {
        radius: o.radius == null ? 0 : o.radius,
        fill: g.color,
        name: 'segment: ' + (g.name || i)
      });
      cx += sw;
    });
  };

  /* Turns a board into a vertical auto layout: the width stays fixed at the
   * breakpoint, the height grows with whatever you stack inside, so a long page
   * design never has to be resized by hand. No-ops on APIs without flex layout. */
  U.autoHeight = function (board, o) {
    o = o || {};
    try {
      if (!board || typeof board.addFlexLayout !== 'function') return null;
      var fl = board.addFlexLayout();
      if (!fl) return null;
      fl.dir = o.dir || 'column';
      fl.horizontalSizing = 'fix';
      /* grow:false pins the height too, for a canvas that must stay the size of
       * a device screen instead of scrolling */
      fl.verticalSizing = o.grow === false ? 'fix' : 'auto';
      fl.alignItems = o.alignItems || 'start';
      fl.justifyContent = o.justifyContent || 'start';
      fl.rowGap = o.gap == null ? 0 : o.gap;
      fl.columnGap = o.gap == null ? 0 : o.gap;
      fl.verticalPadding = o.padY == null ? 0 : o.padY;
      fl.horizontalPadding = o.padX == null ? 0 : o.padX;
      return fl;
    } catch (e) {
      return null;
    }
  };

  /* wrapping legend: dot plus label, folded onto a new line when it runs out
   * of width, so a seven category legend never bleeds past its board */
  U.legend = function (b, x, y, w, items, o) {
    o = o || {};
    var size = o.size || 11;
    var lineH = o.lineH || 18;
    var lx = x, ly = y;
    items.forEach(function (c) {
      var lw = U.measure(c.name, size, 400) + 24;
      if (lx !== x && (lx + lw) > x + w) {
        lx = x;
        ly += lineH;
      }
      U.ellipse(b, lx, ly + (lineH - 8) / 2, 8, 8, { fill: c.color, name: 'legend dot' });
      U.text(b, lx + 13, ly, lw, lineH, c.name, { size: size, color: o.color || T.muted });
      lx += lw + 6;
    });
    return ly + lineH - y;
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

  /* The brand lock up is opt in: next to a sidebar or any left panel that
   * already carries the mark and the app name, repeating it in the header is
   * redundant, so the standalone header component ships without it. */
  K.headerDesktop = function (b, x, y, w, h, o) {
    var brand = !!(o && o.brand);
    U.rect(b, x, y, w, h, { fill: T.surface, name: 'header surface' });
    U.line(b, x, y + h - 1, w);
    if (brand) {
      U.rect(b, x + 32, y + (h - 32) / 2, 32, 32, { fill: T.primary, radius: T.R.md, name: 'logo mark' });
      U.text(b, x + 46, y + (h - 32) / 2, 32, 32, 'N', { size: 16, weight: 700, color: T.white, align: 'left' });
      U.text(b, x + 74, y, 120, h, 'Northwind', { size: 17, weight: 700, color: T.ink, tracking: -0.3 });
    }
    var links = ['Product', 'Solutions', 'Pricing', 'Docs'];
    var lx = x + (brand ? 210 : 32);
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

  /* Login screens are sized to the device, never scrolled: the form sits in the
   * middle of the exact viewport it will ship on. */
  K.loginSplit = function (b, x, y, w, h) {
    var pw = Math.round(w * 0.46);
    U.rect(b, x, y, w, h, { fill: T.surface, name: 'screen background' });
    U.rect(b, x, y, pw, h, { fill: T.primary, name: 'brand panel' });
    U.ellipse(b, x + 24, y + h - 360, 320, 320, { fill: T.white, opacity: 0.06, name: 'blob' });
    U.ellipse(b, x + pw - 260, y + 24, 220, 220, { fill: T.white, opacity: 0.05, name: 'blob' });
    U.rect(b, x + 72, y + 64, 40, 40, { fill: T.white, radius: T.R.md, name: 'logo mark' });
    U.text(b, x + 72, y + 64, 40, 40, 'N', { size: 18, weight: 700, color: T.primary, align: 'center' });
    U.text(b, x + 124, y + 64, 200, 40, 'Northwind', { size: 18, weight: 700, color: T.white });
    U.text(b, x + 72, y + h / 2 - 140, pw - 144, 120, 'Every number in one place.', {
      size: 40, weight: 700, color: T.white, tracking: -1, leading: 1.2, valign: 'top'
    });
    U.text(b, x + 72, y + h / 2 - 10, pw - 144, 60, 'Track revenue, spend and runway across every workspace you own.', {
      size: 16, color: T.white, leading: 1.6, valign: 'top'
    });
    U.icon(b, x + 72, y + h - 200, 28, 'quote', T.white);
    U.text(b, x + 72, y + h - 160, pw - 144, 60,
      'We replaced four spreadsheets with one dashboard in an afternoon.', {
        size: 15, color: T.white, leading: 1.6, valign: 'top'
      });
    U.avatar(b, x + 72, y + h - 84, 36, { initials: 'GK', bg: T.white, fg: T.primary });
    U.text(b, x + 120, y + h - 84, 240, 20, 'Grace Kim', { size: 13, weight: 600, color: T.white });
    U.text(b, x + 120, y + h - 64, 240, 18, 'Head of Finance, Globex', { size: 12, color: T.blushSoft });
    var cw = 440, ch = 620;
    K.loginForm(b, x + pw + (w - pw - cw) / 2, y + (h - ch) / 2, cw, ch);
  };

  K.loginCentred = function (b, x, y, w, h) {
    U.rect(b, x, y, w, h, { fill: T.canvas, name: 'screen background' });
    var cw = Math.min(440, w - 48), ch = Math.min(620, h - 96);
    K.loginForm(b, x + (w - cw) / 2, y + (h - ch) / 2 - 14, cw, ch);
    U.text(b, x, y + h - 52, w, 20, 'Privacy   ·   Terms   ·   Support', { size: 12, color: T.faint, align: 'center' });
  };

  K.loginMobile = function (b, x, y, w, h) {
    var cw = w - 48, cx = x + 24;
    U.rect(b, x, y, w, h, { fill: T.surface, name: 'screen background' });
    U.text(b, x + 20, y + 14, 60, 18, '9:41', { size: 12, weight: 600, color: T.ink });
    U.icon(b, x + w - 44, y + 15, 16, 'zap', T.ink);
    U.rect(b, cx, y + 60, 44, 44, { fill: T.primary, radius: T.R.lg, name: 'logo mark' });
    U.text(b, cx, y + 60, 44, 44, 'N', { size: 20, weight: 700, color: T.white, align: 'center' });
    U.text(b, cx, y + 124, cw, 34, 'Welcome back', { size: 26, weight: 700, tracking: -0.5, leading: 1.2 });
    U.text(b, cx, y + 160, cw, 20, 'Sign in to your Northwind workspace', { size: 13, color: T.muted });
    U.field(b, cx, y + 204, cw, { label: 'Email', placeholder: 'you@company.com', icon: 'mail' });
    U.field(b, cx, y + 288, cw, { label: 'Password', value: '••••••••••', icon: 'lock', trailingIcon: 'eye' });
    U.checkbox(b, cx, y + 374, 'Remember me', {});
    U.text(b, cx, y + 374, cw, 20, 'Forgot?', { size: 13, weight: 600, color: T.primary, align: 'right' });
    U.button(b, cx, y + 414, 'Sign in', { width: cw, size: 'lg' });
    U.line(b, cx, y + 500, cw);
    U.rect(b, cx + cw / 2 - 22, y + 490, 44, 20, { fill: T.surface, name: 'divider label bg' });
    U.text(b, cx, y + 490, cw, 20, 'or', { size: 12, color: T.faint, align: 'center' });
    U.button(b, cx, y + 528, 'Continue with Google', { width: cw, size: 'lg', variant: 'secondary', icon: 'globe' });
    U.button(b, cx, y + 592, 'Continue with email link', { width: cw, size: 'lg', variant: 'secondary', icon: 'mail' });
    U.text(b, cx, y + h - 96, cw, 20, 'No account?  Create one', { size: 13, color: T.muted, align: 'center' });
    U.rect(b, x + (w - 140) / 2, y + h - 26, 140, 5, { radius: T.R.pill, fill: T.line, name: 'home indicator' });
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
    K.headerDesktop(b, x, y, w, 72, { brand: true });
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

  /* ----------------------------------------------------------------- atoms */

  /* Every atom draws a single component that fills its own board, so each one
   * can be restyled and regrouped on its own instead of living inside a sheet. */

  function ext(base, extra) {
    var o = {}, k;
    base = base || {};
    extra = extra || {};
    for (k in base) if (Object.prototype.hasOwnProperty.call(base, k)) o[k] = base[k];
    for (k in extra) if (Object.prototype.hasOwnProperty.call(extra, k)) o[k] = extra[k];
    return o;
  }

  var A = {};

  A.card = function (o) {
    return function (b, x, y, w, h) { U.card(b, x, y, w, h, o || {}); };
  };

  A.image = function (o) {
    return function (b, x, y, w, h) { U.imageBox(b, x, y, w, h, o || {}); };
  };

  A.divider = function (vertical) {
    return function (b, x, y, w, h) {
      if (vertical) U.vline(b, x + (w - 1) / 2, y, h);
      else U.line(b, x, y + (h - 1) / 2, w);
    };
  };

  A.icon = function (name, o) {
    o = o || {};
    return function (b, x, y, w, h) {
      var s = o.size || Math.min(w, h);
      U.icon(b, x + (w - s) / 2, y + (h - s) / 2, s, name, o.color || T.body);
    };
  };

  A.button = function (label, o) {
    return function (b, x, y, w, h) { U.button(b, x, y, label, ext(o, { width: w, height: h })); };
  };

  A.iconButton = function (name, o) {
    return function (b, x, y, w, h) { U.iconButton(b, x, y, Math.min(w, h), name, o || {}); };
  };

  A.pill = function (label, o) {
    return function (b, x, y, w, h) { U.pill(b, x, y, label, ext(o, { width: w, height: h })); };
  };

  A.tag = function (label, o) {
    return function (b, x, y, w, h) {
      U.pill(b, x, y, label, ext(o, { width: w, height: h, align: 'left', padX: 12 }));
      U.icon(b, x + w - 22, y + (h - 14) / 2, 14, 'x', T.muted);
    };
  };

  A.avatar = function (o) {
    return function (b, x, y, w, h) { U.avatar(b, x, y, Math.min(w, h), o || {}); };
  };

  A.avatarPresence = function (o) {
    return function (b, x, y, w, h) {
      var s = Math.min(w, h) - 8;
      U.avatar(b, x, y, s, o || {});
      U.ellipse(b, x + s - 10, y + s - 10, 12, 12, { fill: T.success, border: T.white, borderWidth: 2, name: 'presence' });
    };
  };

  A.avatarStack = function (b, x, y, w, h) {
    ['AB', 'CD', 'EF'].forEach(function (t, i) {
      U.avatar(b, x + i * 26, y, h, { initials: t, tone: i + 1, ring: true });
    });
  };

  A.avatarOverflow = function (b, x, y, w, h) {
    var s = Math.min(w, h);
    U.ellipse(b, x, y, s, s, { fill: T.lineSoft, border: T.white, borderWidth: 2, name: 'overflow' });
    U.text(b, x, y, s, s, '+8', { size: Math.round(s * 0.33), weight: 700, color: T.muted, align: 'center' });
  };

  A.field = function (o) {
    return function (b, x, y, w) { U.field(b, x + 4, y + 4, w - 8, o || {}); };
  };

  A.checkbox = function (state, label) {
    return function (b, x, y, w, h) {
      U.checkbox(b, x, y + (h - 20) / 2, label, { state: state, width: Math.max(20, w - 32) });
    };
  };

  A.radio = function (state, label) {
    return function (b, x, y, w, h) {
      U.radio(b, x, y + (h - 20) / 2, label, { state: state, width: Math.max(20, w - 32) });
    };
  };

  A.toggle = function (on, label) {
    return function (b, x, y, w, h) {
      U.toggle(b, x, y + (h - 24) / 2, { on: on, label: label, width: Math.max(20, w - 56) });
    };
  };

  A.slider = function (b, x, y, w, h) {
    var pct = 0.62;
    U.rect(b, x, y + 18, w, 6, { radius: T.R.pill, fill: T.lineSoft, name: 'slider track' });
    U.rect(b, x, y + 18, w * pct, 6, { radius: T.R.pill, fill: T.primary, name: 'slider fill' });
    U.ellipse(b, x + w * pct - 11, y + 10, 22, 22, { fill: T.white, border: T.primary, borderWidth: 2, name: 'slider knob' });
    U.text(b, x, y + h - 20, w, 18, '$0', { size: 12, color: T.muted });
    U.text(b, x, y + h - 20, w, 18, '$620 / mo', { size: 12, weight: 600, color: T.ink, align: 'center' });
    U.text(b, x, y + h - 20, w, 18, '$1,000', { size: 12, color: T.muted, align: 'right' });
  };

  A.progress = function (pct) {
    return function (b, x, y, w, h) { U.progress(b, x, y, w, pct, { height: h }); };
  };

  A.progressLabelled = function (b, x, y, w, h) {
    U.progress(b, x, y, w, 0.68);
    U.text(b, x, y + h - 18, w, 18, 'Storage 68% used', { size: 12, color: T.muted });
    U.text(b, x, y + h - 18, w, 18, '6.8 / 10 GB', { size: 12, color: T.faint, align: 'right' });
  };

  A.stepper = function (b, x, y, w, h) {
    var steps = ['Account', 'Workspace', 'Invite team'];
    var gap = (w - 96) / (steps.length - 1);
    steps.forEach(function (s, i) {
      var sx = x + 48 + i * gap;
      if (i < steps.length - 1) {
        U.rect(b, sx + 16, y + 23, gap - 32, 3, { fill: i === 0 ? T.primary : T.line, radius: 2, name: 'connector' });
      }
      var done = i === 0, current = i === 1;
      U.ellipse(b, sx - 16, y + 8, 32, 32, {
        fill: done ? T.primary : current ? T.white : T.lineSoft,
        border: current ? T.primary : null, borderWidth: 2, name: 'step ' + (i + 1)
      });
      if (done) U.icon(b, sx - 8, y + 16, 16, 'check', T.white, { weight: 2.6 });
      else U.text(b, sx - 16, y + 8, 32, 32, String(i + 1), {
        size: 13, weight: 700, color: current ? T.primary : T.faint, align: 'center'
      });
      U.text(b, sx - 48, y + h - 18, 96, 18, s, {
        size: 12, weight: current ? 600 : 500, color: current ? T.ink : T.muted, align: 'center'
      });
    });
  };

  A.tooltip = function (b, x, y, w, h) {
    U.rect(b, x, y, w, h - 12, { radius: T.R.sm, fill: T.ink, name: 'tooltip' });
    U.text(b, x, y, w, h - 12, 'Copy invite link', { size: 12, weight: 500, color: T.white, align: 'center' });
    U.rect(b, x + (w - 12) / 2, y + h - 18, 12, 12, { fill: T.ink, name: 'tooltip arrow' });
  };

  A.popover = function (b, x, y, w, h) {
    U.card(b, x, y, w, h, { name: 'popover' });
    U.text(b, x + 16, y + 14, w - 32, 20, 'Share this report', { size: 14, weight: 700 });
    U.text(b, x + 16, y + 40, w - 32, 36, 'Anyone with the link can view this dashboard.', { size: 12, color: T.muted, leading: 1.5, valign: 'top' });
    U.rect(b, x + 16, y + 84, w - 32, 34, { radius: T.R.sm, fill: T.lineSoft, name: 'link box' });
    U.text(b, x + 26, y + 84, w - 100, 34, 'nwind.io/r/8fj2', { size: 12, color: T.body });
    U.text(b, x + w - 70, y + 84, 54, 34, 'Copy', { size: 12, weight: 600, color: T.primary, align: 'center' });
    U.button(b, x + 16, y + 130, 'Done', { size: 'sm', width: w - 32 });
  };

  A.alert = function (icon, bg, accent, title, body) {
    return function (b, x, y, w, h) {
      U.rect(b, x, y, w, h, { radius: T.R.md, fill: bg, name: 'alert ' + icon });
      U.rect(b, x, y, 4, h, { fill: accent, name: 'accent' });
      U.icon(b, x + 20, y + 16, 20, icon, accent);
      U.text(b, x + 52, y + 14, w - 100, 20, title, { size: 14, weight: 700, color: T.ink });
      U.text(b, x + 52, y + 34, w - 100, 36, body, { size: 12, color: T.body, leading: 1.5, valign: 'top' });
      U.icon(b, x + w - 28, y + 16, 16, 'x', T.muted);
    };
  };

  A.toast = function (icon, accent, title, body) {
    return function (b, x, y, w, h) {
      U.card(b, x, y, w, h, { radius: T.R.md, name: 'toast' });
      U.rect(b, x, y, w, 3, { fill: accent, radius: 2, name: 'timer bar' });
      U.icon(b, x + 20, y + 20, 20, icon, accent);
      U.text(b, x + 52, y + 16, w - 100, 20, title, { size: 13, weight: 700 });
      U.text(b, x + 52, y + 36, w - 100, 34, body, { size: 12, color: T.muted, leading: 1.5, valign: 'top' });
      U.icon(b, x + w - 28, y + 20, 16, 'x', T.faint);
    };
  };

  /* One row of a menu, drawn on its own so a nav can be assembled by stacking
   * items and swapping the icon, instead of editing one baked in list. */
  A.menuItem = function (label, icon, o) {
    o = o || {};
    return function (b, x, y, w, h) {
      var state = o.state || 'default';
      var off = state === 'disabled';
      var on = state === 'active';
      if (on) U.rect(b, x, y, w, h, { radius: T.R.md, fill: T.primarySoft, name: 'menu item/active' });
      else if (state === 'hover') U.rect(b, x, y, w, h, { radius: T.R.md, fill: T.lineSoft, name: 'menu item/hover' });
      if (on && o.bar) U.rect(b, x, y + (h - 20) / 2, 3, 20, { radius: 2, fill: T.primary, name: 'active bar' });
      var fg = off ? T.faint : on ? T.primary : T.body;
      var tx = x + 12 + (o.indent ? 24 : 0);
      if (icon) {
        U.icon(b, tx, y + (h - 18) / 2, 18, icon, fg);
        tx += 30;
      }
      var tail = 12 + (o.badge ? 40 : 0) + (o.chevron ? 26 : 0);
      U.text(b, tx, y, Math.max(20, w - (tx - x) - tail), h, label, {
        size: 14, weight: on ? 600 : 500, color: fg
      });
      if (o.badge) {
        U.pill(b, x + w - (o.chevron ? 64 : 12) - 32, y + (h - 20) / 2, o.badge, {
          bg: on ? T.primary : T.line, fg: on ? T.white : T.body, width: 32, height: 20, size: 11
        });
      }
      if (o.chevron) U.icon(b, x + w - 30, y + (h - 18) / 2, 18, o.chevron, fg);
    };
  };

  /* icon only rail item, for a collapsed sidebar */
  A.menuRailItem = function (icon, o) {
    o = o || {};
    return function (b, x, y, w, h) {
      if (o.state === 'active') U.rect(b, x, y, w, h, { radius: T.R.md, fill: T.primarySoft, name: 'rail item/active' });
      U.icon(b, x + (w - 20) / 2, y + (h - 20) / 2, 20, icon, o.state === 'active' ? T.primary : T.body);
    };
  };

  A.menuLabel = function (label) {
    return function (b, x, y, w, h) {
      U.text(b, x + 12, y, w - 24, h, label.toUpperCase(), {
        size: 11, weight: 700, color: T.faint, tracking: 1.2
      });
    };
  };

  /* an empty slot, so the pattern for adding one more item is part of the kit */
  A.menuAddItem = function (label) {
    return function (b, x, y, w, h) {
      U.rect(b, x, y, w, h, {
        radius: T.R.md, fill: 'none', border: T.line, borderStyle: 'dashed', name: 'menu item/add'
      });
      U.icon(b, x + 12, y + (h - 18) / 2, 18, 'plus', T.muted);
      U.text(b, x + 42, y, w - 54, h, label, { size: 14, weight: 500, color: T.muted });
    };
  };

  /* a row inside a dropdown or context menu */
  A.menuOption = function (label, o) {
    o = o || {};
    return function (b, x, y, w, h) {
      var state = o.state || 'default';
      var danger = state === 'danger';
      var off = state === 'disabled';
      if (state === 'selected') U.rect(b, x, y, w, h, { radius: T.R.sm, fill: T.primarySoft, name: 'option/selected' });
      else if (state === 'hover') U.rect(b, x, y, w, h, { radius: T.R.sm, fill: T.lineSoft, name: 'option/hover' });
      else if (danger) U.rect(b, x, y, w, h, { radius: T.R.sm, fill: T.dangerSoft, name: 'option/danger' });
      var fg = off ? T.faint : danger ? T.danger : state === 'selected' ? T.primary : T.body;
      var tx = x + 10;
      if (o.icon) {
        U.icon(b, tx, y + (h - 16) / 2, 16, o.icon, fg);
        tx += 26;
      }
      var tail = 10 + (o.shortcut ? 56 : 0) + (state === 'selected' ? 24 : 0);
      U.text(b, tx, y, Math.max(20, w - (tx - x) - tail), h, label, {
        size: 14, weight: state === 'selected' ? 600 : 400, color: fg
      });
      if (o.shortcut) U.text(b, x + w - 66, y, 56, h, o.shortcut, { size: 12, color: T.faint, align: 'right' });
      if (state === 'selected') U.icon(b, x + w - 26, y + (h - 16) / 2, 16, 'check', T.primary);
    };
  };

  /* a link in a horizontal header nav */
  A.navLink = function (label, o) {
    o = o || {};
    return function (b, x, y, w, h) {
      var on = o.state === 'active';
      U.text(b, x, y, w, h - 4, label, {
        size: 14, weight: on ? 600 : 500, color: o.state === 'disabled' ? T.faint : on ? T.ink : T.body, align: 'center'
      });
      if (on) U.rect(b, x + 8, y + h - 3, w - 16, 3, { radius: 2, fill: T.primary, name: 'active underline' });
    };
  };

  /* An empty page shell: fixed width at a breakpoint, auto growing height.
   * Drop sections in and the board stretches, so a long scrolling page fits. */
  A.canvas = function (o) {
    o = o || {};
    return function (b) {
      U.autoHeight(b, o);
    };
  };

  /* A canvas locked to a device screen: fixed width and height, contents
   * centred, so a single screen design like a login never scrolls. */
  A.screen = function (o) {
    o = o || {};
    return function (b) {
      U.autoHeight(b, {
        grow: false,
        alignItems: o.alignItems || 'center',
        justifyContent: o.justifyContent || 'center',
        gap: o.gap == null ? 0 : o.gap,
        padX: o.padX == null ? 0 : o.padX,
        padY: o.padY == null ? 0 : o.padY
      });
    };
  };

  /* column guide, to line component widths up on a page shell */
  A.columnGrid = function (cols, gutter, margin) {
    return function (b, x, y, w, h) {
      var inner = w - margin * 2;
      var cw = (inner - gutter * (cols - 1)) / cols;
      for (var i = 0; i < cols; i += 1) {
        U.rect(b, x + margin + i * (cw + gutter), y, cw, h, {
          fill: T.rose, opacity: 0.12, name: 'column ' + (i + 1)
        });
      }
      U.text(b, x + margin, y + h - 26, inner, 18,
        cols + ' columns · ' + Math.round(cw) + 'px · ' + gutter + 'px gutter · ' + margin + 'px margin',
        { size: 11, color: T.muted });
    };
  };

  /* a viewport corner with the toast stack pinned bottom right, newest on top */
  A.toastStack = function (b, x, y, w, h) {
    var tw = 360, th = 76, gap = 12, pad = 24;
    var stack = [
      ['x', T.danger, 'Sync failed', 'We could not reach the Postgres source. Retry.'],
      ['alert', T.warn, 'Usage at 92%', 'You are close to your monthly event limit.'],
      ['checkCircle', T.success, 'Report exported', 'revenue-q1.csv is ready to download.']
    ];
    U.rect(b, x, y, w, h, { fill: T.canvas, name: 'viewport' });
    U.text(b, x + pad, y + pad, w - pad * 2, 18, 'Toast region, bottom right', { size: 12, color: T.faint });
    stack.forEach(function (t, i) {
      var ty = y + h - pad - (stack.length - i) * th - (stack.length - 1 - i) * gap;
      A.toast(t[0], t[1], t[2], t[3])(b, x + w - pad - tw, ty, tw, th);
    });
  };

  A.sparkline = function (b, x, y, w, h) {
    U.polyline(b, x, y, w, h, [12, 18, 14, 22, 19, 27, 24, 32], { area: true });
  };

  A.barGroup = function (b, x, y, w, h) {
    U.bars(b, x, y, w, h, [42, 58, 36, 71, 49, 64], { highlight: 3 });
  };

  A.swatch = function (label, color) {
    return function (b, x, y, w, h) {
      U.rect(b, x, y, w, h - 34, { fill: color, radius: T.R.md, border: T.line, name: 'swatch/' + label });
      U.text(b, x, y + h - 30, w, 16, label, { size: 11, weight: 600, color: T.body });
      U.text(b, x, y + h - 14, w, 14, color, { size: 10, color: T.faint });
    };
  };

  /* a bare text style, so headings and body copy are components too */
  A.textStyle = function (sample, size, weight, color) {
    return function (b, x, y, w, h) {
      U.text(b, x, y, w, h, sample, {
        size: size, weight: weight, color: color || T.ink, tracking: size > 24 ? -0.8 : 0
      });
    };
  };

  A.textarea = function (o) {
    o = o || {};
    return function (b, x, y, w, h) {
      var state = o.state || 'default';
      var accent = U.stateColor(state);
      var boxY = y + 26;
      var boxH = h - 26 - (o.helper === false ? 0 : 26);
      U.text(b, x, y, w, 18, o.label || 'Description', { size: 13, weight: 600, color: T.body });
      U.rect(b, x, boxY, w, boxH, {
        radius: T.R.md,
        fill: state === 'disabled' ? T.lineSoft : T.surface,
        border: accent || T.line,
        borderWidth: accent ? 1.5 : 1,
        name: 'textarea/' + state
      });
      U.text(b, x + 14, boxY + 12, w - 28, boxH - 40, o.value ||
        'Multi line text box for longer form content. Placeholder copy shows the expected tone and length.',
        { size: 14, color: o.value ? T.ink : T.faint, valign: 'top', leading: 1.5 });
      U.rect(b, x + w - 20, boxY + boxH - 20, 12, 12, { fill: 'none', border: T.line, radius: 2, name: 'resize handle' });
      if (o.helper !== false) {
        U.text(b, x, y + h - 18, w - 90, 16, o.helper || 'Markdown supported', { size: 12, color: accent || T.muted });
        U.text(b, x + w - 90, y + h - 18, 90, 16, o.counter || '128 / 500', { size: 12, color: T.faint, align: 'right' });
      }
    };
  };

  A.select = function (o) {
    o = o || {};
    return function (b, x, y, w, h) {
      var state = o.state || 'default';
      var accent = U.stateColor(state);
      var boxY = y + 26;
      var boxH = 44;
      U.text(b, x, y, w, 18, o.label || 'Country', { size: 13, weight: 600, color: T.body });
      U.rect(b, x, boxY, w, boxH, {
        radius: T.R.md,
        fill: state === 'disabled' ? T.lineSoft : T.surface,
        border: accent || T.line,
        borderWidth: accent ? 1.5 : 1,
        name: 'select/' + state
      });
      U.text(b, x + 14, boxY, w - 56, boxH, o.value || 'Select a country',
        { size: 14, color: o.value ? T.ink : T.faint });
      U.icon(b, x + w - 34, boxY + 13, 18, 'chevronDown', accent || T.muted);
      if (o.helper) U.text(b, x, boxY + boxH + 6, w, 16, o.helper, { size: 12, color: accent || T.muted });
    };
  };

  A.choiceError = function (label, helper) {
    return function (b, x, y, w, h) {
      U.rect(b, x, y, 20, 20, { radius: T.R.sm, fill: T.surface, border: T.danger, borderWidth: 1.5, name: 'checkbox/error' });
      U.text(b, x + 32, y, Math.max(20, w - 32), 20, label, { size: 14, color: T.body });
      U.text(b, x, y + 26, w, 16, helper, { size: 12, color: T.danger });
    };
  };

  /* --------------------------------------------------------------- finance */

  /* Sample personal finance data. One shape of truth for every chart below, so
   * the donut, the list and the year view always tell the same story. */
  var SPEND = [
    { name: 'Rent', icon: 'home', amount: 1450, color: T.primary, soft: T.primarySoft },
    { name: 'Groceries', icon: 'cart', amount: 620, color: T.orchid, soft: T.orchidSoft },
    { name: 'Travel', icon: 'globe', amount: 310, color: T.rose, soft: T.roseSoft },
    { name: 'Utilities', icon: 'zap', amount: 240, color: T.info, soft: T.infoSoft },
    { name: 'Entertainment', icon: 'play', amount: 180, color: T.success, soft: T.successSoft },
    { name: 'Others', icon: 'more', amount: 145, color: T.warn, soft: T.warnSoft },
    { name: 'Subscriptions', icon: 'card', amount: 96, color: T.blush, soft: T.blushSoft }
  ];
  var SPEND_TOTAL = SPEND.reduce(function (s, c) { return s + c.amount; }, 0);
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var YEAR = [2680, 2410, 3041, 2890, 3120, 2760, 3380, 2950, 2610, 3240, 3410, 3330];
  var YEAR_TOTAL = YEAR.reduce(function (s, v) { return s + v; }, 0);
  var DAILY = [42, 128, 18, 0, 96, 240, 64, 32, 18, 210, 0, 74, 46, 152, 88,
    26, 0, 340, 62, 18, 44, 96, 130, 0, 58, 22, 184, 70, 36, 92, 48];

  /* a month split by category, with a repeatable wobble so columns differ */
  function monthSplit(monthIndex) {
    var weights = SPEND.map(function (c, j) {
      return (c.amount / SPEND_TOTAL) * (1 + 0.22 * Math.sin(monthIndex + j * 1.7));
    });
    var sum = weights.reduce(function (s, v) { return s + v; }, 0);
    return SPEND.map(function (c, j) {
      return { name: c.name, color: c.color, value: (weights[j] / sum) * YEAR[monthIndex] };
    });
  }

  A.categoryRow = function (cat, o) {
    o = o || {};
    return function (b, x, y, w, h) {
      var pctv = U.pct(cat.amount, SPEND_TOTAL);
      U.rect(b, x, y, 36, 36, { radius: T.R.md, fill: cat.soft, name: 'category chip' });
      U.icon(b, x + 9, y + 9, 18, cat.icon, cat.color);
      U.text(b, x + 48, y, w - 160, 20, cat.name, { size: 14, weight: 600, color: T.ink });
      U.text(b, x + 48, y + 20, w - 160, 16, pctv + '% of spend', { size: 12, color: T.muted });
      U.text(b, x + w - 100, y, 100, 20, U.money(cat.amount), { size: 14, weight: 700, color: T.ink, align: 'right' });
      if (o.bar !== false) {
        U.rect(b, x + w - 100, y + 26, 100, 6, { radius: T.R.pill, fill: T.lineSoft, name: 'share track' });
        U.rect(b, x + w - 100, y + 26, Math.max(6, pctv), 6, { radius: T.R.pill, fill: cat.color, name: 'share fill' });
      }
    };
  };

  A.categoryCard = function (cat, delta) {
    return function (b, x, y, w, h) {
      U.card(b, x, y, w, h, { name: 'category card' });
      U.rect(b, x + 16, y + 16, 36, 36, { radius: T.R.md, fill: cat.soft, name: 'category chip' });
      U.icon(b, x + 25, y + 25, 18, cat.icon, cat.color);
      U.text(b, x + 16, y + 62, w - 32, 18, cat.name, { size: 13, weight: 500, color: T.muted });
      U.text(b, x + 16, y + 82, w - 32, 32, U.money(cat.amount), { size: 24, weight: 700, color: T.ink, tracking: -0.6 });
      var up = delta >= 0;
      U.pill(b, x + 16, y + h - 38, (up ? '+' : '') + delta + '%', {
        bg: up ? T.dangerSoft : T.successSoft, fg: up ? T.danger : T.success,
        height: 22, size: 11, icon: up ? 'trendUp' : 'trendDown', padX: 7
      });
      U.text(b, x + 92, y + h - 38, w - 108, 22, 'vs last month', { size: 11, color: T.faint });
    };
  };

  A.categoryList = function (b, x, y, w, h) {
    U.card(b, x, y, w, h, { name: 'spend by category' });
    U.text(b, x + 20, y + 18, w - 40, 22, 'Spend by category', { size: 15, weight: 700 });
    U.text(b, x + 20, y + 40, w - 40, 18, 'March 2026 · ' + U.money(SPEND_TOTAL) + ' total', { size: 12, color: T.muted });
    SPEND.forEach(function (c, i) {
      A.categoryRow(c)(b, x + 20, y + 74 + i * 46, w - 40, 36);
      if (i < SPEND.length - 1) U.line(b, x + 20, y + 74 + i * 46 + 42, w - 40, T.lineSoft);
    });
  };

  A.spendDonut = function (o) {
    o = o || {};
    return function (b, x, y, w, h) {
      var size = Math.min(w, o.legend ? h - 20 : h) - 8;
      var dx = x + (o.legend ? 8 : (w - size) / 2);
      var dy = y + (h - size) / 2;
      U.donut(b, dx, dy, size, SPEND.map(function (c) {
        return { value: c.amount, color: c.color };
      }), { name: 'chart/spend donut' });
      U.text(b, dx, dy + size / 2 - 26, size, 20, 'March 2026', { size: 11, color: T.faint, align: 'center' });
      U.text(b, dx, dy + size / 2 - 6, size, 30, U.money(SPEND_TOTAL), {
        size: 22, weight: 700, color: T.ink, align: 'center', tracking: -0.5
      });
      U.text(b, dx, dy + size / 2 + 24, size, 18, 'total spend', { size: 11, color: T.muted, align: 'center' });
      if (o.legend) {
        var lx = dx + size + 24;
        SPEND.forEach(function (c, i) {
          var ly = y + 20 + i * 30;
          U.ellipse(b, lx, ly + 5, 10, 10, { fill: c.color, name: 'legend dot' });
          U.text(b, lx + 18, ly, w - (lx - x) - 90, 20, c.name, { size: 13, color: T.body });
          U.text(b, x + w - 90, ly, 70, 20, U.money(c.amount), { size: 13, weight: 600, color: T.ink, align: 'right' });
        });
      }
    };
  };

  A.spendStack = function (b, x, y, w, h) {
    U.text(b, x, y, w - 120, 20, 'March 2026', { size: 13, weight: 600, color: T.body });
    U.text(b, x + w - 120, y, 120, 20, U.money(SPEND_TOTAL), { size: 13, weight: 700, align: 'right' });
    U.stackedBar(b, x, y + 28, w, 20, SPEND.map(function (c) {
      return { name: c.name, value: c.amount, color: c.color };
    }), { radius: 0 });
    U.legend(b, x, y + 56, w, SPEND);
  };

  A.budgetBar = function (cat, budget, o) {
    o = o || {};
    return function (b, x, y, w, h) {
      var pctv = cat.amount / budget;
      var over = pctv > 1;
      var near = !over && pctv >= 0.85;
      var tone = over ? T.danger : near ? T.warn : cat.color;
      U.icon(b, x, y + 2, 18, cat.icon, tone);
      U.text(b, x + 28, y, w - 160, 20, cat.name, { size: 14, weight: 600, color: T.ink });
      U.text(b, x + w - 150, y, 150, 20, U.money(cat.amount) + ' of ' + U.money(budget), {
        size: 13, weight: 600, color: tone, align: 'right'
      });
      U.rect(b, x, y + 28, w, 8, { radius: T.R.pill, fill: T.lineSoft, name: 'budget track' });
      U.rect(b, x, y + 28, Math.max(8, Math.min(1, pctv) * w), 8, { radius: T.R.pill, fill: tone, name: 'budget fill' });
      U.text(b, x, y + 42, w, 16, over
        ? U.money(cat.amount - budget) + ' over budget'
        : U.money(budget - cat.amount) + ' left · ' + Math.round(pctv * 100) + '% used',
        { size: 11, color: over ? T.danger : T.muted });
    };
  };

  A.monthTotal = function (b, x, y, w, h) {
    U.card(b, x, y, w, h, { name: 'month total' });
    U.text(b, x + 20, y + 18, w - 40, 18, 'Spent in March', { size: 13, weight: 500, color: T.muted });
    U.text(b, x + 20, y + 40, w - 40, 40, U.money(SPEND_TOTAL), { size: 30, weight: 700, tracking: -0.8 });
    U.pill(b, x + 20, y + 86, '+8.4%', { bg: T.dangerSoft, fg: T.danger, height: 24, icon: 'trendUp', padX: 8 });
    U.text(b, x + 104, y + 86, w - 124, 24, 'vs February', { size: 12, color: T.faint });
    U.progress(b, x + 20, y + h - 26, w - 40, SPEND_TOTAL / 3400);
    U.text(b, x + 20, y + h - 18, w - 40, 16, U.money(3400 - SPEND_TOTAL) + ' left of ' + U.money(3400) + ' budget',
      { size: 11, color: T.muted });
  };

  A.cashflow = function (b, x, y, w, h) {
    U.card(b, x, y, w, h, { name: 'cash flow' });
    U.text(b, x + 20, y + 18, w - 40, 22, 'March cash flow', { size: 15, weight: 700 });
    var rows = [['Income', 5200, T.success], ['Spent', SPEND_TOTAL, T.danger], ['Saved', 5200 - SPEND_TOTAL, T.primary]];
    var max = 5200;
    rows.forEach(function (r, i) {
      var ry = y + 56 + i * 46;
      U.text(b, x + 20, ry, 90, 18, r[0], { size: 13, color: T.body });
      U.text(b, x + w - 110, ry, 90, 18, U.money(r[1]), { size: 13, weight: 700, align: 'right' });
      U.rect(b, x + 20, ry + 22, w - 40, 8, { radius: T.R.pill, fill: T.lineSoft, name: 'track' });
      U.rect(b, x + 20, ry + 22, Math.max(8, (r[1] / max) * (w - 40)), 8, { radius: T.R.pill, fill: r[2], name: 'fill' });
    });
    U.text(b, x + 20, y + h - 30, w - 40, 18, 'Savings rate ' + U.pct(5200 - SPEND_TOTAL, 5200) + '%',
      { size: 12, weight: 600, color: T.success });
  };

  A.dailySpend = function (b, x, y, w, h) {
    U.card(b, x, y, w, h, { name: 'daily spend' });
    U.text(b, x + 20, y + 18, w - 40, 22, 'Daily spend', { size: 15, weight: 700 });
    U.text(b, x + 20, y + 40, w - 40, 18, 'March 2026 · busiest day ' + U.money(Math.max.apply(null, DAILY)),
      { size: 12, color: T.muted });
    U.bars(b, x + 20, y + 76, w - 40, h - 130, DAILY, { gap: 3, color: T.primarySoft, highlight: 17, highlightColor: T.primary });
    ['1', '8', '15', '22', '31'].forEach(function (d, i) {
      U.text(b, x + 20 + i * ((w - 60) / 4), y + h - 44, 40, 16, d, { size: 11, color: T.faint });
    });
  };

  A.yearBars = function (b, x, y, w, h) {
    U.card(b, x, y, w, h, { name: 'year spend' });
    U.text(b, x + 20, y + 18, w - 40, 22, 'Spend across 2026', { size: 15, weight: 700 });
    U.text(b, x + 20, y + 40, w - 40, 18,
      U.money(YEAR_TOTAL) + ' total · ' + U.money(YEAR_TOTAL / 12) + ' average per month', { size: 12, color: T.muted });
    var cw = w - 40, ch = h - 130, by = y + 76;
    var max = Math.max.apply(null, YEAR);
    var avgY = by + ch - (YEAR_TOTAL / 12 / max) * ch;
    U.bars(b, x + 20, by, cw, ch, YEAR, { gap: 12, color: T.primarySoft, highlight: 10, highlightColor: T.primary });
    U.rect(b, x + 20, avgY, cw, 1.5, { fill: T.rose, name: 'average line' });
    U.text(b, x + w - 90, avgY - 18, 70, 16, 'avg', { size: 11, weight: 600, color: T.rose, align: 'right' });
    MONTHS.forEach(function (m, i) {
      U.text(b, x + 20 + i * (cw / 12), y + h - 44, cw / 12, 16, m, { size: 11, color: T.faint, align: 'center' });
    });
  };

  A.yearStacked = function (b, x, y, w, h) {
    U.card(b, x, y, w, h, { name: 'year spend by category' });
    U.text(b, x + 20, y + 18, w - 40, 22, 'Category mix by month', { size: 15, weight: 700 });
    var cw = w - 40, ch = h - 150, by = y + 66;
    var max = Math.max.apply(null, YEAR);
    var slot = cw / 12, bw = slot - 14;
    MONTHS.forEach(function (m, i) {
      var split = monthSplit(i);
      var colH = (YEAR[i] / max) * ch;
      var cy = by + ch - colH;
      split.forEach(function (s) {
        var sh = (s.value / YEAR[i]) * colH;
        U.rect(b, x + 20 + i * slot, cy, bw, Math.max(2, sh), { fill: s.color, name: 'stack: ' + s.name });
        cy += sh;
      });
      U.text(b, x + 20 + i * slot, by + ch + 8, bw, 16, m, { size: 11, color: T.faint, align: 'center' });
    });
    U.legend(b, x + 20, y + h - 56, w - 40, SPEND);
  };

  A.yearHeatmap = function (b, x, y, w, h) {
    U.card(b, x, y, w, h, { name: 'year heatmap' });
    U.text(b, x + 20, y + 18, w - 40, 22, 'Category by month', { size: 15, weight: 700 });
    U.text(b, x + 20, y + 40, w - 40, 18, 'Darker means a heavier month for that category', { size: 12, color: T.muted });
    var labelW = 108;
    var gx = x + 20 + labelW, gy = y + 82;
    var cellW = (w - 40 - labelW) / 12 - 4;
    var cellH = (h - 120) / SPEND.length - 4;
    MONTHS.forEach(function (m, i) {
      U.text(b, gx + i * (cellW + 4), gy - 20, cellW, 16, m, { size: 10, color: T.faint, align: 'center' });
    });
    SPEND.forEach(function (c, r) {
      U.text(b, x + 20, gy + r * (cellH + 4), labelW - 8, cellH, c.name, { size: 11, color: T.body });
      var vals = MONTHS.map(function (_, i) { return monthSplit(i)[r].value; });
      var max = Math.max.apply(null, vals);
      vals.forEach(function (v, i) {
        U.rect(b, gx + i * (cellW + 4), gy + r * (cellH + 4), cellW, cellH, {
          radius: 4, fill: c.color, opacity: 0.18 + 0.82 * (v / max), name: 'cell ' + c.name + ' ' + MONTHS[i]
        });
      });
    });
  };

  A.categoryTrend = function (cat, values) {
    return function (b, x, y, w, h) {
      U.card(b, x, y, w, h, { name: 'category trend' });
      U.icon(b, x + 20, y + 20, 18, cat.icon, cat.color);
      U.text(b, x + 46, y + 18, w - 66, 22, cat.name + ' across 2026', { size: 15, weight: 700 });
      U.text(b, x + 20, y + 44, w - 40, 18,
        U.money(values.reduce(function (s, v) { return s + v; }, 0)) + ' total · peak ' +
        MONTHS[values.indexOf(Math.max.apply(null, values))], { size: 12, color: T.muted });
      U.polyline(b, x + 20, y + 80, w - 40, h - 130, values, { color: cat.color, area: true, name: 'chart/trend' });
      MONTHS.forEach(function (m, i) {
        U.text(b, x + 20 + i * ((w - 40) / 12), y + h - 40, (w - 40) / 12, 16, m, { size: 10, color: T.faint, align: 'center' });
      });
    };
  };

  A.yearCompare = function (b, x, y, w, h) {
    var last = YEAR.map(function (v, i) { return Math.round(v * (0.86 + 0.06 * Math.sin(i))); });
    U.card(b, x, y, w, h, { name: 'year over year' });
    U.text(b, x + 20, y + 18, w - 40, 22, '2026 vs 2025', { size: 15, weight: 700 });
    U.text(b, x + 20, y + 40, w - 40, 18, 'Spending is up ' +
      U.pct(YEAR_TOTAL - last.reduce(function (s, v) { return s + v; }, 0), last.reduce(function (s, v) { return s + v; }, 0)) +
      '% on last year', { size: 12, color: T.muted });
    U.polyline(b, x + 20, y + 78, w - 40, h - 128, last, { color: T.faint, width: 2, name: 'chart/2025' });
    U.polyline(b, x + 20, y + 78, w - 40, h - 128, YEAR, { color: T.primary, width: 2.5, name: 'chart/2026' });
    U.ellipse(b, x + 20, y + h - 34, 8, 8, { fill: T.primary, name: 'legend dot' });
    U.text(b, x + 34, y + h - 40, 60, 18, '2026', { size: 11, color: T.body });
    U.ellipse(b, x + 96, y + h - 34, 8, 8, { fill: T.faint, name: 'legend dot' });
    U.text(b, x + 110, y + h - 40, 60, 18, '2025', { size: 11, color: T.muted });
  };

  A.yearSummary = function (b, x, y, w, h) {
    var hi = YEAR.indexOf(Math.max.apply(null, YEAR));
    var lo = YEAR.indexOf(Math.min.apply(null, YEAR));
    U.card(b, x, y, w, h, { name: 'year summary' });
    U.text(b, x + 20, y + 18, w - 40, 18, 'Year to date 2026', { size: 13, weight: 500, color: T.muted });
    U.text(b, x + 20, y + 40, w - 40, 40, U.money(YEAR_TOTAL), { size: 30, weight: 700, tracking: -0.8 });
    var rows = [
      ['Average per month', U.money(YEAR_TOTAL / 12)],
      ['Highest month', MONTHS[hi] + ' · ' + U.money(YEAR[hi])],
      ['Lowest month', MONTHS[lo] + ' · ' + U.money(YEAR[lo])],
      ['Savings rate', '38%']
    ];
    rows.forEach(function (r, i) {
      var ry = y + 96 + i * 30;
      U.text(b, x + 20, ry, w - 140, 20, r[0], { size: 13, color: T.body });
      U.text(b, x + w - 140, ry, 120, 20, r[1], { size: 13, weight: 600, color: T.ink, align: 'right' });
      if (i < rows.length - 1) U.line(b, x + 20, ry + 26, w - 40, T.lineSoft);
    });
  };

  A.monthList = function (b, x, y, w, h) {
    U.card(b, x, y, w, h, { name: 'month by month' });
    U.text(b, x + 20, y + 18, w - 40, 22, 'Month by month', { size: 15, weight: 700 });
    var max = Math.max.apply(null, YEAR);
    MONTHS.forEach(function (m, i) {
      var ry = y + 54 + i * 28;
      U.text(b, x + 20, ry, 34, 20, m, { size: 12, color: T.muted });
      U.rect(b, x + 60, ry + 7, w - 160, 6, { radius: T.R.pill, fill: T.lineSoft, name: 'track' });
      U.rect(b, x + 60, ry + 7, Math.max(6, (YEAR[i] / max) * (w - 160)), 6, {
        radius: T.R.pill, fill: i === 10 ? T.primary : T.primarySoft, name: 'bar ' + m
      });
      U.text(b, x + w - 90, ry, 70, 20, U.money(YEAR[i]), { size: 12, weight: 600, align: 'right' });
    });
  };

  A.savingsGoal = function (b, x, y, w, h) {
    var saved = 8400, goal = 12000;
    var size = Math.min(w, h) - 40;
    var dx = x + (w - size) / 2, dy = y + (h - size) / 2;
    U.donut(b, dx, dy, size, [
      { value: saved, color: T.success },
      { value: goal - saved, color: T.lineSoft }
    ], { thickness: 18, gapAngle: 0, name: 'chart/savings ring' });
    U.text(b, dx, dy + size / 2 - 30, size, 20, 'Emergency fund', { size: 11, color: T.faint, align: 'center' });
    U.text(b, dx, dy + size / 2 - 10, size, 32, U.money(saved), {
      size: 22, weight: 700, align: 'center', tracking: -0.5
    });
    U.text(b, dx, dy + size / 2 + 22, size, 18, 'of ' + U.money(goal) + ' · ' + U.pct(saved, goal) + '%',
      { size: 11, color: T.muted, align: 'center' });
  };

  A.txnRow = function (label, cat, amount, when) {
    return function (b, x, y, w, h) {
      U.rect(b, x, y + (h - 36) / 2, 36, 36, { radius: T.R.md, fill: cat.soft, name: 'txn chip' });
      U.icon(b, x + 9, y + (h - 36) / 2 + 9, 18, cat.icon, cat.color);
      U.text(b, x + 48, y + 8, w - 150, 20, label, { size: 14, weight: 600, color: T.ink });
      U.text(b, x + 48, y + 28, w - 150, 16, cat.name + ' · ' + when, { size: 12, color: T.muted });
      U.text(b, x + w - 100, y, 100, h, '-' + U.money(amount), { size: 14, weight: 700, color: T.ink, align: 'right' });
    };
  };

  A.txnList = function (b, x, y, w, h) {
    var txns = [
      ['Whole Foods', SPEND[1], 86, 'Today'],
      ['Netflix', SPEND[6], 15, 'Yesterday'],
      ['City Power', SPEND[3], 124, '12 Mar'],
      ['Indigo flight', SPEND[2], 310, '9 Mar'],
      ['Landlord', SPEND[0], 1450, '1 Mar']
    ];
    U.card(b, x, y, w, h, { name: 'recent transactions' });
    U.text(b, x + 20, y + 18, w - 120, 22, 'Recent transactions', { size: 15, weight: 700 });
    U.text(b, x + w - 90, y + 18, 70, 22, 'See all', { size: 12, weight: 600, color: T.primary, align: 'right' });
    txns.forEach(function (t, i) {
      A.txnRow(t[0], t[1], t[2], t[3])(b, x + 20, y + 54 + i * 56, w - 40, 52);
      if (i < txns.length - 1) U.line(b, x + 20, y + 54 + i * 56 + 53, w - 40, T.lineSoft);
    });
  };

  A.topMerchants = function (b, x, y, w, h) {
    var list = [['Landlord', SPEND[0], 1450], ['Whole Foods', SPEND[1], 268],
      ['Indigo', SPEND[2], 310], ['City Power', SPEND[3], 124], ['Spotify', SPEND[6], 11]];
    var max = 1450;
    U.card(b, x, y, w, h, { name: 'top merchants' });
    U.text(b, x + 20, y + 18, w - 40, 22, 'Top merchants', { size: 15, weight: 700 });
    list.forEach(function (m, i) {
      var ry = y + 56 + i * 44;
      U.text(b, x + 20, ry, w - 120, 18, m[0], { size: 13, weight: 500, color: T.ink });
      U.text(b, x + w - 100, ry, 80, 18, U.money(m[2]), { size: 13, weight: 600, align: 'right' });
      U.rect(b, x + 20, ry + 22, w - 40, 6, { radius: T.R.pill, fill: T.lineSoft, name: 'track' });
      U.rect(b, x + 20, ry + 22, Math.max(6, (m[2] / max) * (w - 40)), 6, {
        radius: T.R.pill, fill: m[1].color, name: 'bar'
      });
    });
  };

  K.financeTemplate = function (b, x, y, w, h) {
    U.rect(b, x, y, w, h, { fill: T.canvas, name: 'app background' });
    var sw = 260;
    K.sidebar(b, x, y, sw, h);
    K.headerDesktop(b, x + sw, y, w - sw, 72);
    var cx = x + sw + 32;
    var cw = w - sw - 64;
    U.text(b, cx, y + 103, 460, 36, 'Personal finance', { size: 26, weight: 700, tracking: -0.6, leading: 1.2 });
    U.text(b, cx, y + 138, 520, 20, 'March 2026 and the year so far', { size: 13, color: T.muted });
    K.tabsSegmented(b, cx + cw - 200, y + 112, 200, 38);

    var col = (cw - 48) / 4;
    A.monthTotal(b, cx, y + 186, col, 150);
    A.categoryCard(SPEND[0], 0)(b, cx + col + 16, y + 186, col, 150);
    A.categoryCard(SPEND[1], 12)(b, cx + (col + 16) * 2, y + 186, col, 150);
    A.categoryCard(SPEND[2], -6)(b, cx + (col + 16) * 3, y + 186, col, 150);

    A.spendDonut({ legend: true })(b, cx, y + 360, cw * 0.46, 320);
    A.categoryList(b, cx + cw * 0.46 + 24, y + 360, cw * 0.54 - 24, 320);

    A.yearStacked(b, cx, y + 704, cw * 0.62 - 12, 340);
    A.yearSummary(b, cx + cw * 0.62 + 12, y + 704, cw * 0.38 - 12, 340);

    A.yearBars(b, cx, y + 1068, cw * 0.62 - 12, 320);
    A.txnList(b, cx + cw * 0.62 + 12, y + 1068, cw * 0.38 - 12, 320);
  };

  /* --------------------------------------------------------------- catalog */

  var CATALOG = [
    { group: 'Foundations', name: 'Color/Indigo', w: 120, h: 96, bg: T.surface, draw: A.swatch('indigo', T.primary) },
    { group: 'Foundations', name: 'Color/Orchid', w: 120, h: 96, bg: T.surface, draw: A.swatch('orchid', T.orchid) },
    { group: 'Foundations', name: 'Color/Rose', w: 120, h: 96, bg: T.surface, draw: A.swatch('rose', T.rose) },
    { group: 'Foundations', name: 'Color/Blush', w: 120, h: 96, bg: T.surface, draw: A.swatch('blush', T.blush) },
    { group: 'Foundations', name: 'Color/Success', w: 120, h: 96, bg: T.surface, draw: A.swatch('success', T.success) },
    { group: 'Foundations', name: 'Color/Danger', w: 120, h: 96, bg: T.surface, draw: A.swatch('danger', T.danger) },
    { group: 'Foundations', name: 'Color/Warn', w: 120, h: 96, bg: T.surface, draw: A.swatch('warn', T.warn) },
    { group: 'Foundations', name: 'Color/Info', w: 120, h: 96, bg: T.surface, draw: A.swatch('info', T.info) },
    { group: 'Foundations', name: 'Color/Ink', w: 120, h: 96, bg: T.surface, draw: A.swatch('ink', T.ink) },
    { group: 'Foundations', name: 'Color/Body', w: 120, h: 96, bg: T.surface, draw: A.swatch('body', T.body) },
    { group: 'Foundations', name: 'Color/Muted', w: 120, h: 96, bg: T.surface, draw: A.swatch('muted', T.muted) },
    { group: 'Foundations', name: 'Color/Faint', w: 120, h: 96, bg: T.surface, draw: A.swatch('faint', T.faint) },
    { group: 'Foundations', name: 'Color/Line', w: 120, h: 96, bg: T.surface, draw: A.swatch('line', T.line) },
    { group: 'Foundations', name: 'Color/Canvas', w: 120, h: 96, bg: T.surface, draw: A.swatch('canvas', T.canvas) },
    { group: 'Text', name: 'Heading/Display', w: 420, h: 68, bg: T.surface, draw: A.textStyle('Build faster', 48, 700) },
    { group: 'Text', name: 'Heading/H1', w: 420, h: 46, bg: T.surface, draw: A.textStyle('Section headline', 32, 700) },
    { group: 'Text', name: 'Heading/H2', w: 420, h: 36, bg: T.surface, draw: A.textStyle('Subsection headline', 24, 700) },
    { group: 'Text', name: 'Heading/H3', w: 420, h: 28, bg: T.surface, draw: A.textStyle('Card title', 18, 600) },
    { group: 'Text', name: 'Heading/H4', w: 420, h: 24, bg: T.surface, draw: A.textStyle('Group label', 16, 600) },
    { group: 'Text', name: 'Text/Body large', w: 420, h: 24, bg: T.surface, draw: A.textStyle('Comfortable reading size for marketing copy.', 16, 400) },
    { group: 'Text', name: 'Text/Primary', w: 420, h: 22, bg: T.surface, draw: A.textStyle('Primary text on the default surface.', 14, 400, T.ink) },
    { group: 'Text', name: 'Text/Secondary', w: 420, h: 22, bg: T.surface, draw: A.textStyle('Secondary text for supporting copy.', 14, 400, T.body) },
    { group: 'Text', name: 'Text/Muted', w: 420, h: 22, bg: T.surface, draw: A.textStyle('Muted text for metadata.', 14, 400, T.muted) },
    { group: 'Text', name: 'Text/Disabled', w: 420, h: 22, bg: T.surface, draw: A.textStyle('Disabled text, not interactive.', 14, 400, T.faint) },
    { group: 'Text', name: 'Text/Link', w: 420, h: 22, bg: T.surface, draw: A.textStyle('Inline link text', 14, 600, T.primary) },
    { group: 'Text', name: 'Text/Error', w: 420, h: 20, bg: T.surface, draw: A.textStyle('Enter a valid email address', 12, 500, T.danger) },
    { group: 'Text', name: 'Text/Warning', w: 420, h: 20, bg: T.surface, draw: A.textStyle('This plan expires in 3 days', 12, 500, T.warn) },
    { group: 'Text', name: 'Text/Success', w: 420, h: 20, bg: T.surface, draw: A.textStyle('Looks good', 12, 500, T.success) },
    { group: 'Text', name: 'Text/Caption', w: 420, h: 20, bg: T.surface, draw: A.textStyle('Helper text and metadata', 12, 500, T.muted) },
    { group: 'Text', name: 'Text/Overline', w: 420, h: 20, bg: T.surface, draw: A.textStyle('EYEBROW LABEL', 11, 700, T.primary) },

    { group: 'Canvas', name: 'Canvas/Desktop 1440', w: 1440, h: 2400, bg: T.surface, draw: A.canvas({}) },
    { group: 'Canvas', name: 'Canvas/Desktop 1280', w: 1280, h: 2400, bg: T.surface, draw: A.canvas({}) },
    { group: 'Canvas', name: 'Canvas/Laptop 1024', w: 1024, h: 2000, bg: T.surface, draw: A.canvas({}) },
    { group: 'Canvas', name: 'Canvas/Tablet 768', w: 768, h: 1800, bg: T.surface, draw: A.canvas({}) },
    { group: 'Canvas', name: 'Canvas/Mobile 390', w: 390, h: 1600, bg: T.surface, draw: A.canvas({}) },
    { group: 'Canvas', name: 'Canvas/Content 1200', w: 1200, h: 1800, bg: T.surface, draw: A.canvas({ gap: 48, padY: 64, padX: 0 }) },
    { group: 'Canvas', name: 'Canvas/Dashboard content 1180', w: 1180, h: 1600, bg: T.canvas, draw: A.canvas({ gap: 24, padY: 32, padX: 32 }) },
    { group: 'Canvas', name: 'Canvas/Stack 360', w: 360, h: 600, bg: T.canvas, draw: A.canvas({ gap: 16, padY: 16, padX: 16 }) },
    { group: 'Canvas', name: 'Screen/Desktop 1920x1080', w: 1920, h: 1080, bg: T.surface, draw: A.screen({}) },
    { group: 'Canvas', name: 'Screen/Laptop 1440x900', w: 1440, h: 900, bg: T.surface, draw: A.screen({}) },
    { group: 'Canvas', name: 'Screen/Laptop 1280x800', w: 1280, h: 800, bg: T.surface, draw: A.screen({}) },
    { group: 'Canvas', name: 'Screen/Tablet 834x1194', w: 834, h: 1194, bg: T.surface, draw: A.screen({}) },
    { group: 'Canvas', name: 'Screen/Tablet 768x1024', w: 768, h: 1024, bg: T.surface, draw: A.screen({}) },
    { group: 'Canvas', name: 'Screen/Mobile 390x844', w: 390, h: 844, bg: T.surface, draw: A.screen({}) },
    { group: 'Canvas', name: 'Screen/Mobile 360x640', w: 360, h: 640, bg: T.surface, draw: A.screen({}) },

    { group: 'Canvas', name: 'Canvas/Grid 12 column', w: 1440, h: 900, bg: T.surface, draw: A.columnGrid(12, 24, 120) },
    { group: 'Canvas', name: 'Canvas/Grid 4 column mobile', w: 390, h: 720, bg: T.surface, draw: A.columnGrid(4, 16, 20) },

    { group: 'Base', name: 'Base/Card', w: 320, h: 200, bg: T.canvas, draw: A.card({}) },
    { group: 'Base', name: 'Base/Card raised', w: 320, h: 200, bg: T.canvas, draw: A.card({ fill: T.raised, border: 'none' }) },
    { group: 'Base', name: 'Base/Card small radius', w: 320, h: 200, bg: T.canvas, draw: A.card({ radius: T.R.md }) },
    { group: 'Base', name: 'Base/Image placeholder', w: 320, h: 200, bg: T.canvas, draw: A.image({}) },
    { group: 'Base', name: 'Base/Divider horizontal', w: 320, h: 8, bg: T.surface, draw: A.divider(false) },
    { group: 'Base', name: 'Base/Divider vertical', w: 8, h: 200, bg: T.surface, draw: A.divider(true) },
    { group: 'Base', name: 'Base/Sparkline', w: 240, h: 64, bg: T.surface, draw: A.sparkline },
    { group: 'Base', name: 'Base/Bar group', w: 240, h: 120, bg: T.surface, draw: A.barGroup },

    { group: 'Buttons', name: 'Button/Primary', w: 132, h: 44, bg: T.surface, draw: A.button('Primary', { variant: 'primary' }) },
    { group: 'Buttons', name: 'Button/Secondary', w: 132, h: 44, bg: T.surface, draw: A.button('Secondary', { variant: 'secondary' }) },
    { group: 'Buttons', name: 'Button/Soft', w: 132, h: 44, bg: T.surface, draw: A.button('Soft', { variant: 'soft' }) },
    { group: 'Buttons', name: 'Button/Ghost', w: 132, h: 44, bg: T.surface, draw: A.button('Ghost', { variant: 'ghost' }) },
    { group: 'Buttons', name: 'Button/Danger', w: 132, h: 44, bg: T.surface, draw: A.button('Delete', { variant: 'danger' }) },
    { group: 'Buttons', name: 'Button/Dark', w: 132, h: 44, bg: T.surface, draw: A.button('Dark', { variant: 'dark' }) },
    { group: 'Buttons', name: 'Button/Disabled', w: 132, h: 44, bg: T.surface, draw: A.button('Disabled', { disabled: true }) },
    { group: 'Buttons', name: 'Button/Small', w: 104, h: 34, bg: T.surface, draw: A.button('Small', { size: 'sm' }) },
    { group: 'Buttons', name: 'Button/Large', w: 168, h: 52, bg: T.surface, draw: A.button('Large', { size: 'lg' }) },
    { group: 'Buttons', name: 'Button/Icon left', w: 168, h: 44, bg: T.surface, draw: A.button('New report', { icon: 'plus' }) },
    { group: 'Buttons', name: 'Button/Icon right', w: 168, h: 44, bg: T.surface, draw: A.button('Continue', { variant: 'secondary', icon: 'arrowRight', iconSide: 'right' }) },
    { group: 'Buttons', name: 'Button/Full width', w: 320, h: 44, bg: T.surface, draw: A.button('Continue', { variant: 'primary' }) },
    { group: 'Buttons', name: 'Button/Pill', w: 148, h: 44, bg: T.surface, draw: A.button('Subscribe', { radius: T.R.pill }) },
    { group: 'Buttons', name: 'Button/Back', w: 132, h: 44, bg: T.surface, draw: A.button('Back', { variant: 'ghost', icon: 'chevronLeft' }) },
    { group: 'Buttons', name: 'Button/Cancel', w: 140, h: 44, bg: T.surface, draw: A.button('Cancel', { variant: 'secondary', icon: 'chevronLeft' }) },
    { group: 'Buttons', name: 'Button/Close', w: 132, h: 44, bg: T.surface, draw: A.button('Close', { variant: 'secondary', icon: 'x' }) },
    { group: 'Buttons', name: 'Button/Save', w: 132, h: 44, bg: T.surface, draw: A.button('Save', { variant: 'primary', icon: 'check' }) },
    { group: 'Buttons', name: 'Button/Next', w: 132, h: 44, bg: T.surface, draw: A.button('Next', { variant: 'primary', icon: 'chevronRight', iconSide: 'right' }) },
    { group: 'Buttons', name: 'Button/Text link', w: 120, h: 24, bg: T.surface, draw: A.button('Learn more', { variant: 'ghost', size: 'sm', height: 24 }) },
    { group: 'Buttons', name: 'Button/Text link arrow', w: 148, h: 24, bg: T.surface, draw: A.button('Learn more', { variant: 'ghost', size: 'sm', height: 24, icon: 'arrowRight', iconSide: 'right' }) },
    { group: 'Buttons', name: 'Button/Icon only', w: 44, h: 44, bg: T.surface, draw: A.iconButton('settings') },
    { group: 'Buttons', name: 'Button/Icon only close', w: 44, h: 44, bg: T.surface, draw: A.iconButton('x') },
    { group: 'Buttons', name: 'Button/Icon only more', w: 44, h: 44, bg: T.surface, draw: A.iconButton('more') },
    { group: 'Buttons', name: 'Button/Icon only round', w: 44, h: 44, bg: T.surface, draw: A.iconButton('plus', { radius: T.R.pill }) },

    { group: 'Badges', name: 'Badge/Success', w: 88, h: 26, bg: T.surface, draw: A.pill('Active', { bg: T.successSoft, fg: T.success }) },
    { group: 'Badges', name: 'Badge/Warning', w: 92, h: 26, bg: T.surface, draw: A.pill('Pending', { bg: T.warnSoft, fg: T.warn }) },
    { group: 'Badges', name: 'Badge/Danger', w: 84, h: 26, bg: T.surface, draw: A.pill('Failed', { bg: T.dangerSoft, fg: T.danger }) },
    { group: 'Badges', name: 'Badge/Neutral', w: 80, h: 26, bg: T.surface, draw: A.pill('Draft', { bg: T.lineSoft, fg: T.muted }) },
    { group: 'Badges', name: 'Badge/Brand', w: 72, h: 26, bg: T.surface, draw: A.pill('New', { bg: T.primarySoft, fg: T.primary }) },
    { group: 'Badges', name: 'Badge/Count dot', w: 26, h: 26, bg: T.surface, draw: A.pill('3', { bg: T.danger, fg: T.white }) },
    { group: 'Badges', name: 'Badge/Count overflow', w: 52, h: 26, bg: T.surface, draw: A.pill('99+', { bg: T.primary, fg: T.white }) },
    { group: 'Badges', name: 'Tag/Outline', w: 88, h: 26, bg: T.surface, draw: A.pill('Design', { bg: T.surface, fg: T.body, border: T.line, radius: T.R.sm }) },
    { group: 'Badges', name: 'Tag/Removable', w: 116, h: 26, bg: T.surface, draw: A.tag('Removable', { bg: T.lineSoft, fg: T.body, radius: T.R.sm }) },
    { group: 'Badges', name: 'Delta/Up', w: 96, h: 26, bg: T.surface, draw: A.pill('+12.4%', { bg: T.successSoft, fg: T.success, icon: 'trendUp', padX: 8 }) },
    { group: 'Badges', name: 'Delta/Down', w: 88, h: 26, bg: T.surface, draw: A.pill('-3.1%', { bg: T.dangerSoft, fg: T.danger, icon: 'trendDown', padX: 8 }) },

    { group: 'Avatars', name: 'Avatar/24', w: 24, h: 24, bg: T.surface, draw: A.avatar({ initials: 'MT', tone: 0 }) },
    { group: 'Avatars', name: 'Avatar/32', w: 32, h: 32, bg: T.surface, draw: A.avatar({ initials: 'MT', tone: 1 }) },
    { group: 'Avatars', name: 'Avatar/40', w: 40, h: 40, bg: T.surface, draw: A.avatar({ initials: 'MT', tone: 2 }) },
    { group: 'Avatars', name: 'Avatar/48', w: 48, h: 48, bg: T.surface, draw: A.avatar({ initials: 'MT', tone: 3 }) },
    { group: 'Avatars', name: 'Avatar/Ring', w: 40, h: 40, bg: T.surface, draw: A.avatar({ initials: 'AB', tone: 1, ring: true }) },
    { group: 'Avatars', name: 'Avatar/Presence', w: 44, h: 44, bg: T.surface, draw: A.avatarPresence({ initials: 'MT', tone: 0 }) },
    { group: 'Avatars', name: 'Avatar/Overflow', w: 36, h: 36, bg: T.surface, draw: A.avatarOverflow },
    { group: 'Avatars', name: 'Avatar/Stack', w: 88, h: 36, bg: T.surface, draw: A.avatarStack },

    { group: 'Fields', name: 'Text field/Default', w: 320, h: 98, bg: T.surface, draw: A.field({ label: 'Email', placeholder: 'you@company.com', helper: 'We never share your email' }) },
    { group: 'Fields', name: 'Text field/Focus', w: 320, h: 98, bg: T.surface, draw: A.field({ label: 'Email', value: 'mohan@northwind.io', state: 'focus', helper: 'Typing…' }) },
    { group: 'Fields', name: 'Text field/Filled', w: 320, h: 98, bg: T.surface, draw: A.field({ label: 'Email', value: 'mohan@northwind.io', helper: ' ' }) },
    { group: 'Fields', name: 'Text field/Error', w: 320, h: 98, bg: T.surface, draw: A.field({ label: 'Email', value: 'mohan@', state: 'error', helper: 'Enter a valid email address' }) },
    { group: 'Fields', name: 'Text field/Disabled', w: 320, h: 98, bg: T.surface, draw: A.field({ label: 'Email', value: 'locked@company.com', state: 'disabled', helper: 'Managed by your admin' }) },
    { group: 'Fields', name: 'Text field/With icons', w: 320, h: 98, bg: T.surface, draw: A.field({ label: 'Search', placeholder: 'Search customers', icon: 'search', trailingIcon: 'x', helper: 'Leading and trailing slots' }) },
    { group: 'Fields', name: 'Text field/Valid', w: 320, h: 98, bg: T.surface, draw: A.field({ label: 'Email', value: 'mohan@northwind.io', state: 'success', helper: 'Looks good' }) },
    { group: 'Fields', name: 'Text field/Warning', w: 320, h: 98, bg: T.surface, draw: A.field({ label: 'Email', value: 'mohan@northwind.co', state: 'warning', helper: 'Did you mean .io?' }) },
    { group: 'Fields', name: 'Text field/Required', w: 320, h: 98, bg: T.surface, draw: A.field({ label: 'Email *', placeholder: 'you@company.com', state: 'error', helper: 'This field is required' }) },
    { group: 'Fields', name: 'Textarea/Default', w: 420, h: 220, bg: T.surface, draw: A.textarea({}) },
    { group: 'Fields', name: 'Textarea/Error', w: 420, h: 220, bg: T.surface, draw: A.textarea({ state: 'error', value: 'Too short.', helper: 'Add at least 40 characters', counter: '10 / 500' }) },
    { group: 'Fields', name: 'Textarea/Valid', w: 420, h: 220, bg: T.surface, draw: A.textarea({ state: 'success', helper: 'Saved', counter: '128 / 500' }) },
    { group: 'Fields', name: 'Dropdown/Closed', w: 320, h: 96, bg: T.surface, draw: A.select({}) },
    { group: 'Fields', name: 'Dropdown/Error', w: 320, h: 96, bg: T.surface, draw: A.select({ state: 'error', helper: 'Pick a country to continue' }) },
    { group: 'Fields', name: 'Dropdown/Valid', w: 320, h: 96, bg: T.surface, draw: A.select({ state: 'success', value: 'India', helper: 'Looks good' }) },
    { group: 'Fields', name: 'Dropdown/Disabled', w: 320, h: 96, bg: T.surface, draw: A.select({ state: 'disabled', value: 'Locked by admin' }) },
    { group: 'Fields', name: 'Dropdown/Open', w: 320, h: 380, bg: T.surface, draw: K.dropdownOpen },
    { group: 'Fields', name: 'Search/Bar', w: 480, h: 80, bg: T.surface, draw: K.searchBar },
    { group: 'Fields', name: 'Date picker/Calendar', w: 340, h: 380, bg: T.canvas, draw: K.datePicker },
    { group: 'Fields', name: 'Upload/Dropzone', w: 480, h: 240, bg: T.surface, draw: K.uploadZone },
    { group: 'Fields', name: 'Form/Login', w: 440, h: 620, bg: T.canvas, draw: K.loginForm },

    { group: 'Choice', name: 'Checkbox/Checked', w: 240, h: 24, bg: T.surface, draw: A.checkbox('checked', 'Email notifications') },
    { group: 'Choice', name: 'Checkbox/Unchecked', w: 240, h: 24, bg: T.surface, draw: A.checkbox('default', 'SMS notifications') },
    { group: 'Choice', name: 'Checkbox/Mixed', w: 240, h: 24, bg: T.surface, draw: A.checkbox('mixed', 'Select all (partial)') },
    { group: 'Choice', name: 'Checkbox/Disabled', w: 240, h: 24, bg: T.surface, draw: A.checkbox('disabled', 'Locked option') },
    { group: 'Choice', name: 'Checkbox/Bare', w: 20, h: 20, bg: T.surface, draw: A.checkbox('checked', null) },
    { group: 'Choice', name: 'Checkbox/Error', w: 260, h: 44, bg: T.surface, draw: A.choiceError('Accept the terms', 'You must accept before continuing') },
    { group: 'Choice', name: 'Radio/Checked', w: 240, h: 24, bg: T.surface, draw: A.radio('checked', 'Monthly billing') },
    { group: 'Choice', name: 'Radio/Unchecked', w: 240, h: 24, bg: T.surface, draw: A.radio('default', 'Annual billing (save 20%)') },
    { group: 'Choice', name: 'Radio/Disabled', w: 240, h: 24, bg: T.surface, draw: A.radio('disabled', 'Custom invoice') },
    { group: 'Choice', name: 'Radio/Bare', w: 20, h: 20, bg: T.surface, draw: A.radio('checked', null) },
    { group: 'Choice', name: 'Toggle/On', w: 220, h: 24, bg: T.surface, draw: A.toggle(true, 'Two factor auth') },
    { group: 'Choice', name: 'Toggle/Off', w: 220, h: 24, bg: T.surface, draw: A.toggle(false, 'Beta features') },
    { group: 'Choice', name: 'Toggle/Bare on', w: 44, h: 24, bg: T.surface, draw: A.toggle(true, null) },
    { group: 'Choice', name: 'Toggle/Bare off', w: 44, h: 24, bg: T.surface, draw: A.toggle(false, null) },
    { group: 'Choice', name: 'Slider/Range', w: 320, h: 56, bg: T.surface, draw: A.slider },

    { group: 'Indicators', name: 'Progress/Bar', w: 320, h: 8, bg: T.surface, draw: A.progress(0.68) },
    { group: 'Indicators', name: 'Progress/With labels', w: 320, h: 30, bg: T.surface, draw: A.progressLabelled },
    { group: 'Indicators', name: 'Stepper/Three steps', w: 520, h: 74, bg: T.surface, draw: A.stepper },
    { group: 'Indicators', name: 'Overlay/Tooltip', w: 168, h: 46, bg: T.surface, draw: A.tooltip },
    { group: 'Indicators', name: 'Overlay/Popover', w: 224, h: 180, bg: T.canvas, draw: A.popover },

    { group: 'Menu', name: 'Menu item/Default', w: 236, h: 40, bg: T.surface, draw: A.menuItem('Dashboard', 'home') },
    { group: 'Menu', name: 'Menu item/Active', w: 236, h: 40, bg: T.surface, draw: A.menuItem('Dashboard', 'home', { state: 'active' }) },
    { group: 'Menu', name: 'Menu item/Active with bar', w: 236, h: 40, bg: T.surface, draw: A.menuItem('Dashboard', 'home', { state: 'active', bar: true }) },
    { group: 'Menu', name: 'Menu item/Hover', w: 236, h: 40, bg: T.surface, draw: A.menuItem('Dashboard', 'home', { state: 'hover' }) },
    { group: 'Menu', name: 'Menu item/Disabled', w: 236, h: 40, bg: T.surface, draw: A.menuItem('Dashboard', 'home', { state: 'disabled' }) },
    { group: 'Menu', name: 'Menu item/With badge', w: 236, h: 40, bg: T.surface, draw: A.menuItem('Inbox', 'inbox', { badge: '12' }) },
    { group: 'Menu', name: 'Menu item/Expandable', w: 236, h: 40, bg: T.surface, draw: A.menuItem('Reports', 'chart', { chevron: 'chevronRight' }) },
    { group: 'Menu', name: 'Menu item/Expanded', w: 236, h: 40, bg: T.surface, draw: A.menuItem('Reports', 'chart', { chevron: 'chevronDown', state: 'active' }) },
    { group: 'Menu', name: 'Menu item/Sub item', w: 236, h: 36, bg: T.surface, draw: A.menuItem('Monthly revenue', null, { indent: true }) },
    { group: 'Menu', name: 'Menu item/Add new', w: 236, h: 40, bg: T.surface, draw: A.menuAddItem('Add item') },
    { group: 'Menu', name: 'Menu item/Section label', w: 236, h: 20, bg: T.surface, draw: A.menuLabel('Workspace') },
    { group: 'Menu', name: 'Menu item/Divider', w: 236, h: 8, bg: T.surface, draw: A.divider(false) },
    { group: 'Menu', name: 'Menu item/Rail', w: 44, h: 44, bg: T.surface, draw: A.menuRailItem('home') },
    { group: 'Menu', name: 'Menu item/Rail active', w: 44, h: 44, bg: T.surface, draw: A.menuRailItem('home', { state: 'active' }) },

    { group: 'Menu', name: 'Menu item/Dashboard', w: 236, h: 40, bg: T.surface, draw: A.menuItem('Dashboard', 'home') },
    { group: 'Menu', name: 'Menu item/Analytics', w: 236, h: 40, bg: T.surface, draw: A.menuItem('Analytics', 'chart') },
    { group: 'Menu', name: 'Menu item/Orders', w: 236, h: 40, bg: T.surface, draw: A.menuItem('Orders', 'cart') },
    { group: 'Menu', name: 'Menu item/Customers', w: 236, h: 40, bg: T.surface, draw: A.menuItem('Customers', 'users') },
    { group: 'Menu', name: 'Menu item/Products', w: 236, h: 40, bg: T.surface, draw: A.menuItem('Products', 'grid') },
    { group: 'Menu', name: 'Menu item/Billing', w: 236, h: 40, bg: T.surface, draw: A.menuItem('Billing', 'card') },
    { group: 'Menu', name: 'Menu item/Team', w: 236, h: 40, bg: T.surface, draw: A.menuItem('Team', 'user') },
    { group: 'Menu', name: 'Menu item/Inbox', w: 236, h: 40, bg: T.surface, draw: A.menuItem('Inbox', 'inbox') },
    { group: 'Menu', name: 'Menu item/Calendar', w: 236, h: 40, bg: T.surface, draw: A.menuItem('Calendar', 'calendar') },
    { group: 'Menu', name: 'Menu item/Messages', w: 236, h: 40, bg: T.surface, draw: A.menuItem('Messages', 'mail') },
    { group: 'Menu', name: 'Menu item/Notifications', w: 236, h: 40, bg: T.surface, draw: A.menuItem('Notifications', 'bell', { badge: '3' }) },
    { group: 'Menu', name: 'Menu item/Integrations', w: 236, h: 40, bg: T.surface, draw: A.menuItem('Integrations', 'zap') },
    { group: 'Menu', name: 'Menu item/Security', w: 236, h: 40, bg: T.surface, draw: A.menuItem('Security', 'shield') },
    { group: 'Menu', name: 'Menu item/Uploads', w: 236, h: 40, bg: T.surface, draw: A.menuItem('Uploads', 'upload') },
    { group: 'Menu', name: 'Menu item/Favourites', w: 236, h: 40, bg: T.surface, draw: A.menuItem('Favourites', 'star') },
    { group: 'Menu', name: 'Menu item/Help', w: 236, h: 40, bg: T.surface, draw: A.menuItem('Help centre', 'info') },
    { group: 'Menu', name: 'Menu item/Settings', w: 236, h: 40, bg: T.surface, draw: A.menuItem('Settings', 'settings') },
    { group: 'Menu', name: 'Menu item/Log out', w: 236, h: 40, bg: T.surface, draw: A.menuItem('Log out', 'logout') },

    { group: 'Menu', name: 'Menu option/Default', w: 268, h: 34, bg: T.surface, draw: A.menuOption('Duplicate') },
    { group: 'Menu', name: 'Menu option/Hover', w: 268, h: 34, bg: T.surface, draw: A.menuOption('Duplicate', { state: 'hover' }) },
    { group: 'Menu', name: 'Menu option/Selected', w: 268, h: 34, bg: T.surface, draw: A.menuOption('India', { state: 'selected' }) },
    { group: 'Menu', name: 'Menu option/Disabled', w: 268, h: 34, bg: T.surface, draw: A.menuOption('Move to archive', { state: 'disabled' }) },
    { group: 'Menu', name: 'Menu option/Danger', w: 268, h: 34, bg: T.surface, draw: A.menuOption('Delete report', { state: 'danger', icon: 'x' }) },
    { group: 'Menu', name: 'Menu option/With icon', w: 268, h: 34, bg: T.surface, draw: A.menuOption('Export CSV', { icon: 'upload' }) },
    { group: 'Menu', name: 'Menu option/With shortcut', w: 268, h: 34, bg: T.surface, draw: A.menuOption('New report', { icon: 'plus', shortcut: 'Ctrl N' }) },

    { group: 'Menu', name: 'Nav link/Default', w: 110, h: 40, bg: T.surface, draw: A.navLink('Pricing') },
    { group: 'Menu', name: 'Nav link/Active', w: 110, h: 40, bg: T.surface, draw: A.navLink('Product', { state: 'active' }) },
    { group: 'Menu', name: 'Nav link/Disabled', w: 110, h: 40, bg: T.surface, draw: A.navLink('Soon', { state: 'disabled' }) },

    { group: 'Navigation', name: 'Nav/Header desktop', w: 1440, h: 72, bg: T.surface, draw: K.headerDesktop },
    { group: 'Navigation', name: 'Nav/Header mobile hamburger', w: 390, h: 64, bg: T.surface, draw: K.headerMobile },
    { group: 'Navigation', name: 'Nav/Mobile drawer open', w: 390, h: 640, bg: T.surface, draw: K.mobileDrawer },
    { group: 'Navigation', name: 'Nav/Sidebar', w: 260, h: 640, bg: T.surface, draw: K.sidebar },
    { group: 'Navigation', name: 'Nav/Tabs underline', w: 560, h: 56, bg: T.surface, draw: K.tabsUnderline },
    { group: 'Navigation', name: 'Nav/Tabs segmented', w: 360, h: 44, bg: T.surface, draw: K.tabsSegmented },
    { group: 'Navigation', name: 'Nav/Breadcrumbs', w: 420, h: 32, bg: T.surface, draw: K.breadcrumbs },
    { group: 'Navigation', name: 'Nav/Pagination', w: 380, h: 40, bg: T.surface, draw: K.pagination },
    { group: 'Navigation', name: 'Nav/Footer', w: 1440, h: 320, bg: T.canvas, draw: K.footer },

    { group: 'Data', name: 'KPI/Card basic', w: 280, h: 132, bg: T.canvas, draw: K.kpiBasic },
    { group: 'Data', name: 'KPI/Card sparkline', w: 280, h: 170, bg: T.canvas, draw: K.kpiSparkline },
    { group: 'Data', name: 'KPI/Card with icon', w: 300, h: 150, bg: T.canvas, draw: K.kpiIcon },
    { group: 'Data', name: 'Data/Table', w: 940, h: 440, bg: T.canvas, draw: K.table },
    { group: 'Data', name: 'Data/Bar chart card', w: 560, h: 340, bg: T.canvas, draw: K.chartBar },
    { group: 'Data', name: 'Data/Line chart card', w: 560, h: 340, bg: T.canvas, draw: K.chartLine },
    { group: 'Data', name: 'Data/Activity feed', w: 400, h: 320, bg: T.canvas, draw: K.activityFeed },
    { group: 'Data', name: 'Data/Empty state', w: 560, h: 300, bg: T.surface, draw: K.emptyState },

    { group: 'Finance', name: 'Spend/Month total', w: 300, h: 170, bg: T.canvas, draw: A.monthTotal },
    { group: 'Finance', name: 'Spend/Cash flow', w: 340, h: 220, bg: T.canvas, draw: A.cashflow },
    { group: 'Finance', name: 'Spend/Category row', w: 360, h: 36, bg: T.surface, draw: A.categoryRow(SPEND[1]) },
    { group: 'Finance', name: 'Spend/Category list', w: 380, h: 420, bg: T.canvas, draw: A.categoryList },
    { group: 'Finance', name: 'Spend/Donut', w: 300, h: 300, bg: T.canvas, draw: A.spendDonut({}) },
    { group: 'Finance', name: 'Spend/Donut with legend', w: 560, h: 300, bg: T.canvas, draw: A.spendDonut({ legend: true }) },
    { group: 'Finance', name: 'Spend/Stacked bar', w: 520, h: 104, bg: T.surface, draw: A.spendStack },
    { group: 'Finance', name: 'Spend/Daily bars', w: 560, h: 280, bg: T.canvas, draw: A.dailySpend },
    { group: 'Finance', name: 'Spend/Savings goal', w: 260, h: 260, bg: T.canvas, draw: A.savingsGoal },
    { group: 'Finance', name: 'Spend/Top merchants', w: 360, h: 280, bg: T.canvas, draw: A.topMerchants },
    { group: 'Finance', name: 'Spend/Transaction row', w: 380, h: 52, bg: T.surface, draw: A.txnRow('Whole Foods', SPEND[1], 86, 'Today') },
    { group: 'Finance', name: 'Spend/Transaction list', w: 400, h: 350, bg: T.canvas, draw: A.txnList },

    { group: 'Finance', name: 'Spend card/Rent', w: 240, h: 160, bg: T.canvas, draw: A.categoryCard(SPEND[0], 0) },
    { group: 'Finance', name: 'Spend card/Groceries', w: 240, h: 160, bg: T.canvas, draw: A.categoryCard(SPEND[1], 12) },
    { group: 'Finance', name: 'Spend card/Travel', w: 240, h: 160, bg: T.canvas, draw: A.categoryCard(SPEND[2], -6) },
    { group: 'Finance', name: 'Spend card/Utilities', w: 240, h: 160, bg: T.canvas, draw: A.categoryCard(SPEND[3], 4) },
    { group: 'Finance', name: 'Spend card/Entertainment', w: 240, h: 160, bg: T.canvas, draw: A.categoryCard(SPEND[4], -18) },
    { group: 'Finance', name: 'Spend card/Others', w: 240, h: 160, bg: T.canvas, draw: A.categoryCard(SPEND[5], 3) },
    { group: 'Finance', name: 'Spend card/Subscriptions', w: 240, h: 160, bg: T.canvas, draw: A.categoryCard(SPEND[6], 22) },

    { group: 'Finance', name: 'Budget/On track', w: 360, h: 60, bg: T.surface, draw: A.budgetBar(SPEND[1], 800) },
    { group: 'Finance', name: 'Budget/Near limit', w: 360, h: 60, bg: T.surface, draw: A.budgetBar(SPEND[2], 340) },
    { group: 'Finance', name: 'Budget/Over', w: 360, h: 60, bg: T.surface, draw: A.budgetBar(SPEND[0], 1300) },

    { group: 'Finance', name: 'Year/Summary', w: 320, h: 240, bg: T.canvas, draw: A.yearSummary },
    { group: 'Finance', name: 'Year/Monthly bars', w: 640, h: 320, bg: T.canvas, draw: A.yearBars },
    { group: 'Finance', name: 'Year/Stacked by category', w: 660, h: 340, bg: T.canvas, draw: A.yearStacked },
    { group: 'Finance', name: 'Year/Category heatmap', w: 720, h: 300, bg: T.canvas, draw: A.yearHeatmap },
    { group: 'Finance', name: 'Year/Month list', w: 360, h: 400, bg: T.canvas, draw: A.monthList },
    { group: 'Finance', name: 'Year/Versus last year', w: 560, h: 300, bg: T.canvas, draw: A.yearCompare },
    { group: 'Finance', name: 'Year/Groceries trend', w: 560, h: 280, bg: T.canvas, draw: A.categoryTrend(SPEND[1], [520, 486, 620, 574, 610, 548, 662, 590, 512, 636, 668, 652]) },
    { group: 'Finance', name: 'Year/Travel trend', w: 560, h: 280, bg: T.canvas, draw: A.categoryTrend(SPEND[2], [120, 90, 310, 260, 180, 420, 680, 240, 130, 210, 160, 380]) },

    { group: 'Sections', name: 'Hero/Split with visual', w: 1440, h: 560, bg: T.canvas, draw: K.heroSplit },
    { group: 'Sections', name: 'Hero/Centered', w: 1440, h: 500, bg: T.surface, draw: K.heroCentered },
    { group: 'Sections', name: 'Section/Feature grid', w: 1200, h: 400, bg: T.surface, draw: K.featureGrid },
    { group: 'Sections', name: 'Card/Content card', w: 360, h: 420, bg: T.canvas, draw: K.contentCard },
    { group: 'Sections', name: 'Card/Pricing', w: 320, h: 420, bg: T.canvas, draw: K.pricingCard },
    { group: 'Sections', name: 'Card/Testimonial', w: 420, h: 260, bg: T.surface, draw: K.testimonial },
    { group: 'Sections', name: 'Section/CTA band', w: 1080, h: 200, bg: T.surface, draw: K.ctaBand },
    { group: 'Sections', name: 'Section/FAQ accordion', w: 720, h: 420, bg: T.surface, draw: K.accordion },

    { group: 'Overlays', name: 'Overlay/Modal dialog', w: 600, h: 360, bg: T.canvas, draw: K.modal },
    { group: 'Overlays', name: 'Overlay/Command palette', w: 620, h: 400, bg: T.canvas, draw: K.commandPalette },

    { group: 'Feedback', name: 'Alert/Info', w: 520, h: 72, bg: T.surface, draw: A.alert('info', T.infoSoft, T.info, 'Scheduled maintenance', 'Northwind will be read only on Sunday 02:00–03:00 UTC.') },
    { group: 'Feedback', name: 'Alert/Success', w: 520, h: 72, bg: T.surface, draw: A.alert('checkCircle', T.successSoft, T.success, 'Payment received', 'Invoice #2481 was paid. A receipt is on its way to your inbox.') },
    { group: 'Feedback', name: 'Alert/Warning', w: 520, h: 72, bg: T.surface, draw: A.alert('alert', T.warnSoft, T.warn, 'Usage at 92%', 'You are close to your monthly event limit. Consider upgrading.') },
    { group: 'Feedback', name: 'Alert/Error', w: 520, h: 72, bg: T.surface, draw: A.alert('x', T.dangerSoft, T.danger, 'Sync failed', 'We could not reach the Postgres source. Check credentials and retry.') },
    { group: 'Feedback', name: 'Toast/Success', w: 360, h: 76, bg: T.canvas, draw: A.toast('checkCircle', T.success, 'Report exported', 'revenue-q1.csv is ready to download.') },
    { group: 'Feedback', name: 'Toast/Info', w: 360, h: 76, bg: T.canvas, draw: A.toast('info', T.info, 'Invite sent', 'grace@globex.com will get access shortly.') },
    { group: 'Feedback', name: 'Toast/Warning', w: 360, h: 76, bg: T.canvas, draw: A.toast('alert', T.warn, 'Usage at 92%', 'You are close to your monthly event limit.') },
    { group: 'Feedback', name: 'Toast/Error', w: 360, h: 76, bg: T.canvas, draw: A.toast('alert', T.danger, 'Upload failed', 'File exceeds the 10 MB limit.') },
    { group: 'Feedback', name: 'Toast/Stack bottom right', w: 520, h: 360, bg: T.canvas, draw: A.toastStack },

    { group: 'Templates', name: 'Page/Login desktop split', w: 1440, h: 900, bg: T.surface, draw: K.loginSplit },
    { group: 'Templates', name: 'Page/Login desktop centred', w: 1440, h: 900, bg: T.canvas, draw: K.loginCentred },
    { group: 'Templates', name: 'Page/Login tablet', w: 768, h: 1024, bg: T.canvas, draw: K.loginCentred },
    { group: 'Templates', name: 'Page/Login mobile', w: 390, h: 844, bg: T.surface, draw: K.loginMobile },
    { group: 'Templates', name: 'Page/Dashboard template', w: 1440, h: 1180, bg: T.canvas, draw: K.dashboardTemplate },
    { group: 'Templates', name: 'Page/Landing template', w: 1440, h: 2240, bg: T.surface, draw: K.landingTemplate },
    { group: 'Templates', name: 'Page/Personal finance template', w: 1440, h: 1440, bg: T.canvas, draw: K.financeTemplate }
  ];

  /* one board per icon so icons can be swapped without touching a sheet */
  Object.keys(ICONS).forEach(function (key) {
    CATALOG.push({ group: 'Icons', name: 'Icon/' + key, w: 24, h: 24, bg: T.surface, draw: A.icon(key) });
  });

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

  /* A fresh page keeps the kit off whatever the designer is working on. Falls
   * back to the current page when the running API cannot create one. */
  function openNewPage(name) {
    try {
      if (typeof penpot.createPage !== 'function') return null;
      var page = penpot.createPage();
      if (!page) return null;
      try { page.name = name; } catch (e) { /* name is read only on old builds */ }
      try { if (typeof penpot.openPage === 'function') penpot.openPage(page); } catch (e) { /* noop */ }
      return page;
    } catch (e) {
      return null;
    }
  }

  function selectionOf(wanted, names) {
    return CATALOG.filter(function (c) {
      if (names) return names.indexOf(c.name) !== -1;
      return wanted.indexOf(c.group) !== -1;
    });
  }

  /* The page is as wide as the widest component it has to hold, never narrower,
   * so nothing is clipped and no row leaves a half empty gutter. */
  function pageWidthFor(entries, requested) {
    var widest = entries.reduce(function (m, c) { return Math.max(m, c.w); }, 0);
    var want = Number(requested) > 0 ? Number(requested) : 1440;
    return Math.max(widest, want);
  }

  /* small atoms sit closer together than page sized boards */
  function gapFor(entries) {
    var widest = entries.reduce(function (m, c) { return Math.max(m, c.w); }, 0);
    if (widest <= 120) return 24;
    if (widest <= 480) return 40;
    return 72;
  }

  function buildKit(options) {
    options = options || {};
    var wanted = options.groups && options.groups.length ? options.groups : GROUPS;
    /* when names are supplied only those components are drawn, so a designer can
     * pull a single button or card instead of a whole group */
    var names = options.names && options.names.length ? options.names : null;
    var selection = selectionOf(wanted, names);
    var pageWidth = options.maxRowWidth || pageWidthFor(selection, options.pageWidth);
    var page = options.newPage === false ? null : openNewPage(options.pageName || 'Wireframe Kit');
    var origin = options.origin || (page ? { x: 0, y: 0 } : originPoint());
    var made = [];
    var components = 0;
    var cursorY = origin.y;
    var usedWidth = 0;
    var usedHeight = 0;

    GROUPS.forEach(function (group) {
      var entries = selection.filter(function (c) { return c.group === group; });
      if (!entries.length) return;
      var gap = gapFor(entries);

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
        if (cx !== origin.x && (cx - origin.x) + entry.w > pageWidth) {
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
        usedWidth = Math.max(usedWidth, cx - gap - origin.x);
        usedHeight = Math.max(usedHeight, board.y + entry.h - origin.y);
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

    return {
      boards: made.length,
      components: components,
      groups: wanted.slice(),
      page: page ? (page.name || options.pageName || 'Wireframe Kit') : null,
      width: usedWidth,
      height: usedHeight
    };
  }

  function manifest() {
    return CATALOG.map(function (c) { return { group: c.group, name: c.name, w: c.w, h: c.h }; });
  }

  global.WIREFRAME_KIT = {
    T: T, ICONS: ICONS, U: U, K: K, A: A,
    CATALOG: CATALOG, GROUPS: GROUPS, manifest: manifest, buildKit: buildKit
  };

  /* --------------------------------------------------------------- bridge */

  if (typeof penpot !== 'undefined' && penpot && penpot.ui) {
    penpot.ui.open('Modern Wireframe Kit', 'ui.html', { width: 400, height: 620 });

    penpot.ui.onMessage(function (msg) {
      if (!msg) return;
      if (msg.type === 'ready') {
        penpot.ui.sendMessage({ type: 'catalog', payload: manifest() });
        return;
      }
      if (msg.type !== 'generate') return;
      try {
        var res = buildKit({
          groups: msg.groups,
          names: msg.names,
          asComponents: !!msg.asComponents,
          newPage: msg.newPage !== false,
          pageName: msg.pageName,
          pageWidth: msg.pageWidth
        });
        penpot.ui.sendMessage({
          type: 'done',
          payload: 'Created ' + res.boards + ' component board' + (res.boards === 1 ? '' : 's') +
            (res.page ? ' on a new page "' + res.page + '"' : ' on the current page') +
            ', ' + Math.round(res.width) + '×' + Math.round(res.height) + ' px' +
            (res.components ? ', ' + res.components + ' registered in the library' : '') + '.'
        });
      } catch (err) {
        penpot.ui.sendMessage({ type: 'error', payload: String((err && err.message) || err) });
      }
    });

    penpot.ui.sendMessage({ type: 'catalog', payload: manifest() });
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
