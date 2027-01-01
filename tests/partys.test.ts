import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import type { GameMeta, GamePlayer } from '../src/shared/types.ts';
import { chart, TUNES } from '../src/games/hero/chart.ts';

const dir = new URL('../src/games/', import.meta.url), old = ['cocina', 'galeones', 'voley', 'hojalata'];
for (const id of readdirSync(dir).filter((d) => !old.includes(d))) test(`${id}: partidas completas con bots en todas sus reglas`, async () => {
  const meta = (await import(new URL(`${id}/meta.ts`, dir).href)).default as GameMeta, make = (await import(new URL(`${id}/server.ts`, dir).href)).default;
  for (const ruleset of meta.rulesets) for (const n of [Math.max(1, meta.minPlayers), 8]) {
    const ps = Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}`, color: '#fff', look: i, team: (i % 2) as 0 | 1, bot: true, connected: true, input: { x: 0, y: 0, roll: 0, extra: [] } })) as unknown as GamePlayer[], g = make(); let ev = 0, t = 0;
    g.init({ players: ps, ruleset, duration: 60, difficulty: 3, emit: () => ev++ }); g.prepare(); g.start();
    while (t < 60 && !g.isOver()) { t += 1 / 30; g.update(1 / 30, t); const s = JSON.stringify(g.snapshot()); assert.ok(!s.includes('null'), `número roto en ${ruleset}`); assert.ok(s.length < 6000, 'estado demasiado grande'); for (const p of ps) g.action(p.id, 'nada', null); }
    const r = g.finish(); assert.equal(r.ranking.length, n); assert.ok(r.headline.length > 3 && ev > 5); if (ruleset === 'coop') assert.ok(r.stars! >= 0); g.dispose();
  }
});
test('hero: todas las canciones dan partitura jugable y compases enteros', () => { for (let k = 0; k < TUNES.length; k++) { assert.equal(TUNES[k].lead.length % 16, 0, TUNES[k].name); for (const d of [0, 1, 2]) { const c = chart(k, 90, d); assert.ok(c.length > 40, TUNES[k].name); assert.ok(c.every((n, i) => !i || n.t > c[i - 1].t)); } } });
