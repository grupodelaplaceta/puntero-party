# Prueba en móviles reales

Con al menos un iPhone (Safari) y un Android (Chrome):

1. **Permiso.** «Activar giroscopio» muestra el aviso en iPhone y, al aceptar, pasa a «Busca tu postura».
2. **Sentido.** Girar a la derecha lleva el puntero a la derecha; levantar la punta, hacia arriba; girar como un volante no lo mueve.
3. **Deriva.** Apunta dos minutos. ¿Cuánto se desplaza el centro? «Centrar» debe arreglarlo.
4. **Sensibilidad.** ¿Llegas a las esquinas sin forzar la muñeca? El valor base son 24° por lado (`gyro.ts`).
5. **Giro de pantalla.** Usa el timón a fondo en Galeones. En iPhone la pantalla puede girar si no está bloqueada.
6. **Sacudida.** En Cocina, agita para cortar. Umbral: 13 m/s² (`onMotion`).
7. **Fluidez.** Juega 10 minutos a Galeones y fíjate en el calor y los tirones. Prueba Gráficos: Ligeros.
8. **Ordenador.** Enlaza el móvil con el QR de mando. ¿Se nota retraso entre la mano y la mira? Prueba a disparar y a rematar.
9. **Vóley.** ¿Da tiempo a llegar y a pulsar? Ajustes: `REACH` en `court.ts` y la velocidad en `move` de `server.ts`.
10. **Cortes.** Bloquea el móvil 20 s, o pasa de wifi a datos, y vuelve.
