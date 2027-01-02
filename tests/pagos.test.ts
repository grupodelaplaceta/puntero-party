import assert from 'node:assert/strict';
import { createHash, createVerify, generateKeyPairSync } from 'node:crypto';
import http from 'node:http';
import { after, before, test } from 'node:test';
import { createApp } from '../src/server/index.ts';

/** Banco y Google de mentira, con las mismas respuestas que los de verdad. */
const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048, privateKeyEncoding: { type: 'pkcs8', format: 'pem' }, publicKeyEncoding: { type: 'spki', format: 'pem' } });
const ORIGEN = 'https://puntero-party.example', cobros: any[] = [], compras: Record<string, any> = {}, vistos: string[] = [];
let origenes: any[] = [], banco: http.Server, app: Awaited<ReturnType<typeof createApp>>, url = '';
const mon = 'A'.repeat(22), otro = 'B'.repeat(22), firma = (m: string) => createHash('sha256').update(m).digest('base64url').slice(0, 22);
const pide = async (ruta: string, body?: unknown, monedero = mon) => { const r = await fetch(`${url}/api/pagos${ruta}`, { method: body ? 'POST' : 'GET', headers: { 'x-monedero': monedero, ...(body ? { 'content-type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) }); return { n: r.status, d: await r.json() as any }; };
const compra = (pack = 'p1') => ({ pack, dip: 'dip-23749931m', medio: 'pz-0001-0002' });

before(async () => {
  banco = http.createServer(async (q, r) => {
    let t = ''; for await (const c of q) t += c; const u = new URL(q.url!, 'http://x'), ok = (d: unknown, n = 200) => r.writeHead(n, { 'content-type': 'application/json' }).end(JSON.stringify(d));
    if (u.pathname === '/token') { const jwt = new URLSearchParams(t).get('assertion')!, [a, b, c] = jwt.split('.'); return createVerify('RSA-SHA256').update(`${a}.${b}`).verify(publicKey, c, 'base64url') ? ok({ access_token: 'pase', expires_in: 3600 }) : ok({}, 401); }
    if (u.pathname.startsWith('/androidpublisher/')) { const c = compras[u.pathname.split('/').pop()!]; return q.headers.authorization !== 'Bearer pase' ? ok({}, 401) : c ? ok(c) : ok({}, 404); }
    vistos.push(String(q.headers['x-api-key'])); if (q.headers['x-api-key'] !== 'plk_prueba') return ok({ error: 'Denegado' }, 401);
    if (u.pathname === '/v1/bk/origenes') { if (q.method === 'GET') return ok({ origenes }); origenes.push({ origin: JSON.parse(t).origen, estado: 'aprobado' }); return ok({ estado: 'aprobado' }, 201); }
    if (u.pathname === '/v1/bk/checkouts' && q.method === 'GET') return ok({ pagos: cobros.filter((c) => c.estado === u.searchParams.get('estado')) });
    if (u.pathname === '/v1/bk/checkouts') { const b = JSON.parse(t); if (b.iban_pagador === 'PZ-9999-9999') return ok({ error: 'Cuenta del pagador no accesible' }, 422); const c = { ...b, id: crypto.randomUUID(), estado: 'pendiente', creada: new Date().toISOString(), expira: new Date(Date.now() + 9e5).toISOString() }; cobros.push(c); return ok({ id: c.id, expira: c.expira, comision: 0.5, total: b.importe + 0.5, aviso: 'Aviso', codigo_pago: 'PAG-AAAA-BBBB-CCCC-DDDD' }, 201); }
    const c = cobros.find((x) => u.pathname.endsWith(x.id)); return c ? ok({ id: c.id, client_ref: c.client_ref, estado: c.estado, importe: c.importe, creado: c.creada }) : ok({ error: 'No encontrado' }, 404);
  }).listen(0); await new Promise((f) => banco.once('listening', f)); const base = `http://localhost:${(banco.address() as any).port}`;
  app = await createApp(0, false, { clave: 'plk_prueba', iban: 'PZ-0001-0001', base, origen: ORIGEN, play: JSON.stringify({ client_email: 'a@b.c', private_key: privateKey }), playBase: base }); url = `http://localhost:${app.port}`;
  for (let i = 0; i < 40 && !(await pide('/config')).d.banco; i++) await new Promise((f) => setTimeout(f, 50));
});
after(async () => { await app.close(); banco.close(); });

test('sin claves, la tienda es de prueba y no se puede cobrar', async () => {
  const a = await createApp(0, false, {}), u = `http://localhost:${a.port}/api/pagos`;
  assert.deepEqual(await (await fetch(`${u}/config`)).json(), { banco: false, play: false, pendiente: false });
  assert.equal((await fetch(`${u}/banco`, { method: 'POST', headers: { 'x-monedero': mon, 'content-type': 'application/json' }, body: JSON.stringify(compra()) })).status, 503);
  await a.close();
});
test('pide el origen una sola vez y nunca enseña la clave', async () => {
  const r = await pide('/config'); assert.deepEqual(r.d, { banco: true, play: true, pendiente: false }); assert.equal(origenes.length, 1); assert.ok(!JSON.stringify(r.d).includes('plk_'));
});
test('el precio lo pone el servidor y los Puks solo llegan cuando el Banco cobra', async () => {
  const r = await pide('/banco', { ...compra(), importe: 0.01, iban_destino: 'PZ-6666-6666' }); assert.equal(r.n, 200); assert.equal(r.d.codigo, 'PAG-AAAA-BBBB-CCCC-DDDD'); assert.equal(r.d.total, 12.5);
  const c = cobros.at(-1); assert.equal(c.importe, 12); assert.equal(c.iban_destino, 'PZ-0001-0001'); assert.equal(c.iban_pagador, 'PZ-0001-0002'); assert.equal(c.dip, 'DIP-23749931M'); assert.ok(c.client_ref.length <= 80); assert.ok(!c.client_ref.includes(mon));
  assert.equal((await pide(`/banco/${r.d.id}`)).d.compra, null); assert.equal((await pide('/banco')).d.compras.length, 0);
  c.estado = 'pagado'; c.resuelto = new Date().toISOString();
  assert.equal((await pide(`/banco/${r.d.id}`)).d.compra.pack, 'p1'); assert.equal((await pide('/banco')).d.compras.length, 1);
  assert.equal((await pide(`/banco/${r.d.id}`, undefined, otro)).n, 404); assert.equal((await pide('/banco', undefined, otro)).d.compras.length, 0);
});
test('rechaza datos malos y explica lo que dice el Banco', async () => {
  assert.equal((await pide('/banco', { ...compra(), pack: 'p9' })).n, 400); assert.equal((await pide('/banco', { ...compra(), dip: '<x>' })).n, 400); assert.equal((await pide('/banco', { ...compra(), medio: 'a b' })).n, 400);
  const r = await pide('/banco', { ...compra(), medio: 'PZ-9999-9999' }); assert.equal(r.n, 422); assert.equal(r.d.error, 'Cuenta del pagador no accesible'); assert.equal((await pide('/banco', undefined, 'corto')).n, 400);
});
test('tope de 5.000 Puks al mes con Placetas, contando lo que está a medias', async () => {
  const m = 'C'.repeat(22); for (let i = 0; i < 3; i++) assert.equal((await pide('/banco', compra('p4'), m)).n, 200);
  assert.equal((await pide('/banco', compra('p2'), m)).n, 409); assert.equal((await pide('/banco', compra('p1'), m)).n, 200);
});
test('Google Play: solo vale una compra pagada y del mismo monedero', async () => {
  const t = (c: string) => c.repeat(30); compras[t('a')] = { purchaseState: 0, consumptionState: 0, purchaseTimeMillis: '1', obfuscatedExternalAccountId: firma(mon) }; compras[t('b')] = { ...compras[t('a')], purchaseState: 2 }; compras[t('c')] = { ...compras[t('a')], purchaseState: 1 }; compras[t('d')] = { ...compras[t('a')], consumptionState: 1 };
  const va = (c: string, m = mon) => pide('/play', { producto: 'puks_700', token: t(c) }, m);
  const a = await va('a'); assert.equal(a.d.estado, 'pagado'); assert.equal(a.d.compra.pack, 'p3'); assert.equal((await va('a')).d.compra.id, a.d.compra.id);
  assert.equal((await va('a', otro)).n, 403); assert.equal((await va('b')).d.estado, 'pendiente'); assert.equal((await va('c')).d.estado, 'rechazado'); assert.equal((await va('d')).d.estado, 'gastada'); assert.equal((await va('z')).n, 404); assert.equal((await pide('/play', { producto: 'otro', token: t('a') })).n, 400);
});
