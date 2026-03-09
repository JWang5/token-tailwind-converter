export type TokenType =
  | "color"
  | "spacing"
  | "borderRadius"
  | "fontSize"
  | "boxShadow"
  | "opacity"
  | "misc";

export type TailwindCategory =
  | "colors"
  | "textColor"
  | "borderColor"
  | "spacing"
  | "borderRadius"
  | "fontSize"
  | "boxShadow"
  | "opacity"
  | "extend";

export interface ParsedToken {
  path: string[];
  name: string;
  value: string | number;
  type: TokenType;
}

export interface TokenPreview {
  label: string;
  content: string;
  styles: Record<string, string>;
}

export interface TokenMapping extends ParsedToken {
  cssVarName: string;
  themeKey: string;
  themeValue: string; // direct CSS value, or var(--other-themeKey) for token references
  category: TailwindCategory;
  tailwindKey: string;
  utility: string;
  preview: TokenPreview;
}

// ---------------------------------------------------------------------------
// Tokens Studio (Figma Tokens) multi-set format support
// ---------------------------------------------------------------------------

export function isTokensStudioFormat(tokens: Record<string, unknown>): boolean {
  return (
    "$metadata" in tokens ||
    "$themes" in tokens ||
    Object.keys(tokens).some((k) => k.includes("/"))
  );
}

/**
 * Accepts any unknown input and normalises it into a flat token record.
 * Handles Tokens Studio multi-set JSON automatically.
 */
export function normalizeTokens(tokens: unknown): Record<string, unknown> {
  if (!tokens || typeof tokens !== "object" || Array.isArray(tokens)) {
    return {};
  }
  const record = tokens as Record<string, unknown>;
  return isTokensStudioFormat(record) ? flattenTokensStudioSets(record) : record;
}

function flattenTokensStudioSets(tokens: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(tokens)) {
    if (key === "$themes" || key === "$metadata") continue;
    if (value && typeof value === "object" && !Array.isArray(value)) {
      deepMerge(result, value as Record<string, unknown>);
    }
  }
  return result;
}

function deepMerge(target: Record<string, unknown>, source: Record<string, unknown>): void {
  for (const [key, value] of Object.entries(source)) {
    if (
      value &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      target[key] &&
      typeof target[key] === "object" &&
      !Array.isArray(target[key])
    ) {
      deepMerge(target[key] as Record<string, unknown>, value as Record<string, unknown>);
    } else {
      target[key] = value;
    }
  }
}

// ---------------------------------------------------------------------------

export function flattenTokens(node: unknown, path: string[] = []): ParsedToken[] {
  if (!node || typeof node !== "object" || Array.isArray(node)) {
    return [];
  }

  const current = node as Record<string, unknown>;
  const value = current.value ?? current.$value;
  const explicitType = current.type ?? current.$type;

  if (value !== undefined) {
    return [
      {
        path,
        name: path[path.length - 1] || "token",
        value: value as string | number,
        type: inferType(path, value as string | number, explicitType)
      }
    ];
  }

  return Object.entries(current).flatMap(([key, child]) =>
    flattenTokens(child, [...path, slugify(key)])
  );
}

export function createMappings(tokens: ParsedToken[]): TokenMapping[] {
  // First pass: build all mappings with themeKeys so references can be resolved.
  const partial = tokens.map((token) => {
    const cssVarName = `--${token.path.join("-")}`;
    const tailwindKey = token.path.join("-");
    return {
      ...token,
      cssVarName,
      themeKey: suggestThemeKey(token, cssVarName),
      themeValue: "", // filled below
      category: getTailwindCategory(token),
      tailwindKey,
      utility: suggestUtilityClass(token, tailwindKey),
      preview: buildPreview(token)
    };
  });

  // Second pass: resolve reference values like {color.brand-a.primary} → var(--themeKey).
  return partial.map((mapping) => ({
    ...mapping,
    themeValue: resolveThemeValue(mapping, partial)
  }));
}

export function updateMappingKey(
  mappings: TokenMapping[],
  cssVarName: string,
  newThemeKey: string
): TokenMapping[] {
  const target = mappings.find((m) => m.cssVarName === cssVarName);
  if (!target) return mappings;

  const resolvedKey = newThemeKey.trim() || target.themeKey;
  const oldRef = `var(${target.themeKey})`;
  const newRef = `var(${resolvedKey})`;

  return mappings.map((mapping) => {
    if (mapping.cssVarName === cssVarName) {
      return { ...mapping, themeKey: resolvedKey };
    }
    // Cascade: update any themeValue that var()-references the renamed key.
    if (mapping.themeValue === oldRef) {
      return { ...mapping, themeValue: newRef };
    }
    return mapping;
  });
}

export function generateTailwindConfig(mappings: TokenMapping[]): string {
  const groups = new Map<string, TokenMapping[]>();

  for (const mapping of mappings) {
    const group =
      mapping.category === "textColor" || mapping.category === "borderColor"
        ? "colors"
        : mapping.category;
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group)!.push(mapping);
  }

  const lines: string[] = [
    "/**",
    " * Tailwind CSS v4 theme — generated by token-tailwind-converter.",
    ' * Add this after @import "tailwindcss" in your main CSS file.',
    " */",
    "",
    "@theme {"
  ];

  let first = true;
  for (const [group, tokens] of groups) {
    if (!first) lines.push("");
    first = false;
    lines.push(`  /* ${group} */`);
    for (const token of tokens) {
      lines.push(`  ${token.themeKey}: ${token.themeValue};`);
    }
  }

  lines.push("}", "");
  return lines.join("\n");
}

export function generateCssVariables(mappings: TokenMapping[]): string {
  const pathToCssVar = new Map<string, string>(
    mappings.map((m) => [m.path.join("-"), m.cssVarName])
  );

  const lines: string[] = [
    "/**",
    " * CSS custom properties — generated by token-tailwind-converter.",
    " * Add this to your main CSS file.",
    " */",
    "",
    ":root {"
  ];

  for (const mapping of mappings) {
    lines.push(`  ${mapping.cssVarName}: ${resolveCssVarValue(mapping.value, pathToCssVar)};`);
  }

  lines.push("}", "");
  return lines.join("\n");
}

function resolveCssVarValue(
  value: string | number,
  pathToCssVar: Map<string, string>
): string {
  const raw = String(value);
  const match = raw.match(/^\{(.+)\}$/);
  if (!match) {
    return typeof value === "number" ? `${value}px` : raw;
  }
  const refPath = match[1].split(".").map(slugify).join("-");
  const cssVar = pathToCssVar.get(refPath);
  return cssVar ? `var(${cssVar})` : raw;
}

function resolveThemeValue(
  mapping: { value: string | number; path: string[] },
  allMappings: Array<{ path: string[]; themeKey: string }>
): string {
  const raw = String(mapping.value);
  const match = raw.match(/^\{(.+)\}$/);
  if (!match) {
    return typeof mapping.value === "number" ? `${mapping.value}px` : raw;
  }
  // Reference like {color.brand-a.primary} → look up themeKey of that token.
  const refPath = match[1].split(".").map(slugify);
  const refKey = refPath.join("-");
  const ref = allMappings.find((m) => m.path.join("-") === refKey);
  return ref ? `var(${ref.themeKey})` : raw;
}

export function slugify(value: string): string {
  return value
    .trim()
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
}

function inferType(
  path: string[],
  value: string | number,
  explicitType: unknown
): TokenType {
  if (explicitType) {
    return normalizeType(String(explicitType));
  }

  const joined = path.join("-").toLowerCase();
  if (isColor(value) || joined.includes("color") || joined.includes("brand")) {
    return "color";
  }
  if (joined.includes("space") || joined.includes("spacing") || joined.includes("gap")) {
    return "spacing";
  }
  if (joined.includes("radius")) {
    return "borderRadius";
  }
  if (joined.includes("shadow")) {
    return "boxShadow";
  }
  if (joined.includes("font") || joined.includes("type") || joined.includes("text-size")) {
    return "fontSize";
  }
  if (joined.includes("opacity")) {
    return "opacity";
  }
  if (typeof value === "number" || /^\d+(\.\d+)?(px|rem|em|%)$/.test(String(value))) {
    return "spacing";
  }
  return "misc";
}

function normalizeType(type: string): TokenType {
  const lowered = type.toLowerCase();
  if (lowered === "color") return "color";
  if (["spacing", "dimension", "sizing"].includes(lowered)) return "spacing";
  if (["borderradius", "radius"].includes(lowered)) return "borderRadius";
  if (["fontsize", "typography"].includes(lowered)) return "fontSize";
  if (["boxshadow", "shadow"].includes(lowered)) return "boxShadow";
  if (lowered === "opacity") return "opacity";
  return "misc";
}

function getTailwindCategory(token: ParsedToken): TailwindCategory {
  if (token.type === "color") {
    const joined = token.path.join("-");
    if (joined.includes("text")) return "textColor";
    if (joined.includes("border")) return "borderColor";
    return "colors";
  }
  if (token.type === "spacing") return "spacing";
  if (token.type === "borderRadius") return "borderRadius";
  if (token.type === "fontSize") return "fontSize";
  if (token.type === "boxShadow") return "boxShadow";
  if (token.type === "opacity") return "opacity";
  return "extend";
}

function suggestUtilityClass(token: ParsedToken, tailwindKey: string): string {
  switch (getTailwindCategory(token)) {
    case "colors":
      return `bg-${tailwindKey}`;
    case "textColor":
      return `text-${tailwindKey}`;
    case "borderColor":
      return `border-${tailwindKey}`;
    case "spacing":
      return tailwindKey.includes("gap") ? `gap-${tailwindKey}` : `p-${tailwindKey}`;
    case "borderRadius":
      return `rounded-${tailwindKey}`;
    case "fontSize":
      return `text-${tailwindKey}`;
    case "boxShadow":
      return `shadow-${tailwindKey}`;
    case "opacity":
      return `opacity-${tailwindKey}`;
    default:
      return `token-${tailwindKey}`;
  }
}

// Maps a token to the Tailwind v4 theme variable namespace for its type.
// Path segments that duplicate the type prefix are stripped to avoid --color-color-*.
function suggestThemeKey(token: ParsedToken, _cssVarName: string): string {
  const last = normalizeSizeName(token.path[token.path.length - 1] ?? "");

  switch (token.type) {
    case "color":
      return `--color-${stripLeading(token.path, ["color"]).join("-") || last}`;
    case "spacing":
      return `--spacing-${stripLeading(token.path, ["spacing", "space"]).join("-") || last}`;
    case "borderRadius":
      return `--radius-${last}`;
    case "fontSize":
      return `--text-${last}`;
    case "boxShadow":
      return `--shadow-${last}`;
    case "opacity":
      return `--opacity-${token.path.join("-")}`;
    default:
      return `--${token.path.join("-")}`;
  }
}

function stripLeading(path: string[], prefixes: string[]): string[] {
  const first = path[0]?.toLowerCase() ?? "";
  return prefixes.some((p) => first === p) ? path.slice(1) : path;
}

const SIZE_ALIASES: Record<string, string> = {
  "2xsmall": "2xs",
  "xsmall": "xs",
  "small": "sm",
  "medium": "md",
  "large": "lg",
  "xlarge": "xl",
  "2xlarge": "2xl",
  "3xlarge": "3xl",
  "4xlarge": "4xl",
};

function normalizeSizeName(name: string): string {
  const lower = name.toLowerCase();
  return SIZE_ALIASES[lower] ?? lower;
}

function buildPreview(token: ParsedToken): TokenPreview {
  if (token.type === "color") {
    const color = String(token.value);
    return {
      label: "Color swatch",
      content: color,
      styles: {
        background: color,
        color: getContrastColor(color)
      }
    };
  }

  if (token.type === "spacing") {
    const spacing = normalizeCssLength(token.value);
    return {
      label: `Spacing preview (${spacing})`,
      content: `Padding ${spacing}`,
      styles: {
        padding: spacing,
        background: "rgba(29, 107, 87, 0.12)"
      }
    };
  }

  if (token.type === "borderRadius") {
    return {
      label: "Radius preview",
      content: `Radius ${token.value}`,
      styles: {
        borderRadius: normalizeCssLength(token.value),
        background: "rgba(219, 91, 42, 0.16)"
      }
    };
  }

  if (token.type === "fontSize") {
    return {
      label: "Typography preview",
      content: "Ag",
      styles: {
        fontSize: normalizeCssLength(token.value),
        fontWeight: "700"
      }
    };
  }

  if (token.type === "boxShadow") {
    return {
      label: "Shadow preview",
      content: "Shadow",
      styles: {
        boxShadow: String(token.value),
        background: "#ffffff",
        border: "1px solid rgba(25, 21, 16, 0.08)"
      }
    };
  }

  if (token.type === "opacity") {
    return {
      label: "Opacity preview",
      content: `Opacity ${token.value}`,
      styles: {
        opacity: String(token.value),
        background: "#1d6b57",
        color: "#ffffff"
      }
    };
  }

  return {
    label: "Token preview",
    content: String(token.value),
    styles: {}
  };
}

function isColor(value: string | number): boolean {
  const text = String(value).trim();
  return (
    /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(text) ||
    /^rgb(a)?\(/i.test(text) ||
    /^hsl(a)?\(/i.test(text)
  );
}

function normalizeCssLength(value: string | number): string {
  return typeof value === "number" ? `${value}px` : String(value);
}

function getContrastColor(color: string): string {
  if (!/^#([0-9a-f]{6})$/i.test(color)) {
    return "#ffffff";
  }

  const hex = color.slice(1);
  const red = Number.parseInt(hex.slice(0, 2), 16);
  const green = Number.parseInt(hex.slice(2, 4), 16);
  const blue = Number.parseInt(hex.slice(4, 6), 16);
  const luminance = (0.299 * red + 0.587 * green + 0.114 * blue) / 255;
  return luminance > 0.6 ? "#191510" : "#ffffff";
}
