/**
 * Mapping scaffolding (flow improvement): given a target preset (the CSS vars to
 * fill) and the available token paths, guess a `token` for each variable by
 * keyword/synonym matching and render an editable mapping `.ts` file. Output is
 * a STARTING POINT — every `token` should be reviewed.
 */

import type { Preset } from "./types.js";

/** Map a CSS-var keyword to likely token-path words. */
const SYNONYMS: Record<string, string[]> = {
  base: ["base", "background", "surface", "bg"],
  content: ["content", "text", "foreground", "fg", "ink"],
  primary: ["primary"],
  secondary: ["secondary"],
  accent: ["accent"],
  neutral: ["neutral"],
  error: ["error", "danger"],
  success: ["success"],
  warning: ["warning", "warn"],
  info: ["info"],
  radius: ["radius", "rounded", "corner"],
  border: ["border", "stroke"],
  size: ["size", "sizing"],
  selector: ["selector"],
  field: ["field", "input"],
  box: ["box", "card"],
};

/** Too generic to carry a match on their own (e.g. every color token has "color"). */
const GENERIC = new Set(["color", "size"]);

function cssKeywords(css: string): string[] {
  return css
    .replace(/^--/, "")
    .split(/[-_]/)
    .filter(Boolean)
    .map((s) => s.toLowerCase());
}

function expand(keyword: string): string[] {
  return SYNONYMS[keyword] ?? [keyword];
}

export interface ScaffoldMatch {
  css: string;
  /** Best-guess token path ("" if no candidate). */
  token: string;
  score: number;
  /** Up to 3 candidate paths, best first. */
  candidates: string[];
}

/** Score every token path against a CSS var's keywords; return the best match. */
export function matchEntry(css: string, tokenPaths: string[]): ScaffoldMatch {
  const keywords = cssKeywords(css);
  const hasSpecific = keywords.some((k) => !GENERIC.has(k));
  const scored = tokenPaths
    .map((p) => {
      const lower = p.toLowerCase();
      const segs = lower.split(/[.\-_]/);
      let score = 0;
      let specificHit = false;
      for (const kw of keywords) {
        const syns = expand(kw);
        let hit = 0;
        if (syns.some((s) => segs.includes(s))) hit = 2;
        else if (syns.some((s) => lower.includes(s))) hit = 1;
        if (hit) {
          score += hit;
          if (!GENERIC.has(kw)) specificHit = true;
        }
      }
      // Require a specific keyword to match when the var has one — a lone
      // "color"/"size" hit must not pick an arbitrary token.
      if (hasSpecific && !specificHit) score = 0;
      return { p, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.p.length - b.p.length);

  return {
    css,
    token: scored[0]?.p ?? "",
    score: scored[0]?.score ?? 0,
    candidates: scored.slice(0, 3).map((x) => x.p),
  };
}

export interface ScaffoldResult {
  /** The generated mapping file source (TypeScript). */
  text: string;
  matched: number;
  total: number;
}

/** Render an editable mapping `.ts` from a target preset + available tokens. */
export function scaffoldMapping(opts: {
  name: string;
  basePreset: Preset;
  tokenPaths: string[];
}): ScaffoldResult {
  const { name, basePreset, tokenPaths } = opts;
  const rows = basePreset.map.map((entry) => ({
    entry,
    match: matchEntry(entry.css, tokenPaths),
  }));
  const matched = rows.filter((r) => r.match.token).length;

  const meta = (e: Preset["map"][number]): string => {
    const parts = [`css: ${JSON.stringify(e.css)}`];
    if (e.type) parts.push(`type: ${JSON.stringify(e.type)}`);
    if (e.category) parts.push(`category: ${JSON.stringify(e.category)}`);
    if (e.color) parts.push(`color: ${JSON.stringify(e.color)}`);
    if (e.unit) parts.push(`unit: ${JSON.stringify(e.unit)}`);
    return parts.join(", ");
  };

  const lines: string[] = [
    `import type { Preset } from "@finnsky/design-tokens-to-ui-suite";`,
    ``,
    `// Generated mapping scaffold — REVIEW every \`token\` (best-guess heuristic,`,
    `// ${matched}/${rows.length} auto-matched). Fill empty tokens before building.`,
    `const preset: Preset = {`,
    `  name: ${JSON.stringify(name)},`,
  ];
  if (basePreset.emitters?.length) lines.push(`  emitters: ${JSON.stringify(basePreset.emitters)},`);
  if (basePreset.defaults) lines.push(`  defaults: ${JSON.stringify(basePreset.defaults)},`);
  lines.push(`  map: [`);
  for (const { entry, match } of rows) {
    if (match.token) {
      lines.push(`    { token: ${JSON.stringify(match.token)}, ${meta(entry)} },`);
    } else {
      const hint = match.candidates.length
        ? `candidates: ${match.candidates.join(", ")}`
        : `no candidates found`;
      lines.push(`    // TODO ${entry.css} — ${hint}`);
      lines.push(`    { token: "", ${meta(entry)} },`);
    }
  }
  lines.push(`  ],`, `};`, `export default preset;`, ``);

  return { text: lines.join("\n"), matched, total: rows.length };
}
