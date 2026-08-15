# Layer-name grammar

A wireframe carries structure, not behavior. This grammar is how you push the
missing semantics into the design itself, so `ui-spec.json` comes out
machine-readable instead of a bag of rectangles.

You write these as **layer names** in Penpot (double-click a layer in the left
panel). Everything is optional: an un-annotated screen still exports, it just
exports less.

## Kinds

| Name | Meaning | Exported as |
| --- | --- | --- |
| `screen:Dashboard` | this board is a route | `screens[].name` |
| `screen:Dashboard@/admin/dash` | explicit route path | `screens[].route` |
| `region:header` | layout slot, scopes everything nested inside it | `screens[].regions[]` |
| `comp:KpiCard` | reusable component | `screens[].components[]` |
| `field:email:email:required` | `name:type:rule...` | `screens[].fields[]` |
| `action:submit -> POST /sessions` | button intent | `screens[].actions[]` |
| `data:orders[id,total,status]` | list/table bound to a collection | `screens[].data[]` |
| `state:empty` | variant board (empty, loading, error) | `screens[].states[]` |
| `note:rate limited to 5/min` | free text for the implementing AI | `screens[].notes[]` |

Rules on a field are whatever your contract validates: `required`, `max=120`,
`unique`. They are passed through verbatim.

`data:orders[]` with empty brackets is allowed - the exporter then guesses
columns from short text runs on the board. Name them explicitly when it
matters.

## Navigation

Do not encode navigation in names. Use Penpot's own Prototype tab:
select a shape, add interaction `Click` -> `Navigate to` -> destination board.
The exporter reads it into `flows[]` and onto the owning `action`'s
`navigatesTo`.

## Inference fallback

Shapes drawn by `wireframe-kit/` are already named `Group/Variant`, so they map
onto kinds without renaming anything:

| Kit name starts with | Inferred kind |
| --- | --- |
| `Button/`, `Icon-button/` | `action` |
| `Input/`, `Select/`, `Checkbox/`, `Radio/`, `Toggle/`, `Textarea/`, `Slider/` | `field` |
| `Table/`, `List/`, `Chart/` | `data` |
| `Header/`, `Sidebar/`, `Drawer/`, `Footer/`, `Tabs/`, `Modal/` | `region` |
| `Card/`, `Kpi/` | `comp` |

Inferred nodes are flagged `"inferred": true` in the spec. Treat them as a
draft: an inferred field has no real name or validation, and an inferred action
has no endpoint. Anything the generated code must get exactly right should be
named explicitly.

An explicit `kind:` prefix always wins over inference.

## What this grammar deliberately does not cover

Auth, persistence, business rules, error semantics. Those live in
`contract/app-contract.json` (see `contract/SCHEMA.md`). The wireframe
references them by `action.path` and `data.collection`, it never defines them.
