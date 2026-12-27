// Coordenadas normalizadas de las teselas Web Mercator.
const radians = Math.PI / 180,
  aWGS = 6378137,
  eccentricity = Math.sqrt(0.0066943799901413165);
export const wrapLon = (lon) => ((((lon + 180) % 360) + 360) % 360) - 180;
export const latitude = (y) => Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) / radians;
export const mercatorY = (lat) => (1 - Math.asinh(Math.tan(lat * radians)) / Math.PI) / 2;
// Cilíndrica equivalente elipsoidal WGS84 con paralelo estándar local.
function qOf(phi) {
  const s = Math.sin(phi),
    e = eccentricity;
  return (1 - e * e) * (s / (1 - e * e * s * s) + Math.atanh(e * s) / e);
}
export function geoFrame(left, top, world, n) {
  const phi = latitude((top + n / 2) / world) * radians;
  const k = Math.cos(phi) / Math.sqrt(1 - (eccentricity * Math.sin(phi)) ** 2);
  const mpp = (2 * Math.PI * aWGS * k) / world;
  const q0 = qOf(latitude(top / world) * radians);
  const rowY = (j) => (aWGS * (q0 - qOf(latitude((top + j) / world) * radians))) / (2 * k * mpp);
  const height = rowY(n);
  function row(y) {
    if (y <= 0) return 0;
    if (y >= height) return n;
    let lo = 0,
      hi = n;
    for (let i = 0; i < 26; i++) {
      const mid = (lo + hi) / 2;
      if (rowY(mid) < y) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  }
  return {
    height,
    mpp,
    row,
    point: (x, y) => [latitude((top + row(y)) / world), wrapLon((360 * (left + x)) / world - 180)],
  };
}
// Esfera autálica WGS84. La escala de medida es la de Lambert azimutal
// equivalente. Lejos del suelo se interpola hasta el globo ortográfico.
const QP = qOf(Math.PI / 2);
export const authRadius = aWGS * Math.sqrt(QP / 2);
export const betaOf = (lat) => Math.asin(Math.max(-1, Math.min(1, qOf(lat * radians) / QP)));
export function geodetic(beta) {
  const s = Math.sin(2 * beta),
    c = Math.cos(2 * beta),
    e2 = eccentricity ** 2;
  const A = e2 / 3 + (31 * e2 ** 2) / 180 + (517 * e2 ** 3) / 5040;
  const B = (23 * e2 ** 2) / 360 + (251 * e2 ** 3) / 3780;
  const C = (761 * e2 ** 3) / 45360;
  return beta + s * (A + 2 * B * c + C * (4 * c * c - 1));
}
export function diskRay(x, y, r) {
  const u = x / r,
    v = y / r,
    t = u * u + v * v;
  if (t > 1) return null;
  const mix = Math.min(1, Math.max(0, (r - 0.76) / 0.65));
  const a = (1 - mix) * Math.asin(Math.sqrt(t)) + mix * 2 * Math.asin(Math.sqrt(t) * 0.5);
  const k = t ? Math.sin(a) / Math.sqrt(t) : 1;
  return [u * k, v * k, Math.cos(a)];
}
export function onEarth(cam, x, y) {
  const ray = diskRay(x, y, cam.r);
  if (!ray) return null;
  const [u, v, w] = ray,
    c = Math.cos(cam.b),
    s = Math.sin(cam.b);
  return [
    Math.asin(Math.max(-1, Math.min(1, v * c + w * s))),
    cam.l + Math.atan2(u, w * c - v * s),
  ];
}
export function anchored(cam, point, x, y, r) {
  const ray = diskRay(x, y, r);
  if (!point || !ray) return { ...cam, r };
  const [u, v, w] = ray,
    h = Math.hypot(v, w);
  const b = Math.max(
    -Math.PI / 2,
    Math.min(
      Math.PI / 2,
      Math.asin(Math.max(-1, Math.min(1, Math.sin(point[0]) / h))) - Math.atan2(v, w),
    ),
  );
  return { b, l: point[1] - Math.atan2(u, w * Math.cos(b) - v * Math.sin(b)), r };
}
export function areaView(camera, n) {
  const cam = { ...camera };
  return {
    mpp: authRadius / (n * cam.r),
    height: n,
    point(x, y) {
      const [b, l] = onEarth(cam, x / n - 0.5, 0.5 - y / n);
      return [geodetic(b) / radians, wrapLon(l / radians)];
    },
  };
}
