# Timbra

Estudio vocal en tiempo real que funciona en el navegador. Todo el audio se procesa en tu equipo.

## Arrancar

Doble clic en `iniciar.bat`, o:

```
npm start
```

y abre http://localhost:5173 (mejor en Chrome o Edge). No hay dependencias que instalar.

## Qué hace

- **Afinación:** detección YIN y resíntesis PSOLA; tono y escala, dureza, altura, formante y voz doblada a la octava.
- **Limpieza:** puerta de ruido y de-esser.
- **Tono:** EQ con 6 caracteres y espectro en vivo.
- **Dinámica:** 6 compresores, cohesión, cinta y brillo.
- **Espacio:** 8 reverbs, eco sincronizado al tempo y ducking.
- **Efectos:** dos ranuras con 11 efectos.
- **Ayudante:** órdenes en español y ajuste automático a tu voz (puerta, de-esser, volumen y tonalidad).
- **Extras:** presets propios, A/B (tecla `B`), grabación a WAV y deshacer por cambio.

## Usarlo en otras apps (Discord, OBS)

Instala un cable de audio virtual (por ejemplo VB-CABLE), elígelo en **Salida** y úsalo como micrófono en la otra app.

## Límites

- El afinador añade unos 26 ms en modo Directo y unos 40 ms en Estudio, más la latencia de tu tarjeta de sonido y el navegador.
- En Directo no corrige notas por debajo de 100 Hz; para voces muy graves usa Estudio.
- No es un plugin VST3/AU: no se carga dentro de un DAW.
- El ayudante reconoce palabras clave; no es un modelo de lenguaje.
- El botón **Dictar** usa el reconocimiento de voz del navegador, que envía el audio a su servicio.

## Código

`public/js/dsp/` motor de audio · `public/js/ui/` interfaz · `public/js/presets.js` presets · `test/` pruebas (`npm test`).
