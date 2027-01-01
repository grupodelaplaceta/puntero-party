import type { GameResult, RoundInfo } from '../shared/types.ts';
import { addPuks, earn, RATES, type Gain } from './puks.ts';
import { gyro } from './gyro.ts';

/** Álbum de vecinos: cada uno se gana con una manía concreta. Las cuentas salen de los eventos del juego, sin tocar los minijuegos. */
export interface Vecino { id: number; look: number; name: string; bio: string; task: string; key: string; n: number }
const V = (look: number, name: string, bio: string, task: string, key: string, n: number) => ({ look, name, bio, task, key, n });
export const VECINOS: Vecino[] = [
  V(3, 'Paqui', 'De su portal a la panadería hay 214 pasos. Si sale con el pie izquierdo, 215.', 'Juega tu primera partida', 'partidas', 1),
  V(18, 'Ramón', 'Guarda los tiques de la compra por orden de altura.', 'Juega 10 partidas', 'partidas', 10),
  V(29, 'Aitana', 'Sabe qué farola parpadea y cuántas veces por minuto: once.', 'Gana una prueba', 'victorias', 1),
  V(44, 'Don Julián', 'Lleva treinta años apuntando a qué hora abre el bar.', 'Gana 10 pruebas', 'victorias', 10),
  V(57, 'Nerea', 'Distingue 46 tonos de morado. Les ha puesto nombre a todos.', 'Juega a los cuatro juegos', 'juegos', 4),
  V(61, 'Iker', 'Mide la plaza en zapatos. Son 388 del 41.', 'Mueve el puntero 1 km', 'metros', 1000),
  V(73, 'Montse', 'Gira las macetas un cuarto de vuelta cada domingo.', 'Gira el móvil como volante 25 vueltas', 'vueltas', 25),
  V(86, 'Yusuf', 'Agita el azucarillo siete veces. Ocho es un error.', 'Agita el móvil 77 veces', 'sacudidas', 77),
  V(92, 'Capitana Lola', 'Nunca ha visto el mar. Conoce todos los nudos.', 'Hunde 5 barcos', 'galeones.sink', 5),
  V(104, 'Blas', 'Cuenta monedas de dos en dos porque las impares le miran.', 'Pesca 500 de oro', 'galeones.oro', 500),
  V(117, 'Greta', 'Colecciona tablones. Solo los del lado derecho.', 'Acierta 50 cañonazos', 'galeones.land.ship', 50),
  V(128, 'Simón', 'Choca con las cosas para comprobar que siguen ahí.', 'Choca 20 veces con el barco', 'galeones.bump', 20),
  V(131, 'Inés', 'Ordena los barriles por el ruido que hacen al rodar.', 'Usa 15 botines', 'galeones.power', 15),
  V(145, 'Chef Omar', 'Corta el tomate en 8. En 7 no es tomate.', 'Da 200 cortes', 'cocina.do.chop', 200),
  V(159, 'Carmeta', 'Huele el pan y te dice la hora a la que salió.', 'Sirve 20 platos', 'cocina.served', 20),
  V(163, 'Leo', 'Solo come cosas que caben en un círculo.', 'Sirve 8 hamburguesas', 'cocina.served.2', 8),
  V(178, 'Fina', 'Tiene tres extintores. Uno es de repuesto del de repuesto.', 'Da 60 golpes de extintor', 'cocina.do.douse', 60),
  V(182, 'Quim', 'Tira la basura a las 21:03. A las 21:04 ya no.', 'Tira 15 cosas a la basura', 'cocina.do.bin', 15),
  V(197, 'Sara', 'Sabe cuántos agujeros tiene cada queso de la tienda.', 'Consigue 3 estrellas', 'tresestrellas', 1),
  V(203, 'Nico', 'Bota la pelota 100 veces antes de dormir. Su vecino también las cuenta.', 'Toca la pelota 100 veces', 'voley.hit', 100),
  V(216, 'Vega', 'Remata hasta los pósits a la papelera.', 'Haz 25 remates', 'voley.hit.spike', 25),
  V(228, 'Tomàs', 'Se pone en medio de las fotos, pero en el sitio exacto.', 'Haz 5 bloqueos', 'voley.block', 5),
  V(234, 'Lucrecia', 'Rastrilla la arena en líneas de 4 centímetros.', 'Marca 15 puntos directos', 'voley.point', 15),
  V(249, 'Bruno', 'Saca siempre a la misma hora del reloj de la iglesia.', 'Saca 20 veces', 'voley.hit.serve', 20),
  V(251, 'Marina', 'Desmonta tostadoras. Las vuelve a montar con dos tornillos menos.', 'Derriba 100 robots', 'hojalata.kill', 100),
  V(266, 'Abel', 'Persigue todo lo que brilla. Una vez fue un tapón.', 'Caza 8 robots dorados', 'hojalata.kill.3', 8),
  V(270, 'Rosalía', 'Sabe los horarios de todos los trenes, también los de 1987.', 'Derriba al gran robot', 'hojalata.kill.4', 1),
  V(285, 'Cartero Pep', 'Reparte las cartas por orden de peso. Le has dado a sus globos.', 'Revienta 5 globos del correo', 'hojalata.oops', 5),
  V(299, 'Dídac', 'Recarga el bolígrafo aunque esté lleno.', 'Dispara 500 veces', 'hojalata.shot', 500),
  V(302, 'Amparo', 'Cierra la puerta, vuelve, comprueba que está cerrada y la cierra.', 'Lanza 15 bombas', 'hojalata.bomb', 15),
  V(317, 'Los de la verbena', 'Montan las bombillas contando en voz alta: 39, 39, 39.', 'Gana un campeonato', 'campeonatos', 1),
  V(333, 'La Señora Roseta', 'Dice que la roseta tiene diez pétalos. Lo ha comprobado 3.333 veces.', 'Consigue a los otros 31 vecinos', 'vecinos', 31),
].map((v, id) => ({ ...v, id }));

const KEY = 'puntero-party-album';
interface Save { c: Record<string, number>; got: number[]; seen: string[] }
let data: Save = { c: {}, got: [], seen: [] };
try { data = { ...data, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { /* sin almacenamiento */ }
export const album = data;
let onGet: (v: Vecino) => void = () => {};
export const onUnlock = (f: typeof onGet) => { onGet = f; };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* da igual */ } };

export function count(key: string, n = 1) {
  data.c[key] = (data.c[key] ?? 0) + n;
  for (const v of VECINOS) if (v.key === key && data.c[key] >= v.n && !data.got.includes(v.id)) { data.got.push(v.id); save(); addPuks(RATES.vecino); onGet(v); if (v.key !== 'vecinos') count('vecinos'); }
}
/** Evento del minijuego: solo cuentan los míos. */
export function track(game: string, type: string, d: any, me: string) {
  if (!d || (type === 'land' || type === 'sink' ? d.by : d.id) !== me) return;
  const sub = type === 'do' ? d.a : type === 'served' ? d.r : type === 'hit' || type === 'kill' || type === 'land' ? d.k : undefined;
  if (type === 'gold') count(`${game}.oro`, d.v); count(`${game}.${type}`); if (sub !== undefined) count(`${game}.${type}.${sub}`);
}
export function finished(r: RoundInfo, res: GameResult, me: string): Gain[] {
  const row = res.ranking.find((x) => x.id === me); if (!row) return [];
  const won = !!(r.ruleset === 'coop' ? res.won : row.place === 1 && row.score > 0), gains = earn(won, res.stars ?? 0);
  count('partidas'); if (!data.seen.includes(r.gameId)) { data.seen.push(r.gameId); count('juegos'); }
  if (won) count('victorias'); if (res.stars === 3) count('tresestrellas'); save(); return gains;
}
/** Cuentakilómetros del puntero: una pantalla de lado a lado son 2 metros. */
let px = 0, py = 0, pr = 0;
setInterval(() => { if (!gyro.calibrated) return; const { x, y, roll } = gyro.out, m = Math.hypot(x - px, (y - py) * 0.56), t = Math.abs(roll - pr) / (Math.PI * 2); px = x; py = y; pr = roll; if (m > 0.004 && m < 1.5) count('metros', m); if (t > 0.002 && t < 0.3) count('vueltas', t); }, 100);
setInterval(save, 5000);
gyro.onShake(() => count('sacudidas'));

const num = (v: number, d = 0) => v.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: 'always' as any });
/** Datos con más precisión de la necesaria. */
export function facts(): [string, string][] {
  const c = (k: string) => data.c[k] ?? 0, pct = (a: number, b: number) => (b ? `${num((a / b) * 100, 3)} %` : 'sin datos');
  return [
    ['Distancia recorrida con el puntero', `${num(c('metros'), 2)} m`], ['Eso, en zapatos del 41', num(c('metros') / 0.265, 1)], ['Vueltas de volante', num(c('vueltas'), 3)], ['Sacudidas', num(c('sacudidas'))],
    ['Partidas', num(c('partidas'))], ['Partidas ganadas', pct(c('victorias'), c('partidas'))], ['Balas que dieron en un barco', pct(c('galeones.land.ship'), c('galeones.land'))], ['Balas que dieron en el mar', num(c('galeones.land.sea'))], ['Balas que dieron en una isla que no había hecho nada', num(c('galeones.land.land'))],
    ['Cortes de cuchillo', num(c('cocina.do.chop'))], ['Cortes por plato servido', c('cocina.served') ? num(c('cocina.do.chop') / c('cocina.served'), 3) : 'sin datos'], ['Veces que has pulsado donde no tocaba', num(c('cocina.no'))], ['Toques de pelota', num(c('voley.hit'))], ['Toques que fueron remate', pct(c('voley.hit.spike'), c('voley.hit'))],
    ['Disparos', num(c('hojalata.shot'))], ['Robots por disparo', c('hojalata.shot') ? num(c('hojalata.kill') / c('hojalata.shot'), 4) : 'sin datos'], ['Golpes a algo blindado', num(c('hojalata.clank'))], ['Cartas que no llegaron', num(c('hojalata.oops'))],
  ];
}
