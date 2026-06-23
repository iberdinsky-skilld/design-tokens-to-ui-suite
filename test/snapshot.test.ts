import { describe, it, expect } from "vitest";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "../src/index.js";
import type { BuildOptions } from "../src/types.js";

const root = path.resolve(fileURLToPath(new URL("..", import.meta.url)));

const modes: BuildOptions["modes"] = [
  { id: "light", tokens: "fixtures/light.tokens.json", scheme: "light" },
  {
    id: "dark",
    tokens: ["fixtures/light.tokens.json", "fixtures/dark.overrides.json"],
    scheme: "dark",
    scope: '[data-theme="dark"]',
    theme: { key: "data-theme", value: "dark", label: "Dark" },
  },
];

async function fileMap(preset: string): Promise<Record<string, string>> {
  const { files } = await build({ preset, provider: "my_theme", out: "./build", defaultMode: "light", modes }, root);
  return Object.fromEntries(files.map((f) => [f.path, f.contents]));
}

describe("snapshots: daisyui-5 (real values from fixtures)", () => {
  it("locks all generated files", async () => {
    const out = await fileMap("daisyui-5");
    expect(out).toMatchSnapshot();
  });

  it("emits real oklch in the daisyui block", async () => {
    const out = await fileMap("daisyui-5");
    expect(out["css/daisyui-theme.css"]).toMatch(/--color-primary: oklch\([\d.]+% [\d.]+ [\d.]+\)/);
    expect(out["css/daisyui-theme.css"]).toContain('name: "light"');
    expect(out["css/daisyui-theme.css"]).toContain("prefersdark: true"); // dark mode
  });
});

describe("snapshots: ui-suite-bootstrap-min (same tokens, different target)", () => {
  it("locks all generated files", async () => {
    const out = await fileMap("ui-suite-bootstrap-min");
    expect(out).toMatchSnapshot();
  });

  it("emits hex (not oklch) and bs_* ids, no daisyui block", async () => {
    const out = await fileMap("ui-suite-bootstrap-min");
    expect(out["my_theme.ui_skins.css_variables.yml"]).toContain("bs_primary:");
    expect(out["my_theme.ui_skins.css_variables.yml"]).toMatch(/#[0-9a-fA-F]{6}/);
    expect(out["css/daisyui-theme.css"]).toBeUndefined();
  });
});
