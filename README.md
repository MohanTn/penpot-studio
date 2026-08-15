# penpot-studio

Self-hosted Penpot (Figma-alternative) plus two plugins:

- `plugin/` — exports the current page twice: a mermaid flowchart of the
  click-interactions, and `ui-spec.json`, a machine-readable description of
  every screen. `plugin/tools/plan-build.mjs` merges that spec with a
  hand-written behavior contract into a `scaffold_*` build plan.
- `contract/` — schema and example for `app-contract.json`, the behavior half
  of the spec (entities, auth, endpoints, rules) that a wireframe cannot hold.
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
- Name layers with the grammar in [`plugin/GRAMMAR.md`](plugin/GRAMMAR.md) so
  the export carries meaning instead of rectangles:
  `screen:Login@/login`, `region:form`, `field:email:email:required`,
  `action:sign-in -> POST /sessions`, `data:orders[id,total,status]`.
  Components dragged from the wireframe kit are recognised without renaming,
  they just come out flagged `"inferred": true`.
- Select a shape (e.g. a button) -> right panel -> **Prototype** tab ->
  add interaction: trigger `Click`, action `Navigate to`, pick the
  destination board. Navigation is never written into names.

## 5. Export

Run the plugin -> **Export current page**. Two tabs:

- **Flow (.mmd)** — the navigation graph, for humans and for
  `.ai-memory/diagrams/`:

  ```mermaid
  flowchart TD
    S0["Login"]
    S1["Dashboard"]
    S0 -->|"Sign in button / click"| S1
  ```

- **Spec (.json)** — `ui-spec.json`, the machine-readable structure: screens,
  routes, regions, components, fields, actions, data bindings, states, design
  tokens, and the Penpot shape id behind every one of them. Warnings show
  under the textarea.

## 6. Write the behavior contract

A wireframe cannot express auth, persistence or business rules, so those live
in a hand-written `app-contract.json` next to the spec. Schema and a worked
example: [`contract/SCHEMA.md`](contract/SCHEMA.md),
[`contract/app-contract.example.json`](contract/app-contract.example.json).

The two files meet at names: `action:... -> POST /sessions` must match an
endpoint, and `data:orders[...]` must match an entity's `collection`.

## 7. Plan the build

```bash
cd plugin
node tools/plan-build.mjs ui-spec.json app-contract.json -o build-plan.json
```

Cross-checks the design against the contract (unknown endpoints, unbound
collections, duplicate routes, unreachable endpoints, inferred nodes) and
emits `build-plan.json`: an ordered list of `scaffold_*` calls with the exact
template, output path and data for each, plus the screen manifest and tokens
the UI layer is built from. Exits non-zero if anything is a hard error.

Then run the plan's steps with the `scaffold_*` MCP tools (each step also
carries a ready `cli` string for `scaffold.js`) and fill in the business logic
above each `scaffold:inject` marker. Every step names the Penpot shape ids
that caused it, so generated components can stamp `data-penpot-id` and the
next export diffs cleanly instead of forcing a rewrite.

Drop the `.mmd` where your `.ai-memory/manifest.json` routes expect a diagram
for that feature.

Tests: `cd plugin && npm test` — 22 checks covering the name grammar, kit-name
inference, spec assembly, flow resolution, and the plan/validation pass.

## 8. Modern Wireframe Kit plugin

Serve it on its own port (the manifest `host` must match):

```bash
cd wireframe-kit
python3 -m http.server 4401
```

Install in Penpot: Plugins icon -> "Install plugin from URL" ->
`http://localhost:4401/manifest.json`.

Filter the list, tick the components you want (shift click a group header to
toggle it whole), then **Generate selection**. Every component gets its **own
board**, so you can restyle one button or one card without touching a sheet,
and regroup them however you like.

By default the kit is drawn on a **new page** (name it in the options) at a
page width of 1440 px, widened automatically if you picked something wider,
so every board fits its row and nothing is clipped. Untick *Draw on a new
page* to drop the selection onto the page you are on. When the components
checkbox is on, each board is also registered as a local library component,
named with `/` so Penpot folders them:

| Section | Boards |
| --- | --- |
| Foundations | one board per palette colour |
| Text | display/H1–H4 headings, body, primary, secondary, muted, disabled, link, error, warning, success, caption, overline |
| Canvas | two kinds of empty shell. **Scrolling pages** at 1440 / 1280 / 1024 / 768 / 390 are vertical auto layouts: width fixed at the breakpoint, height grows as you stack sections in, so a long page never needs resizing by hand. **Screens** at 1920×1080, 1440×900, 1280×800, 834×1194, 768×1024, 390×844 and 360×640 are pinned to the device viewport and centre their contents, for single screen designs like a login. Plus a padded 1200 content column, a 1180 dashboard content area, a 360 stack, and 12 / 4 column grid guides |
| Base | card, raised card, small radius card, image placeholder, dividers, sparkline, bar group |
| Buttons | primary, secondary, soft, ghost, danger, dark, disabled, small, large, pill, full width, icon left/right, back, cancel, close, save, next, text link, text link with arrow, icon only (settings/more/plus/close) |
| Badges | status pills, count dot, count overflow, outline tag, removable tag, trend deltas |
| Avatars | 24/32/40/48, ring, presence, overflow, stack |
| Fields | text field default/focus/filled/error/disabled/with icons/valid/warning/required, textarea default/error/valid, dropdown closed/open/error/valid/disabled, search bar, date picker, upload dropzone, login form |
| Choice | checkbox checked/unchecked/mixed/disabled/bare/error, radio checked/unchecked/disabled/bare, toggle on/off (labelled and bare), slider |
| Indicators | progress bar, progress with labels, stepper, tooltip, popover |
| Menu | menu item states (default/active/active with bar/hover/disabled/badge/expandable/expanded/sub item/add new/section label/divider/rail), 18 ready made items each with its own icon (dashboard, analytics, orders, customers, products, billing, team, inbox, calendar, messages, notifications, integrations, security, uploads, favourites, help, settings, log out), dropdown options (default/hover/selected/disabled/danger/with icon/with shortcut), nav links |
| Navigation | desktop header, mobile header with hamburger, open drawer, sidebar, underline tabs, segmented tabs, breadcrumbs, pagination, footer |
| Data | 3 KPI card styles, data table, bar chart card, line chart card, activity feed, empty state |
| Finance | personal finance data viz — month total, cash flow, category row/list, spend donut (7 selectable arcs) with or without legend, stacked category bar, daily bars, savings goal ring, top merchants, transaction row/list, one spend card per category (rent, groceries, travel, utilities, entertainment, others, subscriptions), budget bars on track/near limit/over, and the year view: summary, monthly bars with average line, stacked columns by category, category × month heatmap, month list, this year vs last year, per category trends |
| Sections | split hero, centered hero, feature grid, content card, pricing card, testimonial, CTA band, FAQ accordion |
| Overlays | modal dialog, command palette |
| Feedback | alert info/success/warning/error, toast success/info/warning/error, bottom right toast stack |
| Templates | login screens fitted to the device viewport (desktop split 1440×900, desktop centred 1440×900, tablet 768×1024, mobile 390×844), dashboard page, landing page, personal finance page (composed from the components above) |
| Icons | one 24×24 board per icon in the set |

Design tokens live at the top of `wireframe-kit/plugin.js` (`T`) — change the
brand colour or radii there and regenerate to reskin the whole kit. The kit
ships in a pastel palette: `#403D88` indigo (primary), `#8B639B` orchid,
`#AF719D` rose and `#F8B2B2` blush, with neutrals biased toward the indigo so
the greys stay in the same family. Semantic tones are muted to match.

## 9. The importable library file

If you would rather import the library than run a plugin, use the prebuilt
archive:

```
wireframe-kit/dist/modern-wireframe-kit.penpot   # 2 MB, 19 pages, 296 boards, 296 components
wireframe-kit/dist/preview.html                  # every board rendered as SVG
```

In Penpot: dashboard -> project menu (⋮) -> **Import files** -> pick
`modern-wireframe-kit.penpot`. It arrives as a **shared library**, so in any
other file open **Libraries** -> *Modern Wireframe Kit* -> Add, and every
component shows up in the assets panel grouped by folder (`Button/`, `Text/`,
`Text field/`, `Nav/`, `KPI/`, `Toast/`, `Icon/`, …). Drag them onto the canvas
and detach or override per instance.

Pages inside the file: Foundations, Text, Canvas, Base, Buttons, Badges, Avatars,
Fields, Choice, Indicators, Menu, Navigation, Data, Finance, Sections,
Overlays, Feedback, Templates, Icons.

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

Tests: `cd wireframe-kit && npm test` — 56 checks covering the canvas
generator (board count, geometry, in-board bounds, board overlap, icon path
integrity, new page creation, page width fitting, auto height page shells,
UI bridge), the SVG path to
Penpot path converter (relative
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
versions. The token export reads `penpot.library.local.colors` and
`.typographies` (documented in the plugin API overview) and degrades to empty
lists if either is missing.

`wireframe-kit/plugin.js` uses `penpot.createBoard/createRectangle/
createEllipse/createText/createShapeFromSvg`, `shape.resize/x/y/fills/strokes/
borderRadius`, `board.appendChild` and `penpot.library.local.createComponent`.
It is verified headlessly against a mocked API (`npm test`), not yet against a
live instance. Calls that can drift between versions are wrapped in try/catch
with fallbacks: `createShapeFromSvg` falls back to an outlined rectangle for
icons, `clipContent` and `viewport.zoomIntoView` are optional, and component
registration is skipped if `library:write` is refused.
