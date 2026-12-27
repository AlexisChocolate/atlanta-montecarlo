import { random } from './aleatorio.js';
import { createSummary } from './estadistica.js';
import { bounds, encloses } from './geometria.js';
import { classifier } from './raycasting.js';

const MAX_POINTS = 1e7;
const VISIBLE_DOTS = 5000;

function validate({ loops, sampleFrame, scale, n, reps }) {
  const validScale = scale > 0 && Number.isFinite(scale);
  const validPoints = Number.isInteger(n) && n >= 100 && n <= 100000;
  const validRuns = Number.isInteger(reps) && reps >= 2 && reps <= 1000;
  if (!validScale || !validPoints || !validRuns || n * reps > MAX_POINTS) {
    throw Error('Revisa la escala y los tamaños de muestra. Máximo 10 millones de puntos.');
  }
  const validFrame = sampleFrame && sampleFrame.w > 0 && sampleFrame.h > 0;
  if (!validFrame || !encloses(sampleFrame, loops)) {
    throw Error('El cuadro debe contener toda la figura.');
  }
  bounds(loops);
}

function throwPoints(box, inside, n, next, onPoint) {
  let hits = 0;
  for (let index = 0; index < n; index++) {
    const x = box.x + next() * box.w;
    const y = box.y + next() * box.h;
    const hit = inside(x, y);
    if (hit) hits++;
    onPoint?.(index, x, y, hit);
  }
  return hits;
}

// Área = área del cuadro × aciertos / puntos, repetida reps veces.
export function simulate(input, progress = () => {}) {
  validate(input);
  const { loops, sampleFrame: box, scale, n, reps, seed } = input;
  const inside = classifier(loops, box);
  const frame = box.w * box.h * scale ** 2;
  const summary = createSummary();
  const runs = [];
  const dots = [];
  const keepDot = (index, x, y, hit) => {
    if (index < VISIBLE_DOTS) dots.push([x, y, hit]);
  };

  for (let run = 1; run <= reps; run++) {
    const isFirst = run === 1;
    const next = random(Math.imul(seed, run));
    const hits = throwPoints(box, inside, n, next, isFirst ? keepDot : null);
    const area = (hits / n) * frame;
    const mean = summary.add(area);
    runs.push({ i: run, hits, area });
    if (isFirst || run % Math.ceil(reps / 40) === 0) {
      progress({ i: run, mean, dots: isFirst ? dots : null });
    }
  }
  return { ...summary.result(), frame, runs, n, reps, seed };
}
