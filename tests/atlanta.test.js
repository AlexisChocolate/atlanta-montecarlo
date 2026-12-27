import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { classifier } from '../frontend/public/js/algoritmos/raycasting.js';
import { simulate } from '../frontend/public/js/algoritmos/montecarlo.js';
import { detect } from '../frontend/public/js/algoritmos/segmentacion.js';
const square = [
  [0, 0],
  [100, 0],
  [100, 100],
  [0, 100],
];
const hole = [
  [25, 25],
  [75, 25],
  [75, 75],
  [25, 75],
];
const cfg = { sampleFrame: { x: 0, y: 0, w: 100, h: 100 }, scale: 1, n: 5000, reps: 64, seed: 11 };
test('Escala cuadrática', () =>
  assert.equal(simulate({ ...cfg, loops: [square], scale: 2 }).mean, 40000));
test('Islas y paridad', () => {
  const inside = classifier([square, hole]);
  assert(!inside(50, 50));
  assert(inside(2, 2));
  const result = simulate({ ...cfg, loops: [square, hole] });
  assert(Math.abs(result.mean - 7500) < 35);
});
test('Serie conocida del lago Titicaca', () => {
  const {
    loops,
    box: [x, X, Y, y],
  } = JSON.parse(readFileSync(new URL('../frontend/public/mapas/titicaca.json', import.meta.url)));
  // El archivo redondea los vértices al metro. Para reproducir la serie histórica, limita los extremos al marco original.
  const r = simulate({
    ...cfg,
    sampleFrame: { x: 0, y: 0, w: (X - x) / 1000, h: (y - Y) / 1000 },
    loops: loops.map((l) =>
      l.map(([a, b]) => [(Math.min(a, X) - x) / 1000, (y - Math.max(b, Y)) / 1000]),
    ),
  });
  assert.equal(r.runs[0].hits, 1684);
  assert.equal(r.mean.toFixed(1), '7970.8');
  assert.equal(r.margin.toFixed(1), '39.3');
});
test('IA local separa una región y su hueco', () => {
  const data = new Uint8ClampedArray(100 * 100 * 4);
  for (let y = 0; y < 100; y++)
    for (let x = 0; x < 100; x++) {
      let hit = x > 10 && x < 90 && y > 10 && y < 90 && !(x > 40 && x < 60 && y > 40 && y < 60);
      data.set(hit ? [10, 20, 30, 255] : [240, 235, 217, 255], (y * 100 + x) * 4);
    }
  const rings = detect({ width: 100, height: 100, data }, [20, 20], 30);
  assert.equal(rings.length, 2);
  const inside = classifier(rings);
  assert(inside(20, 20));
  assert(!inside(50, 50));
  assert(!inside(0, 0));
});
test('Se rechaza un tamaño inválido', () =>
  assert.throws(() => simulate({ ...cfg, reps: 1, loops: [square] })));

test('Usa todo el cuadro desplazado y aplica la escala al área', () => {
  let dots;
  const r = simulate(
    { ...cfg, loops: [hole], scale: 2, sampleFrame: { x: 10, y: 20, w: 100, h: 100 } },
    (p) => {
      if (p.dots) dots = p.dots;
    },
  );
  assert.equal(r.frame, 40000);
  assert(Math.abs(r.mean - 10000) < 100);
  assert(dots.every(([x, y]) => x >= 10 && x < 110 && y >= 20 && y < 120));
  assert(dots.some(([x, y]) => x > 100 && y > 110));
  assert.equal(r.runs[0].area, (r.runs[0].hits / cfg.n) * 40000);
});
test('No recorta regiones ni sustituye un cuadro ausente', () => {
  for (const sampleFrame of [null, { x: 1, y: 0, w: 100, h: 100 }])
    assert.throws(() => simulate({ ...cfg, loops: [square], sampleFrame }), /cuadro/);
});
import { geoFrame, latitude, mercatorY, wrapLon } from '../frontend/public/js/algoritmos/geo.js';
test('Proyección mundial y cruce del antimeridiano', () => {
  for (const lat of [-82, -15.84, 0, 63, 84])
    assert(Math.abs(latitude(mercatorY(lat)) - lat) < 1e-10);
  assert.equal(wrapLon(181), -179);
  const world = 256 * 2 ** 12;
  for (const lat of [0, 60, -15.84]) {
    const frame = geoFrame(world / 2 - 384, mercatorY(lat) * world - 384, world, 768);
    assert(Math.abs(frame.point(384, 0)[0] - latitude(mercatorY(lat) - 384 / world)) < 1e-9);
    assert(Math.abs(frame.point(384, 0)[1]) < 1e-8);
    assert(Math.abs(frame.mpp / (38.21851414 * Math.cos((lat * Math.PI) / 180)) - 1) < 0.004);
    assert.equal(frame.row(frame.height), 768);
  }
});
test('Área del elipsoide WGS84 en una franja de 1 grado en el ecuador', () => {
  const w = 360 * 768;
  const f = geoFrame(0, w / 2, w, 768);
  const a = f.mpp ** 2 * 768 * f.height;
  const end = latitude(0.5 + 1 / 360);
  // Integral numérica independiente de la superficie entre dos paralelos.
  let sum = 0;
  for (let j = 0; j < 100; j++) {
    const p = (((end * Math.PI) / 180) * (j + 0.5)) / 100;
    sum +=
      (6378137 ** 2 * 0.9933056200098587 * Math.cos(p)) /
      (1 - 0.0066943799901413165 * Math.sin(p) ** 2) ** 2;
  }
  assert(Math.abs(a / ((sum / 100) * -end * (Math.PI / 180) ** 2) - 1) < 1e-8);
});
import {
  betaOf,
  geodetic,
  anchored,
  onEarth,
  areaView,
  authRadius,
} from '../frontend/public/js/algoritmos/geo.js';
test('El zoom conserva el punto bajo el cursor desde el globo hasta la calle', () => {
  for (const lat of [-45, -15, 0, 35, 65]) {
    let c = { b: betaOf(lat), l: 3.12, r: 0.408 };
    const p = onEarth(c, 0.13, -0.09);
    for (const r of [0.55, 0.95, 1.2, 1.6, 5, 30, 300, 20000, 300, 2, 0.408]) {
      c = anchored(c, p, 0.13, -0.09, r);
      const next = onEarth(c, 0.13, -0.09);
      assert(Math.abs(p[0] - next[0]) < 1e-9 && Math.abs(p[1] - next[1]) < 1e-9);
    }
  }
});
test('La vista medida conserva centro y superficie al acercar', () => {
  for (const lat of [-80, -15, 0, 48, 82]) {
    const c = { b: betaOf(lat), l: 1.2, r: 300 };
    const f = areaView(c, 900),
      h = areaView({ ...c, r: 600 }, 900);
    assert(Math.abs(f.point(450, 450)[0] - lat) < 1e-6);
    assert(Math.abs(f.mpp / h.mpp - 2) < 1e-9);
    assert(Math.abs(authRadius - 6371007.18) < 0.01);
  }
});
