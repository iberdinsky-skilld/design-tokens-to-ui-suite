#!/usr/bin/env node
/**
 * CLI for design-tokens-to-ui-suite.
 *
 * Built on `commander` (parsing/help/version) + `c12` (config discovery, `.ts`
 * loading, flag-over-file merge). Commands: build, inspect, coverage, init.
 */

import { mkdir, writeFile, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Command } from "commander";
import { loadConfig } from "c12";
import {
  build,
  coverageReport,
  inspectTokens,
  loadBundledPreset,
  scaffoldMapping,
} from "./index.js";
import { bundledPresetNames } from "./mapping.js";
import { emitterIds } from "./emitters/registry.js";
import "./emitters/index.js";
import type { BuildOptions, Config, Mode } from "./types.js";

const CONFIG_NAME = "tokens-to-ui-suite";

async function readVersion(): Promise<string> {
  try {
    const pkgUrl = new URL("../package.json", import.meta.url);
    const pkg = JSON.parse(await readFile(fileURLToPath(pkgUrl), "utf8")) as { version?: string };
    return pkg.version ?? "0.0.0";
  } catch {
    return "0.0.0";
  }
}

/** All `--tokens` files form ONE merged mode (sets merged by tokenSetOrder). */
function toModes(tokens: string[]): Mode[] {
  return [{ id: "default", tokens }];
}

interface CliFlags {
  config?: string;
  tokens?: string[];
  out?: string;
  preset?: string;
  mapping?: string;
  format?: string;
  provider?: string;
  targets?: string;
  default?: string;
  prefix?: string;
  remBase?: string;
  check?: boolean;
  strict?: boolean;
  warnUnmapped?: boolean;
}

/**
 * Load the config file via c12 (discovery + `.ts` + `extends`), then merge CLI
 * flags over it EXPLICITLY — flags win and replace (so e.g. `--tokens` replaces
 * config `modes` instead of concatenating, and `--targets` replaces).
 */
async function resolveBuildOptions(flags: CliFlags, cwd: string): Promise<BuildOptions> {
  const { config } = await loadConfig<Config>({
    name: CONFIG_NAME,
    cwd,
    ...(flags.config ? { configFile: flags.config } : {}),
    rcFile: false,
    globalRc: false,
    packageJson: false,
    dotenv: false,
  });
  // `--tokens` replaces config modes entirely; config's defaultMode (which
  // refers to those replaced modes) must not leak in that case.
  const modesFromFlags = Boolean(flags.tokens?.length);
  // `--preset`/`--mapping` are mutually exclusive and override the config pair.
  let preset = flags.preset ?? config.preset;
  let mapping = flags.mapping ?? config.mapping;
  if (flags.mapping) preset = undefined;
  else if (flags.preset) mapping = undefined;
  return {
    provider: flags.provider ?? config.provider ?? "",
    out: flags.out ?? config.out ?? "",
    modes: modesFromFlags ? toModes(flags.tokens!) : (config.modes ?? []),
    preset,
    mapping,
    format: (flags.format as Config["format"]) ?? config.format,
    defaultMode: flags.default ?? (modesFromFlags ? undefined : config.defaultMode),
    prefix: flags.prefix ?? config.prefix,
    targets: flags.targets ? flags.targets.split(",").map((s) => s.trim()) : config.targets,
    remBase: flags.remBase ? Number(flags.remBase) : config.remBase,
    check: flags.check ?? false,
    strict: flags.strict ?? config.strict ?? false,
    warnUnmapped: flags.warnUnmapped ?? false,
  };
}

async function runBuild(flags: CliFlags): Promise<void> {
  const cwd = process.cwd();
  const options = await resolveBuildOptions(flags, cwd);
  const result = await build(options, cwd);

  for (const w of result.warnings) console.warn(`warning: ${w}`);

  if (options.check) {
    if (result.changed) {
      console.error("Output would change. Run `build` to regenerate.");
      process.exitCode = 1;
      return;
    }
    console.log("Output is up to date.");
    return;
  }

  const outDir = path.resolve(cwd, options.out);
  for (const file of result.files) {
    const abs = path.resolve(outDir, file.path);
    await mkdir(path.dirname(abs), { recursive: true });
    await writeFile(abs, file.contents, "utf8");
    console.log(`wrote ${path.relative(cwd, abs)}`);
  }
}

async function runInspect(flags: CliFlags & { json?: boolean; filter?: string }): Promise<void> {
  const cwd = process.cwd();
  // Use --tokens if given, else fall back to the config's default mode.
  let tokens: string | string[] | undefined = flags.tokens;
  let format = flags.format as BuildOptions["format"];
  if (!tokens) {
    const options = await resolveBuildOptions(flags, cwd);
    const mode = options.modes?.[0];
    if (!mode) throw new Error("Provide --tokens or a config file with modes.");
    tokens = mode.tokens;
    format = format ?? options.format;
  }
  const list = await inspectTokens(
    { tokens, ...(format ? { format } : {}), ...(flags.filter ? { filter: flags.filter } : {}) },
    cwd,
  );
  if (flags.json) {
    console.log(JSON.stringify(list, null, 2));
    return;
  }
  for (const t of list) {
    const v = typeof t.value === "object" ? JSON.stringify(t.value) : String(t.value);
    console.log(`${t.path}  [${t.type ?? "?"}]  ${v}`);
  }
  console.log(`\n${list.length} token(s).`);
}

async function runCoverage(flags: CliFlags): Promise<void> {
  const cwd = process.cwd();
  const options = await resolveBuildOptions(flags, cwd);
  const r = await coverageReport(options, cwd);
  console.log(`Target variables: ${r.resolved}/${r.targetTotal} resolved`);
  if (r.missingTargets.length) {
    console.log(`\nMissing (${r.missingTargets.length}):`);
    for (const m of r.missingTargets) {
      console.log(`  ${m.css}  ← ${m.token}${m.hasFallback ? " (has fallback)" : ""}`);
    }
  }
  console.log(`\nTokens: ${r.tokenTotal} available, ${r.unusedTokens.length} unused by the mapping.`);
}

async function runInit(
  flags: CliFlags & { name?: string; targetPreset?: string },
): Promise<void> {
  const cwd = process.cwd();
  if (!flags.tokens?.length) throw new Error("init requires --tokens <dir|files>.");
  const targetName = flags.targetPreset ?? flags.preset ?? "daisyui-5";
  const base = await loadBundledPreset(targetName);
  const list = await inspectTokens(
    { tokens: flags.tokens, ...(flags.format ? { format: flags.format as BuildOptions["format"] } : {}) },
    cwd,
  );
  const result = scaffoldMapping({
    name: flags.name ?? "custom-mapping",
    basePreset: base,
    tokenPaths: list.map((t) => t.path),
  });
  const outFile = path.resolve(cwd, flags.out ?? "mapping.ts");
  await mkdir(path.dirname(outFile), { recursive: true });
  await writeFile(outFile, result.text, "utf8");
  console.log(
    `wrote ${path.relative(cwd, outFile)} — ${result.matched}/${result.total} auto-matched (review TODOs).`,
  );
}

const program = new Command();
program
  .name("tokens-to-ui-suite")
  .description("DTCG / Tokens Studio design tokens → Drupal UI Suite / UI Skins")
  .version(await readVersion(), "-v, --version");

const commonInput = (cmd: Command): Command =>
  cmd
    .option("--config <file>", "config file (default: ./tokens-to-ui-suite.config.{ts,js,json})")
    .option("--tokens <src...>", "DTCG/Tokens Studio file(s) or a directory (merged)")
    .option("--format <dialect>", "input dialect: dtcg (default) | tokens-studio");

commonInput(program.command("build", { isDefault: true }))
  .description("Generate UI Skins artifacts from design tokens")
  .option("--out <dir>", "output directory")
  .option("--preset <name>", `bundled preset: ${bundledPresetNames().join(", ")}`)
  .option("--mapping <file>", "custom mapping file (instead of --preset)")
  .option("--provider <name>", "theme/module machine name → {provider}.ui_skins.*.yml")
  .option("--targets <ids>", 'comma-separated emitter ids, or "all"')
  .option("--default <mode-id>", "mode that owns the :root scope")
  .option("--prefix <str>", "optional id prefix")
  .option("--rem-base <number>", "px<->rem base (default 16)")
  .option("--check", "exit 1 if output would change (CI); writes nothing")
  .option("--strict", "treat warnings (unmapped/missing) as errors")
  .option("--warn-unmapped", "list tokens with no mapping target")
  .addHelpText("after", `\nEmitters: ${emitterIds().join(", ")}`)
  .action((flags: CliFlags) => runBuild(flags));

commonInput(program.command("inspect"))
  .description("List available token paths (+ type/value) for authoring mappings")
  .option("--filter <substr>", "case-insensitive path filter")
  .option("--json", "output JSON")
  .action((flags: CliFlags & { json?: boolean; filter?: string }) => runInspect(flags));

commonInput(program.command("coverage"))
  .description("Report how completely the mapping covers the target + tokens")
  .option("--preset <name>", `bundled preset: ${bundledPresetNames().join(", ")}`)
  .option("--mapping <file>", "custom mapping file")
  .option("--provider <name>", "theme/module machine name")
  .option("--out <dir>", "output directory")
  .option("--default <mode-id>", "default mode")
  .action((flags: CliFlags) => runCoverage(flags));

commonInput(program.command("init"))
  .description("Scaffold an editable mapping file by matching a target preset to your tokens")
  .option("--target-preset <name>", `target to scaffold: ${bundledPresetNames().join(", ")}`)
  .option("--name <name>", "mapping name")
  .option("--out <file>", "output mapping file (default ./mapping.ts)")
  .action((flags: CliFlags & { name?: string; targetPreset?: string }) => runInit(flags));

program.parseAsync(process.argv).catch((err: unknown) => {
  console.error(`Error: ${(err as Error).message}`);
  process.exit(1);
});
