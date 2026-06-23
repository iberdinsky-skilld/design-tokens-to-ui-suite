/**
 * Public API for design-tokens-to-ui-suite.
 *
 * `build()` is pure with respect to the filesystem for emit: it loads tokens,
 * resolves the preset, runs the selected emitters, and RETURNS the artifacts.
 * The CLI is responsible for writing them (and for `--check`).
 */

import path from "node:path";
import { readFile } from "node:fs/promises";
import type {
  BuildOptions,
  BuildResult,
  Config,
  Mode,
  OutputFile,
  Preset,
  ResolvedToken,
  TokenModel,
} from "./types.js";
import { resolvePreset } from "./mapping.js";
import { validateBuildOptions, validatePreset } from "./validate.js";
import { loadModeTokens, type TokenFormat } from "./tokens.js";
import { expandSources } from "./sources.js";
import "./emitters/index.js"; // register built-ins
import { getEmitter, emitterIds } from "./emitters/registry.js";
import type { EmitterContext } from "./emitters/types.js";

export type {
  BuildOptions,
  BuildResult,
  Config,
  Mode,
  OutputFile,
  Preset,
  MapEntry,
  TokenModel,
  ResolvedToken,
} from "./types.js";
export type { Emitter, EmitterContext } from "./emitters/types.js";
export type { TokenFormat } from "./tokens.js";
export { registerEmitter, listEmitters, emitterIds } from "./emitters/registry.js";
export { bundledPresetNames, loadBundledPreset } from "./mapping.js";
export { expandSources } from "./sources.js";
export { scaffoldMapping } from "./scaffold.js";

/** Identity helper for typed config files (no runtime effect). */
export function defineConfig(config: Config): Config {
  return config;
}

/** Resolve which emitters to run from `targets` + the preset's declared set. */
function selectEmitterIds(targets: string[] | undefined, preset: Preset): string[] {
  const declared = preset.emitters?.length ? preset.emitters : emitterIds();
  if (!targets || targets.length === 0 || targets.includes("all")) return declared;
  return targets;
}

export interface BuildContext {
  options: BuildOptions;
  preset: Preset;
  models: Map<string, TokenModel>;
  baseDir: string;
}

/**
 * Run the full pipeline and return the generated files (+ warnings). Does not
 * write to disk. `baseDir` resolves relative token/mapping paths (default cwd).
 */
export async function build(
  options: BuildOptions,
  baseDir = process.cwd(),
): Promise<BuildResult> {
  validateBuildOptions(options);

  const preset = await resolvePreset(
    { preset: options.preset, mapping: options.mapping },
    baseDir,
  );
  validatePreset(preset);

  const defaultMode = options.defaultMode ?? options.modes[0]!.id;
  const warnings: string[] = [];
  const warn = (m: string) => warnings.push(m);

  // Drop intentionally-unmapped entries (empty token = scaffold TODO).
  const unmapped = preset.map.filter((e) => !e.token);
  for (const e of unmapped) warn(`Target "${e.css}" has no token yet (skipped).`);
  const effective: Preset =
    unmapped.length ? { ...preset, map: preset.map.filter((e) => e.token) } : preset;

  // Load tokens per mode (Style Dictionary).
  const models = new Map<string, TokenModel>();
  for (const mode of options.modes) {
    const sources = await expandSources(mode.tokens, baseDir);
    models.set(mode.id, await loadModeTokens(sources, options.format ?? "dtcg"));
  }

  if (options.warnUnmapped || options.strict) {
    collectUnmapped(options.modes, models, effective, warn);
  }

  const ctx: EmitterContext = {
    provider: options.provider,
    preset: effective,
    modes: options.modes,
    models,
    defaultMode,
    ...(options.prefix ? { prefix: options.prefix } : {}),
    remBase: options.remBase ?? 16,
    warn,
  };

  // Run emitters.
  const files: OutputFile[] = [];
  for (const id of selectEmitterIds(options.targets, preset)) {
    const emitter = getEmitter(id);
    if (!emitter) {
      warn(`Unknown target "${id}" (skipped). Known: ${emitterIds().join(", ")}.`);
      continue;
    }
    files.push(...emitter.emit(ctx));
  }

  if (options.strict && warnings.length) {
    throw new Error(
      `Strict mode: ${warnings.length} warning(s):\n - ${warnings.join("\n - ")}`,
    );
  }

  let changed = false;
  if (options.check) {
    changed = await wouldChange(files, options.out);
  }

  return { files, warnings, changed };
}

/** Warn about DTCG tokens that no mapping entry consumes. */
function collectUnmapped(
  modes: Mode[],
  models: Map<string, TokenModel>,
  preset: Preset,
  warn: (m: string) => void,
): void {
  const mapped = new Set(preset.map.map((e) => e.token));
  for (const mode of modes) {
    const model = models.get(mode.id);
    if (!model) continue;
    for (const tokenPath of model.tokens.keys()) {
      if (!mapped.has(tokenPath)) {
        warn(`Token "${tokenPath}" (mode "${mode.id}") has no mapping target.`);
      }
    }
  }
}

/** True if any generated file differs from what's on disk under `out`. */
async function wouldChange(files: OutputFile[], out: string): Promise<boolean> {
  for (const file of files) {
    const abs = path.resolve(out, file.path);
    let existing: string | null = null;
    try {
      existing = await readFile(abs, "utf8");
    } catch {
      return true; // missing file => would change
    }
    if (existing !== file.contents) return true;
  }
  return false;
}

// ---------------------------------------------------------------------------
// inspect: list available token paths (flow improvement)
// ---------------------------------------------------------------------------

export interface InspectOptions {
  tokens: string | string[];
  format?: TokenFormat;
  /** Case-insensitive substring filter on the token path. */
  filter?: string;
}

/** Load tokens and return them sorted by path (for authoring mappings). */
export async function inspectTokens(
  opts: InspectOptions,
  baseDir = process.cwd(),
): Promise<ResolvedToken[]> {
  const sources = await expandSources(opts.tokens, baseDir);
  const model = await loadModeTokens(sources, opts.format ?? "dtcg");
  const needle = opts.filter?.toLowerCase();
  return [...model.tokens.values()]
    .filter((t) => !needle || t.path.toLowerCase().includes(needle))
    .sort((a, b) => a.path.localeCompare(b.path));
}

// ---------------------------------------------------------------------------
// coverage: how complete is the mapping vs the tokens + target (flow improvement)
// ---------------------------------------------------------------------------

export interface CoverageReport {
  /** Target variables the preset defines. */
  targetTotal: number;
  /** Target variables whose token resolves in the default mode. */
  resolved: number;
  /** Target variables whose `token` path is absent (no value, no fallback). */
  missingTargets: { css: string; token: string; hasFallback: boolean }[];
  /** Tokens present in the input that no mapping entry consumes. */
  unusedTokens: string[];
  /** Total tokens available in the default mode. */
  tokenTotal: number;
}

/** Compute mapping coverage against the default mode's tokens. */
export async function coverageReport(
  options: BuildOptions,
  baseDir = process.cwd(),
): Promise<CoverageReport> {
  validateBuildOptions(options);
  const preset = await resolvePreset(
    { preset: options.preset, mapping: options.mapping },
    baseDir,
  );
  const defaultMode =
    options.modes.find((m) => m.id === (options.defaultMode ?? options.modes[0]!.id)) ??
    options.modes[0]!;
  const sources = await expandSources(defaultMode.tokens, baseDir);
  const model = await loadModeTokens(sources, options.format ?? "dtcg");

  const missingTargets = preset.map
    .filter((e) => !model.has(e.token))
    .map((e) => ({ css: e.css, token: e.token, hasFallback: e.fallback !== undefined }));
  const mappedTokens = new Set(preset.map.map((e) => e.token));
  const unusedTokens = [...model.tokens.keys()].filter((p) => !mappedTokens.has(p)).sort();

  return {
    targetTotal: preset.map.length,
    resolved: preset.map.length - missingTargets.length,
    missingTargets,
    unusedTokens,
    tokenTotal: model.tokens.size,
  };
}
