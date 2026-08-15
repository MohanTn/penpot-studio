// Penpot plugin: reads the current page and emits two artifacts.
//
//   1. a mermaid flowchart of board-to-board click interactions (navigation)
//   2. ui-spec.json, a machine-readable description of every screen's
//      structure, derived from the layer-name grammar in GRAMMAR.md
//
// The spec is what an AI actually builds from. The flowchart is for humans
// and for routing the feature into .ai-memory/diagrams.
//
// Confirmed against penpot/penpot-plugins-samples "create-interactive-prototype":
//   page.findShapes({ type: 'board' })
//   shape.interactions -> [{ trigger, action: { type, destination } }]
// The ui.open/onMessage/sendMessage bridge below follows the "create-shape"
// sample's worker<->iframe pattern. Re-check field names against your
// installed Penpot version if nothing shows up (help.penpot.app/plugins).

var SPEC_VERSION = 1;

function escapeLabel(text) {
  return String(text || "untitled").replace(/"/g, "'");
}

// Prefer walking `children` so the traversal works on any shape tree; boards
// coming straight out of Penpot also expose findShapes, which is the cheaper
// path when the children array is not populated.
function allShapesOf(board) {
  const out = [board];
  const kids = Array.isArray(board.children) ? board.children : [];
  if (!kids.length && typeof board.findShapes === "function") {
    return out.concat(board.findShapes({}));
  }
  kids.forEach((child) => {
    out.push.apply(out, allShapesOf(child));
  });
  return out;
}

/* ------------------------------------------------------------- name grammar */

// "field:email:email:required" -> { kind, args }
// A leading "kind:" wins; anything else falls through to inference.
const KINDS = ["screen", "region", "comp", "field", "action", "data", "state", "note"];

function splitIntent(rest) {
  // "submit -> POST /sessions" -> ["submit", "POST /sessions"]
  const i = rest.indexOf("->");
  if (i === -1) return [rest.trim(), ""];
  return [rest.slice(0, i).trim(), rest.slice(i + 2).trim()];
}

function parseIntent(intent) {
  if (!intent) return {};
  const m = /^([A-Z]+)\s+(\S+)$/.exec(intent);
  if (m) return { method: m[1], path: m[2] };
  return { intent: intent };
}

function slug(text) {
  return String(text || "")
    .trim()
    .replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
}

// Kit components are named "Group/Variant", and the shapes they draw are
// named "button/primary: Sign in", "input/default", "chart/bars". Map those
// onto grammar kinds so an un-annotated wireframe still yields a usable spec.
const INFER = {
  button: "action",
  "icon-button": "action",
  input: "field",
  textarea: "field",
  select: "field",
  checkbox: "field",
  radio: "field",
  toggle: "field",
  slider: "field",
  table: "data",
  list: "data",
  chart: "data",
  header: "region",
  sidebar: "region",
  drawer: "region",
  footer: "region",
  tabs: "region",
  modal: "region",
  card: "comp",
  kpi: "comp"
};

const FIELD_TYPE = {
  checkbox: "boolean",
  radio: "enum",
  toggle: "boolean",
  select: "enum",
  textarea: "text",
  slider: "number"
};

/**
 * Parses one layer name into a semantic node, or null if the name carries no
 * meaning for the spec. Never throws: a malformed name degrades to null so a
 * single bad layer cannot break an export.
 */
function parseName(raw) {
  const name = String(raw == null ? "" : raw).trim();
  if (!name) return null;

  const colon = name.indexOf(":");
  const head = colon === -1 ? "" : name.slice(0, colon).trim().toLowerCase();

  if (KINDS.indexOf(head) !== -1) {
    return parseExplicit(head, name.slice(colon + 1));
  }
  return infer(name);
}

function parseExplicit(kind, rest) {
  const [body, intent] = splitIntent(rest);
  const parts = body.split(":").map((p) => p.trim());

  if (kind === "screen") {
    const at = parts[0].indexOf("@");
    const label = at === -1 ? parts[0] : parts[0].slice(0, at).trim();
    const route = at === -1 ? "/" + slug(parts[0]) : parts[0].slice(at + 1).trim();
    return { kind: "screen", name: label, route: route };
  }
  if (kind === "region") return { kind: "region", name: parts[0] };
  if (kind === "comp") return { kind: "comp", name: parts[0] };
  if (kind === "note") return { kind: "note", text: body };
  if (kind === "state") return { kind: "state", name: parts[0] };
  if (kind === "field") {
    return {
      kind: "field",
      name: parts[0],
      type: parts[1] || "text",
      rules: parts.slice(2).filter(Boolean)
    };
  }
  if (kind === "action") {
    const node = { kind: "action", id: parts[0] };
    Object.assign(node, parseIntent(intent));
    return node;
  }
  if (kind === "data") {
    // "orders[]" or "orders[id,total,status]"
    const m = /^([A-Za-z0-9_.-]+)\s*\[(.*)\]$/.exec(parts[0]);
    if (!m) return { kind: "data", collection: parts[0], columns: [] };
    return {
      kind: "data",
      collection: m[1],
      columns: m[2].split(",").map((c) => c.trim()).filter(Boolean)
    };
  }
  return null;
}

function infer(name) {
  const slash = name.indexOf("/");
  if (slash === -1) return null;

  const family = name.slice(0, slash).trim().toLowerCase();
  const kind = INFER[family];
  if (!kind) return null;

  // "button/primary: Sign in" -> variant "primary", label "Sign in"
  const tail = name.slice(slash + 1);
  const sep = tail.indexOf(":");
  const variant = (sep === -1 ? tail : tail.slice(0, sep)).trim();
  const label = sep === -1 ? "" : tail.slice(sep + 1).trim();

  if (kind === "action") {
    return { kind: "action", id: slug(label || variant), label: label || variant, variant: variant, inferred: true };
  }
  if (kind === "field") {
    return {
      kind: "field",
      name: slug(label || family),
      type: FIELD_TYPE[family] || "text",
      rules: [],
      inferred: true
    };
  }
  if (kind === "data") {
    return { kind: "data", collection: slug(label || variant || family), columns: [], inferred: true };
  }
  if (kind === "region") return { kind: "region", name: family, inferred: true };
  return { kind: "comp", name: family + "/" + variant, inferred: true };
}

/* --------------------------------------------------------------- spec build */

function childrenOf(shape) {
  if (Array.isArray(shape.children)) return shape.children;
  return [];
}

function textOf(shape) {
  return typeof shape.characters === "string" ? shape.characters.trim() : "";
}

function navTargetOf(shape) {
  const list = shape.interactions || [];
  for (let i = 0; i < list.length; i++) {
    const action = list[i].action || {};
    if (action.type === "navigate-to" && action.destination) {
      return { destination: action.destination, trigger: list[i].trigger || "click" };
    }
  }
  return null;
}

/**
 * Walks one board depth-first, assigning every semantic node to the nearest
 * enclosing region. Returns the screen entry for ui-spec.json.
 */
function buildScreen(board, warn) {
  const head = parseName(board.name);
  const screen = {
    id: slug((head && head.kind === "screen" && head.name) || board.name),
    penpotId: board.id,
    name: (head && head.kind === "screen" && head.name) || String(board.name || "untitled"),
    route: head && head.kind === "screen" ? head.route : "/" + slug(board.name),
    size: { width: Math.round(board.width || 0), height: Math.round(board.height || 0) },
    regions: [],
    components: [],
    fields: [],
    actions: [],
    data: [],
    states: [],
    notes: [],
    text: []
  };

  const regionByName = new Map();
  function region(name) {
    if (!regionByName.has(name)) {
      const entry = { name: name, components: [] };
      regionByName.set(name, entry);
      screen.regions.push(entry);
    }
    return regionByName.get(name);
  }

  function visit(shape, currentRegion) {
    let nextRegion = currentRegion;
    const node = parseName(shape.name);

    if (node) {
      if (node.kind === "region") {
        const entry = region(node.name);
        entry.penpotId = shape.id;
        nextRegion = entry;
      } else if (node.kind === "comp") {
        const comp = { name: node.name, penpotId: shape.id, inferred: !!node.inferred };
        screen.components.push(comp);
        if (currentRegion) currentRegion.components.push(node.name);
      } else if (node.kind === "field") {
        screen.fields.push({
          name: node.name,
          type: node.type,
          rules: node.rules || [],
          region: currentRegion ? currentRegion.name : null,
          penpotId: shape.id,
          inferred: !!node.inferred
        });
      } else if (node.kind === "action") {
        const nav = navTargetOf(shape);
        screen.actions.push({
          id: node.id || slug(shape.name),
          label: node.label || node.id || "",
          method: node.method || null,
          path: node.path || null,
          intent: node.intent || null,
          navigatesTo: null,
          navigatesToPenpotId: nav ? nav.destination.id : null,
          trigger: nav ? nav.trigger : "click",
          region: currentRegion ? currentRegion.name : null,
          penpotId: shape.id,
          inferred: !!node.inferred
        });
      } else if (node.kind === "data") {
        screen.data.push({
          collection: node.collection,
          columns: node.columns || [],
          region: currentRegion ? currentRegion.name : null,
          penpotId: shape.id,
          inferred: !!node.inferred
        });
      } else if (node.kind === "state") {
        screen.states.push(node.name);
      } else if (node.kind === "note") {
        screen.notes.push(node.text);
      }
    }

    const characters = textOf(shape);
    if (characters && characters.length <= 120) screen.text.push(characters);

    childrenOf(shape).forEach((child) => visit(child, nextRegion));
  }

  childrenOf(board).forEach((child) => visit(child, null));

  if (!screen.actions.length && !screen.fields.length && !screen.data.length) {
    warn(`screen "${screen.name}" has no fields, actions or data - nothing to generate`);
  }
  return screen;
}

/**
 * Column headers in a table are usually plain text siblings, so a data node
 * that declared no columns borrows the screen's short text runs. Cheap, and
 * only fires when the designer left the brackets empty.
 */
function fillEmptyColumns(screen) {
  screen.data.forEach((d) => {
    if (d.columns.length) return;
    d.columns = screen.text
      .filter((t) => t.length <= 24 && /^[A-Za-z][A-Za-z0-9 _-]*$/.test(t))
      .slice(0, 8)
      .map(slug);
  });
}

function collectTokens() {
  const local = (penpot.library && penpot.library.local) || {};
  const colors = (local.colors || []).map((c) => ({ name: c.name, value: c.color }));
  const typographies = (local.typographies || []).map((t) => ({
    name: t.name,
    fontFamily: t.fontFamily,
    fontSize: t.fontSize,
    fontWeight: t.fontWeight,
    lineHeight: t.lineHeight,
    letterSpacing: t.letterSpacing
  }));
  return { colors: colors, typographies: typographies };
}

function buildUiSpec() {
  const page = penpot.currentPage;
  if (!page) return { version: SPEC_VERSION, screens: [], flows: [], warnings: ["no active page"] };

  const warnings = [];
  const warn = (m) => warnings.push(m);

  const boards = page.findShapes({ type: "board" }).filter((b) => !b.parent || b.parent.type !== "board");
  if (!boards.length) warn("no top-level boards found - create screens as Boards in Penpot");

  const screens = boards.map((b) => {
    const screen = buildScreen(b, warn);
    fillEmptyColumns(screen);
    return screen;
  });

  // Navigation targets are only known once every board has an id, so resolve
  // them here rather than during the per-screen walk.
  const byPenpotId = new Map(screens.map((s) => [s.penpotId, s]));
  const flows = [];
  screens.forEach((screen) => {
    screen.actions.forEach((action) => {
      const target = action.navigatesToPenpotId;
      delete action.navigatesToPenpotId;
      if (!target) return;
      const to = byPenpotId.get(target);
      if (!to) {
        warn(`${screen.id}: action "${action.id}" navigates to a board outside this page`);
        return;
      }
      action.navigatesTo = to.id;
      flows.push({ from: screen.id, to: to.id, via: action.id, trigger: action.trigger });
    });
  });

  const ids = new Set();
  screens.forEach((s) => {
    if (ids.has(s.id)) warn(`duplicate screen id "${s.id}" - rename one of the boards`);
    ids.add(s.id);
  });

  return {
    version: SPEC_VERSION,
    generatedAt: new Date().toISOString(),
    page: String(page.name || ""),
    tokens: collectTokens(),
    screens: screens,
    flows: flows,
    warnings: warnings
  };
}

/* ------------------------------------------------------------------ mermaid */

function buildMermaid() {
  const page = penpot.currentPage;
  if (!page) return "flowchart TD\n  %% no active page";

  const boards = page.findShapes({ type: "board" });
  if (!boards.length) {
    return "flowchart TD\n  %% no boards found - create screens as Boards in Penpot";
  }

  const nodeId = new Map();
  boards.forEach((b, i) => nodeId.set(b.id, "S" + i));

  const lines = ["flowchart TD"];
  boards.forEach((b) => {
    lines.push(`  ${nodeId.get(b.id)}["${escapeLabel(b.name)}"]`);
  });

  const edges = [];
  const seen = new Set();
  boards.forEach((b) => {
    allShapesOf(b).forEach((s) => {
      (s.interactions || []).forEach((it) => {
        const action = it.action || {};
        if (action.type === "navigate-to" && action.destination) {
          const from = nodeId.get(b.id);
          const to = nodeId.get(action.destination.id);
          if (!from || !to) return;
          const label = `${escapeLabel(s.name)} / ${it.trigger || "click"}`;
          const key = `${from}->${to}:${label}`;
          if (seen.has(key)) return;
          seen.add(key);
          edges.push(`  ${from} -->|"${label}"| ${to}`);
        }
      });
    });
  });

  return lines.concat(edges).join("\n");
}

/* --------------------------------------------------------------------- host */

if (typeof penpot !== "undefined" && penpot.ui && typeof penpot.ui.open === "function") {
  penpot.ui.open("Design Export", "ui.html", { width: 560, height: 680 });

  penpot.ui.onMessage((msg) => {
    const type = typeof msg === "string" ? msg : (msg && msg.type) || "";
    if (type === "export") {
      penpot.ui.sendMessage({ type: "mermaid", payload: buildMermaid() });
    } else if (type === "export-spec") {
      penpot.ui.sendMessage({ type: "ui-spec", payload: JSON.stringify(buildUiSpec(), null, 2) });
    }
  });
}
