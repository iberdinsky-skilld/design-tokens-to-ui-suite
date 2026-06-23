import { defineConfig } from "./src/index.js";

/**
 * Example project config (SPEC §6). Three modes from layered DTCG files:
 *  - light  → :root (default appearance)
 *  - dark   → [data-theme="dark"]  + a themes.yml activation preset
 *  - acme   → [data-theme="acme"]  + a themes.yml activation preset
 *
 * Each non-default mode layers its overrides on top of the light base, so the
 * override files only need to declare what changes.
 */
export default defineConfig({
  preset: "daisyui-5",
  provider: "my_theme",
  out: "./build",
  targets: ["all"],
  defaultMode: "light",
  modes: [
    { id: "light", tokens: "fixtures/light.tokens.json", scheme: "light" },
    {
      id: "dark",
      tokens: ["fixtures/light.tokens.json", "fixtures/dark.overrides.json"],
      scheme: "dark",
      scope: '[data-theme="dark"]',
      theme: { key: "data-theme", value: "dark", label: "Dark" },
    },
    {
      id: "acme",
      tokens: ["fixtures/light.tokens.json", "fixtures/acme.overrides.json"],
      scheme: "light",
      scope: '[data-theme="acme"]',
      theme: { key: "data-theme", value: "acme", label: "Acme brand" },
    },
  ],
});
