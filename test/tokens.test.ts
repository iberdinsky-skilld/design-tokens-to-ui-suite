import { describe, it, expect } from "vitest";
import { tokensFromObject } from "../src/tokens.js";

describe("tokens (Style Dictionary-backed DTCG loader)", () => {
  it("resolves aliases and inherits $type from the group", async () => {
    const model = await tokensFromObject({
      color: {
        $type: "color",
        base: {
          blue: {
            $value: { colorSpace: "srgb", components: [0.05, 0.43, 0.99], hex: "#0d6efd" },
          },
        },
        primary: { $value: "{color.base.blue}" },
      },
    });

    const primary = model.get("color.primary");
    expect(primary).toBeDefined();
    expect(primary!.type).toBe("color");
    // alias resolved to the referenced token's value
    expect(primary!.value).toMatchObject({ hex: "#0d6efd" });
    // original preserved
    expect(primary!.raw).toBe("{color.base.blue}");
  });

  it("accepts both DTCG object and legacy string forms", async () => {
    const model = await tokensFromObject({
      legacy: {
        hex: { $type: "color", $value: "#abcdef" },
        size: { $type: "dimension", $value: "16px" },
      },
      modern: {
        radius: { $type: "dimension", $value: { value: 0.25, unit: "rem" } },
      },
    });

    expect(model.get("legacy.hex")!.value).toBe("#abcdef");
    expect(model.get("legacy.size")!.value).toBe("16px");
    expect(model.get("modern.radius")!.value).toMatchObject({ value: 0.25, unit: "rem" });
  });

  it("flattens nested groups into dot paths", async () => {
    const model = await tokensFromObject({
      a: { b: { c: { $type: "number", $value: 3 } } },
    });
    expect(model.has("a.b.c")).toBe(true);
    expect(model.get("a.b.c")!.value).toBe(3);
  });

  it('reads Tokens Studio (value/type, refs, math) with format "tokens-studio"', async () => {
    const model = await tokensFromObject(
      {
        baseline: { value: "4", type: "spacing" },
        spacing: { m: { value: "{baseline} * 6", type: "spacing" } },
        color: {
          brand: { value: "#05A1B9", type: "color" },
          primary: { value: "{color.brand}", type: "color" },
        },
      },
      "tokens-studio",
    );
    // reference resolved; color stays raw (no transform)
    expect(model.get("color.primary")!.value).toBe("#05A1B9");
    expect(model.get("color.primary")!.type).toBe("color");
    // inline math evaluated by ts/resolveMath: 4 * 6 = 24
    expect(Number(model.get("spacing.m")!.value)).toBe(24);
  });
});
