// The wall screens that read the visitor: the camera is the car, and each part they open is a sector.
// Everything stays in this page; nothing is stored or sent.
import { canvasTexture } from './kit.js';

const FONT = '"Sofia Sans", system-ui, sans-serif', W = 1280, H = 720, RED = '#ff4a4f', BLUE = '#4b8dff', PALE = '#9fd0ff', WHITE = '#e6eaf2';
const N = 220, RATE = 1 / 30; // about seven seconds of movement across the screen
const LANES = [ // name, colour, top of the scale; steering runs both ways
  ['Speed', RED, 60], ['Throttle', BLUE, 1], ['Brake', PALE, 1], ['Steering', WHITE, 1]];
const log = LANES.map(() => new Float32Array(N));
const held = new Map(); // part name to seconds
let parts = [], running = null, since = 0, speed = 0, top = 0, last = null, spare = 0, moving = false, drawn = 0;

const screen = draw => {
  const t = canvasTexture(960, 540, c => { c.scale(0.75, 0.75); draw(c); });
  return { t, redraw() { draw(t.image.getContext('2d')); t.needsUpdate = true; } };
};
const text = (c, s, x, y, col = '#9aa8c4', px = 26, align = 'left') => { c.fillStyle = col; c.font = `600 ${px}px ${FONT}`; c.textAlign = align; c.textBaseline = 'alphabetic'; c.fillText(s, x, y); };
const clear = c => { c.fillStyle = '#060b1a'; c.fillRect(0, 0, W, H); };

const HEAD = '"Sofia Sans Extra Condensed", "Arial Narrow", sans-serif', TYRE = { S: '#ff4a4f', M: '#f2c21a', H: '#f4f3ee' };
let race = null; // what the screens show while a race is on

const trace = screen(c => {
  clear(c); if (race) return chart(c);
  LANES.forEach(([name, col, max], i) => {
    const x0 = 30, y0 = 54 + i * 172, w = W - 60, h = 122, both = i === 3;
    text(c, name, x0, y0 - 12);
    if (!i) text(c, `${Math.round(speed)} km/h    top ${Math.round(top)}`, W - 30, y0 - 12, WHITE, 26, 'right');
    c.strokeStyle = 'rgba(255,255,255,.09)'; c.lineWidth = 1; c.beginPath();
    for (let k = 0; k <= 4; k++) { c.moveTo(x0, y0 + k * h / 4); c.lineTo(x0 + w, y0 + k * h / 4); }
    for (let k = 0; k <= 12; k++) { c.moveTo(x0 + k * w / 12, y0); c.lineTo(x0 + k * w / 12, y0 + h); }
    c.stroke();
    c.strokeStyle = col; c.lineWidth = 4; c.lineJoin = 'round'; c.beginPath();
    log[i].forEach((v, k) => { const q = Math.max(both ? -1 : 0, Math.min(1, v / max)); c.lineTo(x0 + k * w / (N - 1), both ? y0 + h / 2 - q * h * 0.46 : y0 + h - 4 - q * (h - 10)); });
    c.stroke();
  });
});

const board = screen(c => {
  clear(c); if (race) return tyres(c); text(c, 'Sector times', 40, 62, WHITE, 38);
  const best = Math.max(...held.values(), 0), all = [...held.values()].reduce((a, b) => a + b, 0);
  parts.forEach((name, i) => {
    const y = 104 + i * 74, t = held.get(name), now = name === running;
    text(c, name, 40, y + 36, t || now ? WHITE : '#6f7d9c', 30);
    c.fillStyle = '#141f3f'; c.fillRect(340, y + 6, 700, 42);
    if (t) { c.fillStyle = t === best ? RED : BLUE; c.fillRect(340, y + 6, Math.max(6, 700 * t / best), 42); }
    text(c, now ? 'now' : t ? t.toFixed(1) : '-', W - 40, y + 38, t || now ? WHITE : '#6f7d9c', 34, 'right');
  });
  text(c, 'Lap', 40, 676, WHITE, 34); text(c, all ? all.toFixed(1) : '-', W - 40, 676, WHITE, 38, 'right');
});

const title = screen(c => {
  c.fillStyle = '#c8141b'; c.fillRect(0, 0, W, H); c.fillStyle = '#0c1a40'; c.fillRect(0, H - 90, W, 90);
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#ffffff';
  const big = (s, px, y) => { c.font = `900 ${px}px ${HEAD}`; c.fillText(s, W / 2, y, W - 90); }, low = s => { c.fillStyle = '#f1eee4'; c.font = `600 40px ${FONT}`; c.fillText(s, W / 2, H - 43); };
  if (!race) { big('Learn-bettR', 300, H / 2 - 30); low('Computer-science lessons and reviews'); return; }
  const up = race.start - race.pos;
  if (race.final) { big(`P${race.pos}`, 520, H / 2 - 30); low(up ? `${Math.abs(up)} place${Math.abs(up) === 1 ? '' : 's'} ${up > 0 ? 'gained' : 'lost'} from ${race.start}th` : `Finished where it started, ${race.start}th`); return; }
  big(race.lap ? `Lap ${race.lap}/${race.total}` : 'On the grid', 130, 100); big(`P${race.pos}`, 430, 380);
  low(race.early ? 'Safety car. Boxed early.' : race.sc ? 'Safety car' : `Started ${race.start}th`);
});

// Position by lap: the visitor in red, everyone else a thin grey line with no name.
function chart(c) {
  const { laps, lap, total, you, start } = race, n = laps[0].pos.length, x0 = 84, x1 = W - 40, y0 = 90, y1 = H - 70, X = l => x0 + (x1 - x0) * l / total, Y = p => y0 + (y1 - y0) * (p - 1) / (n - 1);
  text(c, 'Position by lap', 30, 52, WHITE, 34);
  c.strokeStyle = 'rgba(255,255,255,.1)'; c.lineWidth = 1.5; c.beginPath();
  for (const p of [1, 5, 10, 15, 20]) { c.moveTo(x0, Y(p)); c.lineTo(x1, Y(p)); } c.stroke();
  for (const p of [1, 5, 10, 15, 20]) text(c, `P${p}`, x0 - 16, Y(p) + 9, '#9aa8c4', 26, 'right');
  for (const l of [10, 20, 30, 40, 50]) text(c, l, X(l), H - 26, '#9aa8c4', 26, 'center');
  c.lineJoin = 'round';
  for (let i = 0; i < n; i++) {
    if (i === you) continue;
    c.strokeStyle = 'rgba(176,190,218,.55)'; c.lineWidth = 3; c.beginPath();
    for (let l = 1; l <= lap && laps[l - 1].pos[i]; l++) c.lineTo(X(l), Y(laps[l - 1].pos[i]));
    c.stroke();
  }
  c.strokeStyle = RED; c.lineWidth = 9; c.beginPath(); c.moveTo(X(0), Y(start));
  for (let l = 1; l <= lap; l++) c.lineTo(X(l), Y(laps[l - 1].pos[you]));
  c.stroke();
  c.fillStyle = '#fff'; c.beginPath(); c.arc(X(lap), Y(lap ? laps[lap - 1].pos[you] : start), 13, 0, 7); c.fill();
  const stop = laps.findIndex(l => l.pit) + 1;
  if (stop && stop <= lap) { c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 2; c.beginPath(); c.moveTo(X(stop), y0 - 10); c.lineTo(X(stop), y1); c.stroke(); text(c, 'Pit', X(stop), y0 - 18, WHITE, 26, 'center'); }
}
function tyres(c) {
  text(c, 'Tyres', 40, 62, WHITE, 38);
  c.strokeStyle = '#23262c'; c.lineWidth = 92; c.beginPath(); c.arc(260, 370, 170, 0, 7); c.stroke();
  c.strokeStyle = TYRE[race.tyre]; c.lineWidth = 20; for (const a of [-0.65, 2.49]) { c.beginPath(); c.arc(260, 370, 178, a, a + 1.9); c.stroke(); }
  const row = (k, v, y, px) => { text(c, k, 540, y, '#9aa8c4', 34); c.fillStyle = WHITE; c.font = `900 ${px}px ${HEAD}`; c.fillText(v, 540, y + px * 0.86); };
  row('Fitted', race.name, 150, 120); row('Age', `${race.age} lap${race.age === 1 ? '' : 's'}`, 335, 120);
  row(race.pos > 1 && race.lap ? 'Car ahead' : 'Gap', race.lap ? (race.pos > 1 ? `${race.gap.toFixed(1)} s` : 'Leading') : 'On the grid', 520, 120);
}

export const live = {
  trace: trace.t, board: board.t, title: title.t,
  // Hand the screens to a race, or back to the visitor (null).
  race(r) { if (!r && !race) return; race = r; for (const s of [trace, title, board]) s.redraw(); },
  start(names) { parts = names; board.redraw(); },
  // The visitor opened a part, or closed one (null).
  sector(name) {
    const t = performance.now();
    if (running) held.set(running, (t - since) / 1000);
    running = name; since = t; if (!race) board.redraw();
  },
  // One frame of movement. Returns true when the traces were redrawn.
  feed(pos, angle, dt) {
    if (!last) { last = { p: pos.clone(), a: angle }; return false; }
    if (dt <= 0) return false;
    let da = angle - last.a; if (Math.abs(da) > Math.PI) da -= Math.sign(da) * 2 * Math.PI;
    const v = Math.min(400, pos.distanceTo(last.p) / dt * 3.6), was = speed; // the camera's true speed in the garage
    last.p.copy(pos); last.a = angle;
    if (!moving && v < 0.6) return false;
    const stop = v < 0.15;
    moving = !stop; speed = stop ? 0 : speed + (v - speed) * Math.min(1, dt * 14); top = Math.max(top, speed);
    const gain = (speed - was) / dt / 130, now = [speed, Math.max(0, gain), Math.max(0, -gain), da / dt / 2.2];
    spare = Math.min(spare + dt, 0.4);
    let n = Math.floor(spare / RATE); spare -= n * RATE;
    if (stop) n = 10; // a short flat run, so the line visibly comes to rest
    if (n) log.forEach((l, i) => { l.copyWithin(0, n); const from = l[N - n - 1], to = stop ? 0 : now[i]; for (let k = 0; k < n; k++) l[N - n + k] = stop ? 0 : from + (to - from) * (0.45 + 0.55 * (k + 1) / n); });
    const t = performance.now();
    if (race || (!stop && t - drawn < 70)) return false;
    drawn = t; trace.redraw(); return true;
  },
};
