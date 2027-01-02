# Cobros, app de Android y textos legales

Sin claves en el servidor, la tienda es de prueba y no cobra nada. En cuanto hay alguna, las compras simuladas desaparecen.

## Banco de La Placeta

En Render, *Environment*:

| Variable | Valor |
|---|---|
| `PLACETA_API_KEY` | La clave de la pasarela. Nunca en el repositorio |
| `PLACETA_IBAN` | Cuenta de empresa que cobra, `PZ-0000-0000` |
| `PUBLIC_URL` | Solo si no es la dirección de Render |

Al arrancar, el servidor pide el origen de la web con `POST /v1/bk/origenes`. Placeta One tiene que **aprobarlo**; hasta entonces no se puede comprar. Se vuelve a mirar cada minuto cuando alguien abre la tienda.

1. El jugador escribe su DIP y su cuenta. El servidor pone el precio y crea el cobro.
2. Sale un código `PAG-…` que se aprueba en la app del banco en 15 minutos.
3. La tienda pregunta cada 4 segundos. Si se cierra, lo pagado llega al volver a abrirla.

No se usan webhooks: en Placeta One los avisos pendientes salen una vez al día, así que se consulta el estado. El tope de 5.000 Puks al mes lo comprueba el servidor por monedero, no por DIP, porque la API no devuelve el DIP. La lista de cobros da los 200 últimos: con más ventas al mes hará falta una base de datos.

## App de Android

`android/` tiene dos versiones. La acción **APK** de GitHub las compila con cada cambio; se descargan en *Actions → APK → puntero-party-android*.

- `directo`: se instala a mano y cobra en Placetas.
- `play`: para Google Play y cobra en euros con Google. Google no deja vender contenido digital con otra caja en su tienda, por eso allí no salen las Placetas.

Para Google Play hace falta:

1. Crear la app `org.laplaceta.punteroparty` y los productos de un solo pago `puks_100` (0,99 €), `puks_300` (2,49 €), `puks_700` (4,99 €) y `puks_1600` (9,99 €).
2. Una cuenta de servicio con permiso para ver pedidos. Su JSON va en `GOOGLE_PLAY_JSON`, en Render.
3. Firmar con una llave propia: secretos de GitHub `LLAVE_B64`, `LLAVE_CLAVE` y `LLAVE_ALIAS`. Sin ellos sale con firma de pruebas, que cambia en cada compilación.

## Textos legales

`public/legal/`: aviso legal, privacidad y condiciones de compra. Los datos de la asociación salen de la web del Grupo. Falta la dirección postal completa. Conviene que los revise un profesional.
