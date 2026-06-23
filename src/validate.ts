/**
 * Validation of build inputs + presets, backed by the zod schemas in
 * ./schema.ts.
 */

import { buildOptionsSchema, presetSchema, formatZodIssues } from "./schema.js";
import type { BuildOptions, Preset } from "./types.js";

export class ValidationError extends Error {
  override name = "ValidationError";
  readonly issues: string[];
  constructor(issues: string[]) {
    super(
      issues.length === 1
        ? (issues[0] as string)
        : `${issues.length} validation errors:\n - ${issues.join("\n - ")}`,
    );
    this.issues = issues;
  }
}

/** Validate the user-facing build options. Throws {@link ValidationError}. */
export function validateBuildOptions(opts: BuildOptions): void {
  const result = buildOptionsSchema.safeParse(opts);
  if (!result.success) throw new ValidationError(formatZodIssues(result.error));
}

/** Validate a (normalized) preset: structure + unique css/ids. */
export function validatePreset(preset: Preset): void {
  const result = presetSchema.safeParse(preset);
  if (!result.success) throw new ValidationError(formatZodIssues(result.error));
}
