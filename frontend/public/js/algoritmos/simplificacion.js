function squaredDistanceToSegment([x, y], [startX, startY], [endX, endY]) {
  const deltaX = endX - startX;
  const deltaY = endY - startY;
  const offsetX = x - startX;
  const offsetY = y - startY;
  const projection =
    (deltaX * offsetX + deltaY * offsetY) / (deltaX * deltaX + deltaY * deltaY || 1);
  const position = Math.max(0, Math.min(1, projection));
  return (offsetX - position * deltaX) ** 2 + (offsetY - position * deltaY) ** 2;
}

// Douglas-Peucker con pila: quita vértices que casi no cambian el borde.
export function simplify(path, tolerance) {
  if (path.length < 4) return path;
  const keep = new Uint8Array(path.length);
  const pending = [[0, path.length - 1]];
  keep[0] = 1;
  keep[path.length - 1] = 1;
  while (pending.length) {
    const [start, end] = pending.pop();
    let farthest = tolerance ** 2;
    let split = -1;
    for (let index = start + 1; index < end; index++) {
      const gap = squaredDistanceToSegment(path[index], path[start], path[end]);
      if (gap > farthest) {
        split = index;
        farthest = gap;
      }
    }
    if (split !== -1) {
      keep[split] = 1;
      pending.push([start, split], [split, end]);
    }
  }
  return path.filter((_, index) => keep[index]);
}
