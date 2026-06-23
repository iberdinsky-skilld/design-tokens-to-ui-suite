import { describe, it, expect } from "vitest";
import { formatValue, toOklchString, toColor, formatDimension } from "../src/resolve.js";
import type { MapEntry, ResolvedToken } from "../src/types.js";

const tok = (value: unknown): ResolvedToken => ({ path: "x", type: undefined, value, raw: value });
const entry = (e: Partial<MapEntry>): MapEntry => ({ token: "x", css: "--x", ...e });

describe("color resolution", () => {
  it("hex string → oklch (deterministic, percentage L)", () => {
    const out = formatValue(tok("#05A1B9"), entry({ color: "oklch" }), 16);
    expect(out).toMatch(/^oklch\(\d/);
    // stable across calls
    expect(formatValue(tok("#05A1B9"), entry({ color: "oklch" }), 16)).toBe(out);
  });

  it("DTCG color object (srgb components) → oklch", () => {
    const v = { colorSpace: "srgb", components: [0.05, 0.43, 0.99], hex: "#0d6efd" };
    const out = formatValue(tok(v), entry({ color: "oklch" }), 16);
    expect(out).toMatch(/^oklch\(/);
  });

  it("alpha → oklch( … / a)", () => {
    const out = toOklchString(toColor("#212529bf")!);
    expect(out).toContain(" / ");
  });

  it("hex output keeps hex; rgb output", () => {
    expect(formatValue(tok("#0d6efd"), entry({ color: "hex" }), 16)).toBe("#0d6efd");
    expect(formatValue(tok("#0d6efd"), entry({ color: "rgb" }), 16)).toMatch(/^rgb/);
  });
});

describe("dimension resolution", () => {
  it("DTCG object px → rem at remBase", () => {
    expect(formatDimension({ value: 16, unit: "px" }, "rem", 16)).toBe("1rem");
  });
  it("rem → px", () => {
    expect(formatDimension({ value: 0.25, unit: "rem" }, "px", 16)).toBe("4px");
  });
  it("legacy string + bare number (assumed px)", () => {
    expect(formatDimension("8px", "px", 16)).toBe("8px");
    expect(formatDimension(24, "rem", 16)).toBe("1.5rem");
  });
});

describe("formatValue generic", () => {
  it("keep serializes raw (fontFamily array → comma list)", () => {
    expect(formatValue(tok(["Helvetica", "Arial"]), entry({ color: "keep" }), 16)).toBe(
      "Helvetica, Arial",
    );
  });
  it("unitless number passes through with no unit/color", () => {
    expect(formatValue(tok(1), entry({}), 16)).toBe("1");
  });
  it("missing token → fallback, else null", () => {
    expect(formatValue(undefined, entry({ fallback: "oklch(0% 0 0)" }), 16)).toBe("oklch(0% 0 0)");
    expect(formatValue(undefined, entry({}), 16)).toBeNull();
  });
});
