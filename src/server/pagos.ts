/**
 * Cobros de verdad: Placetas con la pasarela del Banco de La Placeta (Placeta One) y euros con Google Play.
 * Las claves salen solo de variables de entorno. Sin ellas, esta parte queda apagada y la tienda sigue siendo de prueba.
 *   PLACETA_API_KEY   clave de la pasarela              PLACETA_IBAN   cuenta de empresa que cobra, PZ-0000-0000
 *   GOOGLE_PLAY_JSON  cuenta de servicio de Google Play (el JSON entero, o en base64)
 * El servidor no guarda nada: lo pagado se pregunta siempre al Banco o a Google, así que reiniciarlo no pierde compras.
 */
import { createHash, createSign, randomBytes } from 'node:crypto';
import type http from 'node:http';
import { MONTH_MAX, monthOf, PACKS, playId } from '../shared/packs.ts';

const PAQUETE = 'org.laplaceta.punteroparty', MINUTOS = 15;
export interface Entorno { clave?: string; iban?: string; base?: string; origen?: string; play?: string; playBase?: string; fetch?: typeof fetch }
const delSistema = (): Entorno => ({ clave: process.env.PLACETA_API_KEY, iban: process.env.PLACETA_IBAN, base: process.env.PLACETA_API, origen: process.env.PUBLIC_URL ?? process.env.RENDER_EXTERNAL_URL, play: process.env.GOOGLE_PLAY_JSON });

class Fallo extends Error { estado: number; constructor(estado: number, texto: string) { super(texto); this.estado = estado; } }
interface Pago { id: string; client_ref: string; estado: string; importe: number; creado?: string; creada?: string; resuelto?: string | null; expira?: string }
const firma = (monedero: string) => createHash('sha256').update(monedero).digest('base64url').slice(0, 22);

export function pagos(env: Entorno = delSistema()) {
  const pide = env.fetch ?? fetch, base = (env.base ?? 'https://placetaone.vercel.app/api').replace(/\/$/, ''), origen = (env.origen ?? '').replace(/\/$/, '').toLowerCase();
  const hayBanco = !!env.clave && /^PZ-\d{4}-\d{4}$/.test(env.iban ?? '') && origen.startsWith('https://');
  let cuenta: { client_email: string; private_key: string } | null = null;
  if (env.play) try { const t = env.play.trim(), j = JSON.parse(t.startsWith('{') ? t : Buffer.from(t, 'base64').toString()); if (j.client_email && j.private_key) cuenta = j; } catch { console.error('GOOGLE_PLAY_JSON no es un JSON válido: Google Play queda apagado'); }

  /* ---------- Banco de La Placeta ---------- */
  async function banco<T>(metodo: string, ruta: string, cuerpo?: unknown): Promise<T> {
    let r: Response;
    try { r = await pide(`${base}/v1/bk${ruta}`, { method: metodo, signal: AbortSignal.timeout(10_000), headers: { 'x-api-key': env.clave!, ...(cuerpo ? { 'content-type': 'application/json' } : {}) }, ...(cuerpo ? { body: JSON.stringify(cuerpo) } : {}) }); } catch { throw new Fallo(502, 'El Banco no responde. Prueba en un rato.'); }
    const d: any = await r.json().catch(() => null);
    if (r.ok && d) return d;
    if (r.status === 422 && typeof d?.error === 'string') throw new Fallo(422, d.error.slice(0, 160));
    if (r.status === 404) throw new Fallo(404, 'Ese pago no existe');
    console.error('Banco:', metodo, ruta.split('?')[0].replace(/[0-9a-f-]{36}/, '{id}'), r.status);
    throw new Fallo(502, r.status === 429 ? 'El Banco está saturado. Prueba en un minuto.' : 'El Banco no acepta cobros ahora mismo.');
  }
  // El Banco solo cobra desde orígenes aprobados: se pide una vez y se mira de vez en cuando si ya está.
  let permiso = '', mirado = 0, mirando: Promise<void> | null = null;
  const mirar = () => mirando ??= (async () => {
    mirado = Date.now();
    try {
      const l = (await banco<{ origenes: { origin: string; estado: string }[] }>('GET', '/origenes')).origenes, yo = l.find((o) => o.origin === origen);
      const antes = permiso; permiso = yo ? yo.estado : (await banco<{ estado: string }>('POST', '/origenes', { origen })).estado;
      if (antes !== permiso) console.log(`Banco de La Placeta: el origen ${origen} está ${permiso}`);
    } catch (e) { console.error('Banco de La Placeta:', (e as Error).message); }
  })().finally(() => { mirando = null; });
  const abierto = async () => { if (!hayBanco) return false; if (permiso !== 'aprobado' && Date.now() - mirado > 60_000) await mirar(); return permiso === 'aprobado'; };

  const ref = (p: Pago, f: string) => { const [v, quien, pack] = String(p.client_ref).split('.'); return v === 'pp1' && quien === f ? PACKS.find((x) => x.id === pack) : undefined; };
  const cobrado = (p: Pago, f: string) => { const k = ref(p, f); return k && p.estado === 'pagado' && Number(p.importe) === k.pz ? { id: p.id, pack: k.id, fecha: p.resuelto ?? p.creado ?? p.creada ?? null } : null; };
  const lista = async (estado: string) => (await banco<{ pagos: Pago[] }>('GET', `/checkouts?estado=${estado}&limite=200`)).pagos ?? [];

  async function crear(f: string, d: any) {
    const k = PACKS.find((x) => x.id === d?.pack); if (!k) throw new Fallo(400, 'Ese paquete no existe');
    const dip = String(d?.dip ?? '').trim().toUpperCase().replace(/\s+/g, ''), medio = String(d?.medio ?? '').trim();
    if (!/^(DIP-)?[A-Z0-9-]{5,24}$/.test(dip)) throw new Fallo(400, 'Revisa tu DIP: es como DIP-12345678A');
    const iban = /^PZ-?\d{4}-?\d{4}$/i.test(medio) ? medio.toUpperCase().replace(/^PZ-?(\d{4})-?(\d{4})$/, 'PZ-$1-$2') : null;
    if (!iban && !/^[A-Za-z0-9_-]{6,64}$/.test(medio)) throw new Fallo(400, 'Revisa la cuenta: es como PZ-0001-0001');
    const mes = monthOf(Date.now()), [ya, espera] = await Promise.all([lista('pagado'), lista('pendiente')]);
    const gastado = [...ya.filter((p) => monthOf(p.resuelto ?? p.creada ?? 0) === mes), ...espera.filter((p) => Date.parse(p.expira ?? '') > Date.now())].reduce((a, p) => a + (ref(p, f)?.puks ?? 0), 0);
    if (gastado + k.puks > MONTH_MAX) throw new Fallo(409, 'Con esta compra pasas del tope de este mes');
    const r = await banco<any>('POST', '/checkouts', { origen, client_ref: `pp1.${f}.${k.id}.${randomBytes(6).toString('hex')}`, dip, ...(iban ? { iban_pagador: iban } : { tarjeta_ref: medio }), iban_destino: env.iban, importe: k.pz, concepto: `Puntero Party: ${k.puks} Puks`, minutos: MINUTOS });
    return { id: r.id, codigo: r.codigo_pago, expira: r.expira, total: Number(r.total ?? k.pz), comision: Number(r.comision ?? 0), aviso: r.aviso ?? null };
  }
  async function estado(f: string, id: string) {
    const p = await banco<Pago>('GET', `/checkouts/${id}`), k = ref(p, f); if (!k) throw new Fallo(404, 'Ese pago no existe');
    return { estado: p.estado, pack: k.id, compra: cobrado(p, f) };
  }

  /* ---------- Google Play ---------- */
  let pase = { valor: '', fin: 0 };
  async function google<T>(ruta: string): Promise<T> {
    if (pase.fin < Date.now() + 60_000) {
      const b = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url'), ya = Math.floor(Date.now() / 1000), cabeza = `${b({ alg: 'RS256', typ: 'JWT' })}.${b({ iss: cuenta!.client_email, scope: 'https://www.googleapis.com/auth/androidpublisher', aud: 'https://oauth2.googleapis.com/token', iat: ya, exp: ya + 3600 })}`;
      const r = await pide(env.playBase ? `${env.playBase}/token` : 'https://oauth2.googleapis.com/token', { method: 'POST', signal: AbortSignal.timeout(10_000), body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${cabeza}.${createSign('RSA-SHA256').update(cabeza).sign(cuenta!.private_key, 'base64url')}` }) }), d: any = await r.json().catch(() => null);
      if (!r.ok || !d?.access_token) { console.error('Google Play: sin permiso', r.status); throw new Fallo(502, 'No se puede comprobar la compra ahora. No la pierdes: prueba en un rato.'); }
      pase = { valor: d.access_token, fin: Date.now() + d.expires_in * 1000 };
    }
    const r = await pide(`${env.playBase ?? 'https://androidpublisher.googleapis.com'}/androidpublisher/v3/applications/${PAQUETE}${ruta}`, { headers: { authorization: `Bearer ${pase.valor}` }, signal: AbortSignal.timeout(10_000) });
    if (r.status === 400 || r.status === 404) throw new Fallo(404, 'Google no reconoce esa compra');
    if (!r.ok) { console.error('Google Play:', r.status); throw new Fallo(502, 'No se puede comprobar la compra ahora. No la pierdes: prueba en un rato.'); }
    return r.json() as Promise<T>;
  }
  async function verificar(f: string, d: any) {
    const k = PACKS.find((x) => playId(x) === d?.producto), token = String(d?.token ?? ''); if (!k || !/^[\w.\-]{20,600}$/.test(token)) throw new Fallo(400, 'Compra no válida');
    const c = await google<any>(`/purchases/products/${playId(k)}/tokens/${encodeURIComponent(token)}`);
    if (c.purchaseState === 2) return { estado: 'pendiente' };
    if (c.purchaseState !== 0) return { estado: 'rechazado' };
    // La compra va atada al monedero que la pidió. Ya consumida: los Puks se dieron en su día.
    if (c.obfuscatedExternalAccountId && c.obfuscatedExternalAccountId !== f) throw new Fallo(403, 'Esa compra es de otro monedero');
    return { estado: c.consumptionState === 1 ? 'gastada' : 'pagado', compra: { id: `gp-${createHash('sha256').update(token).digest('hex').slice(0, 24)}`, pack: k.id, fecha: new Date(Number(c.purchaseTimeMillis) || Date.now()).toISOString(), prueba: c.purchaseType === 0 } };
  }

  /* ---------- Rutas ---------- */
  const golpes = new Map<string, { n: number; t: number }>();
  const freno = (q: string, max: number) => { const ya = Date.now(); if (golpes.size > 5000) golpes.clear(); const g = golpes.get(q); if (!g || ya - g.t > 600_000) golpes.set(q, { n: 1, t: ya }); else if (++g.n > max) throw new Fallo(429, 'Demasiados intentos. Espera unos minutos.'); };
  const cuerpo = async (req: http.IncomingMessage) => { if (!String(req.headers['content-type']).startsWith('application/json')) throw new Fallo(415, 'Petición no válida'); let t = ''; for await (const c of req) { t += c; if (t.length > 4096) throw new Fallo(413, 'Petición demasiado larga'); } try { return JSON.parse(t); } catch { throw new Fallo(400, 'Petición no válida'); } };
  async function ruta(req: http.IncomingMessage, p: string): Promise<unknown> {
    if (p === '/config' && req.method === 'GET') return { banco: await abierto(), play: !!cuenta, pendiente: hayBanco && permiso !== 'aprobado' };
    const monedero = String(req.headers['x-monedero'] ?? ''); if (!/^[A-Za-z0-9_-]{22}$/.test(monedero)) throw new Fallo(400, 'Monedero no válido');
    const f = firma(monedero), id = /^\/banco\/([0-9a-f-]{36})$/.exec(p)?.[1];
    freno(`todo:${f}`, 400);
    if (p === '/play' && req.method === 'POST') { if (!cuenta) throw new Fallo(503, 'Google Play no está configurado'); return verificar(f, await cuerpo(req)); }
    if (!(await abierto())) throw new Fallo(503, 'El pago con Placetas no está disponible');
    if (id && req.method === 'GET') return estado(f, id);
    if (p === '/banco' && req.method === 'GET') return { compras: (await lista('pagado')).map((x) => cobrado(x, f)).filter(Boolean) };
    if (p === '/banco' && req.method === 'POST') { freno(`crea:${f}`, 8); freno(`ip:${req.headers['x-forwarded-for'] ?? req.socket.remoteAddress}`, 20); freno('crea', 300); return crear(f, await cuerpo(req)); }
    throw new Fallo(404, 'No existe');
  }
  if (hayBanco) void mirar(); else if (env.clave) console.error('Banco de La Placeta apagado: faltan PLACETA_IBAN (PZ-0000-0000) o la dirección https pública');
  return async (req: http.IncomingMessage, res: http.ServerResponse, p: string) => {
    let n = 200, d: unknown;
    try { d = await ruta(req, p); } catch (e) { n = e instanceof Fallo ? e.estado : 500; if (!(e instanceof Fallo)) console.error('Pagos:', (e as Error).message); d = { error: e instanceof Fallo ? e.message : 'Algo ha fallado. Prueba otra vez.' }; }
    res.writeHead(n, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }).end(JSON.stringify(d));
  };
}
