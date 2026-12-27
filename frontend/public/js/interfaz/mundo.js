import {
  wrapLon,
  authRadius,
  betaOf,
  geodetic,
  onEarth,
  anchored,
  areaView,
} from '../algoritmos/geo.js';
export function setupWorld(openArea) {
  const get = (id) => document.getElementById(id),
    map = get('planet'),
    N = map.width,
    ctx = map.getContext('2d');
  const use = get('measureHere'),
    note = get('atlasNote'),
    rad = Math.PI / 180,
    TAU = 2 * Math.PI;
  const buffer = document.createElement('canvas'),
    bc = buffer.getContext('2d');
  const earth = new Image(),
    tiles = new Map(),
    failed = new Set(),
    pending = new Set();
  const min = 0.408,
    cap = (n, a, b) => Math.min(b, Math.max(a, n));
  let cam = { b: betaOf(-8), l: -67 * rad, r: min },
    offline = false,
    base,
    ready = false,
    frameID,
    redraw,
    arrival;
  let animating = false,
    drag = null,
    active = false,
    shownFrame = null,
    queue = [];
  function pixels(img) {
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    return new Uint32Array(g.getImageData(0, 0, c.width, c.height).data.buffer);
  }
  earth.onload = () => {
    base = pixels(earth);
    if (active && !animating) render(false);
  };
  earth.src = 'mapas/tierra.jpg';
  const widthAt = (lat, z) => (256 * 2 ** z) / (N * TAU * Math.max(0.085, Math.cos(lat * rad)));
  const latOf = () => geodetic(cam.b) / rad;
  function level() {
    return Math.log2((cam.r * N * TAU * Math.max(0.085, Math.cos(geodetic(cam.b)))) / 256);
  }
  function schedule() {
    clearTimeout(redraw);
    if (!animating && active && !drag)
      redraw = setTimeout(() => {
        if (!animating && !drag && active) render(false);
      }, 110);
  }
  function pump() {
    while (queue.length && pending.size < 8) {
      const key = queue.shift();
      if (tiles.has(key) || pending.has(key) || failed.has(key)) continue;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      pending.add(key);
      const done = (ok) => {
        if (!pending.delete(key)) return;
        clearTimeout(limit);
        img.onload = img.onerror = null;
        if (ok)
          try {
            if (img.width !== 256 || img.height !== 256) throw Error();
            tiles.set(key, pixels(img));
            if (tiles.size > 180) tiles.delete(tiles.keys().next().value);
          } catch {
            failed.add(key);
          }
        else failed.add(key);
        pump();
        schedule();
      };
      const limit = setTimeout(() => done(false), 12000);
      img.onload = () => done(true);
      img.onerror = () => done(false);
      img.src =
        'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/' +
        key;
    }
  }
  function render(moving) {
    if (!base || !active) return;
    const n = moving ? 320 : N,
      r = cam.r,
      cos = Math.cos(cam.b),
      sin = Math.sin(cam.b),
      z = level();
    const zoom = cap(Math.round(z), 3, 19),
      online = !offline && r >= 1.41;
    const step = 2 ** zoom,
      world = step * 256,
      look = new Map(),
      need = new Set();
    let missing = false,
      unavailable = false,
      polar = false;
    const image = bc.createImageData(n, n),
      raw = image.data,
      data = new Uint32Array(raw.buffer);
    const blend = cap((r - 0.76) / 0.65, 0, 1),
      shade = 1 - blend;
    let lastID = -1,
      lastTex;
    for (let j = 0; j < n; j++) {
      const v = (0.5 - (j + 0.5) / n) / r;
      for (let i = 0; i < n; i++) {
        const u = ((i + 0.5) / n - 0.5) / r,
          t = u * u + v * v;
        if (t > 1) continue;
        let w, k;
        if (blend === 1) {
          w = 1 - t / 2;
          k = Math.sqrt(1 - t / 4);
        } else if (!blend) {
          w = Math.sqrt(1 - t);
          k = 1;
        } else {
          const a = (1 - blend) * Math.asin(Math.sqrt(t)) + blend * 2 * Math.asin(Math.sqrt(t) / 2);
          w = Math.cos(a);
          k = Math.sin(a) / Math.sqrt(t);
        }
        const b = Math.asin(cap(v * k * cos + w * sin, -1, 1)),
          phi = geodetic(b);
        let x = 0.5 + (cam.l + Math.atan2(u * k, w * cos - v * k * sin)) / TAU;
        x -= Math.floor(x);
        const a = j * n + i;
        let found = false;
        if (online && Math.abs(phi) < 1.4844222297) {
          const px = Math.floor(x * world),
            py = Math.floor((0.5 - Math.asinh(Math.tan(phi)) / TAU) * world);
          const tx = px >> 8,
            ty = py >> 8,
            id = ty * step + tx;
          if (id !== lastID) {
            lastID = id;
            if (!look.has(id)) {
              const key = zoom + '/' + ty + '/' + tx;
              let tex = tiles.get(key),
                shift = 0,
                children;
              if (!tex) {
                const childRoot = zoom + 1 + '/';
                if (zoom < 19)
                  children = [0, 1, 2, 3].map((i) =>
                    tiles.get(childRoot + (ty * 2 + (i >> 1)) + '/' + (tx * 2 + (i & 1))),
                  );
                missing = true;
                if (failed.has(key)) unavailable = true;
                else if (!pending.has(key)) need.add(key);
                for (let q = 1; q <= zoom - 3; q++) {
                  const prev = tiles.get(zoom - q + '/' + (ty >> q) + '/' + (tx >> q));
                  if (prev) {
                    tex = prev;
                    shift = q;
                    break;
                  }
                }
              }
              look.set(id, { tex, shift, children });
            }
            lastTex = look.get(id);
          }
          const child = lastTex.children?.[((py >> 6) & 2) + ((px >> 7) & 1)];
          if (child) {
            data[a] = child[((py * 2) & 255) * 256 + ((px * 2) & 255)];
            found = true;
          } else if (lastTex.tex) {
            const { tex, shift } = lastTex;
            data[a] = tex[((py >> shift) & 255) * 256 + ((px >> shift) & 255)];
            found = true;
          }
        } else if (online) polar = true;
        if (!found) {
          data[a] =
            base[
              Math.floor(x * earth.width) +
                earth.width *
                  cap(Math.floor((0.5 - phi / Math.PI) * earth.height), 0, earth.height - 1)
            ];
          if (shade) {
            const light = 1 + shade * (-0.67 + 0.81 * Math.max(0, 0.81 * w + 0.43 * v - 0.36 * u)),
              glow = shade * (1 - w) ** 3 * (0.64 + 0.36 * v);
            raw[4 * a] = raw[4 * a] * light + glow * 100;
            raw[4 * a + 1] = raw[4 * a + 1] * light + glow * 174;
            raw[4 * a + 2] = raw[4 * a + 2] * light + glow * 238 + 8 * w * shade;
          }
        }
      }
    }
    if (buffer.width !== n) buffer.width = buffer.height = n;
    bc.putImageData(image, 0, 0);
    ctx.clearRect(0, 0, N, N);
    if (r < 0.72) {
      const R = N * r,
        h = N / 2,
        g = ctx.createRadialGradient(h, h, R * 0.98, h, h, R * 1.16);
      g.addColorStop(0, '#84caffb0');
      g.addColorStop(0.18, '#347ace45');
      g.addColorStop(1, '#16407f00');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, N, N);
    }
    ctx.drawImage(buffer, 0, 0, N, N);
    const far = r < 1.41;
    const center = latOf().toFixed(5) + '°, ' + wrapLon(cam.l / rad).toFixed(5) + '°';
    get('centerInfo').textContent = center;
    get('worldScale').textContent = far
      ? 'Vista orbital'
      : ((2 * authRadius * Math.asin(0.25 / r)) / 1000).toLocaleString('es-PE', {
          maximumFractionDigits: 2,
        }) + ' km de ancho en el centro';
    get('returnGlobe').hidden = r <= min + 0.0001;
    get('atlasMinus').disabled = r <= min + 0.0001;
    get('atlasPlus').disabled = z >= (offline ? 6 : 19) - 0.01;
    get('satCredit').hidden = !online;
    get('lowCredit').hidden = far || !offline;
    get('lowMode').hidden = far && !offline;
    get('lowMode').textContent = offline ? 'Activar satélite en línea' : 'Usar mapa sin conexión';
    get('worldHeading').textContent = far ? 'Explora la Tierra' : 'Encuadra tu zona';
    get('worldHelp').textContent = far
      ? 'Gira el globo y acerca con la rueda o con +. Pulsa un lugar para viajar.'
      : 'Arrastra para moverte. Acerca con la rueda y pulsa Marcar cuadro cuando veas toda la zona.';
    get('retry').hidden = !unavailable || moving;
    note.hidden = far;
    use.hidden = far;
    ready = !moving && !far && !missing && !polar && (offline || z >= 5.5);
    use.disabled = !ready;
    if (moving) return;
    queue = [...need];
    pump();
    note.textContent = offline
      ? 'Mapa de práctica de baja resolución. Solo para regiones grandes.'
      : polar
        ? 'Acerca la vista o aléjate del polo para entrar en la cobertura.'
        : unavailable
          ? 'Faltan imágenes de detalle. Reintenta, aleja un poco o usa el mapa de práctica.'
          : missing
            ? 'Cargando detalle satelital…'
            : !ready
              ? 'Acércate un poco más para medir.'
              : 'Escala automática según las coordenadas.';
    if (ready) shownFrame = { ...areaView(cam, N), offline, center };
  }
  use.onclick = () => {
    if (!ready || animating || drag) return;
    const copy = document.createElement('canvas');
    copy.width = copy.height = N;
    copy.getContext('2d').drawImage(map, 0, 0);
    openArea(copy, shownFrame, shownFrame.center);
  };
  function stop() {
    cancelAnimationFrame(frameID);
    clearTimeout(redraw);
    animating = false;
    arrival = null;
    queue = [];
    ready = false;
    use.disabled = true;
  }
  function motion(duration, interpolate) {
    stop();
    animating = true;
    const start = performance.now(),
      ms = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : duration;
    function tick(now) {
      if (!active) return;
      const t = cap((now - start) / ms, 0, 1);
      cam = interpolate(t);
      render(t < 1);
      if (t < 1) frameID = requestAnimationFrame(tick);
      else {
        animating = false;
        arrival = null;
      }
    }
    frameID = requestAnimationFrame(tick);
  }
  function fly(lat, lon, r) {
    const from = cam,
      to = { l: from.l + wrapLon(lon - from.l / rad) * rad, b: betaOf(lat), r };
    const distance = Math.hypot(to.l - from.l, to.b - from.b),
      valley = Math.max(min, Math.min(from.r, r, 0.18 / Math.max(0.000001, distance)));
    motion(1550, (t) => {
      const ease = (q) => q * q * (3 - 2 * q),
        u = ease(cap((t - 0.12) / 0.56, 0, 1));
      const radius =
        t < 0.3
          ? from.r * (valley / from.r) ** ease(t / 0.3)
          : valley * (r / valley) ** ease((t - 0.3) / 0.7);
      return { l: from.l + (to.l - from.l) * u, b: from.b + (to.b - from.b) * u, r: radius };
    });
  }
  function visit(a, b, l, name = '', tip = '', local = false) {
    offline = local;
    get('destination').textContent = name;
    get('suggest').textContent = tip;
    get('example').hidden = !name;
    fly(a, b, widthAt(a, l));
  }
  function position(e) {
    const rect = map.getBoundingClientRect();
    return [(e.clientX - rect.left) / rect.width - 0.5, 0.5 - (e.clientY - rect.top) / rect.height];
  }
  function zoom(delta, x = 0, y = 0) {
    if (drag) return;
    const from = cam,
      point = onEarth(from, x, y);
    const target = cap((arrival || from.r) * 2 ** delta, min, widthAt(latOf(), offline ? 6 : 19));
    motion(195, (t) =>
      anchored(from, point, x, y, from.r * (target / from.r) ** (1 - (1 - t) ** 3)),
    );
    arrival = target;
  }
  get('atlasPlus').onclick = () => zoom(0.85);
  get('atlasMinus').onclick = () => zoom(-0.85);
  get('returnGlobe').onclick = () => {
    get('example').hidden = true;
    offline = false;
    fly(latOf(), cam.l / rad, min);
  };
  map.onwheel = (e) => {
    e.preventDefault();
    const [x, y] = position(e);
    zoom(cap(-e.deltaY * (e.deltaMode ? 0.15 : 0.004), -0.85, 0.85), x, y);
  };
  const pointers = new Map();
  function contact() {
    const [a, b] = [...pointers.values()];
    return b
      ? [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.hypot(a[0] - b[0], a[1] - b[1])]
      : [...a, 0];
  }
  function begin(moved) {
    stop();
    const [x, y, span] = contact();
    drag = { from: cam, x, y, span, point: onEarth(cam, x, y), moved };
    map.style.cursor = 'grabbing';
  }
  map.onpointerdown = (e) => {
    if (e.button !== 0) return;
    map.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, position(e));
    begin(pointers.size > 1);
  };
  map.onpointermove = (e) => {
    if (!drag || !pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, position(e));
    const [x, y, span] = contact();
    const { from, point } = drag;
    if (Math.hypot(x - drag.x, y - drag.y) > 0.005 || span) drag.moved = true;
    if (!drag.moved) return;
    const r = drag.span
      ? cap((from.r * span) / drag.span, min, widthAt(latOf(), offline ? 6 : 19))
      : from.r;
    if (point && Math.hypot(x, y) < r * 0.98 && Math.abs(from.b) < 1.48)
      cam = anchored(from, point, x, y, r);
    else cam = { r, l: from.l + (drag.x - x) / r, b: cap(from.b + (drag.y - y) / r, -1.48, 1.48) };
    cancelAnimationFrame(frameID);
    frameID = requestAnimationFrame(() => render(true));
  };
  map.onpointerup =
    map.onpointercancel =
    map.onlostpointercapture =
      (e) => {
        if (!drag || !pointers.delete(e.pointerId)) return;
        if (pointers.size) {
          begin(true);
          return;
        }
        const { point, moved } = drag;
        drag = null;
        map.style.cursor = 'grab';
        stop();
        if (e.type === 'pointerup' && point && !moved && cam.r < 1.41) {
          const a = geodetic(point[0]) / rad;
          fly(a, point[1] / rad, widthAt(a, 6));
        } else render(false);
      };
  map.onkeydown = (e) => {
    if (e.key === '+' || e.key === 'Enter') return zoom(0.85);
    if (e.key === '-') return zoom(-0.85);
    const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[
      e.key
    ];
    if (!m) return;
    e.preventDefault();
    stop();
    const [b, l] = onEarth(cam, m[0] * 0.12, m[1] * 0.12);
    cam = { b, l, r: cam.r };
    render(false);
  };
  get('retry').onclick = () => {
    failed.clear();
    render(false);
  };
  get('lowMode').onclick = () => {
    stop();
    offline = !offline;
    get('example').hidden = true;
    if (offline) cam.r = Math.min(cam.r, widthAt(latOf(), 6));
    else failed.clear();
    render(false);
  };
  function go(a, b, l) {
    visit(a, b, l);
  }
  get('coords').onsubmit = (e) => {
    e.preventDefault();
    const v = get('coordText')
      .value.trim()
      .split(/[,;\s]+/)
      .map(Number);
    if (
      v.length !== 2 ||
      !v.every(Number.isFinite) ||
      Math.abs(v[0]) > 85 ||
      Math.abs(v[1]) > 180
    ) {
      note.hidden = false;
      note.textContent = 'Usa latitud y longitud. Ejemplo: -15.84, -69.34';
      return;
    }
    go(...v, 13);
  };
  get('locate').onclick = () => {
    note.hidden = false;
    note.textContent = 'Buscando tu ubicación…';
    if (!navigator.geolocation) {
      note.textContent = 'Pega las coordenadas de tu ubicación.';
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) => go(p.coords.latitude, p.coords.longitude, 16),
      () => {
        note.hidden = false;
        note.textContent = 'Ubicación no disponible. Pega las coordenadas.';
      },
      { timeout: 9000 },
    );
  };
  const destinations = [
    [
      'Lago Titicaca',
      'Perú y Bolivia',
      'Traza la orilla y revisa el lago menor al sureste.',
      -15.84,
      -69.34,
      8,
    ],
    ['Isla Taquile', 'Puno', 'Sigue la costa de la isla sin incluir el agua.', -15.77, -69.69, 13],
    [
      'Central Park',
      'Nueva York',
      'Marca las cuatro esquinas exteriores del parque.',
      40.7829,
      -73.9654,
      14,
    ],
    [
      'Maracaná',
      'Río de Janeiro',
      'Sigue el óvalo exterior del techo del estadio.',
      -22.9121,
      -43.2302,
      18,
    ],
    [
      'Palm Jumeirah',
      'Dubái',
      'Compara la superficie de una rama con la isla completa.',
      25.112,
      55.139,
      13,
    ],
    [
      'Plaza de Armas',
      'Cusco',
      'Delimita la plaza por el borde de las calles.',
      -13.5164,
      -71.9784,
      18,
    ],
    [
      'Machu Picchu',
      'Cusco',
      'Delimita una terraza o el conjunto de terrazas.',
      -13.163,
      -72.545,
      16,
    ],
    [
      'Parque del Retiro',
      'Madrid',
      'Traza el límite del parque o acerca la vista al estanque.',
      40.4153,
      -3.6845,
      15,
    ],
    ['Monte Saint-Michel', 'Francia', 'Sigue el borde de la muralla.', 48.636, -1.5115, 17],
    [
      'Salar de Uyuni',
      'Bolivia',
      'Traza el borde visible de la superficie blanca.',
      -20.15,
      -67.55,
      9,
    ],
    ['Aeropuerto de Juliaca', 'Puno', 'Rodea la pista de aterrizaje.', -15.467, -70.158, 14],
    ['Amazonía', 'Manaos', 'Busca una isla fluvial y sigue sus orillas.', -3.115, -60.02, 10],
    ['Everest', 'Himalaya', 'Delimita la superficie horizontal de un glaciar.', 27.988, 86.925, 13],
    [
      'Madagascar',
      'África',
      'Sigue la costa de la isla. Ejercicio de baja resolución.',
      -19.1,
      46.7,
      5,
      true,
    ],
    ['Sri Lanka', 'Asia', 'Rodea la isla sin incluir la costa de India.', 7.85, 80.7, 6, true],
    ['Islandia', 'Europa', 'Sigue el litoral de la isla principal.', 64.95, -18.7, 5, true],
    ['Cuba', 'Caribe', 'Marca la costa de la isla principal.', 21.75, -79.5, 5, true],
  ];
  function choose(i) {
    const [name, place, tip, a, b, l, local] = destinations[i];
    visit(a, b, l, name + ' · ' + place, tip, local);
  }
  const places = get('places');
  for (const local of [false, true]) {
    const group = document.createElement('optgroup');
    group.label = local ? 'Práctica sin conexión' : 'Vista satelital en línea';
    destinations.forEach(([name, place, , , , , low], i) => {
      if (!!low === local) group.append(new Option(name + ' · ' + place, i));
    });
    places.append(group);
  }
  document
    .querySelectorAll('[data-trip]')
    .forEach((b) => (b.onclick = () => choose(+b.dataset.trip)));
  places.onchange = () => {
    if (places.value !== '') choose(+places.value);
    places.value = '';
  };

  window.addEventListener('hashchange', () => {
    if (location.hash !== '#mundo') {
      active = false;
      drag = null;
      pointers.clear();
      stop();
    }
  });
  return () => {
    active = true;
    render(false);
  };
}
