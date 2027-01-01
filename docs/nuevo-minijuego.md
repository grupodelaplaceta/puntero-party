# Añadir un minijuego

Crea una carpeta en `src/games/<id>/`. El servidor y la aplicación la descubren solos: no hay que registrar nada ni tocar el núcleo.

| Archivo | Exporta por defecto | Se ejecuta en |
|---|---|---|
| `meta.ts` | `GameMeta`: nombre, objetivo por reglas, controles, duración, colores | ambos |
| `server.ts` | `() => ServerGame` | servidor: decide todo |
| `client.ts` | `() => ClientGame` | móvil: pinta y suena |

El `id` de `meta.ts` debe coincidir con el nombre de la carpeta. Para la galería, pon `public/media/<id>.webp` y `<id>.mp4` (640×360, unos 12 s, sin sonido); `tools/trailers.mts` los graba si añades el juego a `PLAN`. En `meta.ts`, `trailer` son los rótulos y `price`, el precio en Puks (sin él, es gratis).

## Ciclo de vida

| Fase | Servidor | Móvil |
|---|---|---|
| Inicialización | `init(ctx)` | `init(ctx)` |
| Preparación | `prepare()` | `snapshot()` durante la cuenta atrás |
| Inicio | `start()` | `start()` |
| Actualización | `update(dt, t)` a 30 Hz | `update(dt, t)` por fotograma |
| Acciones | `action(id, tipo, datos)` | `ctx.act(tipo, datos)` |
| Finalización | `isOver()`, `finish()` | `finish()` |
| Liberación | `dispose()` | `dispose()` |

El motor pone sala, fases, reloj, reconexión, puntos de campeonato y resultados.

## Entrada

En el servidor, `player.input` trae siempre lo último: `x`, `y` (de −1 a 1, arriba positivo), `roll` en radianes (volante) y `extra` (hasta 6 números que manda `ctx.setExtra`). Las acciones puntuales llegan por `action`. **Los datos vienen del móvil: valida tipo y rango**, y haz cumplir en el servidor recargas y alcances.

## Salida

`snapshot()` viaja 20 veces por segundo; que sea compacto (arrays y dos decimales, por debajo de 2 KB con 8 jugadores). Lo puntual (explosiones, sonidos) va por `ctx.emit(tipo, datos)`. En el móvil, `SnapBuffer` interpola entre estados.

## Pantalla

- `ctx.view`: la pantalla 16:9. Canvas, WebGL o DOM.
- `ctx.hud`: encima de la pantalla. Poco texto: mide unos 390 px de ancho.
- `ctx.deck`: el mando. Botones con `padButton(ctx.deck, 'r1 big', …)` e información. En horizontal flota sobre el juego.

Define `--deck` con el color de fondo del mando en tu CSS: el móvil que hace de mando de un ordenador lo usa. Los botones creados con `padButton` llegan solos a ese móvil.

`:root[data-port='1']` en CSS indica móvil en vertical.

## Sonido

`ambience` elige el ambiente (`mar`, `cocina`, `plaza`, `tren`) y `music` es una canción del secuenciador. `ctx.sfx(nombre, { pan, vol, rate })` sitúa cada efecto. Los efectos están en `src/client/audio.ts`.

## Comprobar

Simula partidas de bots llamando a `update` en un bucle, como en `tests/server.test.ts`: así se ajustan duración y dificultad en segundos. Cocina comparte `kitchen.ts` entre servidor y móvil para que el botón anuncie exactamente lo que va a pasar.


## Atajo para juegos 2D

`src/shared/party.ts` (servidor: jugadores, mira, equipos, corazones, estrellas, bots) y `flat()` en `src/client/flat.ts` (móvil: cámara 800×450, botones, marcador, partículas, carteles y manos de colores). Solo hay que escribir las reglas y el dibujo; `src/games/croqueta` es el ejemplo más corto. Las manos están en `src/client/hands.ts`.
