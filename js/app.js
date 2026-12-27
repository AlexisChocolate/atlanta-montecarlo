import { setupWorld } from './interfaz/mundo.js';
import { encloses } from './algoritmos/geometria.js';
import {
  plan,
  setImage,
  setMode,
  showDots,
  initEditor,
  pixels,
  applyDetection,
  resize,
} from './interfaz/editor.js';
import { view } from './interfaz/visual.js';
const $ = (id) => document.getElementById(id);
const fmt = (n, d = 2) =>
  n.toLocaleString('fr-FR', { maximumFractionDigits: d }).replace(/[  ]/g, ' ');
let phase = 1;
const unit = () => $('unit').value + '²';
const val = (id) => Number($(id).value);
let worker = null,
  result = null,
  generation = 0,
  uploading = false,
  sourceId = 0;
function status(text) {
  $('status').textContent = text;
}
function stop() {
  generation++;
  worker?.terminate();
  worker = null;
  $('cancel').hidden = true;
  $('simulate').disabled = false;
}
const kmPerUnit = () => ({ km: 1, m: 0.001, cm: 0.00001 })[$('unit').value];
function updateSquare() {
  if (phase !== 1 || !plan.square) return;
  const input = $('side');
  input.setCustomValidity('');
  if (plan.geo) {
    $('side').value = Number(((plan.square[2] * plan.kmScale) / kmPerUnit()).toPrecision(12));
    return;
  }
  if (!plan.demo) return;
  const [x, y] = plan.square;
  const limit = Math.min(plan.width - x, plan.height - y);
  const d = val('side') * kmPerUnit();
  if (d > limit + 1e-8)
    input.setCustomValidity(
      'El cuadro sale del mapa. Máximo aquí: ' +
        fmt(Math.floor(limit / kmPerUnit())) +
        ' ' +
        $('unit').value +
        '.',
    );
  if (input.checkValidity() && d > 0) plan.square[2] = Math.min(limit, d);
}
function frameOfSquare() {
  const [x, y, w] = plan.square;
  return { x, y, w, h: w };
}
function outsideSquare() {
  return plan.square && !encloses(frameOfSquare(), [...plan.loops, plan.draft, plan.pending || []]);
}
function reset() {
  updateSquare();
  stop();
  result = null;
  showDots([], 0);
  $('settings').hidden = false;
  $('results').hidden = true;
  $('simulate').textContent = 'Simular área →';
  const one = phase === 1,
    out = outsideSquare(),
    ready = plan.loops.length && !plan.draft.length && !out;
  $('phase').textContent = one ? '01   /   CUADRO' : '02   /   CONTORNO';
  $('task').textContent = one ? 'Encierra toda la figura' : 'Marca el área que quieres medir';
  $('refText').textContent = one
    ? plan.demo
      ? plan.anchor
        ? 'Pulsa B para cerrar el cuadro.'
        : 'Pulsa A y luego B para encerrar todo el lago.'
      : plan.anchor
        ? 'Pulsa la esquina opuesta, al otro lado de la figura.'
        : 'Pulsa una esquina del cuadro que contendrá toda la zona.'
    : ready
      ? 'Los puntos se repartirán en todo el cuadro amarillo. La proporción que cae dentro del borde azul estima el área.'
      : 'Marca el borde dentro del cuadro y pulsa Cerrar contorno. También puedes usar Detectar con IA.';
  $('side').readOnly = !!plan.geo;
  $('geoInfo').hidden = !plan.geo;
  if (plan.geo) {
    const [x, y, d] = plan.square || [0, 0, 0];
    const center = plan.geo.point(x + d / 2, y + d / 2);
    $('geoInfo').textContent =
      (plan.geo.offline
        ? 'Práctica sin conexión · baja resolución'
        : 'Esri World Imagery · Vantor, Earthstar Geographics y colaboradores') +
      (d ? '  /  Centro del cuadro ' + center.map((v) => v.toFixed(6) + '°').join(', ') : '');
    if (one)
      $('refText').textContent = plan.anchor
        ? 'Ahora pulsa la esquina opuesta.'
        : 'Marca dos esquinas opuestas del cuadro. Atlanta calcula la escala con las coordenadas del mapa.';
  }
  $('scaleRow').hidden = !one || !plan.square;
  $('redo').hidden = one && !plan.square && !plan.anchor;
  $('redo').textContent = one ? 'Volver a marcar el cuadro' : 'Mover o ajustar cuadro';
  $('confirm').hidden = !one || !plan.square;
  $('confirm').disabled = !val('side') || !$('side').checkValidity();
  if (one && plan.square) {
    $('refText').textContent = plan.demo
      ? 'El cuadro amarillo debe cubrir el lago completo. Arrastra el centro para moverlo o una esquina para cambiar el lado.'
      : 'Ajusta las esquinas hasta incluir toda la zona. Escribe cuánto mide en la realidad un lado del cuadro amarillo.';
    if (plan.geo)
      $('refText').textContent =
        'Escala automática. Mueve el cuadro o arrastra una esquina. El lado corresponde al plano de áreas equivalentes.';
    if ($('side').validationMessage) $('refText').textContent = $('side').validationMessage;
  }
  if (out) {
    $('refText').textContent = one
      ? 'Amplía o mueve el cuadro hasta incluir todas las marcas naranjas.'
      : 'Parte del contorno queda fuera. Pulsa «Mover o ajustar cuadro» para incluir las marcas naranjas.';
    $('confirm').disabled = true;
  }
  $('refText').style.color = out ? '#ffb083' : '';
  $('config').hidden = one;
  document.querySelector('.tools').hidden = one;
  $('simulate').hidden = one;
  $('simulate').disabled = !ready;
  $('simulate').textContent = 'Calcular área →';
  $('total').textContent = fmt(val('points')) + ' puntos × ' + fmt(val('runs')) + ' intentos';
  if (one)
    $('hint').textContent = plan.square
      ? out
        ? 'Incluye todo el borde'
        : $('confirm').disabled
          ? 'Indica la longitud del lado'
          : fmt(val('side'), 6) +
            ' ' +
            $('unit').value +
            ' por lado · ' +
            fmt(val('side') ** 2, 4) +
            ' ' +
            unit()
      : $('refText').textContent;
  else if (out) $('hint').textContent = 'Hay puntos fuera del cuadro';
  else if (ready)
    $('hint').textContent = 'Área del cuadro · ' + fmt(val('side') ** 2, 4) + ' ' + unit();
  status('');
}
$('confirm').onclick = () => {
  if (!plan.geo) plan.kmScale = (val('side') * kmPerUnit()) / plan.square[2];
  phase = 2;
  plan.draft = plan.pending || [];
  plan.pending = null;
  setMode(plan.draft.length ? 'draw' : plan.loops.length ? 'move' : 'draw');
  reset();
  $('viewport').scrollIntoView({ block: 'nearest' });
};
$('redo').onclick = () => {
  if (phase === 2) {
    phase = 1;
    plan.pending = plan.draft;
    plan.draft = [];
    setMode('square');
    reset();
    return;
  }
  phase = 1;
  plan.square = null;
  plan.anchor = null;
  plan.draft = [];
  $('side').value = '';
  setMode('square');
  reset();
};
function busy() {
  stop();
  const key = generation;
  $('cancel').hidden = false;
  $('simulate').disabled = true;
  worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  worker.onerror = () => {
    stop();
    status('No se pudo completar el cálculo. Revisa el plano y vuelve a probar.');
  };
  return key;
}
function requestDetection(point) {
  reset();
  const { image, point: seed, scale } = pixels(point);
  const g = busy();
  status('Aprendiendo los colores del plano…');
  worker.onmessage = ({ data }) => {
    if (g !== generation) return;
    stop();
    if (data.error) {
      status(data.error);
      return;
    }
    applyDetection(data.loops, scale, $('append').checked);

    if (!outsideSquare())
      status(
        'Revisa el borde azul. Para incluir otra zona, activa Añadir otra región y pulsa dentro de ella.',
      );
  };
  worker.postMessage({ image, point: seed, tolerance: val('tol') }, [image.data.buffer]);
}
initEditor(reset, requestDetection);
$('tol').oninput = () => ($('tolValue').value = $('tol').value);
$('cancel').onclick = reset;
for (const id of ['points', 'runs', 'side', 'seed']) $(id).oninput = reset;
let previousUnit = 'm';
$('unit').oninput = () => {
  if (val('side') > 0)
    $('side').value = Number(
      ((val('side') * { km: 1, m: 0.001, cm: 0.00001 }[previousUnit]) / kmPerUnit()).toPrecision(
        12,
      ),
    );
  previousUnit = $('unit').value;
  reset();
};
$('simulate').onclick = () => {
  if (result) {
    reset();
    return;
  }

  if (plan.draft.length) return status('Cierra el contorno antes de simular.');

  if (!plan.loops.length) return status('Traza el contorno o pulsa Detectar con IA.');
  for (const id of ['points', 'runs', 'seed'])
    if (!val(id) || !$(id).checkValidity()) {
      $(id).focus();
      return status(
        'Revisa el campo seleccionado. Usa un entero de ' + $(id).min + ' a ' + $(id).max + '.',
      );
    }
  if (outsideSquare()) return reset();
  const n = val('points'),
    reps = val('runs'),
    scale = plan.geo ? plan.kmScale / kmPerUnit() : val('side') / plan.square[2];
  if (n * reps > 1e7) return status('Elige hasta 10 millones de puntos en total.');
  setMode('move');
  reset();
  const g = busy();
  let frame = null,
    done = null,
    start = 0;
  status('Generando puntos…');
  function animate(now) {
    if (g !== generation) return;
    if (!start) start = now;
    const t = Math.min(1, (now - start) / 1650),
      i = Math.max(1, Math.ceil(t * reps));
    showDots(frame, Math.floor(Math.min(1, 2 * t) * frame.length));
    status(
      'Intento ' +
        i +
        ' de ' +
        reps +
        (done ? '  ·  ' + fmt(done.runs[i - 1].area) + ' ' + unit() : ''),
    );
    if (t < 1 || !done) requestAnimationFrame(animate);
    else {
      stop();
      present(done);
    }
  }
  worker.onmessage = ({ data }) => {
    if (g !== generation) return;
    if (data.error) {
      stop();
      status(data.error);
      return;
    }
    if (data.progress?.dots) {
      frame = data.progress.dots;
      requestAnimationFrame(animate);
    }
    if (data.result) done = data.result;
  };
  worker.postMessage({
    loops: plan.loops,
    sampleFrame: frameOfSquare(),
    scale,
    n,
    reps,
    seed: val('seed'),
  });
};
function present(r) {
  result = r;
  $('hint').textContent = 'Los puntos blancos están dentro de la zona.';
  status('');
  $('settings').hidden = true;
  $('results').hidden = false;
  const number = (v) =>
    v !== 0 && (Math.abs(v) < 0.01 || Math.abs(v) > 1e10)
      ? v.toExponential(3)
      : fmt(v, Math.abs(v) >= 10 ? 1 : 3);
  const a = (v) => number(v) + ' ' + unit();
  $('mean').textContent = a(r.mean);
  $('margin').textContent = r.sd ? '± ' + a(r.margin) + ' al 95 %' : 'Sin variación observada';
  const rows = [
    ['Área del cuadro', a(r.frame)],
    [
      'Intervalo del 95 %',
      r.sd ? number(r.mean - r.margin) + ' – ' + a(r.mean + r.margin) : 'No concluyente',
    ],
    ['Margen relativo', r.sd ? fmt((100 * r.margin) / r.mean, 2) + ' %' : '—'],
    ['Desv. estándar', a(r.sd)],
    ['Intentos × puntos', fmt(r.reps) + ' × ' + fmt(r.n)],
  ];
  $('detail').replaceChildren();
  for (const [label, value] of rows) {
    for (const [tag, content] of [
      ['dt', label],
      ['dd', value],
    ]) {
      const item = document.createElement(tag);
      item.textContent = content;
      $('detail').append(item);
    }
  }
  $('warning').textContent =
    (!r.sd
      ? 'Comprueba el contorno y los aciertos. '
      : r.reps < 10
        ? 'Prueba más intentos para evaluar la variación. '
        : 'El margen solo cubre la variación del muestreo. ') +
    'Se muestran ' +
    fmt(Math.min(r.n, 5000)) +
    ' puntos del primer intento.';
  if (plan.geo)
    $('warning').textContent +=
      ' El margen excluye errores de imagen y trazado. Superficie horizontal estimada.';
  $('simulate').textContent = 'Ajustar y repetir';
  plot(r);
  if (innerWidth <= 960) $('results').scrollIntoView({ behavior: 'smooth', block: 'center' });
}
// Trayectoria de la media acumulada.
function plot(r) {
  const ctx = $('chart').getContext('2d');
  ctx.clearRect(0, 0, 600, 165);
  let mean = 0;
  const values = r.runs.map(({ area, i }) => (mean += (area - mean) / i));
  const m = Math.max(0.000001, ...values.map((v) => Math.abs(v - r.mean)));
  ctx.strokeStyle = '#526782';
  ctx.lineWidth = 1.8;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(0, 65);
  ctx.lineTo(600, 65);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = '#a7d3ff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  values.forEach((v, i) => ctx.lineTo((i * 596) / (r.reps - 1), 65 - ((v - r.mean) / m) * 54));
  ctx.stroke();
  ctx.fillStyle = '#afbfd2';
  ctx.font = '24px Segoe UI, sans-serif';
  ctx.fillText('Media acumulada', 0, 154);
  ctx.textAlign = 'right';
  ctx.fillText(fmt(r.reps) + ' intentos', 598, 154);
  ctx.textAlign = 'left';
}
$('save').onclick = () => {
  if (!result) return;
  const r = result,
    rows = ['intento,puntos,aciertos,area,unidad,semilla_base,media,margen95,marco'];
  for (const a of r.runs)
    rows.push([a.i, r.n, a.hits, a.area, unit(), r.seed, r.mean, r.margin, r.frame].join(','));
  const link = document.createElement('a');
  link.href = URL.createObjectURL(
    new Blob(['\ufeff' + rows.join('\r\n')], { type: 'text/csv;charset=utf-8' }),
  );
  link.download = 'Atlanta-simulacion.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1500);
};
async function loadImage(file) {
  if (file && !/^image\/(png|webp|jpeg|bmp)$/.test(file.type)) {
    alert('Selecciona un plano PNG, JPG, BMP o WebP.');
    return;
  }
  $('append').checked = false;
  const id = ++sourceId;
  uploading = true;
  location.hash = 'area';
  reset();
  status('Abriendo el plano…');
  const img = new Image();
  img.src = file ? URL.createObjectURL(file) : 'mapas/titicaca.webp';
  try {
    await img.decode();
    if (id !== sourceId) return;
    const demo =
      !file ||
      (file.size === 608862 &&
        Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', await file.arrayBuffer())))
          .map((x) => x.toString(16).padStart(2, '0'))
          .join('') === '697a52f39fed9cc0f4cba7962a444bfe4ad729c86d76a841460d6568af85269a');
    phase = 1;
    Object.assign(plan, {
      demo,
      geo: null,
      kmScale: null,
      square: null,
      anchor: null,
      pending: null,
    });
    $('side').value = '';
    previousUnit = $('unit').value = demo ? 'km' : 'm';
    $('side').setCustomValidity('');
    setImage(
      img,
      demo ? 'Lago Titicaca' : file.name,
      demo ? (img.width * 155.9976) / 954 : img.width,
      demo ? (img.height * 150.5311) / 965 : img.height,
    );
    $('filename').textContent = plan.source;
  } catch {
    status('No se pudo abrir el plano. Prueba otro archivo de imagen.');
  } finally {
    if (file) URL.revokeObjectURL(img.src);
    if (id === sourceId) {
      uploading = false;
    }
  }
}
document.querySelectorAll('[data-demo]').forEach((b) => (b.onclick = () => loadImage()));
document.querySelectorAll('[data-upload]').forEach((b) => (b.onclick = () => $('file').click()));
$('file').onchange = (e) => {
  const file = e.target.files[0];
  if (file) {
    if ($('lesson').open) {
      $('lesson').onclose = null;
      $('lesson').close();
    }
    loadImage(file);
  }
  e.target.value = '';
};
document.ondragover = (e) => {
  e.preventDefault();
  $('viewport').classList.add('over');
};
document.ondragleave = () => $('viewport').classList.remove('over');
document.ondrop = (e) => {
  e.preventDefault();
  document.ondragleave();
  const file = e.dataTransfer.files[0];
  if (file) loadImage(file);
};
$('about').onclick = $('help').onclick = () => $('guide').showModal();
$('dismiss').onclick = () => $('guide').close();
const showWorld = setupWorld((image, frame, center) => {
  ++sourceId;
  uploading = true;
  stop();
  phase = 1;
  location.hash = 'area';
  Object.assign(plan, {
    geo: frame,
    demo: false,
    kmScale: frame.mpp / 1000,
    square: null,
    anchor: null,
    pending: null,
  });
  previousUnit = $('unit').value = frame.mpp < 10 ? 'm' : 'km';
  $('side').value = '';
  $('side').setCustomValidity('');
  $('append').checked = false;
  setImage(image, (frame.offline ? 'Práctica · ' : 'Mundo · ') + center, image.width, frame.height);
  $('filename').textContent = plan.source;
  uploading = false;
});
document
  .querySelectorAll('[data-world]')
  .forEach((b) => (b.onclick = () => (location.hash = 'mundo')));
function route() {
  const name = ['area', 'volumen', 'mundo'].includes(location.hash.slice(1))
    ? location.hash.slice(1)
    : 'inicio';
  document.querySelectorAll('main>section').forEach((s) => (s.hidden = s.id !== name));
  document
    .querySelectorAll('nav a')
    .forEach((a) => a.classList.toggle('active', a.hash === '#' + name));
  if (name === 'area') {
    if (!plan.source && !uploading) loadImage();
    else resize();
  }
  if (name === 'mundo') showWorld();
  view(name);
  scrollTo(0, 0);
}
addEventListener('hashchange', route);
$('help').textContent = 'Guía';
$('stepStart').onclick = () => $('lesson').showModal();
$('dismissLesson').onclick = () => $('lesson').close();
$('openLake').onclick = () => $('file').click();
route();
