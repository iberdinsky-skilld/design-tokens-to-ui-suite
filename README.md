# design-tokens-to-ui-suite

Transform **DTCG (W3C Design Tokens)** or **Tokens Studio** JSON into
**Drupal UI Suite / UI Skins** artifacts, driven by a configurable **mapping
preset**. DaisyUI 5 (`ui_suite_daisyui`) is the primary target; a second preset
proves the engine is target-agnostic.

## Install

```bash
npm install -D @finnsky/design-tokens-to-ui-suite
# or run ad-hoc:
npx @finnsky/design-tokens-to-ui-suite --help
```

The installed bin is `tokens-to-ui-suite`. Requires Node ≥ 22.

## Usage

Inputs: **DTCG** (default) or **Tokens Studio** (`--format tokens-studio`).
`--tokens` accepts files, globs, **or a directory** (a Tokens Studio folder is read via
its `$metadata.json` `tokenSetOrder`). All `--tokens` files merge into one mode;
multi-brand / light-dark uses a config file with named `modes`.

### Authoring loop

```bash
# 1. See what token paths you have
npx tokens-to-ui-suite inspect --tokens ./tokens --format tokens-studio

# 2. Scaffold a mapping by matching a target preset to your tokens (review TODOs)
npx tokens-to-ui-suite init --tokens ./tokens --format tokens-studio \
  --target-preset daisyui-5 --out mapping.ts

# 3. Check coverage (resolved/missing target vars, unused tokens)
npx tokens-to-ui-suite coverage --tokens ./tokens --format tokens-studio --mapping mapping.ts

# 4. Build the UI Skins artifacts
npx tokens-to-ui-suite build --tokens ./tokens --format tokens-studio \
  --mapping mapping.ts --provider my_theme --out ./build --targets all
```

Config-driven (recommended for multi-brand):

```bash
npx tokens-to-ui-suite build --config tokens-to-ui-suite.config.ts
```

> Empty `token: ""` in a mapping = intentionally unmapped (a scaffold TODO): `build` skips
> it with a warning, `coverage` lists it as missing.

## How it works

1. **Input — DTCG or Tokens Studio** parsed by
   [Style Dictionary v5](https://styledictionary.com) (aliases, `$type` inheritance;
   dual-form color/dimension). Tokens Studio math (`{baseline} * 2`) is resolved via
   `@tokens-studio/sd-transforms`.
2. **Mapping preset** maps each token path → a target CSS variable, with
   group/label/type/format. Bundled presets: `daisyui-5`,
   `ui-suite-bootstrap-min`. Custom mappings via `--mapping <file>` (scaffold with `init`).
3. **Emitters** produce the artifacts:
   - `{provider}.ui_skins.css_variables.yml` — variable declarations + per-scope values
   - `{provider}.ui_skins.themes.yml` — scope-activation presets
   - `css/variables.css` — plain `:root` / `[data-theme]` blocks
   - `css/daisyui-theme.css` — `@plugin "daisyui/theme"` blocks (daisyui-5 only)

## Key model note

In UI Skins, per-mode **values** live in `css_variables.yml` under `default_values`
keyed by a **CSS scope selector** (`:root`, `[data-theme="dark"]`, …).
`themes.yml` only declares the **attribute that activates a scope** — it holds no
values. The default mode owns `:root`.

## Develop

```bash
npm install
npm run typecheck
npm test
npm run build
```

## License

MIT
