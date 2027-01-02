# Puntero Party

Juegos de fiesta para hasta 8 móviles. Cada teléfono, en vertical, es pantalla y mando: arriba se ve el juego en 16:9 con tu puntero; debajo están los botones. El puntero se mueve girando el móvil.

[![Publicar en Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/grupodelaplaceta/puntero-party)

## Probarlo

Necesitas Node 20 o posterior.

```
npm install
npm run build
npm run start:lan
```

Abre en cada móvil la dirección `https://192.168…:8443` que aparece en la consola. El certificado es propio, así que el navegador avisará una vez: acepta y continúa. **HTTPS es obligatorio**: sin él, iOS y Android no entregan el giroscopio.

Para jugar sin estar en la misma wifi, súbelo a un servidor con HTTPS. Hay `render.yaml` (Render) y `Dockerfile` (cualquier otro). Las salas viven en la memoria de un solo proceso: usa una única instancia.

En ordenador, `http://localhost:3000/?sim=1` (con `npm start`) simula el mando con el ratón: rueda o A/D para el volante, S para sacudir. Es solo para desarrollar.

## Qué hay

| | |
|---|---|
| Salas | Código, QR, enlace, 8 plazas, bots, reconexión a la misma plaza, cambio de anfitrión |
| Mando | Permiso de iOS, fusión de sensores si existe, calibración, filtro, sensibilidad, inversión de ejes, sacudida |
| Batalla de Galeones | 3D. Todos contra todos, equipos, supervivencia |
| Cocina en Caos | 2D cooperativo |
| Vóley en la Placeta | 3D por equipos, de 1 contra 1 a 4 contra 4 |
| Tren de Hojalata | Disparos en 3D. Todos contra todos, equipos, cooperativo |
| Ordenador | Hace de pantalla y el móvil de su dueño, de mando. Los demás siguen en su móvil, en la misma sala |
| Muñecos | Cada persona tiene el suyo, con gestos según la jugada; «Otra cara» lo cambia. Diseño propio, en `src/client/avatar*.ts` |
| Galería | Miniaturas y tráilers grabados de partidas de bots (`tools/trailers.mts`) |
| Puks | Moneda **de prueba**: se ganan jugando o con compras **simuladas** (euros con IVA, Placeta Tap o Banco de La Placeta, máximo 5000 Puks al mes con Placetas; en euros, sin tope). Juegos sueltos o en paquetes. Basta con que el juego lo tenga el anfitrión |
| Muñecos | Pieza a pieza (pelo, piel, ojos, boca, detalle), en la portada o en la sala |
| Puntero Hero | Tres niveles y un instrumento por persona (voz, batería, guitarra, bajo). Diez canciones con banda de fondo, que se escuchan y eligen en la ficha: tres propias con letra de cachondeo y siete de dominio público con nombre parodia. No se admiten melodías con derechos, ni retocadas |
| Álbum | 32 vecinos que se consiguen con manías concretas y unas estadísticas con demasiados decimales. Se guarda en cada aparato |
| Menús | Se manejan con el puntero, con el dedo o con el ratón |
| Sonido | Sintetizado: efectos con posición y eco, ambiente por escenario y música propia de cada juego |
| Modos | Rápida, campeonato, los cuatro tipos de reglas y personalizada |

Pendiente: El Templo Perdido, Turbo Circuit, El Gran Desafío y Operación Museo.

## Jugar desde un ordenador

Abre la misma dirección en el ordenador, crea una sala o entra en una y escanea con el móvil el QR de **mando** que aparece. Ese código es personal. El de invitar a los demás está en la sala.

## Puks: antes de cobrar de verdad

**Placetas:** las condiciones del Banco dicen que la Pz no se puede comprar ni canjear por euros y que no tiene valor económico. Si un mismo pack se vende en euros y en Pz, hay que revisar antes esas condiciones. La tienda enseña dos precios sueltos, nunca un cambio de moneda.

Ahora la cartera vive en cada aparato (`src/client/puks.ts`) y el servidor se fía de los juegos que dice tener el anfitrión. Sirve para probar, no para vender: cualquiera puede editarla y se pierde al borrar los datos del navegador. Para aceptar dinero, Placetas o descuentos de Placeta Joven hacen falta cuentas, saldo guardado en el servidor y confirmación del pago allí. `PAYMENTS` y `purchase()` son el punto de entrada previsto.

## Pruebas

- `npm test`: matemática del puntero, salas y partidas con conexiones reales.
- `npm run test:e2e`: tres móviles emulados juegan un campeonato, y un ordenador juega con un móvil de mando. Requiere `npx playwright install chromium`.
- `npm run typecheck`

La emulación no sustituye a un teléfono. Lista para la primera prueba real: [docs/prueba-en-moviles.md](docs/prueba-en-moviles.md).

Para añadir un juego: [docs/nuevo-minijuego.md](docs/nuevo-minijuego.md).

## Cobros, app de Android y textos legales

Ver [docs/PAGOS.md](docs/PAGOS.md).
