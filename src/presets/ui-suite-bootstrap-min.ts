/**
 * Preset: ui-suite-bootstrap-min — a small slice of ui_suite_bootstrap CSS
 * variables. Exists to PROVE the mapping is target-agnostic: the SAME DTCG
 * tokens produce a completely different valid UI Skins variable set (different
 * ids/names/scopes, no DaisyUI emitter).
 */

import type { Preset } from "../types.js";

const preset: Preset = {
  name: "ui-suite-bootstrap-min",
  description: "A handful of ui_suite_bootstrap CSS variables (genericity proof).",
  emitters: ["ui-skins-css-variables-yml", "ui-skins-themes-yml", "css-vars"],
  defaults: { category: "Colors", type: "color", color: "hex" },
  map: [
    { token: "color.primary", css: "--bs-primary", id: "bs_primary", label: "Primary" },
    { token: "color.secondary", css: "--bs-secondary", id: "bs_secondary", label: "Secondary" },
    { token: "color.base-100", css: "--bs-body-bg", id: "bs_body_bg", label: "Body background" },
    { token: "color.base-content", css: "--bs-body-color", id: "bs_body_color", label: "Body color" },
    {
      token: "radius.field",
      css: "--bs-border-radius",
      id: "bs_border_radius",
      type: "textfield",
      category: "Sizing",
      label: "Border radius",
      color: "keep",
      unit: "rem",
    },
  ],
};

export default preset;
