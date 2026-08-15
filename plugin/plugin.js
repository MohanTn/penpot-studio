// Penpot plugin: reads every board on the current page plus each shape's
// click interactions (Penpot's built-in prototyping feature) and renders
// them as a mermaid flowchart, so the diagram becomes the interaction spec
// for the scaffold pipeline.
//
// Confirmed against penpot/penpot-plugins-samples "create-interactive-prototype":
//   page.findShapes({ type: 'board' })
//   shape.interactions -> [{ trigger, action: { type, destination } }]
// The ui.open/onMessage/sendMessage bridge below follows the "create-shape"
// sample's worker<->iframe pattern. Re-check field names against your
// installed Penpot version if nothing shows up (help.penpot.app/plugins).

function escapeLabel(text) {
  return String(text || "untitled").replace(/"/g, "'");
}

function allShapesOf(board) {
  const nested = typeof board.findShapes === "function" ? board.findShapes({}) : [];
  return [board, ...nested];
}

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

penpot.ui.open("Mermaid Flow Export", "ui.html", { width: 480, height: 640 });

penpot.ui.onMessage((msg) => {
  if (msg === "export") {
    penpot.ui.sendMessage({ type: "mermaid", payload: buildMermaid() });
  }
});
