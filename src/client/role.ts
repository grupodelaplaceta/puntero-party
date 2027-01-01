/** Qué papel hace este aparato. */
const q = new URLSearchParams(location.search);
/** Móvil enlazado como mando de un ordenador (se llega por el QR que enseña el ordenador). */
export const PAD = q.get('mando') && q.get('sala') ? { code: q.get('sala')!, key: q.get('mando')! } : null;
/** Ordenador: hace de pantalla y el móvil de su dueño, de mando. */
export const SCREEN = !PAD && !q.has('sim') && matchMedia('(pointer: fine)').matches && !matchMedia('(any-pointer: coarse) and (max-width: 900px)').matches;
document.documentElement.dataset.screen = SCREEN ? '1' : '0';
