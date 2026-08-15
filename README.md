# penpot-studio

Self-hosted Penpot (Figma-alternative) plus two plugins:

- `plugin/` — exports the boards and click-interactions you design into a
  mermaid flowchart, to feed the scaffold_* build pipeline.
- `wireframe-kit/` — a modern-style UI wireframe component library (headers,
  hamburger nav, dropdowns, inputs, KPI cards, hero sections, tabs, tables,
  charts, overlays, page templates), available two ways: run it as a plugin to
  draw onto the current page, or import the prebuilt
  `wireframe-kit/dist/modern-wireframe-kit.penpot` as a shared library.

## 1. Run Penpot

```bash
docker compose -p penpot -f docker-compose.yaml up -d
```

Open http://localhost:9001, sign up (local instance, no email needed since
`disable-email-verification` is set), create a team + file.

To stop: `docker compose -p penpot -f docker-compose.yaml down`

## 2. Serve the export plugin

```bash
cd plugin
python3 -m http.server 4400
```

## 3. Install the plugin in Penpot

Open a file -> Plugins icon (puzzle piece, left toolbar) -> "Install plugin
from URL" -> `http://localhost:4400/manifest.json`.

## 4. Design

- Each screen = a **Board**.
- Select a shape (e.g. a button) -> right panel -> **Prototype** tab ->
  add interaction: trigger `Click`, action `Navigate to`, pick the
  destination board.
- Repeat for every navigable action in the app.

## 5. Export

Run the plugin -> "Export current page" -> Copy or "Download .mmd".
Output looks like:

```mermaid
flowchart TD
  S0["Login"]
  S1["Dashboard"]
  S0 -->|"Sign in button / click"| S1
```

## 6. Feed the build pipeline

Drop the `.mmd` where your `.ai-memory/manifest.json` routes expect a
diagram for that feature, then run the normal stage-3 scaffold flow in the
target repo (`scaffold_*` tools / `scaffold.js`) against it.

## 7. Modern Wireframe Kit plugin

Serve it on its own port (the manifest `host` must match):

```bash
cd wireframe-kit
python3 -m http.server 4401
```

Install in Penpot: Plugins icon -> "Install plugin from URL" ->
`http://localhost:4401/manifest.json`.

Run it, tick the sections you want, then **Generate kit**. It draws 50 boards
onto the current page and (when the checkbox is on) registers each one as a
local library component, named with `/` so Penpot folders them:

| Section | Boards |
| --- | --- |
| Foundations | color styles, typography scale, spacing + radius |
| Navigation | desktop header, mobile header with hamburger, open drawer, sidebar, underline tabs, segmented tabs, breadcrumbs, pagination, footer |
| Inputs | text field states (default/focus/filled/error/disabled/icon), textarea, dropdown closed, dropdown open (DDL), search bar, checkbox + radio, toggle + slider, date picker, upload dropzone, login form |
| Atoms | buttons (variants/sizes/icon/disabled), badges + chips + tags, avatars, progress + stepper, tooltip + popover |
| Data | 3 KPI card styles, KPI row of four, data table, bar chart card, line chart card, activity feed, empty state |
| Sections | split hero, centered hero, feature grid, content card, pricing card, testimonial, CTA band, FAQ accordion |
| Overlays | modal dialog, alert banners, toasts, command palette |
| Templates | dashboard page, landing page (composed from the components above) |

Design tokens live at the top of `wireframe-kit/plugin.js` (`T`) — change the
brand colour or radii there and regenerate to reskin the whole kit. The kit
ships in a pastel palette: `#403D88` indigo (primary), `#8B639B` orchid,
`#AF719D` rose and `#F8B2B2` blush, with neutrals biased toward the indigo so
the greys stay in the same family. Semantic tones are muted to match.

## 8. The importable library file

If you would rather import the library than run a plugin, use the prebuilt
archive:

```
wireframe-kit/dist/modern-wireframe-kit.penpot   # 1.5 MB, 8 pages, 50 boards, 50 components
wireframe-kit/dist/preview.html                  # every board rendered as SVG
```

In Penpot: dashboard -> project menu (⋮) -> **Import files** -> pick
`modern-wireframe-kit.penpot`. It arrives as a **shared library**, so in any
other file open **Libraries** -> *Modern Wireframe Kit* -> Add, and every
component shows up in the assets panel grouped by folder (`Nav/`, `Input/`,
`KPI/`, `Hero/`, `Overlay/`, `Page/`, …). Drag them onto the canvas and
detach or override per instance.

Pages inside the file: Foundations, Navigation, Inputs, Atoms, Data, Sections,
Overlays, Templates.

### Rebuilding it

The archive is written by Penpot itself, not hand rolled: the builder replays
the same `plugin.js` component builders through the backend RPC API and then
calls `export-binfile`.

```bash
docker compose -p penpot -f docker-compose.yaml up -d   # instance must be running
cd wireframe-kit
npm run build:penpot     # authors the file, exports dist/modern-wireframe-kit.penpot
npm run verify:penpot    # imports it back and asserts nothing was lost
npm run preview          # regenerates dist/preview.html
```

The builder signs in as `kitbuilder@local.test` (created on first run, local
instance only) and deletes its scratch file afterwards. Override with
`PENPOT_URL`, `PENPOT_EMAIL` and `PENPOT_PASSWORD` to build against your own
account or a remote instance.

Tests: `cd wireframe-kit && npm test` — 37 checks covering the canvas
generator (board count, geometry, in-board bounds, board overlap, icon path
integrity, UI bridge), the SVG path to Penpot path converter (relative
commands, shorthands, arc to bezier, bounds) and the file converter (frame
ownership, paint order, radius clamping, rich text content, colour formats).

## Notes / unverified

`plugin/plugin.js` reads `board.interactions[].action.{type,destination}`
and `page.findShapes({type:'board'})` — confirmed against Penpot's own
`create-interactive-prototype` plugin sample. The worker<->UI message
bridge (`penpot.ui.open/onMessage/sendMessage`) follows the `create-shape`
sample. Not yet run against a live Penpot instance — if the export panel
comes back empty, open devtools on the plugin iframe and check the actual
shape of `board.interactions`, field names can drift between Penpot
versions.

`wireframe-kit/plugin.js` uses `penpot.createBoard/createRectangle/
createEllipse/createText/createShapeFromSvg`, `shape.resize/x/y/fills/strokes/
borderRadius`, `board.appendChild` and `penpot.library.local.createComponent`.
It is verified headlessly against a mocked API (`npm test`), not yet against a
live instance. Calls that can drift between versions are wrapped in try/catch
with fallbacks: `createShapeFromSvg` falls back to an outlined rectangle for
icons, `clipContent` and `viewport.zoomIntoView` are optional, and component
registration is skipped if `library:write` is refused.
