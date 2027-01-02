import http from 'node:http';
import https from 'node:https';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import { pagos, type Entorno } from './pagos.ts';
import { loadGames } from './registry.ts';
import { Room, cleanName } from './room.ts';

const DIST = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'dist');
const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.webp': 'image/webp', '.mp4': 'video/mp4', '.webmanifest': 'application/manifest+json',
};

function serve(req: http.IncomingMessage, res: http.ServerResponse, cobros: ReturnType<typeof pagos>) {
  let p: string;
  try { p = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname); } catch { res.writeHead(400).end(); return; }
  if (p === '/salud') { res.writeHead(200, { 'content-type': 'text/plain' }).end('ok'); return; }
  if (p.startsWith('/api/pagos/')) { void cobros(req, res, p.slice(10)); return; }
  let file = path.join(DIST, path.normalize(p));
  if (!file.startsWith(DIST + path.sep) || !existsSync(file) || !statSync(file).isFile()) {
    if (path.extname(p)) { res.writeHead(404).end(); return; }
    file = path.join(DIST, 'index.html');
    if (!existsSync(file)) { res.writeHead(503, { 'content-type': 'text/plain; charset=utf-8' }).end('Falta compilar: npm run build'); return; }
  }
  // Safari solo reproduce vídeo si el servidor sabe dar trozos.
  const size = statSync(file).size, m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? ''), part = !!m && (m[1] !== '' || m[2] !== '');
  const from = part ? (m[1] === '' ? Math.max(0, size - Number(m[2])) : Number(m[1])) : 0, to = part && m[1] !== '' && m[2] !== '' ? Math.min(size - 1, Number(m[2])) : size - 1;
  if (from > to) { res.writeHead(416, { 'content-range': `bytes */${size}` }).end(); return; }
  res.writeHead(part ? 206 : 200, {
    'content-type': MIME[path.extname(file)] ?? 'application/octet-stream', 'content-length': to - from + 1, 'accept-ranges': 'bytes',
    ...(part ? { 'content-range': `bytes ${from}-${to}/${size}` } : {}),
    'cache-control': p.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : p.startsWith('/media/') ? 'public, max-age=86400' : 'no-cache',
    'permissions-policy': 'gyroscope=(self), accelerometer=(self), magnetometer=(self), screen-wake-lock=(self)',
    'x-content-type-options': 'nosniff',
  });
  if (req.method === 'HEAD') { res.end(); return; }
  createReadStream(file, { start: from, end: to }).on('error', () => res.destroy()).pipe(res);
}

export async function createApp(port: number, useHttps = false, entorno?: Entorno) {
  const cobros = pagos(entorno), atender = (q: http.IncomingMessage, r: http.ServerResponse) => serve(q, r, cobros);
  const games = await loadGames();
  let web: http.Server | https.Server;
  if (useHttps) {
    const { generate } = await import('selfsigned');
    const c = await generate([{ name: 'commonName', value: 'puntero-party.local' }], { keySize: 2048 });
    web = https.createServer({ key: c.private, cert: c.cert }, atender);
  } else web = http.createServer(atender);

  const io = new Server(web, { maxHttpBufferSize: 20_000, pingInterval: 5000, pingTimeout: 8000 });
  const rooms = new Map<string, Room>();
  const ABC = 'BCDFGHJKLMNPQRSTVWXZ'; // sin vocales: sin palabras accidentales ni O/0, I/1
  const newCode = () => { let c; do c = Array.from({ length: 4 }, () => ABC[Math.floor(Math.random() * ABC.length)]).join(''); while (rooms.has(c)); return c; };

  io.on('connection', (socket) => {
    let joined = false, tries = 0;
    socket.on('enter', (d: any, cb: unknown) => {
      if (typeof cb !== 'function') return;
      if (joined) return cb({ error: 'Ya estás en una sala' });
      if (++tries > 12) { socket.disconnect(); return; }
      const token = typeof d?.token === 'string' ? d.token.slice(0, 64) : '';
      if (token.length < 8) return cb({ error: 'Sesión no válida' });
      let room: Room | undefined;
      if (d.create) {
        if (rooms.size >= 500) return cb({ error: 'El servidor está lleno. Prueba en un rato.' });
        const code = newCode();
        room = new Room(code, io, games); rooms.set(code, room);
      } else room = rooms.get(String(d.code ?? '').toUpperCase().trim());
      if (!room) return cb({ error: 'No hay ninguna sala con ese código', gone: true });
      if (d.resume && !room.humans.some((p) => p.token === token)) return cb({ error: 'Tu plaza ya no está reservada', gone: true });
      if (room.phase !== 'lobby' && !room.humans.some((p) => p.token === token)) return cb({ error: 'Hay una partida en marcha. Espera a que termine.' });
      const me = room.add(socket, token, cleanName(d.name), d.color, !!d.screen, d.look, d.owned);
      if (!me) return cb({ error: 'La sala está completa (8 jugadores)' });
      joined = true;
      room.bind(socket, me);
      cb({ id: me.id, state: room.state(), padKey: me.padKey });
    });
    socket.on('pair', (d: any, cb: unknown) => {
      if (typeof cb !== 'function' || joined) return;
      if (++tries > 12) { socket.disconnect(); return; }
      const room = rooms.get(String(d?.code ?? '').toUpperCase()), p = room?.pair(socket, String(d?.key ?? ''));
      if (!p) return cb({ error: 'Este código de mando ya no vale. Escanea el que sale ahora en el ordenador.' });
      joined = true;
      cb({ name: p.name, color: p.color, look: p.look, code: room!.code });
    });
  });

  const sweep = setInterval(() => {
    for (const [c, r] of rooms) if (r.emptySince && Date.now() - r.emptySince > 120_000) { r.dispose(); rooms.delete(c); }
  }, 10_000);

  await new Promise<void>((ok) => web.listen(port, ok));
  return { rooms, io, port: (web.address() as { port: number }).port, close: async () => { clearInterval(sweep); rooms.forEach((r) => r.dispose()); await io.close(); } };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const tls = process.env.HTTPS === '1';
  const app = await createApp(Number(process.env.PORT ?? 3000), tls);
  const s = tls ? 'https' : 'http';
  console.log(`PUNTERO PARTY en ${s}://localhost:${app.port}`);
  for (const l of Object.values(networkInterfaces()).flat()) if (l && l.family === 'IPv4' && !l.internal) console.log(`  móviles de tu wifi: ${s}://${l.address}:${app.port}`);
  if (!tls) console.log('  El giroscopio exige HTTPS fuera de localhost: usa "npm run start:lan" o despliega con TLS.');
}
