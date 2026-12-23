// Memory lane: the car laps Spa, a drone follows it, and at seven corners it stops beside a board.
// Every picture is worked out from three things: what is happening, which corner, and for how long.
// So however fast the visitor presses keys, there is always a next picture that makes sense.
import * as THREE from 'three';
import { buildSpa, along, roadside, SPEED, REACH, distance, placeAt, N, STOPS } from './spa.js';
import { LINE, CORNERS } from './spa-line.js';
import { MEMORIES, fill } from './memories.js';
import { trackCar } from './oncar.js';

const $ = s => document.querySelector(s), RAD = Math.PI / 180, GRIP = 0.362, LAST = STOPS.length - 1;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = u => { u = clamp(u); return u * u * u * (u * (u * 6 - 15) + 10); }, mix = (a, b, u) => a + (b - a) * u;
// A camera place, relative to the car. `az` is the angle round it (0 in front, 180 behind), `r` metres away, `h` metres up;
// `f`, `u`, `s` is the point it looks at (ahead, up, sideways); `calm` 1 follows the road's general direction, not each twitch.
const DRONE = { r: 30, az: 180, h: 19, f: 26, u: 0, s: 0, fov: 44, calm: 1, size: 95, x: 0, y: 0 };
const CHASE = { r: 9.5, az: 180, h: 2.7, f: 7, u: 0.9, s: 0, fov: 60, calm: 0, size: 45, x: 0, y: 0 };
const FRONT = { r: 7.1, az: -38, h: 1.5, f: 0, u: 0.7, s: 0, fov: 42, calm: 0, size: 26, x: 0, y: 0 };
// Each corner gets the angle that shows it best.
const ANGLES = [
  { az: -36, h: 1.9, r: 7.8 }, // La Source: back up the pit straight
  { az: 34, h: 3.3, r: 8.6, u: 0.4 }, // Raidillon: down into the dip it just climbed out of
  { az: -30, h: 1.2, r: 7.4 }, // Les Combes: the long straight behind
  { az: 48, h: 3.6, r: 8.8, u: 0.4 }, // Bruxelles: the hairpin falling away
  { az: -46, h: 2.6, r: 8 }, // Pouhon: the wide left-hander and its hill
  { az: 34, h: 1.5, r: 8.8 }, // Stavelot
  { az: -34, h: 2.2, r: 7.8 }, // Bus Stop
];
const DIVE = 1.25, SWING = 1.5, FLIGHT = 1.9, HOLD = 0.9, READY = 1.1; // seconds

// The car's place on the lap after `t` seconds: the speeds of a real lap, with a start and a stop where they are needed.
function pace(a, b, v0, v1, least = 0, most = Infinity) {
  const n = Math.round(b - a), v = Array.from({ length: n + 1 }, (_, i) => SPEED[(a + i) % N]), at = [0]; v[0] = v0; v[n] = v1;
  for (let i = 1; i <= n; i++) v[i] = Math.min(v[i], Math.sqrt(v[i - 1] ** 2 + 2 * REACH[(a + i - 1) % N] * Math.max(12, 95 - v[i - 1] * 0.7)));
  for (let i = n - 1; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * REACH[(a + i) % N] * 125));
  for (let i = 1; i <= n; i++) at.push(at[i - 1] + 2 * REACH[(a + i - 1) % N] / Math.max(1, v[i] + v[i - 1]));
  const full = at[n], time = clamp(full, least, most), scale = full / time; let k = 1;
  return { time, at(t) { t = clamp(t * scale, 0, full); if (at[k - 1] > t) k = 1; while (k < n && at[k] < t) k++; const d = at[k] - at[k - 1], u = (t - at[k - 1]) / d, p = v[k - 1], q = v[k]; const x = distance(a + k - 1), y = distance(a + k); return placeAt(x + (y - x) * (p + q < 0.1 ? u : (p * u + (q - p) * u * u / 2) / ((p + q) / 2))); } };
}

// The film of a whole lap: which camera covers which stretch. Bends get a camera of their own, and long straights get two.
const SHOTS = {
  sky: () => ({ ...DRONE, r: 27, h: 15 }),
  board: () => ({ r: 0.62, az: 180, h: 1.16, f: 16, u: 0.35, s: 0, fov: 68, calm: 0, size: 60, x: 0, y: 0, rush: 0.34 }), // above the driver's head
  chase: u => ({ ...CHASE, r: 7.6 - u * 1.2, h: 1.7, az: 180 + (u - 0.5) * 26, rush: 0.3 }),
  side: u => ({ ...FRONT, r: 6.2, az: 116 - u * 62, h: 0.95, fov: 46, size: 34, rush: 0.16 }),
  nose: u => ({ ...FRONT, r: 6.6 + u * 1.6, az: 16 - u * 34, h: 0.8 + u * 0.7, size: 40, rush: 0.18 }),
  orbit: u => ({ ...DRONE, r: 21, h: 11 - u * 3, az: 128 + u * 96, f: 6, size: 75, calm: 0.6 }),
};
const FILM = (() => {
  const bends = ['post', 'post', 'post', 'orbit', 'post', 'chase', 'post'], runs = ['board', 'side', 'chase', 'nose', 'board', 'sky', 'side', 'nose', 'chase', 'board'], list = [{ a: 0, b: 26, kind: 'sky' }]; let from = 26, r = 0;
  STOPS.forEach((s, i) => {
    const a = Math.max(from, s.i - 52), b = s.i + (i === 2 ? 17 : 34), n = a - from > 150 ? 2 : a - from > 30 ? 1 : 0; for (let q = 0; q < n; q++) list.push({ a: from + (a - from) * q / n, b: from + (a - from) * (q + 1) / n, kind: runs[r++ % runs.length] });
    list.push({ a: n ? a : from, b, kind: bends[i], bend: s.i }); from = b;
  });
  list.push({ a: from, b: N, kind: 'sky' }); return list;
})();

export function makeLap({ renderer, car, parts, hidden, calm, small, draw, size, cut, contact, onLeave }) {
  let motion = false; const quiet = () => calm.matches && !motion; // the visitor can switch the movement back on
  const wear = trackCar(car, parts, hidden), spa = buildSpa(renderer, small.matches), camera = new THREE.PerspectiveCamera(44, 1, 0.5, 5200), ui = $('#lap');
  let W = 1, H = 1, mode = '', k = -1, t = 0, from = null, start = 0, end = 0, done = false, sat = -1, rolled = 0, spot = 0, still = false, rush = 0, clock = 0, saved = null, went = 0, shaded = '', leg = null, lean = 0, shot = null, speed = 0; const legs = new Map(), film = pace(0, N, 4, SPEED[N - 1]);
  const now = { ...DRONE }, here = { pos: new THREE.Vector3() }, eye = new THREE.Vector3(), look = new THREE.Vector3(), v = new THREE.Vector3(), v2 = new THREE.Vector3();

  // The page parts: map labels, the big corner name, the board, the small map and the buttons.
  const xs = LINE.map(p => p[0]), ys = LINE.map(p => -p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), sc = 150 / (Math.max(...ys) - y0), dot = (x, y) => [(x - x0) * sc + 12, (-y - y0) * sc + 12].map(q => +q.toFixed(1));
  ui.innerHTML = `<div class="intro"><h1 tabindex="-1">Memory lane</h1><p></p><p class="ask" hidden>Your device asks for less motion, so the car jumps from corner to corner. <button class="move">Animate it</button></p></div><div class="marks">${STOPS.map((s, i) => `<button data-stop="${i}"><b>${i + 1}</b><span>${s.name}</span></button>`).join('')}</div>
    <p class="big" aria-hidden="true"></p><article aria-label="Memory"><header><span></span><span></span></header><div class="body"></div></article>
    <div class="mini"><svg viewBox="0 0 118 176" aria-hidden="true"><path d="M${LINE.map(p => dot(...p).join(' ')).join('L')}Z"/></svg>${CORNERS.map(([n, x, y], i) => `<button data-stop="${i}" aria-label="${n}, stop ${i + 1}" style="left:${dot(x, y)[0]}px;top:${dot(x, y)[1]}px"></button>`).join('')}<i></i></div>
    <button class="leave">Back to the garage</button><nav><button class="all">Whole map</button><button class="back">Back</button><button class="contact">Contact</button><button class="film">Watch the full lap</button><button class="next main"></button></nav>`;
  const board = ui.querySelector('article'), body = ui.querySelector('.body'), nextB = ui.querySelector('.next'), backB = ui.querySelector('.back'), marks = [...ui.querySelectorAll('.marks button')], dots = [...ui.querySelectorAll('.mini button')], blip = ui.querySelector('.mini i');
  const label = (b, key, text) => { const i = document.createElement('i'); i.textContent = key; i.setAttribute('aria-hidden', 'true'); b.replaceChildren(i, text); };
  function tell() {
    const drive = mode === 'drive', tour = mode === 'tour'; document.body.dataset.lap = mode; ui.classList.toggle('there', mode === 'stop'); ui.classList.toggle('done', done);
    ui.querySelector('.intro h1').textContent = done ? 'That’s the lap' : 'Memory lane'; ui.querySelector('.ask').hidden = !quiet(); ui.querySelector('.intro p').textContent = done ? 'Pick any corner to go back to it.' : 'One lap of Spa, seven stops.';
    label(nextB, '↑', mode === 'map' || mode === 'home' ? (done ? 'Drive it again' : 'Start the lap') : tour ? (k > LAST ? 'Skip to the finish' : `Stop at ${STOPS[k].name}`) : drive ? (k > LAST ? 'Skip to the finish' : `Skip to ${STOPS[k].name}`) : k === LAST ? 'Finish the lap' : 'Next corner');
    label(backB, '↓', k === 0 || tour ? 'Back to the map' : 'Back'); ui.querySelector('.all').hidden = k === 0 || tour;
    dots.forEach((b, i) => { b.classList.toggle('on', i === k && k <= LAST); b.classList.toggle('past', i < k); if (i === k) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
  }
  function write(i) {
    if (sat === i) return; sat = i; const [a, b] = board.querySelectorAll('header span'); a.textContent = STOPS[i].name; b.textContent = `${i + 1} of ${STOPS.length}`; fill(body, MEMORIES[i]); body.scrollTop = 0;
  }

  // Where the camera and car go.
  const wide = () => clamp(1.5 / camera.aspect, 1, 1.35);
  // At a stop the camera backs off, and the picture shifts, until the whole car fits in the space the board leaves free.
  const poses = new Map(), CORNER = [-2.6, 2.95].flatMap(x => [0, 1].flatMap(y => [-1.02, 1.02].map(z => [x, y, z])));
  function stopPose(i) {
    if (poses.has(i)) return { ...poses.get(i) };
    const p = { ...FRONT, ...ANGLES[i], x: 0, y: 0 }, tall = camera.aspect < 0.9, room = tall ? [14, 66, W - 14, H * 0.5 - 14] : [W * 0.06 + Math.min(W * 0.39, 560) + 26, 60, W - 22, H - 84], c = camera.clone(), keep = { ...here, pos: here.pos.clone() }, e = new THREE.Vector3(), l = new THREE.Vector3(), m = new THREE.Matrix4();
    along(STOPS[i].i, here); m.compose(here.pos, new THREE.Quaternion().setFromEuler(new THREE.Euler(0, here.yaw, here.slope, 'YZX')), v.set(1, 1, 1)); c.clearViewOffset(); c.fov = p.fov; c.updateProjectionMatrix();
    for (; p.r < 26; p.r *= 1.03) {
      solve(p, e, l); c.position.copy(e); c.lookAt(l); c.updateMatrixWorld(); let q = [9, 9, -9, -9];
      for (const o of CORNER) { v.set(...o).applyMatrix4(m).project(c); q = [Math.min(q[0], v.x), Math.min(q[1], -v.y), Math.max(q[2], v.x), Math.max(q[3], -v.y)]; }
      const [x0, y0, x1, y1] = q.map((n, k) => (n + 1) / 2 * (k % 2 ? H : W));
      if (x1 - x0 <= room[2] - room[0] && y1 - y0 <= room[3] - room[1]) { p.x = ((x0 + x1) - (room[0] + room[2])) / 2 / W; p.y = tall ? ((y0 + y1) - (room[1] + room[3])) / 2 / H : 0; break; }
    }
    Object.assign(here, keep); poses.set(i, p); return { ...p };
  }
  const drone = () => ({ ...DRONE, r: DRONE.r * wide(), h: DRONE.h * wide() });
  const chase = () => ({ ...CHASE, r: CHASE.r * clamp(1.2 / camera.aspect, 1, 1.5) });
  const blend = (a, b, u) => { for (const q in b) now[q] = mix(a[q], b[q], u); };
  const getLeg = () => { const key = `${start}-${end}`; if (!legs.has(key)) legs.set(key, pace(start, end, 0, k > LAST ? 60 : 0, k > LAST ? 3 : 4.6, 6.4)); return legs.get(key); };
  const length = () => leg.time + (k === 0 ? HOLD : 0);

  function setCar(i) {
    const before = spot; spot = i; along(i, here);
    const d = distance(i) - distance(before); went = Math.abs(d) < 40 ? d : 0; rolled += went;
    car.position.copy(here.pos); car.position.y += 0.012; car.rotation.set(0, here.yaw, here.slope, 'YZX');
    const st = clamp(here.steer, -0.4, 0.4); parts.steering.rotation.x = -st * 2.6;
    for (const q of ['fl', 'rl', 'fr', 'rr']) { const flip = q[1] === 'r'; parts[q].rotation.set(0, (flip ? Math.PI : 0) + (q[0] === 'f' ? st : 0), (flip ? 1 : -1) * rolled / GRIP); }
  }
  // Turns `now` into a real camera place.
  function solve(p, e, l) {
    const way = mix(here.yaw, here.calm, p.calm), a = way - p.az * RAD, fx = Math.cos(way), fz = -Math.sin(way), slope = Math.tan(here.slope) * (1 - p.calm);
    e.set(here.pos.x + Math.cos(a) * p.r, 0, here.pos.z - Math.sin(a) * p.r); e.y = here.pos.y + p.h + slope * Math.cos(p.az * RAD) * p.r;
    e.y = Math.max(e.y, spa.ground(e.x, e.z) + Math.min(1.2, p.h * 0.5));
    l.set(here.pos.x + fx * p.f - fz * p.s, here.pos.y + p.u + slope * p.f, here.pos.z + fz * p.f + fx * p.s);
  }
  // The map: far enough back that every corner and its label fits.
  const sky = { eye: new THREE.Vector3(), look: new THREE.Vector3(), fov: 40 };
  function frameMap() {
    const box = new THREE.Box3().setFromPoints(Array.from({ length: 70 }, (_, i) => along(i * 20).pos.clone())), mid = box.getCenter(new THREE.Vector3()), tallView = camera.aspect < 1, c = camera.clone(); c.clearViewOffset(); c.fov = sky.fov = tallView ? 58 : 40; c.updateProjectionMatrix();
    const pad = tallView ? { l: 0.84, r: 0.84, t: 0.66, b: 0.5 } : { l: 0.86, r: 0.8, t: 0.72, b: 0.72 };
    for (let d = 300; d < 2600; d += 20) {
      sky.eye.copy(mid).add(tallView ? v.set(0, 0.88, 0.48).multiplyScalar(d) : v.set(-0.55, 0.84, 0).multiplyScalar(d)); c.position.copy(sky.eye); c.lookAt(mid); c.updateMatrixWorld();
      let ok = true; for (let i = 0; i < N; i += 20) { v.copy(along(i).pos).project(c); if (v.x < -pad.l || v.x > pad.r || v.y < -pad.b || v.y > pad.t) { ok = false; break; } }
      if (ok) break;
    }
    sky.look.copy(mid); sky.far = sky.eye.distanceTo(mid);
  }
  function snap() { return { eye: camera.position.clone(), look: look.clone(), fov: camera.fov, x: now.x, y: now.y, size: now.size, rel: { ...now } }; }

  // What to do next.
  function go(m, i, { jump = false, quick = false } = {}) {
    const was = mode; shot = null; lean = 0; if (quick) speed = 0; from = was ? snap() : null; mode = m; k = i; t = 0; still = false;
    if (quiet() && (m === 'drive' || m === 'fly' || m === 'home')) { quick = true; mode = m === 'home' ? 'map' : m === 'drive' && i > LAST ? 'map' : 'stop'; if (m === 'drive' && i > LAST) done = true; }
    if (mode === 'map') k = -1;
    if (quick) { from = null; cut(); t = mode === 'stop' ? 99 : 0; }
    if (mode === 'drive') { start = i === 0 ? 0 : STOPS[i - 1].i; end = i > LAST ? N : STOPS[i].i; if (was !== 'stop' || spot % N !== start) spot = start; leg = getLeg(); from.far = was !== 'stop'; ui.querySelector('.big').textContent = i > LAST ? 'Finish' : STOPS[i].name; if (i <= LAST) write(i); }
    if (mode === 'tour') { spot = 0; from.far = true; }
    if (mode === 'fly' || mode === 'stop') write(k);
    if (mode === 'home') k = -1;
    tell(); step(0);
    if (mode === 'stop') arrive(); else if (mode === 'map') ui.querySelector('h1').focus({ preventScroll: true }); else if (document.activeElement === document.body || !document.activeElement?.offsetParent) nextB.focus({ preventScroll: true });
  }
  const arrive = () => body.querySelector('h2').focus({ preventScroll: true });
  const next = () => {
    if (mode === 'map' || mode === 'home') { done = false; go('drive', 0); }
    else if (mode === 'drive') { if (k > LAST) { done = true; go('map', -1, { quick: true }); } else go('stop', k, { quick: true }); }
    else if (mode === 'tour') { if (k > LAST) { done = true; go('map', -1, { quick: true }); } else go('stop', k, { quick: true }); }
    else if (mode === 'fly') go('stop', k, { quick: true });
    else go('drive', k + 1);
  };
  const back = () => { if (mode === 'map' || mode === 'home') return; if (mode === 'tour') { go('home', -1); return; } const i = mode === 'drive' && k > LAST ? LAST : k - 1; if (i < 0) go('home', -1); else go('fly', i); };
  const pick = i => { if (i === k && mode === 'stop') return; go('fly', i); };
  const all = () => { if (mode !== 'map' && mode !== 'home') go('home', -1); };
  const watch = () => { done = false; go('tour', 0); }; ui.querySelector('.film').onclick = watch; ui.querySelector('.move').onclick = () => { motion = true; tell(); nextB.focus({ preventScroll: true }); };
  nextB.onclick = next; backB.onclick = back; ui.querySelector('.all').onclick = all; ui.querySelector('.leave').onclick = () => leave(); ui.querySelector('.contact').onclick = () => { leave(false); contact(); };
  ui.addEventListener('click', e => { const b = e.target.closest('[data-stop]'); if (b) pick(+b.dataset.stop); });

  // Swipes. One that starts on a board with more to read scrolls the board instead.
  let touch = null;
  addEventListener('touchstart', e => { const on = body.contains(e.target) && body.scrollHeight > body.clientHeight + 2; touch = !saved || on || e.touches.length > 1 ? null : [e.touches[0].clientX, e.touches[0].clientY]; }, { passive: true });
  addEventListener('touchend', e => { if (!touch) return; const q = e.changedTouches[0], x = q.clientX - touch[0], y = q.clientY - touch[1]; touch = null; if (Math.abs(y) > 48 && Math.abs(y) > Math.abs(x) * 1.3) (y < 0 ? next : back)(); }, { passive: true });

  function step(dt) {
    t += dt; clock += dt; rush = 0; went = 0;
    if (mode === 'drive') {
      const len = length(), wait = k === 0 ? HOLD : 0, u = clamp((t - wait) / (len - wait));
      setCar(leg.at(t - wait));
      const far = drone(), arc = Math.sin(Math.PI * u) ** 2; far.az += (k % 2 ? -15 : 15) * arc; far.h -= 6 * arc; far.r -= 7 * arc; const w = k > LAST ? 0 : ease((t - (len - DIVE)) / (DIVE * 0.92)); blend(far, chase(), w);
      const climb = ease(t / (from.far ? FLIGHT : 1.7));
      if (!from.far) { const a = { ...from.rel }, b = { ...now }; a.az = b.az - (((b.az - a.az) % 360 + 540) % 360 - 180); blend(a, b, climb); }
      solve(now, eye, look); if (from.far) far2(climb);
      rush = k > LAST ? 0 : Math.sin(Math.PI * clamp((t - (len - DIVE)) / (DIVE + 0.25))) ** 2; now.fov += rush * 7;
      ui.classList.toggle('named', k <= LAST && t > len - DIVE);
      if (t >= len) { if (k > LAST) { done = true; go('home', -1); return; } const q = { ...now }; mode = 'stop'; t = 0; from = { rel: q }; tell(); }
    } else if (mode === 'tour') {
      setCar(film.at(t - READY)); if (t >= film.time + READY) { done = true; go('home', -1); return; }
      const s = FILM.find(q => spot < q.b) ?? FILM.at(-1), u = clamp((spot - s.a) / (s.b - s.a)); if (s !== shot) { shot = s; s.t = t; if (s.a) lean = 0; }
      const ahead = STOPS.findIndex(q => spot < q.i + 22); if ((ahead < 0 ? LAST + 1 : ahead) !== k) { k = ahead < 0 ? LAST + 1 : ahead; tell(); }
      const near = k <= LAST && spot > STOPS[k].i - 40; if (near) ui.querySelector('.big').textContent = STOPS[k].name; ui.classList.toggle('named', near);
      if (s.kind === 'post') post(s); else { const p = SHOTS[s.kind](u); if (camera.aspect < 1 && s.kind !== 'board') p.r *= s.kind === 'side' ? 2 : 1.35; blend(p, p, 1); solve(now, eye, look); rush = (p.rush ?? 0) * clamp(speed / 80); }
      if (!s.a) far2(ease(t / FLIGHT));
    } else if (mode === 'stop') {
      setCar(STOPS[k].i); const p = stopPose(k); if (!quiet()) { p.az += Math.sin(clock * 0.16) * 2.6; p.h += Math.sin(clock * 0.11) * 0.09; }
      const u = from?.rel ? ease(t / SWING) : 1;
      if (u < 1) { const a = { ...from.rel }; a.az = p.az - (((p.az - a.az) % 360 + 540) % 360 - 180); blend(a, p, u); } else blend(p, p, 1);
      solve(now, eye, look); const up = t > (from?.rel ? SWING * 0.72 : 0); if (up && !ui.classList.contains('up')) { ui.classList.add('up'); ui.classList.remove('named'); arrive(); }
    } else if (mode === 'fly') {
      // A quick hop to another corner. The car changes place while it is out of sight.
      const u = t / FLIGHT; if (u > 0.5 || !from) setCar(STOPS[k].i);
      const keep = { ...here, pos: here.pos.clone() }; along(STOPS[k].i, here); blend(stopPose(k), stopPose(k), 1); solve(now, eye, look); Object.assign(here, keep); far2(ease(u), 0.16);
      if (u >= 1) { mode = 'stop'; t = 99; from = null; tell(); }
    } else { // the map, or on the way up to it
      if (mode === 'map' || t > FLIGHT * 0.6) setCar(done ? N : 0);
      Object.assign(now, { fov: sky.fov, x: 0, y: 0, size: 640, calm: 1 }); eye.copy(sky.eye); look.copy(sky.look);
      if (mode === 'home') { far2(ease(t / FLIGHT)); if (t >= FLIGHT) { mode = 'map'; still = false; tell(); ui.querySelector('h1').focus({ preventScroll: true }); } }
    }
    if (mode !== 'stop') ui.classList.remove('up'); if (mode !== 'drive' && mode !== 'stop' && mode !== 'tour') ui.classList.remove('named');
    camera.position.copy(eye); camera.up.set(0, 1, 0); camera.lookAt(look); speed = dt ? Math.abs(went) / dt : speed;
    // The camera leans into bends, as a flying one would.
    lean += ((mode === 'drive' || mode === 'tour' && shot?.kind !== 'post' ? clamp((here.steer ?? 0) * speed / 55, -0.09, 0.09) : 0) - lean) * (1 - Math.exp(-dt * 3)); if (mode !== 'stop' || t < 3) camera.rotateZ(lean);
    camera.fov = now.fov; camera.near = mode === 'map' ? 60 : 0.5;
    if (now.x || now.y) camera.setViewOffset(W, H, now.x * W, now.y * H, W, H); else camera.clearViewOffset();
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    car.updateMatrixWorld(); wear.move(dt, clock, dt ? speed : 0, here.steer ?? 0, camera.position.distanceTo(car.position), H);
    const [mx, my] = dot(...((q) => [q.x / 0.4, -q.z / 0.4])(car.position)); blip.style.transform = `translate(${mx}px,${my}px)`;
    if (mode === 'map') marks.forEach((b, i) => { v.copy(along(STOPS[i].i).pos).project(camera); b.classList.toggle('flip', (v.x + 1) / 2 * W > W - (camera.aspect < 1 ? 110 : 170) || i === (camera.aspect < 1 ? LAST : LAST - 1)); b.style.transform = `translate(${((v.x + 1) / 2 * W).toFixed(1)}px,${((1 - v.y) / 2 * H).toFixed(1)}px)`; });
  }
  // A camera on a post outside the bend: it stands still, turns with the car, and zooms.
  function post(s) {
    if (!s.eye) { const q = { pos: new THREE.Vector3() }; along(s.bend, q); s.eye = roadside(s.bend, [-8.6, -8.6, -8.6, 0, 14, 0, -8.6][STOPS.findIndex(p => p.i === s.bend)]); s.eye.y = Math.max(q.pos.y, spa.ground(s.eye.x, s.eye.z)) + 2.1; }
    eye.copy(s.eye); look.set(here.pos.x, here.pos.y + 0.5, here.pos.z); const d = eye.distanceTo(look); Object.assign(now, { fov: clamp(2 * Math.atan(4.6 / d) / RAD * clamp(1.4 / camera.aspect, 1, 1.8), 9, 58), x: 0, y: 0, size: clamp(d * 0.8, 26, 90), calm: 0 });
  }
  // Blends from where the camera was in the world, rising on the way if asked.
  function far2(u, lift = 0) {
    if (!from) return; const d = from.eye.distanceTo(eye); eye.lerpVectors(from.eye, v2.copy(eye), u); look.lerpVectors(from.look, v2.copy(look), u); if (lift) { const up = Math.sin(Math.PI * u) * Math.min(160, d * lift + 25); eye.y += up; }
    eye.y = Math.max(eye.y, spa.ground(eye.x, eye.z) + mix(1, 16, Math.sin(Math.PI * u))); for (const q of ['fov', 'x', 'y', 'size']) now[q] = mix(from[q], now[q], u);
  }
  function paint() {
    const map = mode === 'map' || mode === 'home' && t > FLIGHT * 0.55 || !!from?.far && (mode === 'drive' || mode === 'tour') && k === 0 && t < FLIGHT * 0.45;
    if (mode === 'map') { if (still) return false; still = true; }
    spa.aim(camera, mode === 'map' ? sky.look : v.copy(car.position).lerp(look, 0.35), Math.max(20, now.size), map && sky.far);
    // Parked, nothing that throws a shadow moves, so the last shadows still stand.
    const same = mode === 'stop' && t > SWING ? `${k},${W},${H}` : ''; renderer.shadowMap.needsUpdate = !same || same !== shaded; shaded = same; draw(spa.scene, camera, rush); return true;
  }

  function fit() { ({ w: W, h: H } = size()); camera.aspect = W / H; camera.updateProjectionMatrix(); poses.clear(); frameMap(); still = false; if (mode) step(0); }
  const track = [car, ...Object.values(parts)];
  async function enter() {
    saved = { parent: car.parent, list: track.map(o => [o, o.position.clone(), o.quaternion.clone(), o.rotation.order, o.scale.clone(), o.visible]) };
    parts.steering.scale.setScalar(1); hidden.forEach(o => { o.visible = false; });
    shaded = ''; spa.scene.add(car, wear.dust); wear.on(); rolled = 0; done = false; sat = -1; mode = ''; from = null; fit(); spa.aim(camera, sky.look, 640, sky.far);
    await renderer.compileAsync(spa.scene, camera).catch(() => {}); if (!saved) return;
    along(0, here); setCar(0); solve(now, eye, look); camera.position.copy(eye); camera.lookAt(look); camera.updateMatrixWorld(); renderer.shadowMap.needsUpdate = true; spa.aim(camera, car.position, 60); spa.warm(() => draw(spa.scene, camera, 0)); go('map', -1);
  }
  function leave(tellPage = true) {
    if (!saved) return; mode = ''; from = null; wear.off(); saved.parent.add(car);
    for (const [o, p, q, order, s, vis] of saved.list) { o.rotation.order = order; o.position.copy(p); o.quaternion.copy(q); o.scale.copy(s); o.visible = vis; }
    saved = null; ui.className = ''; delete document.body.dataset.lap; onLeave(tellPage);
  }
  const KEYS = { ArrowUp: next, ArrowRight: next, ArrowDown: back, ArrowLeft: back };
  return {
    get on() { return !!saved; }, get mode() { return mode; }, get stop() { return k; }, get time() { return t; }, get spot() { return spot; }, get rush() { return rush; }, get speed() { return speed; }, get shot() { return shot; }, film, shots: FILM, watch, road: Array.from({ length: N }, (_, i) => roadside(i, 0)), spa, camera, here, angles: ANGLES, enter, leave, step, paint, fit, go, next, back,
    redraw() { still = false; },
    key(e) { if (e.key === 'Escape') { leave(); return; } if (!mode || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return; const f = KEYS[e.key] ?? (e.key >= '1' && e.key <= String(STOPS.length) ? () => pick(+e.key - 1) : null); if (f) { e.preventDefault(); f(); } },
  };
}
