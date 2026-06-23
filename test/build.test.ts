import { describe, it, expect } from "vitest";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "../src/index.js";
import type { BuildOptions } from "../src/types.js";

const root = path.resolve(fileURLToPath(new URL("..", import.meta.url)));

const baseOptions: BuildOptions = {
  preset: "daisyui-5",
  provider: "my_theme",
  out: "./build",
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
  ],
};

describe("build (end-to-end, placeholder emitters)", () => {
  it("produces the expected file set for daisyui-5", async () => {
    const { files } = await build(baseOptions, root);
    const paths = files.map((f) => f.path).sort();
    expect(paths).toEqual([
      "css/daisyui-theme.css",
      "css/variables.css",
      "my_theme.ui_skins.css_variables.yml",
      "my_theme.ui_skins.themes.yml",
    ]);
  });

  it("css_variables.yml declares one entry per mapped var, with per-scope default_values", async () => {
    const { files } = await build(baseOptions, root);
    const css = files.find((f) => f.path.endsWith("css_variables.yml"))!.contents;
    expect(css).toContain("color_primary:");
    expect(css).toContain(":root:");
    expect(css).toContain('[data-theme="dark"]');
  });

  it("themes.yml has one preset per non-default mode (none for the default)", async () => {
    const { files } = await build(baseOptions, root);
    const themes = files.find((f) => f.path.endsWith("themes.yml"))!.contents;
    expect(themes).toContain("dark:");
    expect(themes).toContain("data-theme");
    expect(themes).not.toContain("light:");
  });

  it("omits the daisyui emitter for the bootstrap preset", async () => {
    const { files } = await build(
      { ...baseOptions, preset: "ui-suite-bootstrap-min" },
      root,
    );
    const paths = files.map((f) => f.path);
    expect(paths).not.toContain("css/daisyui-theme.css");
    const css = files.find((f) => f.path.endsWith("css_variables.yml"))!.contents;
    expect(css).toContain("bs_primary:");
  });

  it("is deterministic (same input → byte-identical output)", async () => {
    const a = await build(baseOptions, root);
    const b = await build(baseOptions, root);
    expect(a.files).toEqual(b.files);
  });
});
