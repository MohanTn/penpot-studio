# app-contract.json

The half of the spec a wireframe can never express: entities, persistence,
auth, endpoints, business rules. Hand-written once per feature, versioned in
git, and never derived from pixels.

JSON rather than YAML on purpose - this repo has no dependencies, and Node
parses JSON for free.

The wireframe references this file indirectly:
`action:submit -> POST /sessions` must match an `endpoints[]` entry, and
`data:orders[...]` must match an entity's `collection`.
`tools/plan-build.mjs` enforces exactly that.

## Shape

```jsonc
{
  "version": 1,
  "app": {
    "name": "Orders",           // used for namespaces / module names
    "lang": "typescript",       // scaffold generator language
    "outDir": "src"             // where generated files land
  },
  "auth": {
    "mode": "session",          // free text, passed to the implementing AI
    "publicRoutes": ["/login"]  // routes reachable without a session
  },
  "entities": {
    "Order": {
      "collection": "orders",   // links to data:orders[...] in the wireframe
      "key": "string",          // scaffold KeyType
      "fields": {
        "id": "string",
        "total": "number",
        "status": "enum:open|paid|void"
      }
    }
  },
  "endpoints": [
    {
      "method": "POST",
      "path": "/sessions",      // links to action:... -> POST /sessions
      "entity": "Session",      // optional, groups endpoints onto a controller
      "auth": "anonymous",
      "request": { "email": "string", "password": "string" },
      "response": { "token": "string" },
      "rules": ["rate-limit=5/min", "lock after 5 failures"]
    }
  ]
}
```

## Field types

Anything the implementing AI can read: `string`, `number`, `boolean`, `date`,
`enum:a|b|c`, `ref:Order`. They are not validated, only carried through, so
keep them consistent with whatever your target stack expects.

## Rules

`rules` on an endpoint and `rules` on a wireframe field are free text. They
end up in the build plan next to the code that must honor them, which is the
point: the AI sees the rule at the moment it writes the handler.
