import { describe, it, expect } from "vitest";
import { validateBuildOptions, ValidationError } from "../src/validate.js";
import type { BuildOptions } from "../src/types.js";

const ok: BuildOptions = {
  provider: "my_theme",
  out: "./build",
  preset: "daisyui-5",
  modes: [{ id: "light", tokens: "fixtures/light.tokens.json" }],
};

describe("validateBuildOptions", () => {
  it("accepts a valid config", () => {
    expect(() => validateBuildOptions(ok)).not.toThrow();
  });

  it("rejects a bad provider machine name", () => {
    expect(() => validateBuildOptions({ ...ok, provider: "Pt-Daisy" })).toThrow(
      ValidationError,
    );
  });

  it("requires a preset or mapping", () => {
    const { preset, ...rest } = ok;
    void preset;
    expect(() => validateBuildOptions(rest as BuildOptions)).toThrow(/preset.*mapping/i);
  });

  it("rejects both preset and mapping", () => {
    expect(() =>
      validateBuildOptions({ ...ok, mapping: "./m.js" }),
    ).toThrow(/either/i);
  });

  it("requires at least one mode and unique ids", () => {
    expect(() => validateBuildOptions({ ...ok, modes: [] })).toThrow(/at least one/i);
    expect(() =>
      validateBuildOptions({
        ...ok,
        modes: [
          { id: "a", tokens: "x" },
          { id: "a", tokens: "y" },
        ],
      }),
    ).toThrow(/duplicate mode id/i);
  });

  it("validates defaultMode references a real mode", () => {
    expect(() =>
      validateBuildOptions({ ...ok, defaultMode: "nope" }),
    ).toThrow(/defaultMode/);
  });
});
