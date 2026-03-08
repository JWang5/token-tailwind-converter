# Token Tailwind Converter

Scalable workspace for converting design token JSON into CSS variables and
Tailwind-ready theme output.

## Structure

```text
apps/
  api/        Fastify API — uses @ttc/converter to handle conversion requests
  web/        React + Vite UI for upload, visual mapping review, and export
packages/
  converter/  Node.js package: convert(tokens) → { css, tailwindConfig, mappings }
  core/       Shared token parsing, mapping types, and Tailwind config generation
examples/
  sample-tokens.json
```

## Packages

### `@ttc/converter`

The main conversion package. Takes a design token object and returns all three
outputs in one call:

```ts
import { convert } from '@ttc/converter';

const { css, tailwindConfig, mappings } = await convert(tokens);
```

- Runs Style Dictionary (server-side) to produce CSS custom properties
- Uses `@ttc/core` to build token mappings and the Tailwind theme config
- Can be used standalone in any Node.js project

### `@ttc/core`

Pure logic with no runtime dependencies. Handles token traversal, type
inference, Tailwind category mapping, and config generation. Also used by the
web app for client-side operations (editing mappings, regenerating the config
after user changes).

## Request flow

```
Browser (localhost:5173)
  └─ POST /api/convert  →  Vite proxy  →  Fastify (localhost:3002)
                                               └─ @ttc/converter.convert()
                                                    ├─ @ttc/core  (mappings + tailwindConfig)
                                                    └─ Style Dictionary  (css)
                                          ← { css, tailwindConfig, mappings }
```

## Run locally

1. `npm install`
2. `npm run dev`

Web runs on `http://localhost:5173`.
API runs on `http://localhost:3002`.

If you only start the web app, token conversion will fail because Style
Dictionary runs inside the Fastify API via `@ttc/converter`.
