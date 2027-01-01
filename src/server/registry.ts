import { readdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import type { GameMeta, ServerGameFactory } from '../shared/types.ts';

export interface RegisteredGame { meta: GameMeta; create: ServerGameFactory }

/** Cada carpeta de src/games es un minijuego. Añadir uno no toca el núcleo. */
export async function loadGames(): Promise<Map<string, RegisteredGame>> {
  const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'games');
  const games = new Map<string, RegisteredGame>();
  for (const d of readdirSync(dir, { withFileTypes: true })) {
    if (!d.isDirectory()) continue;
    const at = (f: string) => pathToFileURL(path.join(dir, d.name, f)).href;
    const { default: meta } = (await import(at('meta.ts'))) as { default: GameMeta };
    const { default: create } = (await import(at('server.ts'))) as { default: ServerGameFactory };
    if (meta.id !== d.name) throw new Error(`El id "${meta.id}" debe llamarse como su carpeta "${d.name}"`);
    games.set(meta.id, { meta, create });
  }
  return games;
}
