/**
 * Emitter contract. Emitters turn the resolved preset + per-mode token models
 * into output files. The registry lets any target add its own emitter without
 * touching the core.
 */

import type { Mode, OutputFile, Preset, TokenModel } from "../types.js";

export interface EmitterContext {
  /** Theme/module machine name → `{provider}.ui_skins.*.yml`. */
  provider: string;
  /** The normalized mapping/target preset. */
  preset: Preset;
  /** Declared modes (brands/light-dark), in config order. */
  modes: Mode[];
  /** Parsed DTCG model per mode id. */
  models: Map<string, TokenModel>;
  /** The mode that owns the `:root` scope. */
  defaultMode: string;
  /** Optional id prefix for generated UI Skins variable ids. */
  prefix?: string;
  /** rem<->px base. */
  remBase: number;
  /** Sink for non-fatal warnings. */
  warn: (message: string) => void;
}

export interface Emitter {
  /** Stable id used in `targets` / preset `emitters`. */
  id: string;
  /** One-line description (shown in `--help`). */
  description: string;
  /** Produce zero or more output files. */
  emit(ctx: EmitterContext): OutputFile[];
}
