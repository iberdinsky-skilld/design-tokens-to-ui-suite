/**
 * Token source resolution (flow improvement).
 *
 * A mode's `tokens` may be a file, a list of files/globs, OR a **directory**.
 * For a directory we read Tokens Studio's `$metadata.json` (`tokenSetOrder`) to
 * load the sets in the right order; without it we fall back to every `*.json`
 * (excluding `$*.json`), sorted. Files/globs are passed through to Style
 * Dictionary verbatim.
 */

import { readFile, readdir, stat } from "node:fs/promises";
import path from "node:path";

export class SourceError extends Error {
  override name = "SourceError";
}

interface TokensStudioMetadata {
  tokenSetOrder?: string[];
}

async function isDirectory(absPath: string): Promise<boolean> {
  try {
    return (await stat(absPath)).isDirectory();
  } catch {
    return false;
  }
}

/** Ordered set files for a Tokens Studio directory. */
export async function orderedSetFiles(dir: string): Promise<string[]> {
  const metaPath = path.join(dir, "$metadata.json");
  try {
    const meta = JSON.parse(await readFile(metaPath, "utf8")) as TokensStudioMetadata;
    if (Array.isArray(meta.tokenSetOrder) && meta.tokenSetOrder.length) {
      return meta.tokenSetOrder.map((set) => path.join(dir, `${set}.json`));
    }
  } catch {
    /* no $metadata.json — fall back to globbing the directory */
  }
  const entries = await readdir(dir);
  const jsonFiles = entries
    .filter((f) => f.endsWith(".json") && !f.startsWith("$"))
    .sort();
  if (!jsonFiles.length) {
    throw new SourceError(`No token JSON files found in directory "${dir}".`);
  }
  return jsonFiles.map((f) => path.join(dir, f));
}

/**
 * Expand a mode's `tokens` spec into an ordered list of absolute file/glob
 * sources for Style Dictionary. Directories are expanded via `$metadata.json`.
 */
export async function expandSources(
  spec: string | string[],
  baseDir: string,
): Promise<string[]> {
  const items = Array.isArray(spec) ? spec : [spec];
  const out: string[] = [];
  for (const item of items) {
    const abs = path.isAbsolute(item) ? item : path.resolve(baseDir, item);
    if (await isDirectory(abs)) {
      out.push(...(await orderedSetFiles(abs)));
    } else {
      out.push(abs);
    }
  }
  return out;
}
