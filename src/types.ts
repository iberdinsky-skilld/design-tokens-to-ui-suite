/**
 * Core public types for design-tokens-to-ui-suite.
 *
 * These describe the three authorable surfaces (DTCG input, mapping presets,
 * project config) and the build result.
 */

// ---------------------------------------------------------------------------
// DTCG (W3C Design Tokens) — input model
// ---------------------------------------------------------------------------

/** A DTCG `$type`. Open-ended: unknown types are tolerated and passed through. */
export type DtcgType =
  | "color"
  | "dimension"
  | "duration"
  | "fontFamily"
  | "fontWeight"
  | "number"
  | "cubicBezier"
  | "strokeStyle"
  | "border"
  | "transition"
  | "shadow"
  | "gradient"
  | "typography"
  | (string & {});

/** Raw `$value` as found in a DTCG file (object or legacy string forms). */
export type DtcgValue = unknown;

// Note: the DTCG token/group input shapes are owned by Style Dictionary, which
// parses and resolves them (see src/tokens.ts). We only model the *resolved*
// token below.

/** A single token after normalization: flat path, resolved type + value. */
export interface ResolvedToken {
  /** Dot path, e.g. `color.primary`. */
  path: string;
  /** Resolved `$type` (own, inherited from a parent group, or from an alias). */
  type: DtcgType | undefined;
  /** Raw `$value` after alias resolution (may still be an object/array). */
  value: DtcgValue;
  /** Original (pre-resolution) `$value` — useful for diagnostics. */
  raw: DtcgValue;
  $description?: string;
}

/** A parsed DTCG document: a flat, alias-resolved token map. */
export interface TokenModel {
  /** path -> resolved token */
  tokens: Map<string, ResolvedToken>;
  get(path: string): ResolvedToken | undefined;
  has(path: string): boolean;
}

// ---------------------------------------------------------------------------
// Mapping presets + project config
//
// These authorable surfaces are defined as zod schemas in ./schema.ts; the
// types are inferred there and re-exported here so the rest of the codebase has
// one import site for all public types.
// ---------------------------------------------------------------------------

export type {
  ColorFormat,
  DimensionUnit,
  MapEntry,
  Preset,
  Mode,
  BuildOptions,
  Config,
} from "./schema.js";

export interface OutputFile {
  /** Path relative to `out`. */
  path: string;
  contents: string;
}

export interface BuildResult {
  files: OutputFile[];
  warnings: string[];
  /** With `check: true`: whether on-disk output differs from generated. */
  changed: boolean;
}
