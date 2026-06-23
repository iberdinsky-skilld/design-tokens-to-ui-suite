/**
 * Zod schemas for the authorable surfaces (mapping presets + project config),
 * plus the inferred TypeScript types. Schemas are the single source of truth:
 * validation and types both come from here.
 */

import { z } from "zod";

export const colorFormatSchema = z.enum(["oklch", "hex", "rgb", "hsl", "keep"]);
export const dimensionUnitSchema = z.enum(["px", "rem"]);

export const mapEntrySchema = z.object({
  // Empty token = intentionally unmapped (a scaffold TODO): build skips it with
  // a warning, coverage reports it as missing.
  token: z.string(),
  css: z.string().regex(/^--/, 'a CSS custom property must start with "--"'),
  id: z.string().optional(),
  type: z.string().optional(),
  label: z.string().optional(),
  description: z.string().optional(),
  category: z.string().optional(),
  color: colorFormatSchema.optional(),
  unit: dimensionUnitSchema.optional(),
  fallback: z.string().optional(),
  weight: z.number().optional(),
  scope: z.string().optional(),
});

export const presetSchema = z
  .object({
    name: z.string().min(1),
    description: z.string().optional(),
    extends: z.string().optional(),
    emitters: z.array(z.string()).optional(),
    options: z.record(z.string(), z.unknown()).optional(),
    defaults: z
      .object({
        type: z.string().optional(),
        category: z.string().optional(),
        color: colorFormatSchema.optional(),
        unit: dimensionUnitSchema.optional(),
      })
      .optional(),
    map: z.array(mapEntrySchema).min(1, "preset `map` must have at least one entry"),
  })
  .superRefine((preset, ctx) => {
    const css = new Set<string>();
    const ids = new Set<string>();
    preset.map.forEach((entry, i) => {
      if (css.has(entry.css)) {
        ctx.addIssue({ code: "custom", message: `duplicate \`css\` "${entry.css}"`, path: ["map", i, "css"] });
      }
      css.add(entry.css);
      if (entry.id) {
        if (ids.has(entry.id)) {
          ctx.addIssue({ code: "custom", message: `duplicate \`id\` "${entry.id}"`, path: ["map", i, "id"] });
        }
        ids.add(entry.id);
      }
    });
  });

export const themeActivationSchema = z.object({
  key: z.string().optional(),
  target: z.enum(["body", "html"]).optional(),
  value: z.string().optional(),
  label: z.string().optional(),
  dependencies: z.array(z.string()).optional(),
});

export const modeSchema = z.object({
  id: z.string().min(1),
  tokens: z.union([z.string(), z.array(z.string())]),
  scheme: z.enum(["light", "dark"]).optional(),
  scope: z.string().optional(),
  theme: themeActivationSchema.optional(),
});

export const buildOptionsSchema = z
  .object({
    preset: z.string().optional(),
    mapping: z.union([z.string(), presetSchema]).optional(),
    /** Input dialect: DTCG (default) or Tokens Studio. */
    format: z.enum(["dtcg", "tokens-studio"]).optional(),
    provider: z
      .string()
      .regex(
        /^[a-z][a-z0-9_]*$/,
        "must be a Drupal machine name (lowercase, digits, underscores; starts with a letter)",
      ),
    out: z.string().min(1, "`out` (output directory) is required"),
    modes: z.array(modeSchema).min(1, "`modes` must list at least one DTCG source"),
    defaultMode: z.string().optional(),
    targets: z.array(z.string()).optional(),
    prefix: z.string().optional(),
    remBase: z.number().positive().optional(),
    check: z.boolean().optional(),
    strict: z.boolean().optional(),
    warnUnmapped: z.boolean().optional(),
  })
  .superRefine((opts, ctx) => {
    if (!opts.preset && !opts.mapping) {
      ctx.addIssue({ code: "custom", message: "provide a `preset` name or a `mapping`" });
    }
    if (opts.preset && opts.mapping) {
      ctx.addIssue({ code: "custom", message: "provide either `preset` or `mapping`, not both" });
    }
    const ids = new Set<string>();
    opts.modes.forEach((mode, i) => {
      if (ids.has(mode.id)) {
        ctx.addIssue({ code: "custom", message: `duplicate mode id "${mode.id}"`, path: ["modes", i, "id"] });
      }
      ids.add(mode.id);
    });
    if (opts.defaultMode && !ids.has(opts.defaultMode)) {
      ctx.addIssue({
        code: "custom",
        message: `\`defaultMode\` "${opts.defaultMode}" does not match any mode id`,
        path: ["defaultMode"],
      });
    }
  });

/** A config file is a (possibly partial) set of build options. */
export const configSchema = buildOptionsSchema;

// --- Inferred types (consumed across the codebase) ---
export type ColorFormat = z.infer<typeof colorFormatSchema>;
export type DimensionUnit = z.infer<typeof dimensionUnitSchema>;
export type MapEntry = z.infer<typeof mapEntrySchema>;
export type Preset = z.infer<typeof presetSchema>;
export type Mode = z.infer<typeof modeSchema>;
export type BuildOptions = z.infer<typeof buildOptionsSchema>;
export type Config = Partial<BuildOptions>;

/** Flatten a ZodError into "path: message" lines for friendly output. */
export function formatZodIssues(error: z.ZodError): string[] {
  return error.issues.map((issue) => {
    const path = issue.path.join(".");
    return path ? `${path}: ${issue.message}` : issue.message;
  });
}
