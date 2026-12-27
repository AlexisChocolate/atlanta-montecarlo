# Atlanta · Medir con el azar

Estima el área de figuras irregulares con Monte Carlo y Ray Casting. El caso de prueba es el lago Titicaca.

- Programa: https://alexischocolate.github.io/atlanta-montecarlo/
- Presentación: https://alexischocolate.github.io/atlanta-montecarlo/presentacion/
- Informe: `informe/InformeMonteCarlo.pdf`

## Dónde está cada algoritmo

Todos están en `frontend/public/js/algoritmos`.

| Archivo | Qué hace |
|---|---|
| `raycasting.js` | Decide si un punto está dentro o fuera contando cruces |
| `montecarlo.js` | Lanza los puntos, cuenta los aciertos y calcula el área |
| `aleatorio.js` | Genera los números al azar a partir de una semilla |
| `estadistica.js` | Media, desviación estándar y margen de 95 % |
| `geometria.js` | Rectángulo que encierra la figura |
| `kmeans.js` | Aprende los colores de la imagen |
| `segmentacion.js` | Detecta la región y traza su borde |
| `simplificacion.js` | Quita vértices sobrantes (Douglas-Peucker) |
| `geo.js` | Coordenadas y escala del mapa mundial |

## Resto del proyecto

- `frontend/public/js/interfaz`: lienzo de medición, Modo Mundo y vistas 3D.
- `backend/server.mjs`: servidor local. No guarda imágenes ni cálculos.
- `presentacion/index.html`: la presentación. Se abre con doble clic.
- `python`: el código del apéndice del informe. Se prueba con `python main.py`.
- `tests`: pruebas automáticas.

## Usarlo en tu equipo

Necesitas Node.js 18 o posterior. En Windows abre `INICIAR.cmd`; en otros sistemas ejecuta `npm start`. Las pruebas corren con `npm test`. También puedes abrir `Atlanta.html` con doble clic, sin instalar nada.

La vista satelital necesita internet. El globo y el mapa de práctica funcionan sin conexión.

Mapa del lago: HydroLAKES, lago 78.
