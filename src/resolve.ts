/**
 * Value resolution: turn a resolved token's raw value into the CSS string the
 * target wants, per mapping entry.
 *
 *  - colors  → oklch | hex | rgb | hsl (via culori; deterministic rounding)
 *  - dimensions → normalized to px | rem
 *  - everything else ("keep" / no format) → serialized verbatim
 *
 * DTCG color objects, legacy hex strings, Tokens Studio values, and resolved
 * math numbers are all accepted.
 */

import { converter, formatHex, formatHex8, formatRgb, formatHsl, parse, type Color } from "culori";
import type { ColorFormat, MapEntry } from "./types.js";
import type { ResolvedToken } from "./types.js";

const toOklch = converter("oklch");

/** Round to `d` decimals, dropping negative-zero. */
function r(n: number, d: number): number {
  const f = 10 ** d;
  const v = Math.round(n * f) / f;
  return v === 0 ? 0 : v;
}

// --- color ---------------------------------------------------------------

const COLOR_SPACE_TO_MODE: Record<string, Color["mode"]> = {
  srgb: "rgb",
  "srgb-linear": "lrgb",
  hsl: "hsl",
  hwb: "hwb",
  lab: "lab",
  lch: "lch",
  oklab: "oklab",
  oklch: "oklch",
  "display-p3": "p3",
  "a98-rgb": "a98",
  "prophoto-rgb": "prophoto",
  rec2020: "rec2020",
  "xyz-d65": "xyz65",
  "xyz-d50": "xyz50",
};

/** Build a culori color from a DTCG color object's colorSpace + components. */
function fromColorSpace(space: string, c: number[], alpha?: number): Color | undefined {
  const mode = COLOR_SPACE_TO_MODE[space];
  if (!mode) return undefined;
  const a = alpha ?? 1;
  switch (mode) {
    case "rgb":
    case "lrgb":
    case "p3":
    case "a98":
    case "prophoto":
    case "rec2020":
      return { mode, r: c[0]!, g: c[1]!, b: c[2]!, alpha: a } as Color;
    case "hsl":
      return { mode, h: c[0]!, s: c[1]! / 100, l: c[2]! / 100, alpha: a } as Color;
    case "hwb":
      return { mode, h: c[0]!, w: c[1]! / 100, b: c[2]! / 100, alpha: a } as Color;
    case "lab":
    case "oklab":
      return { mode, l: c[0]!, a: c[1]!, b: c[2]!, alpha: a } as Color;
    case "lch":
    case "oklch":
      return { mode, l: c[0]!, c: c[1]!, h: c[2]!, alpha: a } as Color;
    case "xyz65":
    case "xyz50":
      return { mode, x: c[0]!, y: c[1]!, z: c[2]!, alpha: a } as Color;
    default:
      return undefined;
  }
}

/** Parse any supported color representation into a culori color. */
export function toColor(value: unknown): Color | undefined {
  if (typeof value === "string") return parse(value);
  if (value && typeof value === "object") {
    const obj = value as { hex?: string; colorSpace?: string; components?: number[]; alpha?: number };
    if (typeof obj.hex === "string") {
      const c = parse(obj.hex);
      if (c && obj.alpha != null) c.alpha = obj.alpha;
      return c;
    }
    if (obj.colorSpace && Array.isArray(obj.components)) {
      return fromColorSpace(obj.colorSpace, obj.components, obj.alpha);
    }
  }
  return undefined;
}

/** `oklch(L% C H[ / a])` with deterministic rounding. */
export function toOklchString(color: Color): string {
  const c = toOklch(color);
  const L = r((c.l ?? 0) * 100, 2);
  const C = r(c.c ?? 0, 4);
  const H = r(c.h ?? 0, 3);
  const a = c.alpha;
  const base = `oklch(${L}% ${C} ${H})`;
  return a == null || a >= 1 ? base : `oklch(${L}% ${C} ${H} / ${r(a, 3)})`;
}

function formatColor(color: Color, fmt: ColorFormat): string {
  switch (fmt) {
    case "oklch":
      return toOklchString(color);
    case "hex":
      return (color.alpha != null && color.alpha < 1 ? formatHex8(color) : formatHex(color)) ?? "";
    case "rgb":
      return formatRgb(color);
    case "hsl":
      return formatHsl(color);
    default:
      return formatHex(color) ?? "";
  }
}

// --- dimension -----------------------------------------------------------

const DIM_RE = /^(-?[\d.]+)\s*(px|rem|em|%)?$/;

/** Normalize a dimension value to the target unit (px<->rem via remBase). */
export function formatDimension(value: unknown, target: "px" | "rem", remBase: number): string {
  let num: number;
  let unit: string | undefined;
  if (value && typeof value === "object" && "value" in value) {
    const o = value as { value: number | string; unit?: string };
    num = Number(o.value);
    unit = o.unit;
  } else if (typeof value === "string") {
    const m = DIM_RE.exec(value.trim());
    if (!m) return value;
    num = Number(m[1]);
    unit = m[2];
  } else if (typeof value === "number") {
    num = value;
  } else {
    return String(value);
  }
  if (unit === "%" || unit === "em") return `${r(num, 4)}${unit}`;
  if (!unit) unit = "px"; // bare number => px
  if (unit !== target) {
    if (unit === "px" && target === "rem") num /= remBase;
    else if (unit === "rem" && target === "px") num *= remBase;
    unit = target;
  }
  return `${r(num, 4)}${unit}`;
}

// --- generic -------------------------------------------------------------

function serialize(value: unknown): string {
  if (Array.isArray(value)) return value.join(", ");
  if (value && typeof value === "object") {
    const o = value as { hex?: string };
    return typeof o.hex === "string" ? o.hex : JSON.stringify(value);
  }
  return String(value);
}

/**
 * Resolve one mapping entry against a token (or undefined if absent).
 * Returns the CSS value string, or null when there's nothing to emit.
 */
export function formatValue(
  token: ResolvedToken | undefined,
  entry: MapEntry,
  remBase: number,
): string | null {
  if (!token || token.value == null) return entry.fallback ?? null;
  const v = token.value;

  if (entry.color && entry.color !== "keep") {
    const c = toColor(v);
    if (!c) return entry.fallback ?? (typeof v === "string" ? v : null);
    return formatColor(c, entry.color);
  }
  if (entry.unit) return formatDimension(v, entry.unit, remBase);
  return serialize(v);
}
