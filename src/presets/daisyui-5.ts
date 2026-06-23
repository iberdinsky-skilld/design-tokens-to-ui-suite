/**
 * Preset: daisyui-5 — the full DaisyUI 5 theme variable set.
 *
 * Token paths follow the conventional DTCG layout used by the fixtures
 * (color.*, radius.*, size.*, border.*, effect.*); adapt via a custom mapping
 * if your tokens differ. CSS variable names are the canonical DaisyUI 5 names,
 * so the generated UI Skins ids are `color_primary` etc → `--color-primary`.
 */

import type { Preset } from "../types.js";

const preset: Preset = {
  name: "daisyui-5",
  description: "DaisyUI 5 theme variables for ui_suite_daisyui.",
  emitters: [
    "ui-skins-css-variables-yml",
    "ui-skins-themes-yml",
    "css-vars",
    "daisyui-theme-css",
  ],
  options: { daisyui: { colorScheme: "light" } },
  defaults: { category: "Other", type: "color", color: "oklch" },
  map: [
    // --- Brand colors ---
    { token: "color.primary", css: "--color-primary", category: "Colors", label: "Primary" },
    { token: "color.primary-content", css: "--color-primary-content", category: "Colors", label: "Primary content" },
    { token: "color.secondary", css: "--color-secondary", category: "Colors", label: "Secondary" },
    { token: "color.secondary-content", css: "--color-secondary-content", category: "Colors", label: "Secondary content" },
    { token: "color.accent", css: "--color-accent", category: "Colors", label: "Accent" },
    { token: "color.accent-content", css: "--color-accent-content", category: "Colors", label: "Accent content" },
    { token: "color.neutral", css: "--color-neutral", category: "Colors", label: "Neutral" },
    { token: "color.neutral-content", css: "--color-neutral-content", category: "Colors", label: "Neutral content" },
    // --- Base surfaces ---
    { token: "color.base-100", css: "--color-base-100", category: "Base", label: "Base 100" },
    { token: "color.base-200", css: "--color-base-200", category: "Base", label: "Base 200" },
    { token: "color.base-300", css: "--color-base-300", category: "Base", label: "Base 300" },
    { token: "color.base-content", css: "--color-base-content", category: "Base", label: "Base content" },
    // --- State colors ---
    { token: "color.info", css: "--color-info", category: "State", label: "Info" },
    { token: "color.info-content", css: "--color-info-content", category: "State", label: "Info content" },
    { token: "color.success", css: "--color-success", category: "State", label: "Success" },
    { token: "color.success-content", css: "--color-success-content", category: "State", label: "Success content" },
    { token: "color.warning", css: "--color-warning", category: "State", label: "Warning" },
    { token: "color.warning-content", css: "--color-warning-content", category: "State", label: "Warning content" },
    { token: "color.error", css: "--color-error", category: "State", label: "Error" },
    { token: "color.error-content", css: "--color-error-content", category: "State", label: "Error content" },
    // --- Radius ---
    { token: "radius.selector", css: "--radius-selector", type: "textfield", category: "Radius", label: "Selector radius", color: "keep", unit: "rem" },
    { token: "radius.field", css: "--radius-field", type: "textfield", category: "Radius", label: "Field radius", color: "keep", unit: "rem" },
    { token: "radius.box", css: "--radius-box", type: "textfield", category: "Radius", label: "Box radius", color: "keep", unit: "rem" },
    // --- Sizing ---
    { token: "size.selector", css: "--size-selector", type: "textfield", category: "Sizing", label: "Selector size", color: "keep", unit: "rem" },
    { token: "size.field", css: "--size-field", type: "textfield", category: "Sizing", label: "Field size", color: "keep", unit: "rem" },
    { token: "border.width", css: "--border", type: "textfield", category: "Sizing", label: "Border width", color: "keep", unit: "px" },
    // --- Effects (unitless) ---
    { token: "effect.depth", css: "--depth", type: "textfield", category: "Effects", label: "Depth", color: "keep" },
    { token: "effect.noise", css: "--noise", type: "textfield", category: "Effects", label: "Noise", color: "keep" },
  ],
};

export default preset;
