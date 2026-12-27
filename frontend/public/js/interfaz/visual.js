import { random } from '../algoritmos/aleatorio.js';
const $ = (id) => document.getElementById(id);
let active,
  frame = 0,
  kind = 'moon',
  start = 0,
  points;
const earth = new Image();
earth.onload = () => {
  if (active === 'inicio') horizon();
};
earth.src = 'mapas/tierra.jpg';
function fit(canvas) {
  const dpi = Math.min(2, devicePixelRatio);
  canvas.width = canvas.clientWidth * dpi;
  canvas.height = canvas.clientHeight * dpi;
  const ctx = canvas.getContext('2d');
  ctx.scale(dpi, dpi);
  return [ctx, canvas.clientWidth, canvas.clientHeight];
}
function light(ctx, x, y, r, col) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, col);
  g.addColorStop(1, 'transparent');
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}
function sky(ctx, w, h) {
  const rnd = random(333);
  ctx.fillStyle = '#020407';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < (w * h) / 1770; i++) {
    ctx.fillStyle = 'rgba(190,213,243,' + (0.1 + rnd() ** 2 * 0.65) + ')';
    const s = 0.3 + 1.2 * rnd() ** 3;
    ctx.fillRect(rnd() * w, rnd() * h, s, s);
  }
}
// Proyección ortográfica y terminador solar sobre la textura terrestre.
function horizon() {
  const [ctx, w, h] = fit($('earth'));
  if (!w || !h) return;
  sky(ctx, w, h);
  const buttons = document.querySelector('.hero').getBoundingClientRect();
  const top = Math.max(
    h * 0.48,
    buttons.bottom - $('earth').getBoundingClientRect().top + Math.min(66, h * 0.085),
  );
  const radius = Math.min(w * 0.51, h * 0.97),
    cx = w * 0.5,
    cy = radius + top;
  light(ctx, cx, cy, radius * 1.38, '#315585');
  const glow = ctx.createRadialGradient(cx, cy, radius * 0.985, cx, cy, radius * 1.17);
  glow.addColorStop(0, '#75b8ffac');
  glow.addColorStop(0.19, '#4365a039');
  glow.addColorStop(1, '#14203800');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  if (!earth.naturalWidth) return;
  const src = document.createElement('canvas');
  src.width = 2048;
  src.height = 1024;
  const s = src.getContext('2d');
  s.drawImage(earth, 0, 0, 2048, 1024);
  const map = s.getImageData(0, 0, 2048, 1024).data;
  const disk = document.createElement('canvas'),
    D = Math.min(2200, Math.round(radius * 3.4)),
    R = D / 2;
  disk.width = D;
  disk.height = Math.max(1, Math.ceil((R * (h - top)) / radius));
  const g = disk.getContext('2d'),
    layer = g.createImageData(D, disk.height),
    px = layer.data;
  for (let j = 0; j < disk.height; j++)
    for (let i = 0; i < D; i++) {
      const a = (i - R) / R,
        b = 1 - j / R,
        k = 1 - a * a - b * b;
      if (k < 0) continue;
      const z = Math.sqrt(k),
        u = 0.83 * b - 0.557 * z;
      const lat = 0.557 * b + 0.83 * z;
      const x = Math.floor(2048 * (0.307 + Math.atan2(a, lat) / (2 * Math.PI)) + 2048) % 2048;
      const y = Math.floor(1024 * (0.5 - Math.asin(u) / Math.PI));
      const idx = 4 * (x + y * 2048),
        n = 4 * (j * D + i);
      const sun = Math.max(0, b * 0.74 - a * 0.21 - z * 1.04);
      const rim = Math.exp(-z * 10) * (0.8 - 0.42 * a);
      const val =
        (map[idx] * 0.25 + map[idx + 1] * 0.48 + map[idx + 2] * 0.27) * (0.026 + sun * 2.08);
      px[n] = val * 0.77 + rim * 149;
      px[n + 1] = val * 0.91 + rim * 207;
      px[n + 2] = val * 1.09 + rim * 300 + 6;
      px[n + 3] = 255;
    }
  g.putImageData(layer, 0, 0);
  ctx.drawImage(disk, cx - radius, top, radius * 2, (disk.height * radius) / R);
  const x = cx - radius * 0.34,
    y = cy - radius * Math.sqrt(1 - 0.34 ** 2);
  ctx.globalCompositeOperation = 'screen';
  light(ctx, x, y, radius * 0.22, '#d5efffa0');
  light(ctx, x, y, radius * 0.048, '#ffffff');
  ctx.globalCompositeOperation = 'source-over';
  const fade = ctx.createLinearGradient(0, top, 0, h);
  fade.addColorStop(0, '#02040700');
  fade.addColorStop(0.74, '#02040750');
  fade.addColorStop(1, '#020407f8');
  ctx.fillStyle = fade;
  ctx.fillRect(0, top, w, h - top);
}
function prepare() {
  const rnd = random(371);
  points = Array.from({ length: 16000 }, () => {
    const x = rnd() - 0.5,
      y = rnd() - 0.5,
      z = rnd() - 0.5;
    const height =
      0.92 *
      Math.exp(-12 * x * x - 9 * z * z) *
      (0.85 + 0.12 * Math.cos(13 * x + 5 * z) + 0.03 * Math.cos(33 * z));
    return [x, y, z, kind === 'moon' ? x * x + y * y + z * z <= 0.25 : y + 0.5 < height];
  });
  document
    .querySelectorAll('[data-model]')
    .forEach((b) => b.classList.toggle('active', b.dataset.model === kind));
  $('volumeInfo').textContent =
    kind === 'moon'
      ? 'Esfera de 10 m de diámetro en un cubo de 10 m por lado.'
      : 'Relieve sintético dentro de una caja de 10 × 10 × 10 m.';
  start = performance.now();
}
function volume() {
  const [ctx, w, h] = fit($('space'));
  const scale = Math.min(w, h) * 0.65;
  function tick(time) {
    if (active !== 'volumen') return;
    const t = Math.max(0, (time - start) / 1000),
      angle = 0.44 + t * 0.12,
      co = Math.cos(angle),
      si = Math.sin(angle);
    sky(ctx, w, h);
    light(ctx, w / 2, h * 0.52, scale, '#122943');
    function project(x, y, z) {
      return [
        w / 2 + scale * (x * co + z * si),
        h / 2 + scale * (-0.93 * y + (z * co - x * si) * 0.36),
      ];
    }
    ctx.strokeStyle = '#8fb5da69';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 3; j++) {
        const a = [(i & 1) - 0.5, ((i >> 1) & 1) - 0.5, (i >> 2) - 0.5];
        if (a[j] === 0.5) continue;
        ctx.moveTo(...project(...a));
        a[j] = 0.5;
        ctx.lineTo(...project(...a));
      }
    ctx.stroke();
    const n = Math.floor(points.length * Math.min(1, t / 5) ** 1.6);
    let k = 0;
    for (let i = 0; i < n; i++) {
      const [x, y, z, ok] = points[i];
      if (ok) k++;
      const [a, b] = project(x, y, z),
        d = ok ? 1.85 : 1;
      ctx.fillStyle = ok ? (x + z > 0 ? '#f1faffbf' : '#88baf49c') : '#8ab1e426';
      ctx.fillRect(a, b, d, d);
    }
    $('volumeValue').textContent = n ? ((1000 * k) / n).toFixed(2) + ' m³' : '—';
    $('volumeCount').textContent = k + ' de ' + n + ' puntos dentro del modelo.';
    frame = requestAnimationFrame(tick);
  }
  frame = requestAnimationFrame(tick);
}
export function view(name) {
  active = name;
  cancelAnimationFrame(frame);
  if (name === 'inicio') horizon();
  if (name === 'volumen') {
    prepare();
    volume();
  }
}
document.querySelectorAll('[data-model]').forEach(
  (b) =>
    (b.onclick = () => {
      kind = b.dataset.model;
      prepare();
    }),
);
$('restart').onclick = prepare;
let timer;
addEventListener('resize', () => {
  clearTimeout(timer);
  timer = setTimeout(() => view(active), 160);
});
