/**
 * Loads a custom mapping file (`.ts` / `.js` / `.mjs` / `.json`) by path via
 * jiti, so TypeScript mappings work with no build step. (Project config files
 * are loaded by c12 in the CLI; this is just for `--mapping <file>`.)
 */

import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url, { interopDefault: true });

export class LoadError extends Error {
  override name = "LoadError";
}

/** Load the default export (or the module itself) from a JS/TS/JSON file. */
export async function loadModule<T = unknown>(absPath: string): Promise<T> {
  try {
    if (absPath.endsWith(".json")) {
      const text = await readFile(absPath, "utf8");
      return JSON.parse(text) as T;
    }
    if (absPath.endsWith(".ts") || absPath.endsWith(".mts") || absPath.endsWith(".cts")) {
      return (await jiti.import(absPath, { default: true })) as T;
    }
    const mod = (await import(pathToFileURL(absPath).href)) as {
      default?: T;
    } & T;
    return (mod.default ?? mod) as T;
  } catch (err) {
    throw new LoadError(
      `Failed to load "${absPath}": ${(err as Error).message}`,
    );
  }
}
