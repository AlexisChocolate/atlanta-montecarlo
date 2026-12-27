import { distance, learnPalette, nearest } from './kmeans.js';
import { simplify } from './simplificacion.js';

const SEEN = 1;
const REGION = 2;
const MAX_RINGS = 120;

function readPixel(rgba, pixel) {
  const offset = 4 * pixel;
  return [rgba[offset], rgba[offset + 1], rgba[offset + 2]];
}

function createColorTest(rgba, seed, tolerance) {
  const first = readPixel(rgba, seed);
  const colors = learnPalette(rgba, first);
  const target = colors[nearest(first, colors)];
  const threshold = (tolerance * 1.8) ** 2;
  const accepted = colors.map((color) => distance(color, target) <= threshold);
  return (pixel) => {
    const color = readPixel(rgba, pixel);
    return accepted[nearest(color, colors)] || distance(color, target) <= threshold * 0.44;
  };
}

// Recorrido en anchura desde la semilla: solo entra lo que está conectado.
function growRegion(width, height, seed, belongs) {
  const state = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  let head = 0;
  let size = 0;
  function visit(pixel) {
    if (state[pixel]) return;
    state[pixel] = SEEN;
    if (!belongs(pixel)) return;
    state[pixel] = REGION;
    queue[size++] = pixel;
  }
  visit(seed);
  while (head < size) {
    const pixel = queue[head++];
    const column = pixel % width;
    if (column > 0) visit(pixel - 1);
    if (column < width - 1) visit(pixel + 1);
    if (pixel >= width) visit(pixel - width);
    if (pixel < (height - 1) * width) visit(pixel + width);
  }
  return { state, pixels: queue.subarray(0, size) };
}

function collectEdges(width, { state, pixels }) {
  const edges = new Map();
  const stride = width + 1;
  const addEdge = (from, to) => {
    if (!edges.has(from)) edges.set(from, []);
    edges.get(from).push(to);
  };
  for (const pixel of pixels) {
    const column = pixel % width;
    const corner = pixel + Math.floor(pixel / width);
    if (state[pixel - width] !== REGION) addEdge(corner, corner + 1);
    if (column === width - 1 || state[pixel + 1] !== REGION)
      addEdge(corner + 1, corner + 1 + stride);
    if (state[pixel + width] !== REGION) addEdge(corner + 1 + stride, corner + stride);
    if (!column || state[pixel - 1] !== REGION) addEdge(corner + stride, corner);
  }
  return edges;
}

function traceRing(edges, stride) {
  const start = edges.keys().next().value;
  const ring = [];
  let current = start;
  let area = 0;
  do {
    const choices = edges.get(current);
    if (!choices) throw Error('Borde abierto. Prueba otra tolerancia.');
    const next = choices.pop();
    if (!choices.length) edges.delete(current);
    const column = current % stride;
    const row = Math.floor(current / stride);
    ring.push([column, row]);
    area += column * (Math.floor(next / stride) - row);
    current = next;
  } while (current !== start);
  return { ring, size: Math.abs(area) };
}

function traceRings(edges, width, regionSize) {
  const minimum = Math.max(8, regionSize * 0.00015);
  const tolerance = Math.max(0.8, width / 780);
  const rings = [];
  while (edges.size) {
    const { ring, size } = traceRing(edges, width + 1);
    if (size < minimum) continue;
    const points = simplify([...ring, ring[0]], tolerance).slice(0, -1);
    if (points.length >= 3) rings.push({ size, points });
  }
  return rings;
}

export function detect({ data, width, height }, point, tolerance = 43) {
  const column = Math.min(width - 1, Math.floor(point[0]));
  const row = Math.min(height - 1, Math.floor(point[1]));
  const seed = column + width * row;
  const region = growRegion(width, height, seed, createColorTest(data, seed, tolerance));
  const size = region.pixels.length;
  if (size < 16 || size > width * height * 0.984) {
    throw Error('No se distingue la región. Ajusta la tolerancia o traza el borde a mano.');
  }
  const rings = traceRings(collectEdges(width, region), width, size);
  if (!rings.length) {
    throw Error('Región demasiado pequeña. Selecciona otra zona.');
  }
  rings.sort((first, second) => second.size - first.size);
  return rings.slice(0, MAX_RINGS).map(({ points }) => points);
}
