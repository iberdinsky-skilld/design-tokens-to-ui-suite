import { describe, it, expect } from "vitest";
import {
  resolvePreset,
  normalizePreset,
  cssVarToId,
  humanize,
  bundledPresetNames,
} from "../src/mapping.js";
import { validatePreset } from "../src/validate.js";

describe("mapping presets", () => {
  it("lists bundled presets", () => {
    expect(bundledPresetNames()).toEqual(
      expect.arrayContaining(["daisyui-5", "ui-suite-bootstrap-min"]),
    );
  });

  it("loads and normalizes the daisyui-5 preset", async () => {
    const preset = await resolvePreset({ preset: "daisyui-5" });
    expect(preset.name).toBe("daisyui-5");
    const primary = preset.map.find((e) => e.css === "--color-primary");
    expect(primary).toBeDefined();
    // id derived from css; --color-primary -> color_primary
    expect(primary!.id).toBe("color_primary");
    expect(primary!.weight).toBeGreaterThan(0);
    expect(primary!.type).toBe("color");
    validatePreset(preset);
  });

  it("derives ids and labels with defaults", async () => {
    const preset = await normalizePreset({
      name: "x",
      defaults: { type: "color", category: "Colors" },
      map: [{ token: "color.primary-content", css: "--color-primary-content" }],
    });
    const e = preset.map[0]!;
    expect(e.id).toBe("color_primary_content");
    expect(e.label).toBe("Primary content");
    expect(e.category).toBe("Colors");
    expect(e.weight).toBe(1);
  });

  it("supports extends (merge over a bundled preset by css)", async () => {
    const preset = await normalizePreset({
      name: "custom",
      extends: "daisyui-5",
      map: [{ token: "color.primary", css: "--color-primary", label: "Brand" }],
    });
    const primary = preset.map.find((e) => e.css === "--color-primary");
    expect(primary!.label).toBe("Brand");
    // other base entries survive
    expect(preset.map.find((e) => e.css === "--color-accent")).toBeDefined();
  });

  it("the two bundled presets produce different variable sets", async () => {
    const daisy = await resolvePreset({ preset: "daisyui-5" });
    const bs = await resolvePreset({ preset: "ui-suite-bootstrap-min" });
    const daisyCss = new Set(daisy.map.map((e) => e.css));
    const bsCss = bs.map.map((e) => e.css);
    // bootstrap names are disjoint from daisy names
    expect(bsCss.some((c) => daisyCss.has(c))).toBe(false);
    expect(bsCss).toContain("--bs-primary");
  });

  it("helpers", () => {
    expect(cssVarToId("--color-primary")).toBe("color_primary");
    expect(humanize("color.primary-content")).toBe("Primary content");
  });
});
