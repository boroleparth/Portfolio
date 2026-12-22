// "Send it out": pick tyres and a pit lap, and f1sim runs the race while the wall screens show it.
import './engine.js';
import { model, options, LAPS, START, YOU } from './model.js';
import { averages } from './odds.js';
import { live } from './live.js';
import { makeDrive, LENGTH, GRIP, ease, easeIn, easeOut } from './drive.js';

const $ = s => document.querySelector(s);
const TYRES = { S: ['Soft', 'Fastest, wears out quickest.'], M: ['Medium', 'In between.'], H: ['Hard', 'Slowest, lasts longest.'] };
const VIEW = {
  rack: [[-1.5, 1.5, -0.75], [-2.75, 0.95, -3.35]], launch: [[5.1, 1.5, 3.25], [0.6, 0.6, -0.3]],
  wall: [[-0.55, 2.02, 0.05], [-4, 1.88, 0]], pit: [[0.7, 1.7, 2.1], [5.5, 0.55, -0.15]], end: [[5.9, 2.35, 3.5], [-0.6, 0.9, -0.1]],
};
const LAP_TIME = 18 / LAPS, places = n => `${n} place${n === 1 ? '' : 's'}`;
const nth = n => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;

// One race, lap by lap. Position is the rank by race time, which is how f1sim itself decides the result.
function runRace(plan) {
  const n = model.drivers.length, laps = [];
  const out = globalThis.F1Sim.simulate(model, 'race', { ...options(plan), sims: 1, seed: Math.floor(Math.random() * 2 ** 32), onLap({ lap, t, comps, stint, age, isPit, sc }) {
    const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => t[a] - t[b]), pos = new Array(n).fill(0);
    order.forEach((i, p) => { if (isFinite(t[i])) pos[i] = p + 1; });
    const p = pos[YOU];
    laps.push({ lap, pos, tyre: 'SMH'[comps[YOU][stint[YOU]]], age: age[YOU], pit: !!isPit[YOU], sc, gap: p > 1 ? t[YOU] - t[order[p - 2]] : 0 });
  } });
  return { laps, finish: out.rows[YOU].exp_pos };
}

// Averages in a background worker, or in small slices on the page when workers are blocked.
let worker;
function findAverages(a, b, lap, wanted) {
  worker?.terminate(); // an abandoned race must not slow the next one down
  return new Promise(done => {
    let begun = false;
    const here = () => { if (begun) return; begun = true; worker?.terminate(); const run = averages(a, b, lap); const go = () => { if (!wanted()) return; const t = performance.now(); let r; do r = run.next(); while (!r.done && performance.now() - t < 6); if (r.done) done(r.value); else setTimeout(go, 12); }; go(); };
    try { worker = new Worker(new URL('./odds.js', import.meta.url), { type: 'module' }); worker.onmessage = e => { worker.terminate(); done(e.data); }; worker.onerror = here; worker.postMessage([a, b, lap]); } catch { here(); }
  });
}

export function verdict(finish, lap, avg) {
  const [best, top] = Object.entries(avg).map(([l, v]) => [+l, v]).sort((p, q) => p[1] - q[1])[0], mine = avg[lap], lost = mine - top;
  if (lost < 1) return finish >= mine + 3 ? `The plan was right, the race wasn’t. It averages P${Math.round(mine)}.` : `Good call: lap ${lap} is about as good as it gets on these tyres.`;
  return `${finish <= START ? 'You got away with it. ' : ''}On average, stopping around lap ${best} finishes ${places(Math.round(lost))} higher.`;
}

export function makeRace({ THREE, car, parts, shade, rack, tyreMaps, mats, fly, jump, seat, calm, setDim, wake }) {
  const drive = makeDrive({ car, parts, shade }), CORNERS = ['fl', 'fr', 'rl', 'rr'];
  const home = Object.fromEntries(CORNERS.map(k => [k, parts[k].position.clone()]));
  // A second set of wheels, only seen during a stop: the set coming off.
  const old = Object.fromEntries(CORNERS.map(k => [k, parts[k].clone()]));
  for (const g of Object.values(old)) { g.visible = false; g.traverse(o => { if (o.isMesh) o.material = o.material.clone?.() && Object.assign(o.material.clone(), { onBeforeCompile: o.material.onBeforeCompile, customProgramCacheKey: o.material.customProgramCacheKey }); }); car.add(g); }
  const sidewalls = set => CORNERS.flatMap(k => { const l = []; set[k].traverse(o => { if (o.isMesh && Object.values(tyreMaps).includes(o.material.map)) l.push(o.material); }); return l; });
  const bands = sidewalls(parts), oldBands = sidewalls(old);
  const paint = (list, tyre) => list.forEach(m => { m.map = tyreMaps[tyre]; });
  // Axle stands hold the car while its wheels are off.
  const stand = new THREE.Group();
  for (const x of [-1.05, 1.0]) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.16, 0.07, 20), new THREE.MeshStandardMaterial({ color: 0xc8141b, roughness: 0.5 })); s.position.set(x, 0.035, 0); s.castShadow = true; stand.add(s); }
  stand.visible = false; car.parent.add(stand);
  const lamp = mats.find(q => q[1]?.r > 0.9 && q[1].g < 0.1 && q[2] > 1), lampOn = lamp?.[2];

  // Dust and wear. `dirt` runs from 0 (clean) to 1.
  const dust = new THREE.Color(0x6f675c), clean = [...new Set(mats.map(q => q[0]))].filter(m => m.isMeshStandardMaterial).map(m => ({ m, c: m.color.clone(), r: m.roughness, coat: m.clearcoat, tyre: CORNERS.some(k => { let hit = false; parts[k].traverse(o => { if (o.material === m) hit = true; }); return hit; }) }));
  function dirt(a, only) { for (const q of clean) { if (only && !q.tyre) continue; q.m.color.copy(q.c).lerp(dust, a * (q.tyre ? 0.3 : 0.1)); q.m.roughness = Math.min(1, q.r + a * 0.22); if (q.coat) q.m.clearcoat = q.coat * (1 - a * 0.55); } }

  let phase = '', t = 0, first = 'M', second = 'H', pit = 25, race = null, avg = null, shownLap = -1, view = null, flags = {}, run = 0, paths = {}, inCar = false;
  const panel = $('#race'), bar = $('#run'), look = name => { view = VIEW[name]; fly(...view); }, tell = () => seat.hold('sign', `${first} to ${second}`, `Pit on lap ${pit}`);
  const once = (k, at, f) => { if (t >= at && !flags[k]) { flags[k] = true; f(); } };
  const span = (a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
  const enter = p => { phase = p; t = 0; flags = {}; document.body.dataset.race = p; };

  // The panel.
  const pick = (name, label) => `<fieldset><legend>${label}</legend><div class="sets">${Object.entries(TYRES).map(([k, [n]]) => `<label class="set ${k}"><input type="radio" name="${name}" value="${k}"><i></i>${n}</label>`).join('')}</div><p class="say"></p></fieldset>`;
  panel.innerHTML = `<div class="choose"><h1 tabindex="-1">Go racing</h1><p>${LAPS} laps, starting ${nth(START)}. Pick two sets of tyres and when to change them.</p>${pick('first', 'Start on')}${pick('second', 'Finish on')}
    <label class="lap" for="pitlap">Pit on lap <output></output></label><input id="pitlap" type="range" min="5" max="48" value="25"><button class="main send">Send it</button><button class="leave">Back to the garage</button></div>
    <div class="done"><p class="up"></p><h1 tabindex="-1"></h1><p class="why" aria-live="polite"></p><button class="main again">Race again</button><button class="how">This ran on f1sim. See how it works</button><button class="leave">Back to the garage</button></div>`;
  const sync = () => {
    if (first === second) second = Object.keys(TYRES).find(k => k !== first);
    for (const [name, v] of [['first', first], ['second', second]]) panel.querySelectorAll(`[name=${name}]`).forEach(r => { r.checked = r.value === v; r.disabled = name === 'second' && r.value === first; if (r.checked) r.closest('fieldset').querySelector('.say').textContent = TYRES[v][1]; });
    panel.querySelector('output').textContent = pit; $('#pitlap').value = pit; $('#pitlap').setAttribute('aria-valuetext', `Lap ${pit} of ${LAPS}`);
    rack.pull(phase === 'choose' ? first : null, phase === 'choose' ? second : null); if (inCar) tell(); wake();
  };
  panel.addEventListener('input', e => { const { name, value, id } = e.target; if (name === 'first') { if (value === second) second = first; first = value; } else if (name === 'second') second = value; else if (id === 'pitlap') pit = +value; sync(); });
  panel.querySelector('.send').onclick = send; panel.querySelector('.again').onclick = choose;
  panel.querySelectorAll('.leave').forEach(b => { b.onclick = () => leave(); });
  panel.querySelector('.how').onclick = () => { leave(false); document.querySelector('#list [data-i="0"]').click(); };
  bar.querySelector('.skip').onclick = result; bar.querySelector('.leave').onclick = () => leave();

  function wheelsHome() { for (const k of CORNERS) { parts[k].position.copy(home[k]); parts[k].visible = true; old[k].visible = false; old[k].position.copy(home[k]); } stand.visible = false; }
  function tidy() { wheelsHome(); drive.home(); setDim(1); if (lamp) lamp[2] = lampOn; }
  function choose() {
    run++; tidy(); dirt(0); paint(bands, 'S'); live.race(null); race = avg = null; inCar = seat.on; if (inCar) seat.name(-1); enter('choose'); rack.hide(null); sync(); if (!inCar) look('rack');
    panel.scrollTop = 0; panel.querySelector('.choose h1').focus({ preventScroll: true });
  }
  function send() {
    const mine = ++run; race = runRace(`${first}-${second}@${pit}`); avg = null; shownLap = -1;
    findAverages(first, second, pit, () => mine === run).then(a => { if (mine === run) { avg = a; if (phase === 'result') say(); } });
    rack.pull(null, null);
    if (calm.matches) return result();
    show(0); enter('launch'); if (!inCar) look('launch'); rack.hide(first); paint(bands, first); paint(oldBands, 'S'); stand.visible = !inCar; seat.hold('drive', 'N', 0, 'Get ready');
    // Near wheels come off the rack, far wheels from the warmers across the garage.
    const x0 = rack.x(first), P = (...p) => new THREE.Vector3(...p);
    paths = Object.fromEntries(CORNERS.map(k => { const h = home[k], left = h.z > 0, out = h.z + Math.sign(h.z) * 0.55, a = left ? P(k[0] === 'f' ? 1.3 : 0.5, GRIP, 3.0) : P(x0 + (k[0] === 'f' ? 0.2 : -0.2), GRIP, -2.95);
      return [k, new THREE.CatmullRomCurve3([a, P(a.x + (h.x - a.x) * 0.15, GRIP, left ? 2.1 : -1.75), P(h.x - Math.sign(h.x - a.x) * 0.5, GRIP, out), P(h.x, GRIP, out)], false, 'centripetal')]; }));
    bar.querySelector('.skip').focus({ preventScroll: true });
  }
  // Which lap the screens and the phone strip show; 0 is the grid.
  function show(lap) {
    if (lap === shownLap) return; shownLap = lap;
    const l = lap ? race.laps[lap - 1] : { lap: 0, tyre: first, age: 0, gap: 0 }, pos = lap ? l.pos[YOU] : START;
    const early = lap && race.laps.some(q => q.pit && q.sc && q.lap < pit && lap >= q.lap && lap < q.lap + 4);
    live.race({ laps: race.laps, lap, total: LAPS, you: YOU, start: START, pos, tyre: l.tyre, name: TYRES[l.tyre][0], age: l.age, gap: l.gap, early, sc: !!l.sc, final: lap === LAPS });
    bar.querySelector('.now').textContent = `Lap ${lap}/${LAPS}   P${pos}   ${TYRES[l.tyre][0]}, ${l.age} lap${l.age === 1 ? '' : 's'} old${early ? '   Safety car. Boxed early.' : ''}`;
  }
  function result() {
    if (!race || phase === 'result') return;
    if (seat.on) { seat.drop(); jump(...VIEW.end); }
    show(LAPS); tidy(); rack.hide(null); paint(bands, race.laps[LAPS - 1].tyre); dirt(1); enter('result'); look('end');
    say(); panel.scrollTop = 0; panel.querySelector('.done h1').focus({ preventScroll: true });
  }
  function say() {
    const f = race.finish, d = START - f;
    panel.querySelector('.up').textContent = `Started ${nth(START)}, ${d ? `${places(Math.abs(d))} ${d > 0 ? 'gained' : 'lost'}` : 'finished in the same place'}`;
    panel.querySelector('.done h1').textContent = `P${f}`;
    panel.querySelector('.why').textContent = avg ? verdict(f, pit, avg) : 'Checking your plan against thousands of races…';
  }
  function leave(back = true) {
    if (!phase) return;
    run++; worker?.terminate(); tidy(); dirt(0); paint(bands, 'S'); rack.pull(null, null); rack.hide(null); live.race(null); race = null; phase = ''; view = null; delete document.body.dataset.race; wake();
    const sat = seat.on; if (sat) { seat.drop(); jump(); }
    if (back) { if (!sat) fly(); $('#dashes').focus({ preventScroll: true }); }
  }

  const spot = new THREE.Vector3(), tan = new THREE.Vector3();
  function step(dt) {
    if (!phase || phase === 'choose' && t > 2) return false;
    t += dt;
    if (phase === 'choose') { // the old wheels come off while the camera is on its way to the rack
      if (inCar) return false;
      const u = calm.matches ? 0 : ease(span(0.1, 0.8)); for (const k of CORNERS) { parts[k].position.copy(home[k]); parts[k].position.z += Math.sign(home[k].z) * u * 0.5; if (!calm.matches && t > 1) parts[k].visible = false; }
      if (!calm.matches && t > 1) stand.visible = true;
      return t < 1.4;
    }
    if (phase === 'launch') {
      CORNERS.forEach((k, i) => {
        const u = ease(span(0.35 + i * 0.13, 1.75 + i * 0.13)), g = parts[k], c = paths[k], len = c.getLength(), flip = k[1] === 'r', fit = easeOut(span(1.9 + i * 0.06, 2.25 + i * 0.06));
        if (t < 2.7) { g.visible = t > 0.3; c.getPointAt(u, spot); c.getTangentAt(u, tan); const yaw = u > 0.96 ? 0 : Math.atan2(-tan.z, tan.x) * (1 - easeIn(u)); g.position.copy(spot); if (u === 1) g.position.z += (home[k].z - spot.z) * fit; g.rotation.set(0, (flip ? Math.PI : 0) + yaw, (flip ? 1 : -1) * u * len / GRIP); }
      });
      if (inCar) for (const k of CORNERS) { // from the seat, the first set has to come off in plain sight
        const g = old[k], s = Math.sign(home[k].z), away = easeIn(span(0.2, 1)); g.visible = t < 1; g.position.copy(home[k]); g.position.z += s * ease(span(0, 0.35)) * 0.6; g.position.x -= away * 5; g.rotation.set(0, s > 0 ? 0 : Math.PI, s * away * 5 / GRIP);
      }
      once('climb', 1.75, () => seat.enter({ fast: true }));
      once('fit', 2.7, () => { wheelsHome(); drive.home(); });
      setDim(1 - 0.35 * ease(span(2.2, 2.9)));
      if (lamp) lamp[2] = t > 2.4 && Math.floor(t * 6) % 2 ? lampOn * 4 : 0.1;
      if (t > 3.1) { const u = span(3.1, 6.1); seat.lights(Math.floor(u * 33) % 12); seat.hold('drive', 1 + Math.min(2, Math.floor(u * 33 / 12)), Math.round(u * 16) * 5, 'Go'); drive.along(LENGTH * easeIn(u) * 0.6 + LENGTH * u * u * 0.4); }
      once('gone', 6.1, () => { drive.hide(); seat.drop(); view = VIEW.wall; jump(...view); });
      once('race', 6.7, () => enter('race'));
    } else if (phase === 'race') {
      const lap = Math.min(LAPS, Math.max(shownLap, Math.floor(t / LAP_TIME + (flags.base ?? 0)))), stop = race.laps.findIndex(l => l.pit) + 1;
      if (lap >= stop && !race.stopped) { show(stop); race.stopped = true; return enter('pit'), look('pit'), true; }
      show(lap);
      once('back', LAPS * LAP_TIME + 0.7 - (flags.base ?? 0) * LAP_TIME, () => { enter('return'); look('launch'); });
    } else if (phase === 'pit') {
      once('swap', 0, () => { setDim(0.9); paint(oldBands, first); paint(bands, second); dirt(0.8, true); CORNERS.forEach(k => { parts[k].visible = false; }); });
      drive.lane(t < 2.5 ? 11 * (1 - easeOut(span(0.2, 1.3))) : -11 * easeIn(span(2.6, 3.7)));
      const off = ease(span(1.35, 1.75)), away = easeIn(span(1.6, 2.4)), on = easeOut(span(1.8, 2.4));
      for (const k of CORNERS) {
        const s = Math.sign(home[k].z), a = old[k], b = parts[k];
        a.visible = t < 2.45; a.position.copy(home[k]); a.position.z += s * (off * 0.55); a.position.x -= away * 3.4; a.rotation.copy(b.rotation); a.rotation.z += (s > 0 ? 1 : -1) * away * 3.4 / GRIP;
        b.visible = t > 1.75; b.position.copy(home[k]); b.position.z += s * (1 - on) * 0.75;
      }
      if (lamp) lamp[2] = Math.floor(t * 6) % 2 ? lampOn * 4 : 0.1;
      once('gone', 3.7, () => { const n = shownLap; wheelsHome(); drive.hide(); setDim(0.65); look('wall'); enter('race'); flags.base = n; t = -0.7; });
    } else if (phase === 'return') {
      once('dirty', 0, () => { dirt(1); drive.from(LENGTH); });
      if (lamp) lamp[2] = lampOn;
      drive.along(LENGTH * (1 - easeOut(span(0.5, 3.1)))); setDim(0.65 + 0.35 * ease(span(1.6, 3)));
      if (t >= 3.3) result();
    } else return false;
    return true;
  }
  return { begin: choose, leave, step, get on() { return !!phase; }, get phase() { return phase; }, get view() { return view; }, get wide() { return phase === 'choose' || phase === 'result'; }, get data() { return race; }, send };
}
