import { random } from './aleatorio.js';

const SAMPLES = 5500;
const MAX_COLORS = 12;
const ITERATIONS = 8;
const MIN_DISTANCE = 36;

export function distance([red, green, blue], color) {
  return (red - color[0]) ** 2 + (green - color[1]) ** 2 + (blue - color[2]) ** 2;
}

export function nearest(pixel, colors) {
  let closest = 0;
  let best = Infinity;
  for (let index = 0; index < colors.length; index++) {
    const current = distance(pixel, colors[index]);
    if (current < best) {
      closest = index;
      best = current;
    }
  }
  return closest;
}

function samplePixels(rgba) {
  const next = random(42);
  const samples = [];
  for (let count = 0; count < SAMPLES; count++) {
    const offset = 4 * Math.floor((next() * rgba.length) / 4);
    samples.push([rgba[offset], rgba[offset + 1], rgba[offset + 2]]);
  }
  return samples;
}

// Cada color inicial es la muestra más lejana de los ya elegidos.
function initialColors(samples, first) {
  const colors = [first];
  while (colors.length < MAX_COLORS) {
    let farthest = 0;
    let candidate = null;
    for (const sample of samples) {
      const gap = Math.min(...colors.map((color) => distance(sample, color)));
      if (gap > farthest) {
        farthest = gap;
        candidate = sample;
      }
    }
    if (farthest < MIN_DISTANCE) break;
    colors.push(candidate.slice());
  }
  return colors;
}

export function learnPalette(rgba, first) {
  const samples = samplePixels(rgba);
  let colors = initialColors(samples, first);
  for (let iteration = 0; iteration < ITERATIONS; iteration++) {
    const groups = colors.map(() => ({ total: [0, 0, 0], size: 0 }));
    for (const sample of samples) {
      const group = groups[nearest(sample, colors)];
      group.total = group.total.map((value, channel) => value + sample[channel]);
      group.size++;
    }
    colors = groups.map(({ total, size }, index) =>
      size ? total.map((value) => value / size) : colors[index],
    );
  }
  return colors;
}
