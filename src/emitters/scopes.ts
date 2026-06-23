/** Shared scope/theme helpers used by emitters. */

import type { Mode } from "../types.js";
import type { EmitterContext } from "./types.js";

export interface ModeScope {
  mode: Mode;
  /** CSS scope selector for this mode's values. Default mode -> `:root`. */
  scope: string;
  isDefault: boolean;
}

/** Resolve each mode's CSS scope; the default mode gets `:root`. */
export function modeScopes(ctx: EmitterContext): ModeScope[] {
  return ctx.modes.map((mode) => {
    const isDefault = mode.id === ctx.defaultMode;
    const scope = isDefault ? ":root" : (mode.scope ?? `[data-theme="${mode.id}"]`);
    return { mode, scope, isDefault };
  });
}

/** Apply the optional id prefix to a UI Skins variable id. */
export function withPrefix(prefix: string | undefined, id: string): string {
  return prefix ? `${prefix}_${id}` : id;
}
