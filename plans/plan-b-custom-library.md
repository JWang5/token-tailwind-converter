# Plan B — Extended Custom Library

## Goal
Extend the existing `packages/token-tailwind` library to support multi-theme output, correct
Tokens Studio merge semantics, composite typography tokens, SCSS mixin generation, value transforms,
and full color modifier support via `culori`. One small runtime dependency. Fully browser-safe.

## When to choose this plan
- No server layer in the web app is acceptable
- Full color modifier support is needed without a Node.js dependency
- Bundle size matters (`culori` is ~12KB tree-shaken, vs `style-dictionary` + `@tokens-studio/sd-transforms` at ~500KB)
- Full control over the pipeline is preferred over upstream maintenance

---

## Documented limitations (by design)

| Feature | Behavior |
|---|---|
| Color modifiers (lighten/darken/mix/alpha) | **Fully supported via `culori`** |
| Math expressions in token values (`{size.base} * 2`) | Not evaluated, treated as string |
| Composite tokens beyond typography (border, gradient) | Flattened to individual tokens or typed as `misc` |

Math expressions and non-typography composites can be added incrementally. The warning system
ensures unsupported features are visible, not silent.

---

## Phase 1 — Library: types and multi-theme foundation

### Step 1.1 — Create `src/types.ts`
Extract all interfaces and type definitions from `index.ts` into a dedicated file.
Add new types needed for multi-theme support.

**New types to add:**
```ts
// Tokens Studio selectedTokenSets values
export type TokenSetStatus = 'enabled' | 'source' | 'disabled';

// A resolved theme definition parsed from $themes
export interface ThemeDefinition {
  id: string;
  name: string;
  group?: string;
  sourceSets: string[];   // selectedTokenSets === "enabled" → emitted in output
  includeSets: string[];  // selectedTokenSets === "source" → resolved but not emitted
}

// Extended ParsedToken with provenance
export interface ParsedToken {
  path: string[];
  name: string;
  value: string | number | Record<string, unknown>; // extend for composite
  type: TokenType;
  emittable: boolean;    // false for tokens from includeSets (reference only)
}

// New token type for composite typography objects
export type TokenType =
  | 'color'
  | 'spacing'
  | 'borderRadius'
  | 'fontSize'
  | 'boxShadow'
  | 'opacity'
  | 'typography'   // NEW: composite token, value is an object
  | 'misc';
```

### Step 1.2 — Create `src/themes.ts`
Parse `$themes` and `$metadata` from Tokens Studio JSON. Expose `listThemes()`.

**Implementation:**
```ts
export function listThemes(tokens: unknown): ThemeDefinition[]
// Reads tokens.$themes array
// For each theme entry:
//   sourceSets = keys where selectedTokenSets[key] === "enabled"
//   includeSets = keys where selectedTokenSets[key] === "source"
//   disabled = keys where selectedTokenSets[key] === "disabled" (ignored)
//   group = theme.group if present
// Returns [] if no $themes key (caller should treat entire input as single theme)

export function getTokenSetOrder(tokens: unknown): string[]
// Reads tokens.$metadata.tokenSetOrder
// Returns [] if not present (caller falls back to Object.keys order)
```

**Edge cases to handle:**
- `$themes` key missing → return `[]`
- `$metadata.tokenSetOrder` missing → return `[]`
- Theme with all sets disabled → include theme with empty sourceSets/includeSets
- `selectedTokenSets` value is not a known status string → treat as `'disabled'`

### Step 1.3 — Create `src/merge.ts`
Replace `flattenTokensStudioSets` and `deepMerge` in `index.ts` with a correct,
`tokenSetOrder`-aware merge that tracks token provenance.

**Implementation:**
```ts
export interface MergeResult {
  merged: Record<string, unknown>;  // all sets merged (source + include), for reference resolution
  emittableRoots: Set<string>;      // top-level keys that came from sourceSets
}

export function mergeForTheme(
  tokens: Record<string, unknown>,
  theme: ThemeDefinition,
  setOrder: string[],
): MergeResult

// Steps:
// 1. Collect all sets: [...theme.includeSets, ...theme.sourceSets]
// 2. Sort by setOrder (sets not in setOrder go last, in their original relative order)
// 3. deepMerge in sorted order (later sets override earlier — same as SD's behavior)
// 4. emittableRoots = new Set(theme.sourceSets.map(set → first path segment of that set))
//    → used by flattenTokens to tag ParsedToken.emittable

export function deepMerge(
  target: Record<string, unknown>,
  source: Record<string, unknown>,
): void
// Existing deepMerge logic (unchanged)
```

**tokenSetOrder sort logic:**
```ts
function sortSets(sets: string[], order: string[]): string[] {
  const indexed = sets.filter(s => order.includes(s)).sort((a, b) => order.indexOf(a) - order.indexOf(b));
  const unindexed = sets.filter(s => !order.includes(s));
  return [...indexed, ...unindexed];
}
```

---

## Phase 2 — Library: transforms and composite token support

### Step 2.1 — Install `culori`

```bash
pnpm add culori --filter token-tailwind
pnpm add -D @types/culori --filter token-tailwind
```

`culori` is pure ESM, zero dependencies, browser-safe, tree-shakeable (~12KB used).
It is the only runtime dependency added by this plan.

### Step 2.2 — Create `src/transforms.ts`
Pure value transform functions. Each takes a raw token and returns a transformed token.
No side effects. Only `culori` is imported (for color modifiers only).

**Transforms to implement:**

```ts
// ts/size/px equivalent: bare number → "Npx"
// Applies to: spacing, borderRadius, fontSize, dimension, sizing
function addPxUnit(value: string | number): string
// e.g. 16 → "16px", "16" → "16px", "16px" → "16px", "1rem" → "1rem" (untouched)

// ts/typography/fontWeight equivalent: string weight name → numeric string
function normalizeFontWeight(value: string | number): string
// e.g. "Bold" → "700", "Regular" → "400", "Medium" → "500"
// Full map: Thin→100, ExtraLight→200, Light→300, Regular→400,
//           Medium→500, SemiBold→600, Bold→700, ExtraBold→800, Black→900

// ts/opacity/percentToDecimal equivalent: "50%" → "0.5"
function normalizeOpacity(value: string | number): string
// e.g. "50%" → "0.5", 50 → "0.5", "0.5" → "0.5" (already decimal, untouched)

// Color modifier support via culori — matches @tokens-studio/sd-transforms behavior
// Reads token.$modify or token.modify: { type, value, color?, space? }
function applyColorModifier(baseValue: string, modifier: ColorModifier): string
// Supported modifier types:
//   lighten  → increase oklch.l by modifier.value
//   darken   → decrease oklch.l by modifier.value
//   alpha    → set alpha channel to modifier.value (0–1)
//   mix      → interpolate between baseValue and modifier.color by modifier.value
// Uses culori: oklch(), formatHex(), interpolate()
// Example:
//   import { oklch, formatHex, interpolate } from 'culori';
//   case 'lighten': return formatHex({ ...oklch(base), l: Math.min(1, color.l + mod.value) });
//   case 'mix':     return formatHex(interpolate([base, mod.color])(mod.value));
// If culori cannot parse baseValue → log warning, return baseValue unmodified

interface ColorModifier {
  type: 'lighten' | 'darken' | 'alpha' | 'mix';
  value: number;       // 0–1
  color?: string;      // for 'mix' only
  space?: string;      // color space hint, default 'oklch'
}

// Public entry point — apply all relevant transforms based on token type
export function applyTransforms(token: RawToken, path: string[]): { value: string | number }
// Dispatch:
//   has modify/$modify field + type color → applyColorModifier
//   type spacing/dimension/sizing/borderRadius/fontSize → addPxUnit
//   type opacity → normalizeOpacity
//   sub-key fontWeight inside typography object → normalizeFontWeight
```

### Step 2.3 — Update `src/flatten.ts` (extract from `index.ts`)
Extract `flattenTokens` into its own file. Add:

1. **Composite token detection**: if `$type === 'typography'` and `$value` is a non-null object
   with typography sub-keys (`fontFamily`, `fontSize`, `fontWeight`, `lineHeight`, etc.),
   return a single `ParsedToken` with `type: 'typography'` and `value` as the raw object.
   Do NOT recurse into it.

2. **`emittable` flag**: add `sourceRoots: Set<string>` parameter. Set
   `emittable = sourceRoots.size === 0 || sourceRoots.has(path[0])`.
   When `sourceRoots` is empty (no theme context), all tokens are emittable.

3. **`applyTransforms` call**: after resolving type, call `applyTransforms(rawToken, path)`
   to normalise units, fontWeight, opacity before storing in `ParsedToken.value`.

**Updated signature:**
```ts
export function flattenTokens(
  node: unknown,
  path?: string[],
  sourceRoots?: Set<string>,
): ParsedToken[]
```

### Step 2.4 — Update `src/reference.ts` (extract from `index.ts`)
Extract `resolveThemeValue` and `resolveCssVarValue`. Add circular reference detection.

```ts
export function resolveThemeValue(
  mapping: { value: string | number | object; path: string[] },
  allMappings: Array<{ path: string[]; themeKey: string }>,
  visited?: Set<string>,  // NEW: circular reference guard
): string

// If visited already contains the current path key → throw:
// throw new Error(`Circular token reference detected: ${[...visited, key].join(' → ')}`)
// Otherwise: add key to visited before recursing
```

---

## Phase 3 — Library: SCSS generator and multi-theme output

### Step 3.1 — Create `src/generators/scss.ts`

```ts
export function generateScssTypographyMixins(mappings: TokenMapping[]): string
```

**Output format:**
```scss
// Do not edit directly — generated by token-tailwind-converter.

@mixin text-heading-xl {
  font-family: 'Inter';
  font-size: 2rem;
  font-weight: 700;
  line-height: 1.2;
  letter-spacing: -0.02em;
}

@mixin text-body-md {
  font-family: 'Inter';
  font-size: 1rem;
  font-weight: 400;
  line-height: 1.5;
}
```

**Implementation:**
- Filter `mappings` where `type === 'typography'`
- For each: derive mixin name from `token.path.join('-')`
- Cast `token.value` to `TypographyValue` object
- Only emit properties that are present and non-empty
- Emit `letter-spacing` only if not `"0"` or `"0px"`
- Emit `text-decoration` only if not `"none"`
- Emit `text-transform` from `textCase` field

**TypographyValue interface:**
```ts
interface TypographyValue {
  fontFamily?: string;
  fontSize?: string | number;
  fontWeight?: string | number;
  lineHeight?: string | number;
  letterSpacing?: string | number;
  textDecoration?: string;
  textCase?: string;
  paragraphSpacing?: string | number;
}
```

### Step 3.2 — Update `src/generators/css.ts` and `src/generators/tailwind.ts`
Extract from `index.ts`. Add:
- Skip tokens where `emittable === false` (include-only tokens from reference sets)
- `generateCssVariables` gains optional `themeName` parameter → wraps output in
  `:root` or `[data-theme="<name>"]` selector

**CSS output for multi-theme:**
```css
/* Default theme */
:root {
  --color-primary: #0070f3;
}

/* brand-b theme */
[data-theme="brand-b"] {
  --color-primary: #ff6b00;
}
```

### Step 3.3 — Update `src/index.ts`
Replace inline logic with imports from the new modules. Expose new public API:

```ts
// New public exports
export { listThemes, getTokenSetOrder } from './themes.js';
export type { ThemeDefinition, TokenSetStatus } from './types.js';
export { generateScssTypographyMixins } from './generators/scss.js';

// Updated existing exports (same names, extended behavior)
export { normalizeTokens, normalizeTokensForTheme } from './merge.js';
export { flattenTokens } from './flatten.js';
export { createMappings } from './index.js';           // unchanged signature
export { generateCssVariables } from './generators/css.js';
export { generateTailwindConfig } from './generators/tailwind.js';
export { generateFlutterOutput } from './generators/flutter.js'; // unchanged

// New orchestration helper
export async function convertTheme(
  tokens: unknown,
  theme: ThemeDefinition,
): Promise<{ css: string; tailwind: string; scss: string; flutter: string }>
```

---

## Phase 4 — Web app UI updates

### Step 4.1 — ThemeSelector component
File: `apps/web/src/components/ThemeSelector.tsx`

```tsx
interface Props {
  themes: ThemeDefinition[];
  selected: ThemeDefinition | null;
  onChange: (theme: ThemeDefinition | null) => void;
}

// Renders a dropdown or tab strip
// "All tokens" option when no $themes present (current behavior)
// Shows theme.group as an optgroup label if group is present
```

### Step 4.2 — SCSS output tab
File: `apps/web/src/components/DashboardSection.tsx`

- Add "SCSS Mixins" tab alongside CSS Variables, Tailwind Config, Flutter
- Tab is only enabled (clickable) when `scss !== ''`
- When no typography tokens exist: show a dimmed tab with tooltip
  "No typography composite tokens found"

### Step 4.3 — Update `useTokenConverter.ts`
File: `apps/web/src/hooks/useTokenConverter.ts`

New state and logic:
```ts
const [themes, setThemes] = useState<ThemeDefinition[]>([]);
const [selectedTheme, setSelectedTheme] = useState<ThemeDefinition | null>(null);

// On token file load: call listThemes(), setThemes result, auto-select first theme
// On selectedTheme change: re-run conversion for that theme
// Expose scss string alongside existing css/tailwind/flutter outputs
```

**Conversion flow (updated):**
1. `normalizeTokens(raw)` → detect Tokens Studio format
2. `listThemes(raw)` → populate theme list
3. If themes exist: `mergeForTheme(raw, selectedTheme, setOrder)` → `MergeResult`
4. `flattenTokens(merged, [], emittableRoots)` → `ParsedToken[]` (with emittable tags)
5. `createMappings(tokens)` → `TokenMapping[]`
6. `generateCssVariables(mappings, selectedTheme?.name)` → `css`
7. `generateTailwindConfig(mappings)` → `tailwind`
8. `generateScssTypographyMixins(mappings)` → `scss`
9. `generateFlutterOutput(mappings)` → `flutter`

### Step 4.4 — Log unconverted tokens
Add a `ConversionWarnings` component or expand `StatsCards` to surface:
- Count of tokens with `emittable === false` (reference-only, not in output)
- Count of tokens with `type === 'misc'` (no Tailwind mapping found)
- Any color modifier warnings collected during `applyTransforms`

---

## Phase 5 — CLI updates

File: `packages/token-tailwind/src/cli.ts`

New flags:
```
--theme <name>         Process one theme by name (default: all themes)
--group <name>         Filter themes by group field
--scss                 Also write SCSS typography mixin file
--out-dir <path>       Output directory (default: current dir)
--theme-selector       Write [data-theme="x"] CSS selectors (default: :root)
```

Per-theme output files:
```
<out-dir>/<theme-name>.css           # CSS custom properties
<out-dir>/<theme-name>.tailwind.css  # Tailwind @theme block
<out-dir>/_<theme-name>.scss         # SCSS typography mixins (if --scss)
<out-dir>/<theme-name>.dart          # Flutter (if --flutter)
```

**Directory input support:**
When `--input` is a directory, load files in this order:
1. Read `$metadata.json` for `tokenSetOrder`
2. Read `$themes.json` for theme definitions
3. For each set referenced in themes: read `<set>.json`
4. Merge into the same in-memory structure as single-file input
This mirrors how the SD script reads `tokens/` directories.

---

## File checklist

```
packages/token-tailwind/
  [ ] package.json                # updated — add "culori": "^3"

packages/token-tailwind/src/
  [ ] types.ts                    # new — extracted + extended types
  [ ] themes.ts                   # new — listThemes(), getTokenSetOrder()
  [ ] merge.ts                    # new — mergeForTheme(), sortSets(), deepMerge()
  [ ] transforms.ts               # new — addPxUnit(), normalizeFontWeight(), applyColorModifier() via culori
  [ ] flatten.ts                  # new — extracted + composite support + emittable tag
  [ ] reference.ts                # new — extracted + circular reference detection
  [ ] generators/css.ts           # new — extracted + emittable filter + theme selector
  [ ] generators/tailwind.ts      # new — extracted + emittable filter
  [ ] generators/scss.ts          # new — generateScssTypographyMixins()
  [ ] generators/flutter.ts       # new — moved from flutter.ts (unchanged logic)
  [ ] index.ts                    # updated — re-exports, convertTheme() orchestrator
  [ ] flutter.ts                  # deleted — replaced by generators/flutter.ts

apps/web/src/
  [ ] components/ThemeSelector.tsx          # new
  [ ] components/DashboardSection.tsx       # updated — SCSS tab
  [ ] hooks/useTokenConverter.ts            # updated — theme state, scss output, warnings
  [ ] utils/conversionWarnings.ts           # new — collect/format transform warnings
```

---

## Test cases to write (per module)

### themes.ts
- `listThemes` with no `$themes` key → returns `[]`
- `listThemes` with mixed enabled/source/disabled sets → correct split
- `getTokenSetOrder` with missing `$metadata` → returns `[]`

### merge.ts
- Sets are merged in `tokenSetOrder` order, not insertion order
- Later set in order overrides earlier set for same key
- `emittableRoots` only contains keys from `sourceSets`

### transforms.ts
- `addPxUnit(16)` → `"16px"`
- `addPxUnit("16px")` → `"16px"` (no double px)
- `addPxUnit("1rem")` → `"1rem"` (untouched)
- `normalizeFontWeight("Bold")` → `"700"`
- `normalizeOpacity("50%")` → `"0.5"`
- `applyColorModifier("#0070f3", { type: "lighten", value: 0.2 })` → lightened hex via oklch
- `applyColorModifier("#0070f3", { type: "alpha", value: 0.5 })` → hex with alpha channel
- `applyColorModifier("#0070f3", { type: "mix", value: 0.5, color: "#ff0000" })` → mixed color
- Unparseable base color → warning logged, base value returned unmodified

### flatten.ts
- Composite typography object → single token with `type: 'typography'`
- Token in includeSet → `emittable: false`
- Token in sourceSet → `emittable: true`
- No sourceRoots passed → all tokens `emittable: true`

### reference.ts
- `A → B → A` circular reference → throws with descriptive message
- `A → B → C` valid chain → resolves to C's value
