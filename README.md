# token-tailwind-converter

Convert design token JSON into CSS custom properties, Tailwind v4 theme config, and Flutter Dart constants.

## Structure

```text
apps/
  web/              React + Vite UI — upload tokens, review mappings, export outputs
packages/
  token-tailwind/   Zero-dependency library + CLI for token conversion
examples/
  sample-tokens.json
```

## `token-tailwind` package

The core library. Zero dependencies — works in browsers and Node.js.

```ts
import { flattenTokens, createMappings, generateCssVariables, generateTailwindConfig } from 'token-tailwind';

const tokens = JSON.parse(fs.readFileSync('tokens.json', 'utf8'));
const mappings = createMappings(flattenTokens(tokens));

const css = generateCssVariables(mappings);    // :root { --color-primary: #db5b2a; }
const theme = generateTailwindConfig(mappings); // @theme { --color-primary: #db5b2a; }
```

Supports Tokens Studio (Figma) multi-set format and resolves cross-token references like `{color.brand.primary}`.

### CLI

```bash
npx token-tailwind tokens.json --all
```

| Flag         | Output                         |
|--------------|--------------------------------|
| `--css`      | `tokens.css` — CSS custom properties |
| `--tailwind` | `tailwind.css` — Tailwind v4 `@theme` block |
| `--flutter`  | `app_tokens.dart` — Flutter `AppTokens` class |
| `--all`      | All three formats              |
| `--out <dir>`| Output directory (default: `.`) |

Default (no flags): generates `--css` and `--tailwind`.

## Web app

Interactive UI for uploading a token JSON file, reviewing and editing the generated mappings, and downloading the CSS and Tailwind outputs. Conversion runs entirely client-side using the `token-tailwind` library.

1. Upload a `.json` file or load the included sample
2. Review token mappings by category (colors, spacing, typography, …)
3. Edit Tailwind theme keys inline — outputs regenerate on change
4. Download `tokens.css` and `tailwind.css`

## Run locally

```bash
npm install
npm run dev       # web app at http://localhost:5173
```

## Build

```bash
npm run build     # build token-tailwind library (dist/)
npm run build:web # type-check + bundle web app
```
