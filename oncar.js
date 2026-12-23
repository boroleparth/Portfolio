// What the car gains while it is out on the circuit: a driver, shinier paint, a soft shadow under it,
// wheels that blur, hot brakes, dust, and lighter shapes for when it is far away. All of it comes off in the garage.
import * as THREE from 'three';
import { helmet } from './room.js';
import { M, V, box, cyl, group, tube, mesh, bake, canvasTexture } from './kit.js';

const WHEELS = ['fl', 'fr', 'rl', 'rr'], PI = Math.PI;

// The same surface with fewer triangles: corners that share a small cube, and face the same way, become one.
function thin(g, cell, bare = false) {
  const P = g.attributes.position, N = g.attributes.normal, at = new Map(), rep = new Uint32Array(P.count), out = [], seen = new Set();
  for (let i = 0; i < P.count; i++) {
    const n = [N.getX(i), N.getY(i), N.getZ(i)], a = Math.abs(n[0]) > Math.abs(n[1]) ? (Math.abs(n[0]) > Math.abs(n[2]) ? 0 : 2) : Math.abs(n[1]) > Math.abs(n[2]) ? 1 : 2;
    const key = `${Math.round(P.getX(i) / cell)},${Math.round(P.getY(i) / cell)},${Math.round(P.getZ(i) / cell)}${bare ? '' : ',' + (a * 2 + (n[a] > 0 ? 1 : 0))}`;
    if (!at.has(key)) at.set(key, i); rep[i] = at.get(key);
  }
  const I = g.index, count = I ? I.count : P.count;
  for (let k = 0; k < count; k += 3) {
    const [a, b, c] = [0, 1, 2].map(j => rep[I ? I.getX(k + j) : k + j]); if (a === b || b === c || a === c) continue;
    const key = [a, b, c].sort((x, y) => x - y).join(); if (bare && seen.has(key)) continue; seen.add(key); out.push(a, b, c);
  }
  const t = new THREE.BufferGeometry(); for (const k in g.attributes) if (!bare || k === 'position') t.setAttribute(k, g.attributes[k]); t.setIndex(out); t.boundingSphere = g.boundingSphere; return t;
}

// Sits low behind the wheel, in the helmet from the garage.
function driver() {
  const lid = helmet(); lid.position.set(0.06, 0.735, 0); lid.scale.setScalar(0.98);
  const g = group(lid), chest = mesh(new THREE.SphereGeometry(1, 20, 12), M.blue, 0.03, 0.5, 0); chest.scale.set(0.15, 0.13, 0.22); g.add(chest, cyl(0.07, 0.09, 0.1, M.cloth, 0.05, 0.6, 0));
  for (const k of [-1, 1]) { g.add(tube([[0.03, 0.55, k * 0.17], [0.2, 0.5, k * 0.2], [0.4, 0.6, k * 0.135]], 0.038, M.blue, 12), box(0.05, 0.075, 0.045, M.cloth, 0.42, 0.62, k * 0.13), box(0.16, 0.012, 0.045, M.white, 0.06, 0.625, k * 0.1, 0, 0, -0.2)); }
  bake(g); g.traverse(o => { if (o.isMesh) { o.geometry = thin(o.geometry, 0.011); o.castShadow = false; } }); return g;
}

export function trackCar(car, parts, hidden) {
  const body = Object.keys(parts).filter(k => !WHEELS.includes(k)), rest = {}, meshes = [], added = [], glossy = [], discs = [], lamps = [], shade = [], q = new THREE.Quaternion(), e = new THREE.Euler();
  const invisible = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide });
  for (const [name, part] of Object.entries(parts)) {
    if (hidden.includes(part)) continue; part.updateMatrix();
    part.traverse(o => {
      if (!o.isMesh || o.isInstancedMesh) return; o.geometry.computeBoundingSphere();
      meshes.push({ o, full: o.geometry, mid: thin(o.geometry, 0.0075), far: thin(o.geometry, 0.035) });
      for (const m of [o.material].flat()) { if (m.clearcoat && !glossy.includes(m)) glossy.push(m); if (WHEELS.includes(name) && m.color?.getHex() === M.dark.color.getHex()) discs.push(m); if (name === 'rear' && m.emissive?.getHex() === 0xff2a10) lamps.push(m); }
      if (o.castShadow && !WHEELS.includes(name)) { const t = thin(o.geometry, 0.05, true), P = t.attributes.position; for (let i = 0; i < t.index.count; i++) { const v = V(0, 0, 0).fromBufferAttribute(P, t.index.getX(i)).applyMatrix4(o.matrix).applyMatrix4(part.matrix); shade.push(v.x, v.y, v.z); } }
    });
  }
  const cast = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(shade, 3)), invisible); cast.castShadow = true; added.push([car, cast]);
  const man = driver(); added.push([car, man]);
  const soft = canvasTexture(256, 128, (c, w, h) => { // 6.4 by 3.2 metres
    c.clearRect(0, 0, w, h); c.filter = 'blur(7px)'; c.fillStyle = 'rgba(0,0,0,.72)'; c.fillRect(44, 36, 148, 56); c.fillRect(206, 28, 24, 72); c.filter = 'blur(4px)'; c.fillStyle = 'rgba(0,0,0,.85)';
    for (const [x, z] of [[1.74, 0.83], [1.74, -0.83], [-1.76, 0.81], [-1.76, -0.81]]) c.fillRect(128 + x * 40 - 12, 64 + z * 40 - 8, 24, 16);
  });
  const under = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 3.2).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 })); under.position.y = 0.006; under.renderOrder = 1; added.push([car, under]);
  // A spinning wheel smears its spokes and lettering into rings.
  const smear = canvasTexture(256, 256, (c, w) => {
    c.clearRect(0, 0, w, w); const ring = (r0, r1, col) => { c.beginPath(); c.arc(128, 128, (r0 + r1) / 2 / 0.35 * 128, 0, 7); c.lineWidth = (r1 - r0) / 0.35 * 128 + 0.6; c.strokeStyle = col; c.stroke(); };
    ring(0.235, 0.343, '#151617'); ring(0.27, 0.315, '#2b2b2a'); ring(0.246, 0.254, '#7d1518'); ring(0.03, 0.235, 'rgba(26,28,31,.8)'); ring(0.09, 0.15, 'rgba(48,52,57,.6)'); ring(0.205, 0.228, 'rgba(92,97,103,.7)'); ring(0, 0.03, '#123a9c');
  }), blur = new THREE.MeshStandardMaterial({ map: smear, transparent: true, opacity: 0, roughness: 0.75, depthWrite: false }), rings = [];
  for (const k of WHEELS) {
    const w = k[0] === 'f' ? 0.3 : 0.39, r = new THREE.Mesh(new THREE.CircleGeometry(0.345, 40), blur); r.position.z = w / 2 + 0.012; rings.push(r); added.push([parts[k], r]);
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.355, 0.355, w, 20).rotateX(PI / 2), invisible); s.castShadow = true; added.push([parts[k], s]);
  }
  // Dust: a small pool of soft puffs, left where the rear tyres were.
  const MAX = 360, spot = new Float32Array(MAX * 3), age = new Float32Array(MAX).fill(1), dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(spot, 3)); dg.setAttribute('age', new THREE.BufferAttribute(age, 1));
  const dust = new THREE.Points(dg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { px: { value: 700 } },
    vertexShader: 'attribute float age; uniform float px; varying float a, near; void main(){ a = age; vec4 p = modelViewMatrix * vec4(position + vec3(0., age * .7, 0.), 1.); near = smoothstep(9., 30., -p.z); gl_Position = projectionMatrix * p; gl_PointSize = age >= 1. ? 0. : px * (1.7 + 2.6 * age) / max(1., -p.z); }',
    fragmentShader: 'varying float a, near; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(.62, .52, .4, .035 * near * (1. - a) * (1. - a) * smoothstep(1., 0., d)); }' })); dust.frustumCulled = false;
  let kept = null, level = '', turn = 0, pitch = 0, roll = 0, was = 0, heat = 0, gone = 0;
  const shape = l => { if (l !== level) { level = l; for (const m of meshes) m.o.geometry = m[l]; } };
  const p = V(0, 0, 0);
  return {
    dust,
    on() {
      kept = { shadows: meshes.map(m => m.o.castShadow), gloss: glossy.map(m => [m.roughness, m.clearcoat, m.clearcoatRoughness, m.envMapIntensity]), glow: [...discs, ...lamps].map(m => [m.emissive.clone(), m.emissiveIntensity]) };
      for (const m of meshes) m.o.castShadow = false; for (const m of glossy) { m.roughness *= 0.8; m.clearcoat = 1; m.clearcoatRoughness = 0.035; m.envMapIntensity = 1.5; } for (const m of discs) m.emissive.setHex(0xff3a08);
      for (const [to, o] of added) to.add(o); for (const k of body) rest[k] = [parts[k].position.clone(), parts[k].quaternion.clone()]; level = ''; shape('mid'); pitch = roll = was = heat = 0; age.fill(1);
    },
    off() {
      if (!kept) return; meshes.forEach((m, i) => { m.o.castShadow = kept.shadows[i]; m.o.geometry = m.full; }); glossy.forEach((m, i) => { [m.roughness, m.clearcoat, m.clearcoatRoughness, m.envMapIntensity] = kept.gloss[i]; }); [...discs, ...lamps].forEach((m, i) => { m.emissive.copy(kept.glow[i][0]); m.emissiveIntensity = kept.glow[i][1]; });
      for (const [, o] of added) o.removeFromParent(); dust.removeFromParent(); kept = null;
    },
    // `speed` in metres a second, `steer` in radians, `away` metres from the camera, `high` the picture's height.
    move(dt, clock, speed, steer, away, high) {
      const fast = Math.min(1, speed / 90), push = dt ? Math.max(-1, Math.min(1, (speed - was) / dt / 48)) : 0, k = 1 - Math.exp(-dt * 7); was = speed;
      pitch += (push * 0.013 - pitch) * k; roll += (steer * fast * 0.09 - roll) * k; heat += ((push < -0.15 ? 1 : 0) - heat) * (1 - Math.exp(-dt * (push < -0.15 ? 5 : 0.9)));
      q.setFromEuler(e.set(Math.max(-0.022, Math.min(0.022, roll)), 0, pitch));
      for (const n of body) { const [at, way] = rest[n]; if (n === 'steering') { parts[n].position.copy(at).applyQuaternion(q); continue; } parts[n].position.copy(at).applyQuaternion(q); parts[n].quaternion.copy(q).multiply(way); } man.quaternion.copy(q);
      shape(away > 15 ? 'far' : 'mid'); man.visible = away < 60;
      blur.opacity = Math.min(1, Math.max(0, (speed - 6) / 30)); for (const r of rings) r.visible = blur.opacity > 0.01;
      for (const m of discs) m.emissiveIntensity = heat * 2.6; for (const m of lamps) m.emissiveIntensity = speed < 1 ? 1.2 : clock % 0.26 < 0.13 ? 5 : 0.25;
      let live = false; for (let i = 0; i < MAX; i++) if (age[i] < 1) { age[i] = Math.min(1, age[i] + dt * 1.25); live = true; }
      gone += speed * dt; if (dt && fast > 0.15) for (let n = 0; gone > 2; n++, gone -= 1) { const z = n % 2 ? 0.8 : -0.8; turn = (turn + 1) % MAX; p.set(-2.1 - n - Math.random(), 0.12, z + (Math.random() - 0.5) * 0.5).applyMatrix4(car.matrixWorld); spot.set([p.x, p.y, p.z], turn * 3); age[turn] = 0; live = true; }
      dust.visible = live; dust.material.uniforms.px.value = high * 1.1; dg.attributes.position.needsUpdate = dg.attributes.age.needsUpdate = true;
    },
  };
}
