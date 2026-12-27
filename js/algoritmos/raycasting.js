import { bounds } from './geometria.js';

const BANDS = 512;

// Agrupa los lados por franjas de altura: cada punto revisa solo los lados
// que pueden cruzar su rayo, no los miles de lados del contorno.
function groupEdges(loops, bandOf) {
  const bands = Array.from({ length: BANDS }, () => []);
  for (const loop of loops) {
    for (let index = 0; index < loop.length; index++) {
      const [startX, startY] = loop[index];
      const [endX, endY] = loop[(index + 1) % loop.length];
      if (startY === endY) continue;
      const slope = (endX - startX) / (endY - startY);
      const edge = [startX, startY, slope, endY];
      const last = bandOf(Math.max(startY, endY));
      for (let band = bandOf(Math.min(startY, endY)); band <= last; band++) {
        bands[band].push(edge);
      }
    }
  }
  return bands;
}

// El rayo va hacia la derecha. Cuenta un cruce si el lado
// pasa por la altura del punto y lo corta a su derecha.
function crosses([startX, startY, slope, endY], x, y) {
  const sameHeight = y < startY !== y < endY;
  const cutX = startX + (y - startY) * slope;
  return sameHeight && x < cutX;
}

// Devuelve inside(x, y). Cruces impares: dentro. Pares: fuera.
// La misma regla descuenta las islas sin tratarlas aparte.
export function classifier(loops, box = bounds(loops)) {
  const bandOf = (y) => {
    const band = Math.floor(((y - box.y) / box.h) * BANDS);
    return Math.min(BANDS - 1, Math.max(0, band));
  };
  const bands = groupEdges(loops, bandOf);

  return function inside(x, y) {
    let isInside = false;
    for (const edge of bands[bandOf(y)]) {
      if (crosses(edge, x, y)) isInside = !isInside;
    }
    return isInside;
  };
}
