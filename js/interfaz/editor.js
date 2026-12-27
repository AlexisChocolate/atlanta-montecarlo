import { simplify } from '../algoritmos/simplificacion.js';
const el = (id) => document.getElementById(id);
const canvas = el('map'),
  ctx = canvas.getContext('2d'),
  viewport = el('viewport');
let image = null,
  zoom = 1,
  ox = 0,
  oy = 0,
  fit = 1,
  gesture = null,
  hover = null;
let history = [],
  onChange = () => {},
  onDetect = () => {},
  dots = [],
  count = 0,
  visible = true;
const hints = {
  square: 'Marca dos esquinas opuestas del cuadrado.',
  draw: 'Marca al menos 3 puntos y cierra el contorno.',
  move: 'Arrastra la vista o un vértice. Usa la rueda para acercarte.',
  ai: 'Pulsa dentro de la región que quieres detectar.',
};
export const plan = { loops: [], draft: [], mode: 'move', source: '', width: 0, height: 0 };
export function initEditor(update, detect) {
  onChange = update;
  onDetect = detect;
  new ResizeObserver(resize).observe(viewport);
}
function snapshot() {
  return { loops: plan.loops, draft: plan.draft };
}
function save(s = snapshot()) {
  history.push(structuredClone(s));
  if (history.length > 40) history.shift();
}
export function setImage(img, name, w, h, loops = []) {
  image = img;
  Object.assign(plan, { width: w, height: h, source: name, loops, draft: [] });
  history = [];
  visible = true;
  el('hide').textContent = 'Ocultar trazos';
  dots = [];
  gesture = null;
  setMode('square');
  resize();
  onChange();
}
export function pixels(point) {
  const s = Math.min(1, 1600 / Math.max(plan.width, plan.height)),
    tmp = document.createElement('canvas');
  tmp.width = Math.round(plan.width * s);
  tmp.height = Math.round(plan.height * s);
  const c = tmp.getContext('2d', { willReadFrequently: true });
  c.fillStyle = '#fff';
  c.fillRect(0, 0, tmp.width, tmp.height);
  c.drawImage(image, 0, 0, tmp.width, tmp.height);
  const scale = [plan.width / tmp.width, plan.height / tmp.height];
  return {
    image: c.getImageData(0, 0, tmp.width, tmp.height),
    point: point.map((v, i) => v / scale[i]),
    scale,
  };
}
export function applyDetection(loops, scale, append = false) {
  save();
  const regions = loops.map((r) => r.map((p) => p.map((v, i) => v * scale[i])));
  plan.loops = append ? [...plan.loops, ...regions] : regions;
  plan.draft = [];
  changed();
}
export function setMode(mode) {
  if (plan.draft.length && mode !== 'draw') {
    el('hint').textContent = 'Cierra el trazo o pulsa Esc para descartarlo.';
    return;
  }
  plan.mode = mode;
  gesture = null;
  hover = null;
  visible = true;
  el('hide').textContent = 'Ocultar trazos';
  document
    .querySelectorAll('[data-tool]')
    .forEach((b) => b.classList.toggle('active', b.dataset.tool === mode));
  el('hint').textContent = hints[mode];
  el('aiControls').hidden = mode !== 'ai';
  canvas.style.cursor = mode === 'move' ? 'grab' : 'crosshair';
  paint();
}
function changed() {
  dots = [];
  visible = true;
  el('hide').textContent = 'Ocultar trazos';
  onChange();
  paint();
}
export function resize() {
  if (!image || !canvas.clientWidth) return;
  const dpr = Math.min(2, devicePixelRatio);
  canvas.width = canvas.clientWidth * dpr;
  canvas.height = canvas.clientHeight * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const span = Math.max(plan.width, plan.height);
  plan.left = plan.demo ? 0 : (plan.width - span) / 2;
  plan.top = plan.demo ? 0 : (plan.height - span) / 2;
  plan.right = plan.width - plan.left;
  plan.bottom = plan.height - plan.top;
  fit = Math.min(
    (canvas.clientWidth - 24) / (plan.right - plan.left),
    (canvas.clientHeight - 62) / (plan.bottom - plan.top),
  );
  zoom = fit;
  ox = (canvas.clientWidth - plan.width * zoom) / 2;
  oy = (canvas.clientHeight - 31 - plan.height * zoom) / 2;
  paint();
}
function zoomAt(f, x = canvas.clientWidth / 2, y = canvas.clientHeight / 2) {
  const next = Math.min(fit * 30, Math.max(fit * 0.65, zoom * f));
  ox = x - ((x - ox) * next) / zoom;
  oy = y - ((y - oy) * next) / zoom;
  zoom = next;
  paint();
}
function path(points, close) {
  if (!points.length) return;
  ctx.moveTo(...points[0]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(...points[i]);
  if (close) ctx.closePath();
}
function circle(p, r, col) {
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.arc(...p, r / zoom, 0, Math.PI * 2);
  ctx.fill();
}
export function showDots(points, n) {
  dots = points;
  count = n;
  paint();
}

export function paint() {
  el('closePath').hidden = !plan.draft.length;
  el('closePath').disabled = plan.draft.length < 3;
  el('undo').disabled = !history.length;
  if (!image || !canvas.clientWidth) return;
  ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(zoom, zoom);
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, plan.width, plan.height);
  ctx.drawImage(image, 0, 0, plan.width, plan.height);
  if (!visible) {
    ctx.restore();
    return;
  }
  ctx.lineJoin = 'round';
  ctx.lineWidth = 1.8 / zoom;
  const [sx, sy, sd] = plan.square || [0, 0, 0];
  const outside = ([x, y]) =>
    plan.square && (x < sx - 1e-8 || x > sx + sd + 1e-8 || y < sy - 1e-8 || y > sy + sd + 1e-8);
  if (plan.loops.length) {
    ctx.beginPath();
    for (const loop of plan.loops) path(loop, true);
    ctx.fillStyle = '#358ae232';
    ctx.fill('evenodd');
    ctx.strokeStyle = '#9fe5ff';
    ctx.stroke();
    for (const loop of plan.loops)
      for (const v of loop) {
        if (outside(v)) circle(v, 3, '#ff865e');
        else if (plan.mode === 'move' && loop.length < 80) circle(v, 3, 'white');
      }
  }
  if (plan.draft.length) {
    ctx.strokeStyle = '#97e0ff';
    ctx.lineWidth = 2 / zoom;
    ctx.beginPath();
    path(plan.draft, false);
    ctx.stroke();
    circle(plan.draft[0], 6, '#8cdaff');
    circle(plan.draft.at(-1), 4, 'white');
    for (const v of plan.draft) if (outside(v)) circle(v, 3, '#ff865e');
  }
  if (dots.length) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(sx, sy, sd, sd);
    ctx.clip();
    const d = Math.min(3, Math.max(1.6, (sd * zoom) / 240)) / zoom;
    for (let i = 0; i < count; i++) {
      const [x, y, inside] = dots[i];
      ctx.fillStyle = inside ? '#fff' : '#a2beec80';
      ctx.fillRect(x - d / 2, y - d / 2, d, d);
    }
    ctx.restore();
  }
  if (plan.square && plan.square[2] > 0) {
    const [x, y, d] = plan.square;
    ctx.strokeStyle = '#ffda8a';
    ctx.lineWidth = 2 / zoom;
    ctx.strokeRect(x, y, d, d);
    if (plan.mode === 'square') {
      ctx.fillStyle = '#ffda8a18';
      ctx.fillRect(x, y, d, d);
      for (const corner of corners(x, y, d)) {
        circle(corner, 7, '#15181d');
        circle(corner, 5.5, '#ffda8a');
      }
      if (d * zoom > 46) {
        ctx.fillStyle = '#15181dbb';
        circle([x + d / 2, y + d / 2], 13, '#15181dbb');
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = 18 / zoom + 'px Segoe UI Symbol';
        ctx.fillStyle = '#ffda8a';
        ctx.fillText('✥', x + d / 2, y + d / 2);
      }
    }
  }
  if (plan.anchor) circle(plan.anchor, 6, '#ffda8a');
  if (plan.demo && plan.mode === 'square' && !plan.square) {
    for (const [x, y, l] of [
      [22, 34, 'A'],
      [202, 214, 'B'],
    ]) {
      circle([x, y], 13, '#ffd684');
      ctx.fillStyle = '#101723';
      ctx.font = 'bold ' + 14 / zoom + 'px Arial';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(l, x, y);
    }
  }
  ctx.restore();
}
function locate(e) {
  const r = canvas.getBoundingClientRect();
  return [(e.clientX - r.left - ox) / zoom, (e.clientY - r.top - oy) / zoom];
}
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) * zoom;
const inView = ([x, y]) => x >= 0 && y >= 0 && x <= plan.width && y <= plan.height;
function nearest(p) {
  let hit = null,
    best = 10;
  plan.loops.forEach((loop, i) =>
    loop.forEach((v, j) => {
      const d = distance(p, v);
      if (d < best) {
        hit = [i, j];
        best = d;
      }
    }),
  );
  return hit;
}
function close() {
  const pts = plan.draft;
  if (pts.length < 3) {
    el('hint').textContent = 'Marca al menos tres vértices.';
    return;
  }
  const [a, b] = pts[0];
  if (
    !pts
      .slice(2)
      .some(([x, y]) => Math.abs((x - a) * (pts[1][1] - b) - (y - b) * (pts[1][0] - a)) > 1e-6)
  ) {
    el('hint').textContent = 'Añade un punto fuera de la línea.';
    return;
  }
  save();
  plan.loops.push(pts);
  plan.draft = [];
  setMode('move');
  changed();
}
function undo() {
  if (plan.mode === 'square') return;
  if (!history.length) return;
  Object.assign(plan, history.pop());
  setMode(plan.draft.length ? 'draw' : 'move');
  changed();
}
const corners = (x, y, d) => [
  [x, y],
  [x + d, y],
  [x + d, y + d],
  [x, y + d],
];
function squareHit(p) {
  const [x, y, d] = plan.square;
  if (!d) return null;
  const pts = corners(x, y, d);
  const i = pts.findIndex((v) => distance(v, p) < Math.min(16, d * zoom * 0.45));
  if (i >= 0)
    return {
      cursor: i % 2 ? 'nesw-resize' : 'nwse-resize',
      fixed: pts[(i + 2) % 4],
      sx: i === 0 || i === 3 ? -1 : 1,
      sy: i < 2 ? -1 : 1,
    };
  if (p[0] >= x && p[0] <= x + d && p[1] >= y && p[1] <= y + d) return { cursor: 'grab' };
  return null;
}
function dragSquare(g, p) {
  const [x, y, d] = g.start,
    dx = p[0] - g.p[0],
    dy = p[1] - g.p[1];
  if (!g.fixed) {
    plan.square = [
      Math.min(plan.right - d, Math.max(plan.left, x + dx)),
      Math.min(plan.bottom - d, Math.max(plan.top, y + dy)),
      d,
    ];
  } else {
    const [a, b] = g.fixed;
    const limit = Math.min(
      g.sx < 0 ? a - plan.left : plan.right - a,
      g.sy < 0 ? b - plan.top : plan.bottom - b,
    );
    const delta = Math.abs(dx) > Math.abs(dy) ? dx * g.sx : dy * g.sy;
    let size = Math.min(limit, Math.max(Math.min(d, 34 / zoom), d + delta));
    if (plan.demo || plan.kmScale) {
      if (plan.demo) size = Math.min(limit, Math.round(size * 100) / 100);
      el('side').value = Number(
        (
          size *
          (plan.demo ? 1 : plan.kmScale) *
          { km: 1, m: 1000, cm: 100000 }[el('unit').value]
        ).toPrecision(12),
      );
    }
    plan.square = [g.sx < 0 ? a - size : a, g.sy < 0 ? b - size : b, size];
  }
  changed();
}
canvas.onpointerdown = (e) => {
  if (!image || !e.isPrimary) return;
  const p = locate(e),
    mode = e.button === 1 ? 'move' : plan.mode;
  if (mode === 'square' && visible && plan.square) {
    const hit = squareHit(p);
    if (!hit) return;
    canvas.setPointerCapture(e.pointerId);
    gesture = { mode, p, start: [...plan.square], ...hit };
    canvas.style.cursor = hit.fixed ? hit.cursor : 'grabbing';
    return;
  }
  if (mode === 'square') {
    if (p[0] < plan.left || p[1] < plan.top || p[0] > plan.right || p[1] > plan.bottom) return;
  } else if (mode !== 'move' && !inView(p)) return;
  if (!visible) {
    setMode(mode);
    return;
  }
  if (mode === 'square') {
    if (plan.square) return;
    let q = p;
    if (plan.demo) {
      q = plan.anchor ? [202, 214] : [22, 34];
      if (distance(p, q) > 23) {
        el('hint').textContent = plan.anchor ? 'Pulsa B para terminar.' : 'Pulsa A para comenzar.';
        return;
      }
    }
    if (!plan.anchor) {
      plan.anchor = q;
      changed();
      return;
    }
    const [x, y] = plan.anchor,
      d = Math.max(Math.abs(x - q[0]), Math.abs(y - q[1]));
    const left = Math.max(plan.left, Math.min(plan.right - d, q[0] < x ? x - d : x));
    const top = Math.max(plan.top, Math.min(plan.bottom - d, q[1] < y ? y - d : y));
    if (d * zoom < 6) {
      el('hint').textContent = 'Elige otra esquina dentro de la imagen.';
      return;
    }
    if (plan.demo) {
      el('side').value = 180;
      el('unit').value = 'km';
      el('unit').dispatchEvent(new Event('input'));
      el('side').value = 180;
    }
    if (!plan.demo && plan.kmScale)
      el('side').value = Number(
        (d * plan.kmScale * { km: 1, m: 1000, cm: 100000 }[el('unit').value]).toPrecision(12),
      );
    plan.square = [left, top, d];
    plan.anchor = null;
    changed();
    el('side').focus({ preventScroll: true });
    el('side').select();
    return;
  }
  if (plan.locked) return;
  if (mode === 'ai') {
    onDetect(p);
    return;
  }
  if (mode === 'draw' && plan.draft.length > 2 && distance(p, plan.draft[0]) < 13) {
    close();
    return;
  }
  canvas.setPointerCapture(e.pointerId);
  gesture = {
    p,
    mode,
    ox,
    oy,
    before: structuredClone(snapshot()),
    vertex: mode === 'move' ? nearest(p) : null,
  };
  if (mode === 'draw') {
    plan.draft.push(p);
    changed();
  }
};
canvas.onpointermove = (e) => {
  if (!image || !e.isPrimary) return;
  const p = locate(e),
    g = gesture;
  if (g?.mode === 'square') {
    dragSquare(g, p);
    return;
  }
  if (!g && plan.mode === 'square' && plan.square && visible) {
    canvas.style.cursor = squareHit(p)?.cursor || 'default';
    return;
  }
  if (!g) {
    if (plan.mode === 'move' && visible) {
      hover = nearest(p);
      canvas.style.cursor = hover ? 'move' : 'grab';
      paint();
    }
    return;
  }
  if (g.mode === 'move' && !g.vertex) {
    ox += zoom * (p[0] - g.p[0]);
    oy += zoom * (p[1] - g.p[1]);
    paint();
    return;
  }
  if (!inView(p)) return;
  if (g.mode === 'draw') {
    if (distance(p, plan.draft.at(-1)) < 4) return;
    plan.draft.push(p);
  } else plan.loops[g.vertex[0]][g.vertex[1]] = p;

  g.modified = true;
  dots = [];
  paint();
};
canvas.onpointerup = canvas.onpointercancel = () => {
  const g = gesture;
  gesture = null;
  if (!g) return;
  if (g.mode === 'square') {
    canvas.style.cursor = g.cursor;
    return;
  }
  if (g.modified || g.mode === 'draw') {
    save(g.before);
    if (g.mode === 'draw' && plan.draft.length > 6) {
      plan.draft = simplify(plan.draft, 1.5 / zoom);
      if (plan.draft.length > 3 && distance(plan.draft[0], plan.draft.at(-1)) < 14) {
        plan.draft.pop();
        close();
        return;
      }
    }

    changed();
  }
};
canvas.onwheel = (e) => {
  e.preventDefault();
  zoomAt(Math.exp(-e.deltaY * 0.0015), e.offsetX, e.offsetY);
};
el('fit').onclick = resize;
el('in').onclick = () => zoomAt(1.4);
el('out').onclick = () => zoomAt(1 / 1.4);
el('hide').onclick = () => {
  visible = !visible;
  el('hide').textContent = visible ? 'Ocultar trazos' : 'Mostrar trazos';
  paint();
};
el('clear').onclick = () => {
  save();
  plan.loops = [];
  plan.draft = [];
  setMode('draw');
  changed();
};
el('undo').onclick = undo;
el('closePath').onclick = close;
document
  .querySelectorAll('[data-tool]')
  .forEach((b) => (b.onclick = () => setMode(b.dataset.tool)));
document.addEventListener('keydown', (e) => {
  if (el('area').hidden || el('guide').open || e.target.matches('input,select')) return;
  if (e.key === 'Escape' && plan.draft.length) {
    save();
    plan.draft = [];
    setMode('move');
    changed();
  }
  if (e.key === 'Enter' && plan.draft.length) {
    e.preventDefault();
    close();
  }
  if (e.ctrlKey && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    undo();
  }
});
