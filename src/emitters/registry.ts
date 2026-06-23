/** Pluggable emitter registry (emitters must be extensible). */

import type { Emitter } from "./types.js";

const registry = new Map<string, Emitter>();

export function registerEmitter(emitter: Emitter): void {
  registry.set(emitter.id, emitter);
}

export function getEmitter(id: string): Emitter | undefined {
  return registry.get(id);
}

export function listEmitters(): Emitter[] {
  return [...registry.values()];
}

export function emitterIds(): string[] {
  return [...registry.keys()];
}
