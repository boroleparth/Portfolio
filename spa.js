// The circuit for Memory lane: road, land, forest and trackside, at 40% of the real length.
// Everything is placed by distance along the lap, counted in steps of about 2 metres.
import * as THREE from 'three';
import { box, group, bake, canvasTexture } from './kit.js';
import { LINE, CORNERS, RACING, PACE, HEIGHT } from './spa-line.js';
import { surfaces, foliage, blades as grassMat } from './surface.js';

const SCALE = 0.4, N = 1400, ROAD = 4.6, CELL = 85, V = (x, y, z) => new THREE.Vector3(x, y, z);
const wrap = i => ((i % N) + N) % N, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = u => u * u * (3 - 2 * u);
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// Centre line, evenly spaced and with the corners of the source data rounded off.
const curve = new THREE.CatmullRomCurve3(LINE.map(([x, y]) => V(x * SCALE, 0, -y * SCALE)), true, 'centripetal'); curve.arcLengthDivisions = 3000;
let P = curve.getSpacedPoints(N).slice(0, N);
for (let k = 0; k < 5; k++) P = P.map((p, i) => p.clone().multiplyScalar(2).add(P[wrap(i + 1)]).add(P[wrap(i - 1)]).multiplyScalar(0.25));
export const STEP = curve.getLength() / N;
const nearest = (x, z, skip = () => false) => { let b = 0, d = Infinity; for (let i = 0; i < N; i++) { if (skip(i)) continue; const e = (P[i].x - x) ** 2 + (P[i].z - z) ** 2; if (e < d) { d = e; b = i; } } return [b, Math.sqrt(d)]; };
export const STOPS = CORNERS.map(([name, x, y]) => ({ name, i: nearest(x * SCALE, -y * SCALE)[0] }));

const at = k => STOPS[k].i;
// Reads a smooth value for step `i` from a list with one number every few steps.
const GAP = N / PACE.length, read = (list, i) => { const j = Math.floor(i / GAP), u = i / GAP - j, q = k => list[(j + k + list.length) % list.length]; return ((1 - u) ** 3 * q(-1) + (3 * u ** 3 - 6 * u * u + 4) * q(0) + (-3 * u ** 3 + 3 * u * u + 3 * u + 1) * q(1) + u ** 3 * q(2)) / 6; };
const height = i => read(HEIGHT, i) / 10 * SCALE;
// How fast the real car was here, in metres a second.
export const SPEED = Float32Array.from({ length: N }, (_, i) => read(PACE, i) / 3.6);
P.forEach((p, i) => { p.y = height(i); });
const T = P.map((p, i) => P[wrap(i + 1)].clone().sub(P[wrap(i - 1)]).normalize()), S = T.map(t => V(-t.z, 0, t.x).normalize());
const bend = P.map((p, i) => { const a = T[wrap(i - 6)], b = T[wrap(i + 6)]; return a.x * b.z - a.z * b.x; });

// The line the car takes: wide on the way in, close to the inside at the apex, and wide again on the way out.
const off = Float32Array.from({ length: N }, (_, i) => RACING[i] / 1000);
const R = P.map((p, i) => p.clone().addScaledVector(S[i], off[i])), yaw = R.map((p, i) => { const q = R[wrap(i + 1)].clone().sub(R[wrap(i - 1)]); return Math.atan2(-q.z, q.x); });
for (let i = 1; i < N; i++) yaw[i] += Math.round((yaw[i - 1] - yaw[i]) / (2 * Math.PI)) * 2 * Math.PI; // no jumps, so it can be averaged
const LAP = Math.round((yaw[N - 1] - yaw[0]) / (2 * Math.PI)) * 2 * Math.PI, turnAt = i => yaw[wrap(i)] + Math.floor(i / N) * LAP;
// Averages over `n` steps each way, weighted towards the middle.
const ease = (f, n) => Array.from({ length: N }, (_, i) => { let s = 0, t = 0; for (let k = -n; k <= n; k++) { const w = 1 + Math.cos(Math.PI * k / (n + 1)); s += w * f(i + k); t += w; } return s / t; });
const calm = ease(turnAt, 24); // the drone's slower idea of "ahead"
// Metres the car really covers in each step: less than the middle of the road on the inside of a bend.
export const REACH = Float32Array.from(R, (p, i) => p.distanceTo(R[wrap(i + 1)]));
const slope = ease(i => { const a = R[wrap(i - 1)], b = R[wrap(i + 1)]; return Math.asin((b.y - a.y) / a.distanceTo(b)); }, 4), steer = ease(i => Math.atan(3.5 * (turnAt(i + 1) - turnAt(i - 1)) / (REACH[wrap(i)] + REACH[wrap(i - 1)])), 5);
// Where the car is `i` steps round the lap: position, heading, slope, steering, and the drone's heading.
// Everything runs through the steps as a curve, so nothing changes pace or direction with a jerk.
export function along(i, out = { pos: V(0, 0, 0) }) {
  const a = Math.floor(i), f = i - a, w = [((2 - f) * f - 1) * f / 2, ((3 * f - 5) * f * f + 2) / 2, ((4 - 3 * f) * f + 1) * f / 2, (f - 1) * f * f / 2], turns = q => Math.floor(q / N) * LAP;
  const mix = (list, lap) => { let s = 0; for (let k = 0; k < 4; k++) s += w[k] * (list[wrap(a - 1 + k)] + (lap ? turns(a - 1 + k) : 0)); return s; };
  out.pos.set(0, 0, 0); for (let k = 0; k < 4; k++) out.pos.addScaledVector(R[wrap(a - 1 + k)], w[k]);
  out.yaw = mix(yaw, true); out.calm = mix(calm, true); out.slope = mix(slope); out.steer = mix(steer);
  return out;
}
// How far round the lap each eighth of a step is, measured along the car's own path. The steps are closer
// together on the inside of a bend, so the car is driven by distance and not by steps.
const FINE = 8, FAR = new Float64Array(N * FINE + 1); { let p = along(0).pos.clone(); for (let j = 1; j <= N * FINE; j++) { const q = along(j / FINE).pos; FAR[j] = FAR[j - 1] + p.distanceTo(q); p = q; } }
export const distance = i => { const n = Math.floor(i / N), a = (i - n * N) * FINE, j = Math.min(N * FINE - 1, Math.floor(a)); return n * FAR[N * FINE] + FAR[j] + (FAR[j + 1] - FAR[j]) * (a - j); };
export const placeAt = d => {
  const n = Math.floor(d / FAR[N * FINE]), r = d - n * FAR[N * FINE]; let a = 0, b = N * FINE;
  while (b - a > 1) { const m = (a + b) >> 1; if (FAR[m] <= r) a = m; else b = m; }
  return n * N + (a + (r - FAR[a]) / (FAR[b] - FAR[a])) / FINE;
};
export { N };
// A place `w` metres to the right of the middle of the road.
export const roadside = (i, w) => P[wrap(i)].clone().addScaledVector(S[wrap(i)], w);

export function buildSpa(renderer, small) {
  const scene = new THREE.Scene(), mat = o => new THREE.MeshStandardMaterial({ roughness: 0.95, ...o });
  const put = (geo, m, { cast = false, receive = true } = {}) => { const q = new THREE.Mesh(geo, m); q.castShadow = cast; q.receiveShadow = receive; q.matrixAutoUpdate = false; scene.add(q); return q; };
  const geometry = (pos, idx, uv, col) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals(); return g;
  };
  // How far something may reach sideways before it would run onto another part of the lap.
  const others = i => j => { const d = Math.abs(i - j); return Math.min(d, N - d) < 40; };
  const reach = [-1, 1].map(k => P.map((p, i) => { let w = 13; while (w > ROAD + 0.5 && nearest(p.x + S[i].x * k * w, p.z + S[i].z * k * w, others(i))[1] < w) w -= 1; return w; }));
  // On the inside of a tight bend, stop before the middle of the turn, or the strips would fold over themselves.
  P.forEach((p, i) => { const a = T[wrap(i - 2)], b = T[wrap(i + 2)], turn = a.x * b.z - a.z * b.x, side = turn > 0 ? 1 : 0; reach[side][i] = Math.min(reach[side][i], Math.max(ROAD + 1, 4 * STEP / Math.abs(turn) * 0.85)); });
  for (const q of [0, 1]) { const low = reach[q].map((_, i) => { let m = 99; for (let d = -5; d <= 5; d++) m = Math.min(m, reach[q][wrap(i + d)]); return m; }); reach[q] = low.map((_, i) => { let m = 0; for (let d = -4; d <= 4; d++) m += low[wrap(i + d)]; return m / 9; }); }
  const lim = (i, w) => (w < 0 ? Math.max(w, -reach[0][i]) : Math.min(w, reach[1][i]));

  // How hard cars brake and turn at each point, for the marks on the road.
  const bent = bend.map(Math.abs), turning = bent.map((_, i) => { let m = 0; for (let d = -8; d <= 8; d++) m += bent[wrap(i + d)]; return clamp(m / 17 * 5, 0, 1); }), braking = bent.map((v, i) => { let m = 0; for (let d = 4; d < 30; d++) m = Math.max(m, bent[wrap(i + d)]); return clamp((m - v) * 4.5, 0, 1); });
  const S1 = surfaces(), kerbed = bent.map((_, i) => { let c = 0; for (let d = -12; d <= 12; d++) c += bent[wrap(i + d)] > 0.09; return c > 3; }), curvy = i => kerbed[i];
  // Strips that follow the road. `shape` is a list of [metres off the centre line, height].
  function strip(shape, m, where = () => true, kerbside = 0, taper = 0) {
    const pos = [], idx = [], track = [], spot = [], n = shape.length, used = j => where(j) || where(wrap(j - 1)); let row = 0;
    // Tapered strips narrow towards the road at both ends instead of stopping square.
    const inner = shape.reduce((a, b) => (Math.abs(a[0]) < Math.abs(b[0]) ? a : b))[0], full = j => { if (!taper) return 1; let d = 0; while (d < taper && where(wrap(j + d)) && where(wrap(j - d))) d++; return smooth(d / taper); };
    for (let i = 0; i <= N; i++) {
      if (!used(wrap(i))) continue;
      const j = wrap(i), p = P[j], s = S[j], wide = full(j);
      shape.forEach(([a, y]) => { const w = lim(j, inner + (a - inner) * wide), side = w < 0 ? -1 : 1, plain = !curvy(j) && !(bend[j] * -side > 0.05); pos.push(p.x + s.x * w, p.y + y, p.z + s.z * w); track.push(kerbside ? (Math.abs(a) - ROAD) / 0.95 : w, w - off[j], i * STEP); spot.push(braking[j], turning[j], plain ? 1 : 0); });
      if (i < N && where(j)) for (let k = 0; k < n - 1; k++) { const q = row * n + k; idx.push(q, q + 1, q + n, q + 1, q + n + 1, q + n); }
      row++;
    }
    const g = geometry(pos, idx); g.setAttribute('track', new THREE.Float32BufferAttribute(track, 3)); g.setAttribute('spot', new THREE.Float32BufferAttribute(spot, 3)); return put(g, m);
  }
  const tile = (w, h, draw) => { const t = canvasTexture(w, h, draw); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  strip([[-13, -0.05], [-ROAD + 0.5, -0.03]], S1.grass); strip([[ROAD - 0.5, -0.03], [13, -0.05]], S1.grass);
  strip([[-12, -0.035], [-ROAD - 3.4, -0.02]], S1.gravel, i => bend[i] > 0.12, 0, 9); strip([[ROAD + 3.4, -0.02], [12, -0.035]], S1.gravel, i => bend[i] < -0.12, 0, 9);
  strip([[-ROAD - 3.4, -0.012], [-ROAD, -0.012]], S1.runoff, i => bend[i] > 0.05, 0, 12); strip([[ROAD, -0.012], [ROAD + 3.4, -0.012]], S1.runoff, i => bend[i] < -0.05, 0, 12);
  strip([[-ROAD - 0.3, -0.004], [0, 0.0], [ROAD + 0.3, -0.004]], S1.asphalt);
  const lip = [[0, -0.01], [0.1, 0.028], [0.55, 0.062], [0.9, 0.085], [0.98, 0.07], [1.06, -0.04]];
  for (let q = 0; q < 6; q++) { const part = i => Math.floor(i / N * 6) === q; strip(lip.map(([w, y]) => [-ROAD - w, y]).reverse(), S1.kerb, i => curvy(i) && part(i), 1); strip(lip.map(([w, y]) => [ROAD + w, y]), S1.kerb, i => curvy(i) && part(i), 1); }

  // Steel barriers: two rails on posts, drawn as a picture on an upright strip.
  const armco = tile(64, 64, (c) => { c.clearRect(0, 0, 64, 64); c.fillStyle = '#6b7079'; c.fillRect(28, 4, 7, 60); for (const y of [6, 34]) { const g = c.createLinearGradient(0, y, 0, y + 22); for (const [k, v] of [[0, '#d7dbe0'], [0.35, '#8f959d'], [0.55, '#c9ced4'], [1, '#6f757d']]) g.addColorStop(k, v); c.fillStyle = g; c.fillRect(0, y, 64, 22); } });
  const rail = mat({ map: armco, alphaTest: 0.5, side: THREE.DoubleSide, metalness: 0.4, roughness: 0.55 });
  for (const w of [-12.7, 12.7]) {
    const pos = [], uv = [], idx = [], free = i => reach[w < 0 ? 0 : 1][i] >= 12.7 && nearest(P[i].x + S[i].x * w, P[i].z + S[i].z * w)[1] > 11;
    for (let i = 0; i <= N; i++) { const j = wrap(i), p = P[j], s = S[j]; for (const h of [-0.1, 0.95]) { pos.push(p.x + s.x * w, p.y + h, p.z + s.z * w); uv.push(i * STEP / 1.6, h > 0 ? 1 : 0); } if (i < N && free(j) && free(wrap(j + 1))) { const q = i * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
    put(geometry(pos, idx, uv), rail, { cast: true });
  }

  // Land: a fine grid near the track, sunk under the road, with rolling hills further out.
  const area = new THREE.Box3().setFromPoints(P).expandByScalar(330), GX = 210, GZ = 245, dx = (area.max.x - area.min.x) / GX, dz = (area.max.z - area.min.z) / GZ;
  const hum = (x, z) => Math.sin(x * 0.021 + 1) * Math.cos(z * 0.017) + 0.5 * Math.sin(x * 0.05 + z * 0.043);
  const land = (x, z) => {
    let w = 0, h = 0, d = Infinity;
    for (let i = 0; i < N; i += 3) { const e = (P[i].x - x) ** 2 + (P[i].z - z) ** 2, q = 1 / (e * e + 400); w += q; h += q * P[i].y; if (e < d) d = e; }
    d = Math.sqrt(d); const o = Math.max(0, d - 14);
    return [h / w - 1.1 * (1 - clamp((d - 11) / 6, 0, 1)) + Math.min(1, o / 60) * hum(x, z) * 6 + Math.min(26, Math.max(0, o - 120) * 0.12), d];
  };
  const tall = new Float32Array((GX + 1) * (GZ + 1)), dist = new Float32Array(tall.length);
  for (let b = 0, k = 0; b <= GZ; b++) for (let a = 0; a <= GX; a++, k++) [tall[k], dist[k]] = land(area.min.x + a * dx, area.min.z + b * dz);
  const sample = (list, x, z) => { const u = clamp((x - area.min.x) / dx, 0, GX - 0.001), v = clamp((z - area.min.z) / dz, 0, GZ - 0.001), a = u | 0, b = v | 0, f = u - a, g = v - b, k = b * (GX + 1) + a; return (list[k] * (1 - f) + list[k + 1] * f) * (1 - g) + (list[k + GX + 1] * (1 - f) + list[k + GX + 2] * f) * g; };
  const ground = (x, z) => sample(tall, x, z), shadeOf = new Float32Array(tall.length);

  // Things built beside the track. Each clears the trees around it.
  const cleared = [], extras = [], colour = (c, r = 0.8) => mat({ color: c, roughness: r }), red = colour(0xc8141b, 0.5), blue = colour(0x1a3fb8, 0.5), pale = colour(0xd9dde3), dark = colour(0x23272e), glass = mat({ color: 0x1b2a3c, roughness: 0.15, metalness: 0.6 });
  const crowd = canvasTexture(512, 64, (c, w, h) => { c.fillStyle = '#39404d'; c.fillRect(0, 0, w, h); for (let y = 0; y < 4; y++) for (let x = 0; x < 100; x++) if (rnd() < 0.82) { c.fillStyle = ['#c8141b', '#e9ebee', '#1f4fd0', '#e8b52c', '#20242b', '#d98a2b', '#7a8391'][rnd() * 7 | 0]; c.fillRect(x * 5.12, y * 16 + 6, 3.6, 9); c.fillStyle = '#c99a78'; c.fillRect(x * 5.12 + 0.7, y * 16 + 2, 2.3, 4); } });
  const people = mat({ map: crowd });
  const beside = (i, w, g, len) => { const p = P[wrap(i)], s = S[wrap(i)], t = T[wrap(i)]; g.position.set(p.x + s.x * w, p.y - 0.1, p.z + s.z * w); g.rotation.y = Math.atan2(-t.z, t.x) + (w > 0 ? Math.PI : 0); bake(g); g.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } }); scene.add(g); for (let k = -len / 2; k <= len / 2; k += 8) cleared.push([g.position.x + t.x * k, g.position.z + t.z * k, 17]); return g; };
  // In these, +x runs along the track and -z points away from it; `beside` turns them round for the other side.
  function stand(len, rows) {
    const g = group();
    for (let r = 0; r < rows; r++) { g.add(box(len, 0.5 + r * 0.55, 1.1, dark, 0, (0.5 + r * 0.55) / 2, -r * 1.1)); const p = new THREE.Mesh(new THREE.PlaneGeometry(len, 1.15), people); p.position.set(0, 1.0 + r * 0.55, -r * 1.1 + 0.2); p.rotation.x = -0.25; g.add(p); }
    const back = -(rows - 1) * 1.1 - 0.7, top = rows * 0.55 + 4; g.add(box(len + 1, 0.18, rows * 1.1 + 2, red, 0, top, back / 2)); for (let x = -len / 2; x <= len / 2 + 0.1; x += len / 4) g.add(box(0.25, top, 0.25, pale, x, top / 2, back)); g.add(box(len, 1.4, 0.15, blue, 0, 0.7, 0.75)); return g;
  }
  { // Pit building and start gantry.
    const g = group(box(76, 4.2, 9, pale, 0, 2.1, -4.5), box(76, 0.5, 10.4, red, 0, 4.4, -4.2), box(70, 3, 7, glass, 0, 6.1, -5), box(76, 0.35, 9.6, dark, 0, 7.8, -4.8));
    for (let k = 0; k < 12; k++) g.add(box(4.6, 3.1, 0.2, k % 2 ? dark : blue, -34 + k * 6.2, 1.55, 0.05)); beside(-2, 15, g, 76); // well before the hairpin, whose far side comes back past the end of the straight
    const p = P[4], t = T[4], a = group(box(0.5, 7.4, 0.5, dark, 0, 3.7, -6.4), box(0.5, 7.4, 0.5, dark, 0, 3.7, 6.4), box(0.7, 1.7, 13.4, red, 0, 6.8, 0));
    const name = canvasTexture(1024, 128, (c, w, h) => { c.fillStyle = '#c8141b'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'italic 900 116px "Sofia Sans Extra Condensed", "Arial Narrow", sans-serif'; c.fillText('PARTH BOROLE', w / 2, h / 2 + 6); });
    a.position.copy(p); a.rotation.y = Math.atan2(-t.z, t.x); bake(a); a.traverse(o => { if (o.isMesh) o.castShadow = true; }); scene.add(a);
    for (const k of [-1, 1]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(13, 1.62), mat({ map: name })); q.position.set(k * 0.37, 6.8, 0); q.rotation.y = k * Math.PI / 2; a.add(q); }
    // The start line, chequered.
    const c = new THREE.Mesh(new THREE.PlaneGeometry(1.2, ROAD * 2 - 0.7).rotateX(-Math.PI / 2), mat({ map: canvasTexture(32, 224, (x, w, h) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 28; j++) { x.fillStyle = (i + j) % 2 ? '#17181b' : '#eeeeea'; x.fillRect(i * 8, j * 8, 8, 8); } }) })); c.position.copy(P[0]); c.position.y += 0.015; c.rotation.y = Math.atan2(-T[0].z, T[0].x); c.receiveShadow = true; scene.add(c);
  }
  // Stands go on the outside of the bend, where there is room.
  for (const [k, by, len, rows] of [[0, 6, 40, 9], [1, 40, 40, 6], [2, 4, 34, 7], [4, 8, 44, 7], [6, -8, 34, 8]]) { const i = wrap(at(k) + by), side = bend[at(k)] > 0 ? -1 : 1; if (reach[side < 0 ? 0 : 1][i] >= 12) beside(i, side * 15.5, stand(len, rows), len); }
  // At the seven stops: a tyre wall on the outside of the bend, wire fencing above the barrier, and longer grass at the edge.
  {
    const v3 = V(0, 0, 0), tyres = [], blades = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = V(0, 1, 0), wire = tile(64, 64, c => { c.clearRect(0, 0, 64, 64); c.strokeStyle = 'rgba(190,198,206,.85)'; c.lineWidth = 2.4; c.beginPath(); for (const d of [-64, 0, 64]) { c.moveTo(d, 0); c.lineTo(d + 64, 64); c.moveTo(d + 64, 0); c.lineTo(d, 64); } c.stroke(); });
    const fence = mat({ map: wire, transparent: true, side: THREE.DoubleSide, depthWrite: false, metalness: 0.3, roughness: 0.6 }), posts = [];
    for (const stop of STOPS) for (const w of [-1, 1]) {
      const pos = [], uv = [], idx = [], q0 = reach[w < 0 ? 0 : 1]; let k = 0;
      for (let d = -26; d <= 30; d++) {
        const i = wrap(stop.i + d), p = P[i], s = S[i], open = q0[i] >= 12.5; if (d % 2 === 0 && open) posts.push(m.clone().makeTranslation(p.x + s.x * w * 13, p.y + 1.7, p.z + s.z * w * 13));
        for (const h of [0.95, 3.5]) { pos.push(p.x + s.x * w * 13, p.y + h, p.z + s.z * w * 13); uv.push(d * STEP / 0.32, h / 0.32); } if (d < 30 && open && q0[wrap(i + 1)] >= 12.5) idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); k += 2;
        if (open && d > -9 && d < 13 && bend[i] * -w > 0.1) { const n = wrap(i + 1), at = (j, o) => P[j].clone().addScaledVector(S[j], w * o), a = at(i, 12.15), b = at(n, 12.15), many = Math.max(1, Math.round(a.distanceTo(b) / 0.63)); for (let e = 0; e < many; e++) { const x = v3.lerpVectors(a, b, e / many); tyres.push(m.clone().makeTranslation(x.x, x.y - 0.03, x.z)); } }
        if (d > -7 && d < 8) for (let g = 0; g < (small ? 30 : 80); g++) { const u = rnd() ** 2, a = (curvy(i) ? 5.72 : 4.6) + u * 3.2, f = rnd(), n = wrap(i + 1); if (a > q0[i] || (bend[i] * -w > 0.05 && a < 12)) continue; const h = 0.55 + rnd() * 0.8, at = V(p.x + (P[n].x - p.x) * f + s.x * w * a, p.y - 0.045, p.z + (P[n].z - p.z) * f + s.z * w * a); if (nearest(at.x, at.z)[1] < (curvy(i) ? 5.65 : 4.55)) continue; blades.push(m.clone().compose(at, q.setFromAxisAngle(up, rnd() * 6.3), V(1, h, 1))); }
      }
      if (idx.length) { const g = put(geometry(pos, idx, uv), fence, { receive: false }); g.renderOrder = 5; }
    }
    const many = (geo, material, list, cast) => { // grouped by stop, so only the near ones are drawn
      for (const stop of STOPS) { const c0 = P[stop.i], mine = list.filter(x => { let best = null, bd = Infinity; for (const o of STOPS) { const d = (P[o.i].x - x.elements[12]) ** 2 + (P[o.i].z - x.elements[14]) ** 2; if (d < bd) { bd = d; best = o; } } return best === stop; }); if (!mine.length) continue; const g = new THREE.InstancedMesh(geo, material, mine.length); mine.forEach((x, i) => g.setMatrixAt(i, x)); g.computeBoundingSphere(); g.castShadow = cast; g.receiveShadow = true; g.userData.spot = c0; scene.add(g); extras.push(g); }
    };
    const ring = []; for (let k = 0; k < 4; k++) for (const [r, y] of [[0.2, 0.0], [0.3, 0.04], [0.3, 0.19], [0.2, 0.23]]) ring.push(new THREE.Vector2(r, k * 0.235 + y));
    many(new THREE.LatheGeometry(ring, 9), mat({ color: 0x17181a, roughness: 0.85, side: THREE.DoubleSide }), tyres, false);
    many(new THREE.CylinderGeometry(0.035, 0.035, 3.7, 6), mat({ color: 0x7d848c, metalness: 0.5, roughness: 0.5 }), posts, true);
    const tuft = [], tone = []; for (let k = 0; k < 6; k++) { const a = k * 1.05, x = Math.cos(a) * 0.05, z = Math.sin(a) * 0.05, l = 0.1 + (k % 3) * 0.035; tuft.push(x - z * 0.16, 0, z + x * 0.16, x + z * 0.16, 0, z - x * 0.16, x * 2.1, l, z * 2.1); tone.push(0.085, 0.13, 0.03, 0.085, 0.13, 0.03, 0.21, 0.26, 0.09); }
    const blade = new THREE.BufferGeometry(); blade.setAttribute('position', new THREE.Float32BufferAttribute(tuft, 3)); blade.setAttribute('color', new THREE.Float32BufferAttribute(tone, 3)); blade.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: 54 }, (_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    many(blade, grassMat(), blades, false);
  }
  // Braking boards before each stop.
  { const face = n => mat({ map: canvasTexture(64, 64, (c) => { c.fillStyle = '#f2f2ee'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#15181d'; c.font = '900 44px "Sofia Sans Extra Condensed", "Arial Narrow", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(n, 32, 35); }) });
    for (const [n, d] of [['150', 52], ['100', 36], ['50', 20]]) { const m = face(n); for (const s of STOPS) { const i = wrap(s.i - d), w = 8.2; if (reach[1][i] < 10) continue; const g = group(box(0.12, 1.5, 0.12, dark, 0, 0.75, 0)), q = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3), m); q.position.set(-0.08, 1.7, 0); q.rotation.y = -Math.PI / 2; g.add(q); g.position.set(P[i].x + S[i].x * w, P[i].y - 0.06, P[i].z + S[i].z * w); g.rotation.y = Math.atan2(-T[i].z, T[i].x); g.traverse(o => { o.castShadow = true; }); scene.add(g); } } }

  // Forest: single trees where the camera goes, and painted forest on the slopes behind them.
  const leaf = tris => { const g = new THREE.BufferGeometry(), pos = [], col = [], tip = [], nor = []; for (const [p, c, e, n] of tris) { pos.push(...p); col.push(c, c, c); tip.push(e); nor.push(...n); } for (const [k, v, n] of [['position', pos, 3], ['color', col, 3], ['tip', tip, 1], ['normal', nor, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, n)); return g; };
  const out = (p, up) => { const n = V(p[0], up, p[2]).normalize(); return [n.x, n.y, n.z]; }, trunk = (r, h) => Array.from({ length: 5 }, (_, j) => { const e = (q, y, k = 1) => { const a = q / 5 * Math.PI * 2; return [Math.cos(a) * r * k, y, Math.sin(a) * r * k]; }; return [e(j, 0), e(j, h, 0.6), e(j + 1, 0), e(j + 1, 0), e(j, h, 0.6), e(j + 1, h, 0.6)]; }).flat().map(p => [p, 0.3, 0, out(p, 0.2)]);
  function fir(tiers, points, near) {
    const t = near ? trunk(0.22, 2.4) : [];
    for (let k = 0; k < tiers; k++) {
      const u = k / tiers, r = 2.5 * (1 - u) ** 0.8 + 0.2, y = 1.2 + u * 8.4, top = y + 8.6 / tiers + 0.9, n = Math.max(6, points - Math.floor(k * points / tiers / 2)), spin = k * 1.7;
      for (let j = 0; j < n; j++) { const e = q => { const a = spin + q / n * Math.PI * 2, w = r * (near ? 0.82 + 0.3 * Math.sin(q * 2.4 + k * 1.3) ** 2 : 1); return [Math.cos(a) * w, y - (near ? 0.3 * (w / r - 0.9) : 0), Math.sin(a) * w]; }, a = e(j === n - 1 ? 0 : j + 1), b = e(j); t.push([[0, top, 0], near ? 0.5 : 0.62, 0, out([a[0] + b[0], 0, a[2] + b[2]], 1.4)], [a, near ? 1.15 : 0.95, 1, out(a, 0.9)], [b, near ? 1.15 : 0.95, 1, out(b, 0.9)]); }
    }
    return leaf(t);
  }
  function broad(level, near) { // oak and beech: a few round clumps
    const t = near ? trunk(0.28, 3) : [];
    for (const [x, y, z, r] of near ? [[0, 5.6, 0, 2.5], [1.4, 4.4, 0.8, 1.9], [-1.3, 4.6, -1, 1.9]] : [[0, 5.2, 0, 2.9]]) { const g = new THREE.IcosahedronGeometry(1, level), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = [p.getX(i), p.getY(i), p.getZ(i)], k = r * (0.86 + 0.22 * Math.sin(a[0] * 5 + x) * Math.sin(a[1] * 6 + z) * Math.sin(a[2] * 5 + 1)); t.push([[x + a[0] * k, y + a[1] * k * 0.9, z + a[2] * k], 0.62 + 0.42 * (a[1] * 0.5 + 0.5), near ? 0.42 : 0, a]); } }
    return leaf(t);
  }
  const kinds = [{ near: fir(7, 11, true), far: fir(3, 6, false) }, { near: broad(1, true), far: broad(0, false) }], cells = new Map(), closest = (x, z) => Math.min(...STOPS.map(q => Math.hypot(P[q.i].x - x, P[q.i].z - z)));
  for (let tries = 0, made = 0, want = small ? 4000 : 6000; made < want && tries < 160000; tries++) {
    const x = area.min.x + rnd() * (area.max.x - area.min.x), z = area.min.z + rnd() * (area.max.z - area.min.z), d = sample(dist, x, z); if (d < 17.5 || d > 78) continue;
    const near = closest(x, z), like = (d < 34 ? 0.62 : d < 58 ? 0.34 : 0.12) * (near < 90 ? 1.6 : 0.75), clump = hum(x * 1.7 + 40, z * 1.7); if (rnd() > like * (clump < -0.2 ? 0.12 : 1) || cleared.some(([a, b, r]) => (a - x) ** 2 + (b - z) ** 2 < r * r)) continue;
    const kind = rnd() < (hum(x * 2.3, z * 2.3 + 9) > 0.35 ? 0.55 : 0.12) ? 1 : 0, key = `${Math.floor(x / CELL)},${Math.floor(z / CELL)},${kind}`; if (!cells.has(key)) cells.set(key, { kind, list: [] }); cells.get(key).list.push([x, ground(x, z) - 0.25, z]); made++;
    const a = Math.round((x - area.min.x) / dx), b = Math.round((z - area.min.z) / dz); shadeOf[clamp(b, 0, GZ) * (GX + 1) + clamp(a, 0, GX)] = 1;
  }
  const eye = { value: V(0, 1e5, 0) }, rough = [foliage(S1.noise, eye, true), foliage(S1.noise, eye, true, true)], plain = foliage(S1.noise, eye, false);
  // Close trees throw the shadow of their simple version, which costs far less.
  const unseen = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), forest = [], m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), up = V(0, 1, 0), tint = new THREE.Color();
  for (const { kind, list } of cells.values()) {
    const far = new THREE.InstancedMesh(kinds[kind].far, kind ? rough[1] : plain, list.length);
    list.forEach(([x, y, z], i) => { const s = 0.55 + rnd() ** 1.4 * 1.05; far.setMatrixAt(i, m4.compose(V(x, y, z), q4.setFromAxisAngle(up, rnd() * 6.3), V(s, s * (0.9 + rnd() * 0.45), s))); far.setColorAt(i, kind ? tint.setHSL(0.215 + rnd() * 0.08, 0.42 + rnd() * 0.12, 0.13 + rnd() * 0.06) : tint.setHSL(0.27 + rnd() * 0.12, 0.34 + rnd() * 0.12, 0.085 + rnd() * 0.055)); });
    const near = new THREE.InstancedMesh(kinds[kind].near, rough[kind], list.length); near.instanceMatrix = far.instanceMatrix; near.instanceColor = far.instanceColor;
    far.computeBoundingSphere(); near.boundingSphere = far.boundingSphere; const cast = new THREE.InstancedMesh(kinds[kind].far, unseen, list.length); cast.instanceMatrix = far.instanceMatrix; cast.boundingSphere = far.boundingSphere; cast.castShadow = true; far.receiveShadow = near.receiveShadow = far.castShadow = true; near.visible = cast.visible = false; scene.add(far, near, cast); forest.push({ far, near, cast, c: far.boundingSphere.center, r: far.boundingSphere.radius });
  }

  // The land goes in last: darker under trees, rising into painted treetops, and cut into tiles so hidden ones are skipped.
  const c = new THREE.Color(), BIT = 35, woods = new Float32Array(tall.length);
  for (let k = 0; k < tall.length; k++) { const x = area.min.x + (k % (GX + 1)) * dx, z = area.min.z + Math.floor(k / (GX + 1)) * dz, w = smooth(clamp((dist[k] - 52 - 14 * hum(x * 1.3, z * 1.3)) / 30, 0, 1)); woods[k] = w; tall[k] += w * (6.5 + 1.6 * Math.sin(x * 0.31 + z * 0.17) * Math.sin(z * 0.27 - x * 0.11)); }
  const tone = (x, z, dim) => { const n = 0.5 + 0.25 * hum(x * 3, z * 3); return c.setHSL(0.215 + 0.04 * n, 0.45, 0.14 + 0.045 * n).multiplyScalar(1 - 0.45 * dim); };
  for (let zz = 0; zz < GZ; zz += BIT) for (let xx = 0; xx < GX; xx += BIT) {
    const pos = [], col = [], nor = [], idx = [], spot = [], w = Math.min(BIT, GX - xx) + 1, h = Math.min(BIT, GZ - zz) + 1, H = (a, b) => tall[clamp(b, 0, GZ) * (GX + 1) + clamp(a, 0, GX)];
    for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) { const i = xx + a, j = zz + b, x = area.min.x + i * dx, z = area.min.z + j * dz, n = V((H(i - 1, j) - H(i + 1, j)) / (2 * dx), 1, (H(i, j - 1) - H(i, j + 1)) / (2 * dz)).normalize(); pos.push(x, H(i, j), z); nor.push(n.x, n.y, n.z); tone(x, z, shadeOf[j * (GX + 1) + i]); col.push(c.r, c.g, c.b); spot.push(woods[j * (GX + 1) + i], shadeOf[j * (GX + 1) + i], 0); }
    // Far from the track the hills need fewer triangles.
    let far = true; for (let b = 0; b < h && far; b += 2) for (let a = 0; a < w; a += 2) if (dist[(zz + b) * (GX + 1) + xx + a] < 120) { far = false; break; }
    const hop = far && (w - 1) % 5 === 0 && (h - 1) % 5 === 0 ? 5 : 1; for (let b = 0; b < h - 1; b += hop) for (let a = 0; a < w - 1; a += hop) { const k = b * w + a; idx.push(k, k + w * hop, k + hop, k + hop, k + w * hop, k + w * hop + hop); }
    const g = geometry(pos, idx, null, col); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('spot', new THREE.Float32BufferAttribute(spot, 3)); g.setAttribute('track', new THREE.Float32BufferAttribute(new Float32Array(pos.length), 3)); put(g, S1.land);
  }
  { // Wooded hills out to the horizon.
    const pos = [], col = [], idx = [], n = 60, size = 4200, mid = area.getCenter(V(0, 0, 0));
    for (let b = 0; b <= n; b++) for (let a = 0; a <= n; a++) { const x = mid.x + (a / n - 0.5) * size, z = mid.z + (b / n - 0.5) * size, out = Math.max(area.min.x - x, x - area.max.x, area.min.z - z, z - area.max.z); pos.push(x, ground(x, z) + (out > 0 ? 7 + Math.min(1, out / 500) * (40 + 45 * hum(x * 0.22, z * 0.22)) : -14), z); tint.setHSL(0.3, 0.38, 0.06 + rnd() * 0.02); col.push(tint.r, tint.g, tint.b); if (a < n && b < n) { const k = b * (n + 1) + a; idx.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2); } }
    const g = geometry(pos, idx, null, col); g.setAttribute('spot', new THREE.Float32BufferAttribute(Array.from({ length: pos.length }, (_, i) => (i % 3 ? 0 : 1)), 3)); g.setAttribute('track', new THREE.Float32BufferAttribute(new Float32Array(pos.length), 3)); put(g, S1.land);
  }

  // Low evening sun, a sky to match, and light from that sky.
  const SUN = V(-0.6, 0.5, 0.5).normalize();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(2600, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false, uniforms: { sun: { value: SUN } },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 d; uniform vec3 sun;
      float r(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(r(i), r(i + vec2(1., 0.)), f.x), mix(r(i + vec2(0., 1.)), r(i + 1.), f.x), f.y); }
      void main(){ vec3 v = normalize(d); float h = clamp(v.y, 0., 1.), s = max(dot(v, sun), 0.);
        vec3 c = mix(vec3(.98, .66, .42), vec3(.10, .24, .58), pow(h, .45));
        vec2 q = v.xz / (v.y + .16) * 1.6; float w = n(q) * .55 + n(q * 2.3 + 4.) * .3 + n(q * 5.1) * .15;
        c = mix(c, vec3(1.05, .74, .58) + s * s * .3, smoothstep(.52, .8, w) * smoothstep(.02, .22, h) * .75);
        c += vec3(1., .62, .3) * (pow(s, 10.) * .5 + pow(s, 900.) * 9.); gl_FragColor = vec4(c, 1.); }` }));
  sky.frustumCulled = false; sky.renderOrder = -1;
  { const world = new THREE.Scene(), floor = new THREE.Mesh(new THREE.CircleGeometry(2400, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x2f3a22 })), pm = new THREE.PMREMGenerator(renderer); floor.position.y = -2; world.add(sky, floor);
    // Paint needs something to reflect: a dark line of trees round the horizon, and the road below.
    const line = [], idx = [], n = 160; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, h = 90 + 60 * Math.abs(Math.sin(i * 1.9) * Math.sin(i * 0.7)); line.push(Math.cos(a) * 700, -20, Math.sin(a) * 700, Math.cos(a) * 700, h, Math.sin(a) * 700); if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    const road = new THREE.Mesh(new THREE.CircleGeometry(260, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x3a3e45 })); road.position.y = -1.9;
    world.add(new THREE.Mesh(geometry(line, idx), new THREE.MeshBasicMaterial({ color: 0x0f1a10, side: THREE.DoubleSide })), road); scene.environment = pm.fromScene(world, 0, 0.1, 3000).texture; scene.environmentIntensity = 0.85; pm.dispose(); }
  // Drawn from the front backwards, so ground hidden under the road, the car or the trees is never worked out.
  [S1.kerb, S1.asphalt, S1.runoff, S1.gravel, S1.grass].forEach((m, k) => scene.children.forEach(o => { if (o.material === m) o.renderOrder = -5 + k * 0.1; }));
  scene.children.forEach(o => { if (o.material === S1.land) o.renderOrder = 3; }); sky.renderOrder = 4;
  scene.add(sky); scene.fog = new THREE.Fog(0xd9a27c, 200, 1500);
  const sun = new THREE.DirectionalLight(0xffdcb6, 4.3); sun.castShadow = true; sun.shadow.mapSize.setScalar(small ? 1024 : 2048); sun.shadow.bias = -0.00004; sun.shadow.normalBias = 0.05; Object.assign(sun.shadow.camera, { near: 50, far: 1600 }); scene.add(sun, sun.target);
  const X = V(0, 1, 0).cross(SUN).normalize(), Y = SUN.clone().cross(X);

  return { scene, ground, stops: STOPS, SUN,
    // Points the light, the detailed trees and the haze at what the camera sees. `size` is how far shadows reach;
    // `map` is the height of the overview, or 0 near the ground.
    // Draws one of everything once, so nothing has to be sent to the graphics card in the middle of the lap.
    warm(paint) {
      const all = forest.flatMap(f => [f.near, f.cast, f.far]), was = all.map(o => [o.count, o.visible]), shown = extras.map(g => g.visible), culled = [];
      scene.traverse(o => { if (o.frustumCulled) { culled.push(o); o.frustumCulled = false; } }); all.forEach(o => { o.count = Math.min(1, o.count); o.visible = true; }); extras.forEach(g => { g.visible = true; });
      paint(); culled.forEach(o => { o.frustumCulled = true; }); all.forEach((o, i) => { [o.count, o.visible] = was[i]; }); extras.forEach((g, i) => { g.visible = shown[i]; });
    },
    aim(camera, focus, size, map) {
      if (!map) size = 20 * 1.3 ** Math.ceil(Math.log(size / 20) / Math.log(1.3) - 1e-6); // sizes in fixed steps, or every shadow edge shimmers as the view widens
      eye.value.copy(map ? V(0, 1e5, 0) : camera.position); sky.position.copy(camera.position);
      // The shadow picture moves in whole pixels, so its edges do not crawl.
      const px = 2 * size / sun.shadow.mapSize.x, a = Math.round(focus.dot(X) / px) * px, b = Math.round(focus.dot(Y) / px) * px;
      sun.target.position.copy(X).multiplyScalar(a).addScaledVector(Y, b).addScaledVector(SUN, focus.dot(SUN)); sun.position.copy(sun.target.position).addScaledVector(SUN, 700);
      Object.assign(sun.shadow.camera, { left: -size, right: size, top: size, bottom: -size }); sun.shadow.camera.updateProjectionMatrix();
      scene.fog.near = map ? map * 1.02 : 160; scene.fog.far = map ? map * 2.4 : 1300;
      for (const f of forest) { const close = !map && f.c.distanceTo(camera.position) - f.r < (small ? 22 : 38); f.near.visible = f.cast.visible = close; f.far.visible = !close; }
      for (const g of extras) g.visible = !map && g.userData.spot.distanceTo(camera.position) < 150;
    } };
}
