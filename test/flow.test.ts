import { describe, it, expect } from "vitest";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { orderedSetFiles, expandSources } from "../src/sources.js";
import { inspectTokens, coverageReport } from "../src/index.js";
import { matchEntry, scaffoldMapping } from "../src/scaffold.js";
import type { BuildOptions, Preset } from "../src/types.js";

const root = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const tsDir = "fixtures/ts";

describe("sources (folder + $metadata.json)", () => {
  it("orders set files by tokenSetOrder", async () => {
    const files = await orderedSetFiles(path.resolve(root, tsDir));
    expect(files.map((f) => path.basename(f))).toEqual(["global.json", "semantic.json"]);
  });

  it("expandSources expands a directory to ordered files", async () => {
    const files = await expandSources(tsDir, root);
    expect(files.map((f) => path.basename(f))).toEqual(["global.json", "semantic.json"]);
  });
});

describe("inspect", () => {
  it("lists merged, resolved tokens from a Tokens Studio directory", async () => {
    const list = await inspectTokens({ tokens: tsDir, format: "tokens-studio" }, root);
    const paths = list.map((t) => t.path);
    expect(paths).toContain("color.primary");
    // cross-set reference resolved
    expect(list.find((t) => t.path === "color.primary")!.value).toBe("#05A1B9");
    // math resolved
    expect(Number(list.find((t) => t.path === "spacing.m")!.value)).toBe(24);
    // sorted
    expect([...paths]).toEqual([...paths].sort());
  });

  it("filters by substring", async () => {
    const list = await inspectTokens(
      { tokens: tsDir, format: "tokens-studio", filter: "primary" },
      root,
    );
    expect(list).toHaveLength(1);
    expect(list[0]!.path).toBe("color.primary");
  });
});

describe("coverage", () => {
  it("reports resolved/missing target vars and unused tokens", async () => {
    const options: BuildOptions = {
      provider: "pt_x",
      out: "./build",
      format: "tokens-studio",
      mapping: {
        name: "m",
        map: [
          { token: "color.primary", css: "--color-primary" },
          { token: "color.nope", css: "--color-missing" },
        ],
      },
      modes: [{ id: "default", tokens: tsDir }],
    };
    const r = await coverageReport(options, root);
    expect(r.resolved).toBe(1);
    expect(r.targetTotal).toBe(2);
    expect(r.missingTargets.map((m) => m.css)).toEqual(["--color-missing"]);
    expect(r.unusedTokens).toContain("color.ink");
  });
});

describe("scaffold (init)", () => {
  it("matches a css var to the best token path by keyword/synonym", () => {
    const m = matchEntry("--color-primary", ["color.primary", "color.ink", "spacing.m"]);
    expect(m.token).toBe("color.primary");
  });

  it("uses synonyms (content → text)", () => {
    const m = matchEntry("--color-base-content", ["color.text", "color.brand"]);
    expect(m.token).toBe("color.text");
  });

  it("renders an editable mapping, leaving TODOs for unmatched vars", () => {
    const base: Preset = {
      name: "daisy",
      map: [
        { token: "x", css: "--color-primary", type: "color" },
        { token: "y", css: "--color-zzz", type: "color" },
      ],
    };
    const out = scaffoldMapping({
      name: "mine",
      basePreset: base,
      tokenPaths: ["color.primary"],
    });
    expect(out.matched).toBe(1);
    expect(out.text).toContain('token: "color.primary"');
    expect(out.text).toContain("TODO --color-zzz");
    expect(out.text).toContain("export default preset;");
  });
});
