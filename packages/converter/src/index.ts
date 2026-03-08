import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import StyleDictionary from 'style-dictionary';
import {
  flattenTokens,
  createMappings,
  generateTailwindConfig,
} from '@ttc/core';

export type { TokenMapping, ParsedToken, TokenType } from '@ttc/core';

export interface ConvertResult {
  css: string;
  tailwindConfig: string;
  mappings: import('@ttc/core').TokenMapping[];
}

export async function convert(
  tokens: Record<string, unknown>,
): Promise<ConvertResult> {
  const normalized = isTokensStudioFormat(tokens)
    ? flattenTokensStudioSets(tokens)
    : tokens;

  const parsed = flattenTokens(normalized);
  const mappings = createMappings(parsed);
  const tailwindConfig = generateTailwindConfig(mappings);
  const css = await buildCss(normalized);
  return { css, tailwindConfig, mappings };
}

// ---------------------------------------------------------------------------
// Tokens Studio (Figma Tokens) multi-set format support
//
// Tokens Studio exports a JSON where each top-level key is a token set name
// (e.g. "global/brand-a/color", "alias/mode/color-light"). Style Dictionary
// expects tokens at the root level, so we merge all sets into one object and
// strip the $themes / $metadata keys that Tokens Studio adds.
//
// Cross-set references like {global.color.palette.mint.50} resolve correctly
// once all sets are merged together.
//
// ---------------------------------------------------------------------------

function isTokensStudioFormat(tokens: Record<string, unknown>): boolean {
  return (
    '$metadata' in tokens ||
    '$themes' in tokens ||
    Object.keys(tokens).some((k) => k.includes('/'))
  );
}

function flattenTokensStudioSets(
  tokens: Record<string, unknown>,
): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(tokens)) {
    if (key === '$themes' || key === '$metadata') continue;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      deepMerge(result, value as Record<string, unknown>);
    }
  }
  return result;
}

function deepMerge(
  target: Record<string, unknown>,
  source: Record<string, unknown>,
): void {
  for (const [key, value] of Object.entries(source)) {
    if (
      value &&
      typeof value === 'object' &&
      !Array.isArray(value) &&
      target[key] &&
      typeof target[key] === 'object' &&
      !Array.isArray(target[key])
    ) {
      deepMerge(
        target[key] as Record<string, unknown>,
        value as Record<string, unknown>,
      );
    } else {
      target[key] = value;
    }
  }
}

// ---------------------------------------------------------------------------

async function buildCss(tokens: Record<string, unknown>): Promise<string> {
  const tempRoot = await mkdtemp(
    path.join(os.tmpdir(), 'ttc-style-dictionary-'),
  );
  const tokensPath = path.join(tempRoot, 'tokens.json');
  const buildPath = path.join(tempRoot, 'build');
  const outputPath = path.join(buildPath, 'tokens.css');

  try {
    await writeFile(tokensPath, JSON.stringify(tokens, null, 2), 'utf-8');

    const sd = new StyleDictionary({
      log: { errors: { brokenReferences: 'console' } },
      source: [tokensPath.split('\\').join('/')],
      platforms: {
        css: {
          transformGroup: 'css',
          buildPath: buildPath.split('\\').join('/') + '/',
          files: [
            {
              destination: 'tokens.css',
              format: 'css/variables',
              options: { outputReferences: false },
            },
          ],
        },
      },
    });
    await sd.buildAllPlatforms();

    try {
      return await readFile(outputPath, 'utf-8');
    } catch (e: unknown) {
      if ((e as NodeJS.ErrnoException).code === 'ENOENT') return '';
      throw e;
    }
  } finally {
    await rm(tempRoot, { recursive: true, force: true });
  }
}
