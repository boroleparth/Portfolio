// The driver's seat: climbing in and out, looking around, and the buttons on the steering wheel.
import { dash, buttonAt, BUTTONS } from './car.js';

const EYE = [0.02, 0.805, 0]; // where the driver's head is
const ease = u => (u < 0.5 ? 4 * u ** 3 : 1 - (2 - 2 * u) ** 3 / 2), clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function makeSeat({ THREE, camera, canvas, car, parts, calm, box, sections, home, wake, press }) {
  const buttons = [...document.querySelectorAll('#seat button')], fov0 = camera.fov, up = new THREE.Vector3(0, 1, 0);
  let on = false, u = 0, way = 0, quick = 1, yaw = 0, pitch = 0, wantYaw = 0, wantPitch = 0, grab = null, sweep = 0, lit = -1, out = null, held = null, shown = '', touch = matchMedia('(hover:none)').matches;
  const from = { p: new THREE.Vector3(), q: new THREE.Quaternion() }, to = { p: new THREE.Vector3(), q: new THREE.Quaternion() }, top = new THREE.Vector3(), e = new THREE.Euler(0, 0, 0, 'YXZ'), m = new THREE.Matrix4(), v = new THREE.Vector3();

  // Narrow screens need a wider lens, or the steering wheel would not fit.
  const lens = () => { const a = box().w / box().h; return Math.max(60, 2 * Math.atan(Math.tan(0.53) / a) * 57.3); };
  const rest = () => (box().w < box().h ? 0.1 : -0.2); // tall screens look a little higher, which puts the wheel in the lower half
  const seated = () => { car.updateMatrixWorld(); to.p.set(...EYE).applyMatrix4(car.matrixWorld); e.set(pitch, car.rotation.y - Math.PI / 2 + yaw, 0); to.q.setFromEuler(e); };
  const zoom = f => { if (Math.abs(camera.fov - f) > 0.01) { camera.fov = f; camera.updateProjectionMatrix(); } };
  const say = (how, ...t) => { const k = how + t; if (k !== shown) { shown = k; dash[how](...t); wake(); } };
  const idle = () => (held ? say(...held) : say('drive', 'N', 0, touch ? 'Tap a lit button' : 'Point at a lit button'));

  function name(i) { // light a button and put its section on the screen
    if (i === lit) return; lit = i; dash.press(i); wake();
    if (i >= 0) say('sign', sections[i].title, sections[i].say, touch ? 'Tap again to open' : 'Press to open'); else idle();
    buttons.forEach((b, k) => b.classList.toggle('on', k === i));
  }
  function enter({ fast = false } = {}) {
    if (on && way > 0) return;
    if (!on) { from.p.copy(camera.position); from.q.copy(camera.quaternion); u = 0; }
    on = true; way = 1; out = null; quick = fast ? 1.15 : 1.5; yaw = wantYaw = 0; pitch = wantPitch = rest(); lit = -1; dash.press(-1); idle();
    document.body.dataset.seat = 'in'; if (calm.matches) u = 1; wake();
  }
  function leave(done) { // back up through the halo to the normal view
    if (!on) return;
    const [p, t] = home(); from.p.copy(p); m.lookAt(p, t, up); from.q.setFromRotationMatrix(m); way = -1; quick = 1.5; out = done; name(-1); document.body.dataset.seat = 'out'; if (calm.matches) u = 0; wake();
  }
  // Straight out, with no move: the race cuts to the wall screens.
  function drop() { if (!on) return; on = false; way = 0; u = 0; held = null; grab = null; camera.fov = fov0; camera.updateProjectionMatrix(); shown = ''; dash.drive('N', 0, 'Ready'); dash.press(-1); dash.lights(11); delete document.body.dataset.seat; wake(); }

  canvas.addEventListener('pointerdown', ev => { if (on) { grab = [ev.clientX, ev.clientY, wantYaw, wantPitch, ev.pointerId]; canvas.setPointerCapture?.(ev.pointerId); } });
  canvas.addEventListener('pointermove', ev => {
    if (!on || !grab || ev.pointerId !== grab[4]) return;
    const k = camera.fov / 57.3 / box().h * 1.25;
    wantYaw = clamp(grab[2] + (ev.clientX - grab[0]) * k, -1.75, 1.75); wantPitch = clamp(grab[3] + (ev.clientY - grab[1]) * k, -0.62, 0.42);
  });
  for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, () => { grab = null; });
  addEventListener('pointerdown', ev => { touch = ev.pointerType !== 'mouse'; }, true);
  buttons.forEach((b, i) => {
    b.addEventListener('pointerenter', ev => { if (ev.pointerType === 'mouse') name(i); });
    b.addEventListener('pointerleave', ev => { if (ev.pointerType === 'mouse' && lit === i) name(-1); });
    b.addEventListener('focus', () => { if (b.matches(':focus-visible')) { wantYaw = 0; wantPitch = rest(); name(i); } });
    b.addEventListener('click', () => { if (touch && lit !== i) return name(i); sweep = 0.001; name(i); press(i); });
  });

  function step(dt) {
    if (!on) return false;
    let busy = way !== 0;
    if (way) {
      u = clamp(u + way * dt / quick, 0, 1);
      if (u === 1) { way = 0; if (document.body.dataset.seat === 'in') { document.body.dataset.seat = 'sat'; if (document.activeElement === document.body || document.activeElement.id === 'climb') buttons[0].focus({ preventScroll: true }); } }
      if (u === 0 && way < 0) { const f = out; drop(); f?.(); return true; }
    }
    if (Math.abs(wantYaw - yaw) + Math.abs(wantPitch - pitch) > 0.0008) { const k = calm.matches ? 1 : 1 - Math.exp(-dt * 13); yaw += (wantYaw - yaw) * k; pitch += (wantPitch - pitch) * k; busy = true; }
    if (sweep) { const n = Math.min(11, Math.floor(sweep / 0.045)); sweep += dt; dash.lights(sweep > 0.85 ? 11 : n); if (sweep > 0.85) sweep = 0; busy = true; }
    seated();
    const k = ease(u);
    if (k === 1) { camera.position.copy(to.p); camera.quaternion.copy(to.q); } else {
      // Up and over first, then straight down between the sides of the halo.
      top.copy(to.p); top.y = 1.75; const a = Math.min(1, k / 0.62), b = clamp((k - 0.5) / 0.5, 0, 1);
      v.lerpVectors(from.p, top, 1 - (1 - a) ** 2); camera.position.copy(v).lerp(to.p, b * b * (3 - 2 * b));
      camera.quaternion.slerpQuaternions(from.q, to.q, clamp((k - 0.12) / 0.8, 0, 1));
    }
    zoom(fov0 + (lens() - fov0) * k);
    return busy;
  }
  function labels() {
    const { w, h } = box(); parts.steering.updateMatrixWorld(true); camera.updateMatrixWorld();
    buttons.forEach((b, i) => {
      buttonAt(i, v).applyMatrix4(parts.steering.matrixWorld); const d = v.distanceTo(camera.position); v.project(camera);
      const x = (v.x + 1) / 2 * w, y = (1 - v.y) / 2 * h, s = Math.max(44, 0.044 * h / (2 * d * Math.tan(camera.fov / 114.6)));
      b.style.visibility = v.z < 1 && x > 0 && x < w && y > 0 && y < h ? '' : 'hidden'; b.style.width = b.style.height = `${s.toFixed(1)}px`; b.style.transform = `translate(${(x - s / 2).toFixed(1)}px,${(y - s / 2).toFixed(1)}px)`;
    });
  }
  return { home, enter, leave, drop, step, labels, name, get on() { return on; }, get inside() { return on && u > 0.6; }, get sat() { return on && !way; },
    // What the screen says when no button is being pointed at.
    hold(...t) { held = t.length ? t : null; if (on && lit < 0) idle(); }, lights: n => dash.lights(n), count: BUTTONS.length };
}
