/**
 * Token loading via Style Dictionary v5 (the chosen engine).
 *
 * Supports BOTH input dialects, chosen explicitly via `format`:
 *  - "dtcg"          — `$value`/`$type` (default)
 *  - "tokens-studio" — `value`/`type` + `{ref}` (SD reads these natively) plus
 *    inline math like `{baseline} * 2`, resolved by the official
 *    `@tokens-studio/sd-transforms` `ts/resolveMath` transform.
 *
 * Apart from `ts/resolveMath` (Tokens Studio only) we run with NO transforms, so
 * colors stay raw for our own culori conversion (deterministic output). We
 * deliberately skip sd-transforms' bundled `tokens-studio` preprocessor — its
 * font-style step throws on some real exports and we don't need composite
 * expansion here.
 */

import StyleDictionary from "style-dictionary";
import type { DtcgType, DtcgValue, ResolvedToken, TokenModel } from "./types.js";

export class TokensError extends Error {
  override name = "TokensError";
}

export type TokenFormat = "dtcg" | "tokens-studio";

/** Internal platform name used purely to extract resolved tokens. */
const EXTRACT_PLATFORM = "_extract";

interface SdToken {
  path: string[];
  $type?: DtcgType;
  type?: DtcgType;
  $value?: DtcgValue;
  value?: DtcgValue;
  $description?: string;
  original?: { $value?: DtcgValue; value?: DtcgValue };
}

type SdCtorConfig = ConstructorParameters<typeof StyleDictionary>[0];

interface ExtractConfig {
  tokens?: Record<string, unknown>;
  source?: string[];
}

let tokensStudioRegistered = false;
async function ensureTokensStudioRegistered(): Promise<void> {
  if (tokensStudioRegistered) return;
  const { register } = await import("@tokens-studio/sd-transforms");
  await register(StyleDictionary);
  tokensStudioRegistered = true;
}

/** Run Style Dictionary once and return the flat token list. */
async function runSd(config: ExtractConfig, useTokensStudio: boolean): Promise<SdToken[]> {
  if (useTokensStudio) await ensureTokensStudioRegistered();
  const sd = new StyleDictionary(
    {
      ...config,
      platforms: {
        [EXTRACT_PLATFORM]: { transforms: useTokensStudio ? ["ts/resolveMath"] : [] },
      },
      log: { verbosity: "silent", warnings: "disabled" },
    } as SdCtorConfig,
    { verbosity: "silent" },
  );
  await sd.hasInitialized;
  const dict = (await sd.getPlatformTokens(EXTRACT_PLATFORM)) as unknown as {
    allTokens: SdToken[];
  };
  return dict.allTokens;
}

function toModel(tokens: SdToken[]): TokenModel {
  const map = new Map<string, ResolvedToken>();
  for (const t of tokens) {
    const path = t.path.join(".");
    const value = t.$value ?? t.value;
    const raw = t.original?.$value ?? t.original?.value ?? value;
    map.set(path, {
      path,
      type: t.$type ?? t.type,
      value,
      raw,
      ...(t.$description ? { $description: t.$description } : {}),
    });
  }
  return {
    tokens: map,
    get: (p) => map.get(p),
    has: (p) => map.has(p),
  };
}

async function extract(config: ExtractConfig, format: TokenFormat): Promise<TokenModel> {
  try {
    return toModel(await runSd(config, format === "tokens-studio"));
  } catch (err) {
    throw new TokensError(`Failed to parse tokens: ${(err as Error).message}`);
  }
}

/** Parse one or more in-memory token documents into a {@link TokenModel}. */
export function tokensFromObject(doc: object, format: TokenFormat = "dtcg"): Promise<TokenModel> {
  return extract({ tokens: doc as Record<string, unknown> }, format);
}

/** Load tokens from file path(s)/glob(s). Style Dictionary does the I/O. */
export function loadModeTokens(
  source: string | string[],
  format: TokenFormat = "dtcg",
): Promise<TokenModel> {
  const sources = Array.isArray(source) ? source : [source];
  return extract({ source: sources }, format);
}
