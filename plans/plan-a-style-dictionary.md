# Plan A — Style Dictionary as the Foundation

## Goal
Replace the custom conversion pipeline with Style Dictionary + @tokens-studio/sd-transforms as the
authoritative engine. Write custom SD formats for Tailwind v4 and Flutter. Add a backend API layer
to the web app so SD (Node.js-only) can serve the browser UI.

## When to choose this plan
- Token files use color modifiers (lighten/darken/mix/alpha)
- Token files use complex composite tokens (border, gradient) beyond typography
- Long-term maintenance of a battle-tested upstream pipeline is more important than bundle size
- A server layer in the web app is acceptable

---

## New dependencies

```jsonc
// packages/token-tailwind/package.json
"dependencies": {
  "style-dictionary": "^4",
  "@tokens-studio/sd-transforms": "^1"
}

// apps/web — needs a server (currently has none). Options:
// Option 1: Add Hono/Express API server to the monorepo
// Option 2: Migrate apps/web to Next.js (server components + API routes)
// Option 3: Extract a separate packages/api package with a Hono server
```

---

## Phase 1 — packages/token-tailwind: SD bridge + custom formats

### Step 1.1 — Install dependencies
```bash
pnpm add style-dictionary @tokens-studio/sd-transforms --filter token-tailwind
```

### Step 1.2 — Create `src/sd-bridge.ts`
Central programmatic SD wrapper. Accepts token JSON in memory, runs SD pipeline, returns all
outputs as strings (no file I/O).

**Interface:**
```ts
export interface ConvertOptions {
  tokens: unknown;               // parsed JSON (single file or Tokens Studio multi-set)
  themeName?: string;            // which theme from $themes to process; all if omitted
  themeGroup?: string;           // filter by theme.group (e.g. "api", "web")
}

export interface ConvertResult {
  themeName: string;
  css: string;                   // :root { --color-x: #fff; }
  tailwind: string;              // @theme { --color-x: var(--color-x); }
  scss: string;                  // @mixin text-heading-xl { ... }
  flutter: string;               // class AppTokens { ... }
}

export async function convert(options: ConvertOptions): Promise<ConvertResult[]>
```

**Implementation outline:**
1. Call `register(StyleDictionary)` from `@tokens-studio/sd-transforms`
2. Register custom `name/kebab` transform (same logic as SD script)
3. Register custom formats: `token-tailwind/tailwind`, `token-tailwind/flutter`
4. Parse `$themes` from input to enumerate themes
5. For each matching theme, build `source` and `include` path arrays
6. Instantiate `new StyleDictionary({ source, include, platforms })` in memory
7. Use `buildAllPlatforms()` and intercept output via custom format's `format()` function
   (return string from format, collect in closure — no `buildPath` needed)
8. Return collected strings per theme

### Step 1.3 — Create `src/formats/tailwind.ts`
Custom SD format: maps SD's resolved token list to Tailwind v4 `@theme` block.

```ts
StyleDictionary.registerFormat({
  name: 'token-tailwind/tailwind',
  format: ({ dictionary }) => {
    // Group tokens by type → Tailwind namespace (--color-*, --spacing-*, etc.)
    // Same grouping logic as current generateTailwindConfig() in index.ts
    // Return @theme { ... } string
  }
});
```

Key mapping (same as current `suggestThemeKey` logic):
- `color` → `--color-*`
- `spacing` / `dimension` / `sizing` → `--spacing-*`
- `borderRadius` → `--radius-*`
- `fontSize` → `--text-*`
- `boxShadow` → `--shadow-*`
- `opacity` → `--opacity-*`

### Step 1.4 — Create `src/formats/flutter.ts`
Custom SD format: maps SD's resolved token list to Flutter/Dart `AppTokens` class.
Port the existing `generateFlutterOutput()` logic from `packages/token-tailwind/src/flutter.ts`
into an SD format function.

```ts
StyleDictionary.registerFormat({
  name: 'token-tailwind/flutter',
  format: ({ dictionary }) => {
    // Port existing flutter.ts logic here
    // dictionary.allTokens gives resolved token list
  }
});
```

### Step 1.5 — Create `src/formats/scss.ts`
Custom SD format: typography composite tokens → SCSS `@mixin` blocks.
Port the SD script's `scss/typography-mixins` format.

```ts
StyleDictionary.registerFormat({
  name: 'token-tailwind/scss',
  format: ({ dictionary }) => {
    // Filter tokens where $type === 'typography'
    // For each: generate @mixin <name> { font-family: ...; font-size: ...; ... }
    // Skip non-typography tokens
  }
});
```

### Step 1.6 — Update `src/index.ts`
- Remove `normalizeTokens`, `flattenTokens`, `createMappings`, `generateCssVariables`,
  `generateTailwindConfig` from the public API (they are replaced by `sd-bridge.ts`)
- Keep and re-export: `TokenType`, `ParsedToken`, `TokenMapping`, `updateMappingKey`,
  `slugify` (still needed by web app for key renaming UI)
- Re-export `convert`, `ConvertOptions`, `ConvertResult` from `sd-bridge.ts`
- Keep `generateFlutterOutput` as a thin re-export (or remove if flutter format covers it)

---

## Phase 2 — Web app: backend API layer

The web app is currently a pure client-side Vite/React app. SD requires Node.js.
Choose one of the following sub-options:

### Option 2A — Add a Hono API server (minimal change)
```
apps/
├── web/          # existing Vite React app (unchanged frontend)
└── api/          # NEW: Hono server
    ├── src/
    │   └── index.ts    # POST /convert endpoint
    └── package.json
```

`POST /convert` accepts `{ tokens: object, themeName?: string }`,
calls `convert()` from `packages/token-tailwind`, returns `ConvertResult[]`.

Frontend: replace direct `convert()` call with `fetch('/convert', { method: 'POST', body })`.

### Option 2B — Migrate apps/web to Next.js
- Add `apps/web/app/api/convert/route.ts` as a Next.js route handler
- Runs SD on the server, streams results back
- More infrastructure change but unified app

**Recommendation: Option 2A** — least disruption to the existing React frontend.

---

## Phase 3 — Web app UI updates

### Step 3.1 — ThemeSelector component
File: `apps/web/src/components/ThemeSelector.tsx`

```tsx
// Calls GET /themes (or derives from /convert dry-run) to list available themes
// Renders a <select> or tab list
// On change: triggers re-conversion with selected themeName
```

### Step 3.2 — SCSS output tab
File: `apps/web/src/components/DashboardSection.tsx`

Add a fourth output tab "SCSS Mixins" alongside CSS Variables, Tailwind Config, Flutter.
Only enabled when the conversion result contains `scss !== ''` (i.e. typography tokens exist).

### Step 3.3 — Update `useTokenConverter.ts`
- Change from direct library call to `fetch('/convert', ...)`
- Handle loading/error states for async API call
- Accept `selectedTheme` parameter and pass to API

---

## Phase 4 — CLI updates

File: `packages/token-tailwind/src/cli.ts` (or wherever CLI entry is)

New flags:
```
--theme <name>        Process a specific theme by name
--group <name>        Filter themes by group (e.g. --group api)
--all-themes          Generate separate output files per theme (default if $themes exists)
--out-dir <path>      Output directory for per-theme files
--scss                Also generate SCSS typography mixins file
```

Per-theme output naming: `<out-dir>/<theme-name>.css`, `<out-dir>/<theme-name>.tailwind.css`,
`<out-dir>/_<theme-name>.scss`

---

## Known limitations and risks

| Risk | Mitigation |
|---|---|
| SD 4.x API may change | Pin version in package.json, integration tests |
| No browser support for SD | Entire web conversion must go through API — latency for large token files |
| `@tokens-studio/sd-transforms` may not cover all Tokens Studio token types | Test against real token files before shipping |
| Adding a server to the monorepo | Adds deployment complexity (API server must be hosted alongside web app) |
| Custom formats must stay in sync with SD's token model | SD major version upgrades require format review |

---

## File checklist

```
packages/token-tailwind/src/
  [ ] sd-bridge.ts           # new
  [ ] formats/tailwind.ts    # new
  [ ] formats/flutter.ts     # new (ported from flutter.ts)
  [ ] formats/scss.ts        # new
  [ ] index.ts               # updated (remove old pipeline, re-export sd-bridge)
  [ ] flutter.ts             # deleted (replaced by formats/flutter.ts)

apps/api/src/               # new (Option 2A)
  [ ] index.ts               # Hono server with POST /convert

apps/web/src/
  [ ] hooks/useTokenConverter.ts    # updated (fetch instead of direct call)
  [ ] components/ThemeSelector.tsx  # new
  [ ] components/DashboardSection.tsx # updated (SCSS tab)
```
