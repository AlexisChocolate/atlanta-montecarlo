const TOLERANCE = 1e-8;

// Rectángulo más pequeño que contiene todos los contornos.
export function bounds(loops) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const loop of loops) {
    for (const [x, y] of loop) {
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
  }
  if (!(maxX > minX && maxY > minY)) {
    throw Error('Dibuja un contorno con superficie.');
  }
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

export function encloses(box, loops) {
  const right = box.x + box.w + TOLERANCE;
  const bottom = box.y + box.h + TOLERANCE;
  const contains = ([x, y]) =>
    x >= box.x - TOLERANCE && x <= right && y >= box.y - TOLERANCE && y <= bottom;
  return loops.every((loop) => loop.every(contains));
}
