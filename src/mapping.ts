/**
 * Preset / mapping loading + normalization.
 *
 * Loads a bundled preset by name OR a custom mapping file/object, applies
 * `extends`, folds in preset `defaults`, derives ids/labels/weights, and
 * validates structure.
 */

import path from "node:path";
import type { MapEntry, Preset } from "./types.js";
import { presetSchema, formatZodIssues } from "./schema.js";
import { loadModule } from "./load.js";

export class MappingError extends Error {
  override name = "MappingError";
}

/** Bundled presets, lazily imported by name. */
const BUNDLED: Record<string, () => Promise<{ default: Preset }>> = {
  "daisyui-5": () => import("./presets/daisyui-5.js"),
  "ui-suite-bootstrap-min": () => import("./presets/ui-suite-bootstrap-min.js"),
};

export function bundledPresetNames(): string[] {
  return Object.keys(BUNDLED);
}

/** Load a bundled preset by name. */
export async function loadBundledPreset(name: string): Promise<Preset> {
  const loader = BUNDLED[name];
  if (!loader) {
    throw new MappingError(
      `Unknown preset "${name}". Available: ${bundledPresetNames().join(", ")}.`,
    );
  }
  const mod = await loader();
  return mod.default;
}

/**
 * Resolve a preset from a name, a file path, or an inline object.
 * `baseDir` resolves relative custom-mapping paths.
 */
export async function resolvePreset(
  source: { preset?: string; mapping?: string | Preset },
  baseDir = process.cwd(),
): Promise<Preset> {
  const { preset, mapping } = source;
  if (preset && mapping) {
    throw new MappingError("Specify either `preset` or `mapping`, not both.");
  }

  let raw: Preset;
  if (mapping && typeof mapping === "object") {
    raw = mapping;
  } else if (typeof mapping === "string") {
    const abs = path.isAbsolute(mapping) ? mapping : path.resolve(baseDir, mapping);
    raw = await loadModule<Preset>(abs);
  } else if (preset) {
    raw = await loadBundledPreset(preset);
  } else {
    throw new MappingError("No `preset` or `mapping` provided.");
  }

  return normalizePreset(raw);
}

/** Apply `extends`, fold defaults, and derive id/label/weight on each entry. */
export async function normalizePreset(raw: Preset): Promise<Preset> {
  const parsed = presetSchema.safeParse(raw);
  if (!parsed.success) {
    throw new MappingError(
      `Invalid preset/mapping:\n - ${formatZodIssues(parsed.error).join("\n - ")}`,
    );
  }

  let base: Preset | undefined;
  if (raw.extends) {
    base = await loadBundledPreset(raw.extends);
  }

  const defaults = { ...base?.defaults, ...raw.defaults };

  // Merge entries by `css`: base first, overrides replace by css key.
  const byCss = new Map<string, MapEntry>();
  for (const e of base?.map ?? []) byCss.set(e.css, e);
  for (const e of raw.map) byCss.set(e.css, { ...byCss.get(e.css), ...e });

  const map = [...byCss.values()].map((entry, index) =>
    finalizeEntry(entry, defaults, index),
  );

  return {
    name: raw.name,
    ...(raw.description ? { description: raw.description } : {}),
    emitters: raw.emitters ?? base?.emitters ?? [],
    options: { ...base?.options, ...raw.options },
    defaults,
    map,
  };
}

function finalizeEntry(
  entry: MapEntry,
  defaults: Preset["defaults"],
  index: number,
): MapEntry {
  // `token` + `css` are guaranteed by presetSchema (validated above).
  return {
    ...entry,
    id: entry.id ?? cssVarToId(entry.css),
    type: entry.type ?? defaults?.type ?? "textfield",
    category: entry.category ?? defaults?.category ?? "Other",
    label: entry.label ?? humanize(entry.token),
    color: entry.color ?? defaults?.color,
    unit: entry.unit ?? defaults?.unit,
    weight: entry.weight ?? index + 1,
  };
}

/** `--color-primary` -> `color_primary` (UI Skins maps `_` back to `-`). */
export function cssVarToId(css: string): string {
  return css.replace(/^--/, "").replace(/-/g, "_");
}

/** `color.primary-content` -> "Primary content". */
export function humanize(tokenPath: string): string {
  const last = tokenPath.split(".").pop() ?? tokenPath;
  const words = last.replace(/[-_]+/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}
