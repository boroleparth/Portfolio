// The garage around the car. Walls are grouped so the page can hide whichever one the camera is behind.
import * as THREE from 'three';
import { live } from './live.js';
import { M, V, mesh, box, cyl, group, plate, tube, canvasTexture, wheel, bake, tyreMaps, cloneMat } from './kit.js';

const PI = Math.PI;
export const ROOM = { back: -4.2, front: 4.4, side: 3.7, top: 3.5 };
const FONT = '"Sofia Sans Extra Condensed", "Arial Narrow", sans-serif', SMALL = '"Sofia Sans", system-ui, sans-serif';
const flat = m => { m.castShadow = false; return m; };
// Repeatable random numbers, so the garage wears the same way every visit.
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

// Worn painted floor. Returns the colour and the matching shine map.
function floorTextures() {
  const S = 270, W = 8.6 * S, H = 7.4 * S, X = x => (x + 4.2) * S, Z = z => (z + 3.7) * S;
  const marks = []; // tyre tracks shared by both maps
  for (const z of [-0.83, 0.83]) for (let i = 0; i < 4; i++) marks.push([z + (rnd() - 0.5) * 0.12, (rnd() - 0.5) * 0.16, 0.05 + rnd() * 0.07]);
  const stains = Array.from({ length: 46 }, () => [rnd() * W, rnd() * H, 20 + rnd() * 170, rnd()]);
  const scratches = Array.from({ length: 160 }, () => [rnd() * W, rnd() * H, rnd() * 6.3, 20 + rnd() * 140, rnd()]);
  const tracks = (c, col) => marks.forEach(([z, bend, a]) => { c.strokeStyle = col(a); c.lineWidth = 0.27 * S; c.beginPath(); c.moveTo(X(-1.9), Z(z)); c.bezierCurveTo(X(0.5), Z(z), X(2.4), Z(z), X(4.6), Z(z + bend * 3)); c.stroke(); });
  const color = canvasTexture(W, H, (c, w, h) => {
    c.fillStyle = '#8d929b'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#12275c'; c.fillRect(X(-2.95), Z(-1.55), 6.35 * S, 3.1 * S);
    c.strokeStyle = '#c8141b'; c.lineWidth = 0.07 * S; c.strokeRect(X(-2.8), Z(-1.4), 6.05 * S, 2.8 * S);
    c.fillStyle = '#d8d6cd';
    for (const x of [1.74, -1.76]) for (const z of [-0.83, 0.83]) for (const e of [-0.47, 0.42]) c.fillRect(X(x + e), Z(z) - 0.23 * S, 0.05 * S, 0.46 * S);
    tracks(c, a => `rgba(8,9,9,${a * 1.7})`);
    for (const [x, y, r, a] of stains) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${a > 0.6 ? '225,230,228' : '14,20,20'},${0.03 + a * 0.05})`); g.addColorStop(1, 'rgba(20,28,28,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
    for (const [x, y, a, l, q] of scratches) { c.strokeStyle = q > 0.5 ? 'rgba(230,235,233,.10)' : 'rgba(10,14,14,.16)'; c.lineWidth = 1 + q; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
    for (let i = 0; i < 26000; i++) { c.fillStyle = i % 3 ? 'rgba(20,28,28,.10)' : 'rgba(240,244,242,.12)'; c.fillRect(rnd() * w, rnd() * h, 2, 2); }
    c.fillStyle = 'rgba(8,14,14,.7)'; for (const x of [-2.1, 0, 2.1]) c.fillRect(X(x), 0, 3, h); c.fillRect(0, Z(-1.85), w, 3); c.fillRect(0, Z(1.85), w, 3);
  });
  const rough = canvasTexture(W / 2, H / 2, (c, w, h) => {
    c.scale(0.5, 0.5); c.fillStyle = 'rgb(0,92,0)'; c.fillRect(0, 0, w * 2, h * 2);
    tracks(c, a => `rgba(0,220,0,${a * 2.5})`);
    for (const [x, y, r, a] of stains) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(0,${a > 0.5 ? 170 : 40},0,.35)`); g.addColorStop(1, 'rgba(0,92,0,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
    for (const [x, y, a, l] of scratches) { c.strokeStyle = 'rgba(0,200,0,.5)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
  });
  rough.colorSpace = THREE.NoColorSpace;
  return { color, rough };
}

const screenArt = kind => canvasTexture(1280, 720, (c, w, h) => {
  c.fillStyle = '#060b1a'; c.fillRect(0, 0, w, h);
  const COL = ['#ff4a4f', '#4b8dff', '#9fd0ff', '#e6eaf2'];
  const label = (t, x, y, col = '#9aa8c4', px = 22) => { c.fillStyle = col; c.font = `600 ${px}px ${SMALL}`; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillText(t, x, y); };
  { // an invented circuit
    const pts = new THREE.CatmullRomCurve3([[150, 520], [190, 230], [400, 130], [520, 310], [720, 290], [830, 110], [1000, 240], [940, 500], [690, 470], [540, 610]].map(p => V(p[0], p[1], 0)), true).getPoints(300);
    const draw = (a, b, col, lw) => { c.strokeStyle = col; c.lineWidth = lw; c.lineCap = c.lineJoin = 'round'; c.beginPath(); pts.slice(a, b).forEach(p => c.lineTo(p.x, p.y)); c.stroke(); };
    draw(0, 301, '#1d2b52', 30); draw(0, 101, COL[0], 9); draw(100, 201, COL[2], 9); draw(200, 301, COL[1], 9);
    c.fillStyle = '#fff'; c.beginPath(); c.arc(pts[60].x, pts[60].y, 15, 0, 7); c.fill();
    ['Sector 1', 'Sector 2', 'Sector 3'].forEach((t, i) => { c.fillStyle = [COL[0], COL[2], COL[1]][i]; c.fillRect(1070, 560 + i * 44, 24, 24); label(t, 1106, 581 + i * 44); });
  }
});
const art = {};
const screen = (kind, w, x, y, z, ry = PI / 2) => {
  const h = w * 0.5625, g = group(box(w + 0.03, h + 0.03, 0.03, M.black, 0, 0, -0.02), box(w * 0.5, h * 0.5, 0.04, M.black, 0, 0, -0.05));
  if (!art[kind]) { const map = live[kind] ?? screenArt(kind); art[kind] = new THREE.MeshStandardMaterial({ map, color: 0x222222, roughness: 0.22, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.95 }); }
  g.add(flat(mesh(new THREE.PlaneGeometry(w, h), art[kind])));
  g.position.set(x, y, z); g.rotation.y = ry;
  return g;
};

function toolChest(x, z, ry, w = 1.1) {
  const g = group(box(w, 0.8, 0.55, M.wallDeep, 0, 0.5, 0), box(w + 0.03, 0.035, 0.58, M.steel, 0, 0.92, 0), box(w - 0.06, 0.006, 0.52, M.cloth, 0, 0.94, 0));
  const hs = [0.1, 0.1, 0.13, 0.17, 0.2]; let y = 0.89;
  hs.forEach((h, i) => { y -= h + 0.012; for (const k of [-1, 1]) {
    const X = k * (w / 4 - 0.004), dw = w / 2 - 0.03;
    g.add(box(dw, h, 0.02, i === 0 ? M.red : M.chest, X, y + h / 2, 0.281), box(dw - 0.02, 0.012, 0.018, M.steel, X, y + h - 0.014, 0.297), box(dw - 0.03, 0.01, 0.006, M.gap, X, y + h - 0.026, 0.292));
    g.add(box(0.05, 0.018, 0.003, M.white, X - dw / 2 + 0.05, y + h / 2 - 0.01, 0.292));
  } });
  g.add(cyl(0.012, 0.012, 0.42, M.steel, w / 2 + 0.05, 0.8, 0, PI / 2), box(0.05, 0.02, 0.02, M.steel, w / 2 + 0.03, 0.8, 0.18), box(0.05, 0.02, 0.02, M.steel, w / 2 + 0.03, 0.8, -0.18));
  for (const a of [-1, 1]) for (const b of [-1, 1]) g.add(cyl(0.045, 0.045, 0.035, M.black, a * (w / 2 - 0.1), 0.046, b * 0.2, PI / 2), box(0.06, 0.05, 0.05, M.darkSteel, a * (w / 2 - 0.1), 0.085, b * 0.2));
  g.position.set(x, 0, z); g.rotation.y = ry;
  return g;
}

function rackFrame(len, rows) {
  const g = group(), top = 0.25 + rows * 0.86;
  for (const x of [-len / 2, len / 2]) for (const z of [-0.2, 0.2]) g.add(box(0.035, top, 0.035, M.darkSteel, x, top / 2, z));
  for (let r = 0; r < rows; r++) for (const z of [-0.15, 0.15]) g.add(cyl(0.018, 0.018, len, M.steel, 0, 0.155 + r * 0.86, z, 0, 0, PI / 2));
  for (const x of [-len / 2, len / 2]) for (let r = 0; r <= rows; r++) g.add(box(0.025, 0.025, 0.4, M.darkSteel, x, 0.14 + r * 0.8, 0));
  return g;
}
const spots = (rows, cols) => Array.from({ length: rows * cols }, (_, i) => [(i % cols - (cols - 1) / 2) * 0.78, 0.53 + Math.floor(i / cols) * 0.86]);
function wheelRack(len, rows, cols) {
  const g = rackFrame(len, rows), at = spots(rows, cols), m = new THREE.Matrix4(), maps = tyreMaps(), kinds = Object.keys(maps), sets = [];
  // One column each of soft, medium and hard. Only the coloured band differs, so everything else is shared.
  for (const part of bake(wheel(0.32)).children) for (const own of part.material.map === maps.S ? kinds : [null]) {
    const mine = at.map((p, i) => [p, i]).filter(([, i]) => !own || kinds[i % cols] === own);
    const t = new THREE.InstancedMesh(part.geometry, own && own !== 'S' ? cloneMat(part.material, { map: maps[own] }) : part.material, mine.length);
    t.castShadow = part.castShadow; t.receiveShadow = true; g.add(t); sets.push([t, mine]);
  }
  let out = [], gone = null;
  const lay = () => sets.forEach(([t, mine]) => { mine.forEach(([[x, y], i], k) => { const kind = kinds[i % cols]; m.makeRotationZ(i * 1.3).setPosition(x, y, out[0] === kind ? 0.2 : out[1] === kind ? 0.1 : 0); if (gone === kind) m.scale(new THREE.Vector3(0, 0, 0)); t.setMatrixAt(k, m); }); t.instanceMatrix.needsUpdate = true; t.computeBoundingSphere(); });
  lay();
  // Something simple for the pointer to hit.
  const pad = box(len, 1.9, 0.44, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), 0, 0.95, 0); pad.castShadow = pad.receiveShadow = false; g.add(pad);
  g.userData.rack = { pull(a, b) { out = [a, b]; lay(); }, hide(k) { gone = k; lay(); }, x: k => g.position.x + spots(rows, cols)[kinds.indexOf(k)][0] };
  return g;
}
function blanketRack(len, rows, cols) { // spare sets wrapped in electric tyre warmers
  const g = rackFrame(len, rows);
  spots(rows, cols).forEach(([x, y], i) => {
    const pts = [[0.2, -0.165], [0.3, -0.18], [0.36, -0.17], [0.375, -0.13], [0.372, 0], [0.375, 0.13], [0.36, 0.17], [0.3, 0.18], [0.2, 0.165]].map(p => new THREE.Vector2(...p));
    g.add(mesh(new THREE.LatheGeometry(pts, 56).rotateX(PI / 2), M.cloth, x, y, 0), cyl(0.21, 0.21, 0.27, M.magnesium, x, y, 0, PI / 2), cyl(0.03, 0.03, 0.3, M.darkSteel, x, y, 0, PI / 2));
    g.add(box(0.05, 0.004, 0.37, M.red, x, y + 0.376, 0), box(0.1, 0.06, 0.02, M.black, x + 0.02, y + 0.3, 0.185), box(0.02, 0.01, 0.004, i % 3 ? M.red : M.white, x + 0.03, y + 0.3, 0.197));
    g.add(tube([[x + 0.06, y + 0.29, 0.19], [x + 0.2, y + 0.18, 0.24], [x + 0.36, y + 0.32, 0.22], [x + 0.39, y + 0.46, 0.18]], 0.006, M.black, 24));
  });
  return g;
}

// Everything on the helmet is a slice of one sphere pushed into shape, so visor and stripes sit flush.
export function helmet() {
  const g = group();
  const slice = (mat, r, p0 = 0, pl = PI * 2, t0 = 0, tl = PI) => {
    const geo = new THREE.SphereGeometry(1, 56, 32, p0, pl, t0, tl), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), low = Math.max(0, -y), flat = 1 / Math.max(0.78, Math.hypot(x, z)) ** (low > 0 ? 0.9 : 0);
      p.setXYZ(i, x * flat * (x > 0 ? 0.155 + 0.03 * low : 0.165 - 0.045 * low) * r + (x > 0 ? 0.012 * low : 0), Math.max(y * 0.158, -0.125) * r, z * flat * (0.132 - 0.014 * low) * r);
    }
    geo.computeVertexNormals();
    const m = mesh(geo, mat); g.add(m); return m;
  };
  slice(M.blue, 1);
  slice(M.white, 1.004, 0, PI * 2, 0.62, 0.13);
  slice(M.red, 1.004, 0, PI * 2, 0, 0.5);
  slice(M.gap, 1.007, PI - 1.42, 2.84, 1.12, 0.74); // rubber seal round the visor
  slice(M.glass, 1.024, PI - 1.36, 2.72, 1.16, 0.65);
  slice(M.red, 1.028, PI - 1.36, 2.72, 1.14, 0.14); // sun strip
  for (const k of [-1, 1]) {
    g.add(cyl(0.02, 0.022, 0.014, M.magnesium, 0.012, 0.012, k * 0.137, PI / 2), cyl(0.008, 0.008, 0.018, M.steel, 0.012, 0.012, k * 0.138, PI / 2, 0, 0, 6));
    g.add(box(0.012, 0.016, 0.034, M.gap, 0.172, -0.082, k * 0.03, 0, -k * 0.2), box(0.03, 0.008, 0.02, M.gap, 0.07, 0.128, k * 0.045, 0, 0, -0.5));
  }
  g.add(cyl(0.105, 0.11, 0.03, M.cloth, 0.005, -0.13, 0), box(0.012, 0.018, 0.03, M.carbon, 0.173, -0.014, 0));
  const lip = plate([[-0.03, 0], [0.06, 0.012], [0.05, 0.02], [-0.045, 0.012]], 0.15, M.carbon, { bevel: 0.002 }); lip.position.set(-0.135, 0.085, 0); g.add(lip);
  return g;
}

function headset() {
  const g = group(), band = [];
  for (let i = 0; i <= 16; i++) { const a = (i / 16) * PI; band.push([0, 0.1 * Math.sin(a) + 0.03, 0.098 * Math.cos(a)]); }
  const strap = tube(band, 0.011, M.cloth); strap.scale.x = 1.7; g.add(strap, tube(band.map(([x, y, z]) => [x, y + 0.012, z * 1.06]), 0.004, M.steel));
  for (const k of [-1, 1]) {
    const c = group(cyl(0.05, 0.058, 0.04, M.blue, 0, 0, 0), cyl(0.05, 0.05, 0.004, M.gap, 0, 0.021, 0), cyl(0.042, 0.047, 0.012, M.magnesium, 0, 0.026, 0), mesh(new THREE.TorusGeometry(0.042, 0.017, 14, 40).rotateX(PI / 2), M.cloth, 0, -0.032, 0));
    c.scale.x = 0.8; c.rotation.x = k * PI / 2; c.position.set(0, 0, k * 0.1); g.add(c);
  }
  g.add(tube([[0, -0.03, 0.115], [0.07, -0.08, 0.115], [0.12, -0.1, 0.06]], 0.0045, M.steel), mesh(new THREE.SphereGeometry(0.016, 20, 14), M.cloth, 0.125, -0.1, 0.055));
  g.add(tube([[-0.01, -0.05, 0.11], [-0.03, -0.12, 0.13], [0.02, -0.21, 0.15], [0.1, -0.217, 0.07], [0.04, -0.217, -0.12], [-0.12, -0.217, -0.2]], 0.004, M.black, 60));
  return g;
}

function spanner(len, r) {
  const jaw = [[-0.4, 1], [-1.05, 0.55], [-1.05, -0.6], [-0.35, -1.0], [-0.3, -0.05], [0.3, -0.05], [0.35, -1.0], [1.05, -0.6], [1.05, 0.55], [0.4, 1]].map(([x, y]) => [x * r, -len - y * r]);
  return group(plate([[-r * 0.4, -r * 0.5], ...jaw, [r * 0.4, -r * 0.5]], 0.008, M.steel, { bevel: 0.0015 }), mesh(new THREE.TorusGeometry(r * 0.8, r * 0.34, 10, 28), M.steel));
}
const wheelGun = () => group(cyl(0.045, 0.05, 0.2, M.dark, 0, 0, 0), cyl(0.038, 0.038, 0.05, M.red, 0, 0.12, 0), cyl(0.03, 0.034, 0.07, M.steel, 0, 0.17, 0), cyl(0.05, 0.05, 0.02, M.steel, 0, -0.1, 0), box(0.045, 0.045, 0.16, M.black, 0, -0.05, 0.1, 0.25), tube([[0, -0.08, 0.17], [0, -0.2, 0.2], [0.03, -0.4, 0.12], [0.02, -0.6, 0.06]], 0.011, M.red, 30));

export function buildRoom() {
  const { back, front, side, top } = ROOM, midX = (back + front) / 2, len = front - back;
  const walls = { back: group(), left: group(), right: group(), roof: group(), pit: group() }, base = group();

  // Floor, pit lane, and the soft dark patch under the car while the view is moving.
  const { color, rough } = floorTextures();
  const epoxy = new THREE.MeshStandardMaterial({ map: color, roughnessMap: rough, roughness: 1, transparent: true });
  epoxy.onBeforeCompile = sh => { // shinier at a glance, like real polished paint
    sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `float fres = pow(1. - saturate(dot(normalize(vViewPosition), normalize(vNormal))), 4.);
      float shine = 1. - smoothstep(.2, .8, roughnessFactor);
      diffuseColor.a = 1. - (.2 + .5 * fres) * (.35 + .8 * shine);
      #include <opaque_fragment>`);
  };
  const f = flat(mesh(new THREE.PlaneGeometry(len, side * 2), epoxy, midX, 0, 0, -PI / 2)); f.name = 'epoxy'; f.userData.keep = true;
  const lane = flat(mesh(new THREE.PlaneGeometry(3.6, 26), M.dark, front + 1.8, -0.002, 0, -PI / 2));
  const line = flat(mesh(new THREE.PlaneGeometry(0.1, 26), M.chest, front + 0.12, 0.002, 0, -PI / 2));
  const drain = group(box(0.12, 0.01, side * 2, M.gap, front - 0.02, 0, 0));
  for (let i = 0; i < 74; i++) drain.add(box(0.11, 0.012, 0.05, M.darkSteel, front - 0.02, 0.002, -side + 0.05 + i * 0.1));
  const slab = group(box(len, 0.18, side * 2 + 0.24, M.dark, midX, -0.12, 0), box(3.6, 0.18, 26, M.dark, front + 1.8, -0.12, 0));
  const blot = canvasTexture(256, 128, (c, w) => { c.scale(1, 0.5); const g = c.createRadialGradient(128, 128, 10, 128, 128, 126); g.addColorStop(0, 'rgba(0,6,7,.8)'); g.addColorStop(0.55, 'rgba(0,6,7,.5)'); g.addColorStop(1, 'rgba(0,6,7,0)'); c.fillStyle = g; c.fillRect(0, 0, w, 256); });
  const shade = flat(mesh(new THREE.PlaneGeometry(6, 2.5), new THREE.MeshBasicMaterial({ map: blot, transparent: true, depthWrite: false }), 0, 0.004, 0, -PI / 2)); shade.receiveShadow = false; shade.name = 'shade'; shade.userData.keep = true;
  base.add(f, lane, line, drain, slab, shade);

  // Back wall: panels with real gaps, name board, screens above the desk.
  const B = walls.back;
  B.add(flat(box(0.12, top, side * 2 + 0.24, M.gap, back - 0.06, top / 2, 0)));
  for (let i = 0; i < 6; i++) for (const [y, h] of [[0.72, 1.24], [1.99, 1.24]]) B.add(flat(box(0.03, h, 1.215, y > 1 ? M.wall : M.wallDeep, back + 0.02, y, -3.075 + i * 1.23)));
  B.add(flat(box(0.05, 0.1, side * 2, M.darkSteel, back + 0.03, 0.05, 0)));
  const sign = canvasTexture(2048, 256, (c, w, h) => { c.fillStyle = '#c8141b'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffffff'; c.font = `italic 900 210px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('PARTH BOROLE', w / 2, h / 2 + 12); });
  B.add(flat(box(0.08, 0.76, side * 2, M.dark, back + 0.02, top - 0.42, 0)));
  const board = flat(mesh(new THREE.PlaneGeometry(5.68, 0.71), new THREE.MeshStandardMaterial({ map: sign, roughness: 0.5 }), back + 0.064, top - 0.42, 0, 0, PI / 2));
  const lit = m => { m.castShadow = m.receiveShadow = false; return m; };
  B.add(board, lit(box(0.02, 0.018, side * 2 - 0.3, M.glow, back + 0.08, top - 0.83, 0)), flat(box(0.1, 0.03, side * 2, M.darkSteel, back + 0.05, top - 0.806, 0)));

  // Side walls.
  for (const [k, W] of [[-1, walls.left], [1, walls.right]]) {
    W.add(flat(box(len, top, 0.12, M.gap, midX, top / 2, k * (side + 0.06))));
    for (let i = 0; i < 6; i++) for (const [y, h] of [[0.72, 1.24], [1.99, 1.24], [3.06, 0.84]]) W.add(flat(box(1.405, h, 0.03, y === 1.99 ? M.wall : M.wallDeep, back + 0.72 + i * 1.42, y, k * (side - 0.02))));
    W.add(flat(box(len, 0.07, 0.012, M.red, midX, 2.66, k * (side - 0.042))), flat(box(len, 0.1, 0.05, M.darkSteel, midX, 0.05, k * (side - 0.03))));
    W.add(flat(box(len, 0.08, 0.07, M.chest, midX, 1.14, k * (side - 0.06)))); // cable trunking
    for (let i = 0; i < 5; i++) for (const q of [-0.05, 0.05]) W.add(flat(box(0.08, 0.06, 0.012, M.black, -3 + i * 1.6 + q, 1.14, k * (side - 0.099))));
    W.add(flat(box(0.16, top, 0.22, M.darkSteel, front - 0.08, top / 2, k * (side - 0.03))));
  }
  const L = walls.left;
  L.add(toolChest(-0.55, -3.34, 0, 1.3), toolChest(0.95, -3.34, 0, 1.3));
  // Tool board, with holes.
  const holes = canvasTexture(1350, 475, (c, w, h) => { c.fillStyle = '#b9bab4'; c.fillRect(0, 0, w, h); c.fillStyle = '#2b3031'; for (let x = 12; x < w; x += 25) for (let y = 12; y < h; y += 25) { c.beginPath(); c.arc(x, y, 4, 0, 7); c.fill(); } });
  const peg = group(box(2.74, 0.99, 0.02, M.darkSteel, 0, 0, -0.012), flat(mesh(new THREE.PlaneGeometry(2.7, 0.95), new THREE.MeshStandardMaterial({ map: holes, roughness: 0.5, metalness: 0.2 }))));
  for (let i = 0; i < 9; i++) { const s = spanner(0.17 + 0.03 * i, 0.019 + 0.0022 * i); s.position.set(-1.24 + i * 0.125, 0.36, 0.03); peg.add(s, cyl(0.006, 0.006, 0.05, M.black, -1.24 + i * 0.125, 0.372, 0.025, PI / 2)); }
  for (let i = 0; i < 6; i++) peg.add(cyl(0.004, 0.004, 0.16, M.steel, 0.02 + i * 0.08, 0.17, 0.035), cyl(0.014, 0.017, 0.11, i % 2 ? M.red : M.black, 0.02 + i * 0.08, 0.3, 0.035)); // screwdrivers
  for (let i = 0; i < 12; i++) { const r = 0.012 + i * 0.0014; peg.add(cyl(r, r, 0.05, M.steel, -0.06 + i * 0.052, -0.14, 0.04, 0, 0, 0, 20)); }
  peg.add(box(0.68, 0.012, 0.06, M.black, 0.23, -0.172, 0.035));
  for (let i = 0; i < 2; i++) { const w = wheelGun(); w.position.set(0.78 + i * 0.36, 0.18, 0.09); peg.add(w); }
  peg.position.set(0.2, 1.78, -3.65); L.add(peg);
  const rack = wheelRack(2.4, 2, 3); rack.position.set(-2.72, 0, -3.35);
  // Fire extinguisher, bench vice and a row of small parts on the chests.
  L.add(cyl(0.075, 0.075, 0.42, M.red, 2.2, 0.75, -3.55), cyl(0.03, 0.07, 0.05, M.red, 2.2, 0.98, -3.55), cyl(0.02, 0.02, 0.05, M.steel, 2.2, 1.02, -3.55), box(0.1, 0.02, 0.03, M.black, 2.23, 1.05, -3.55), tube([[2.17, 1.03, -3.55], [2.08, 0.95, -3.53], [2.1, 0.7, -3.5]], 0.01, M.black, 24));
  L.add(box(0.12, 0.09, 0.2, M.darkSteel, -0.95, 0.99, -3.3), box(0.14, 0.05, 0.03, M.steel, -0.95, 1.05, -3.2), box(0.14, 0.05, 0.03, M.steel, -0.95, 1.05, -3.25), cyl(0.008, 0.008, 0.2, M.steel, -0.95, 1.0, -3.1, 0, 0, PI / 2));
  for (let i = 0; i < 4; i++) L.add(cyl(0.028, 0.028, 0.15 + (i % 2) * 0.04, [M.chest, M.red, M.black, M.blue][i], -0.2 + i * 0.075, 1.02, -3.42), cyl(0.01, 0.02, 0.03, M.black, -0.2 + i * 0.075, 1.12 + (i % 2) * 0.02, -3.42));
  L.add(box(0.3, 0.1, 0.2, M.red, 1.3, 0.99, -3.38), box(0.04, 0.02, 0.12, M.black, 1.3, 1.055, -3.38), box(0.36, 0.02, 0.25, M.magnesium, 0.75, 0.955, -3.32), box(0.36, 0.23, 0.012, M.magnesium, 0.75, 1.07, -3.46, -0.25));
  const rackR = blanketRack(3.2, 2, 4); rackR.position.set(0.9, 0, 3.35); rackR.rotation.y = PI; walls.right.add(rackR, toolChest(-1.75, 3.34, PI, 1.3));

  // Quick-lift jack, parked beside the car, and a coiled air hose.
  const jack = group(box(1.0, 0.04, 0.05, M.red, 0, 0.12, 0.13), box(1.0, 0.04, 0.05, M.red, 0, 0.12, -0.13), box(0.05, 0.04, 0.3, M.red, 0.48, 0.12, 0), box(0.12, 0.03, 0.34, M.steel, -0.5, 0.16, 0), tube([[0.48, 0.13, 0], [0.7, 0.35, 0], [1.05, 0.9, 0]], 0.02, M.red, 20), cyl(0.016, 0.016, 0.42, M.black, 1.05, 0.9, 0, PI / 2));
  for (const z of [-0.18, 0.18]) jack.add(cyl(0.08, 0.08, 0.045, M.black, 0.1, 0.08, z, PI / 2), cyl(0.04, 0.04, 0.05, M.steel, 0.1, 0.08, z, PI / 2), cyl(0.05, 0.05, 0.035, M.black, 0.46, 0.05, z, PI / 2));
  jack.position.set(-1.3, 0, -2.25); jack.rotation.y = 0.12; base.add(jack);
  const loop = []; for (let i = 0; i <= 130; i++) { const a = i * 0.24, r = 0.2 + 0.03 * Math.sin(i * 0.31); loop.push([2.7 + r * Math.cos(a), 0.014 + (i / 130) * 0.05, -2.9 + r * Math.sin(a)]); }
  base.add(tube(loop, 0.012, M.red, 360), tube([[2.9, 0.014, -2.9], [3.1, 0.014, -3.2], [2.8, 0.014, -3.5], [2.6, 0.3, -3.62], [2.6, 1.1, -3.62]], 0.012, M.red, 60));

  // Ceiling, roof beams and the light rig, with air lines dropping from it.
  const R = walls.roof;
  R.add(box(len, 0.08, side * 2, M.dark, midX, top + 0.05, 0));
  for (let i = 0; i < 5; i++) R.add(box(0.07, 0.12, side * 2, M.magnesium, back + 1 + i * 1.7, top - 0.05, 0));
  for (const z of [-2.7, 2.7]) R.add(cyl(0.09, 0.09, len, M.darkSteel, midX, top - 0.14, z, 0, 0, PI / 2), cyl(0.02, 0.02, len, M.red, midX, top - 0.12, z * 0.92, 0, 0, PI / 2));
  const bar = (w, d, x, z) => R.add(box(w, 0.07, d, M.chest, x, 3.3, z), box(w - (w > d ? 0.06 : 0.03), 0.01, d - (d > w ? 0.06 : 0.03), M.glow, x, 3.262, z));
  bar(5.6, 0.15, 0.1, -1.5); bar(5.6, 0.15, 0.1, 1.5); bar(0.15, 2.85, 2.83, 0); bar(0.15, 2.85, -2.63, 0);
  for (const [x, z] of [[1.74, 1.7], [-1.76, 1.7], [1.74, -1.7], [-1.76, -1.7]]) {
    const coil = []; for (let i = 0; i <= 110; i++) { const a = i * 0.8; coil.push([x + 0.04 * Math.cos(a), 3.26 - i * 0.0062, z + 0.04 * Math.sin(a)]); }
    R.add(tube(coil, 0.0065, M.red, 360), cyl(0.016, 0.011, 0.08, M.steel, x, 2.54, z));
  }
  R.traverse(o => { o.castShadow = false; });

  // Pit wall across the lane, seen when looking out.
  const px = front + 3.55;
  walls.pit.add(box(0.16, 1.0, 26, M.chest, px, 0.5, 0), box(0.18, 0.12, 26, M.red, px, 0.93, 0), box(0.2, 0.03, 26, M.darkSteel, px, 1.01, 0));
  for (let i = 0; i < 19; i++) walls.pit.add(cyl(0.02, 0.02, 1.3, M.darkSteel, px, 1.65, -12.2 + i * 1.36));
  for (let i = 0; i < 10; i++) walls.pit.add(cyl(0.004, 0.004, 26, M.steel, px, 1.12 + i * 0.12, 0, PI / 2));
  // The garages next door and a line of light above them, seen from the driver's seat.
  for (const k of [-1, 1]) for (let i = 0; i < 3; i++) {
    const z = k * (5.35 + i * 3.1);
    walls.pit.add(box(0.1, 2.9, 2.9, M.wallDeep, front - 0.08, 1.45, z), box(0.12, 0.09, 2.9, M.red, front - 0.08, 2.5, z), box(0.14, 0.6, 3.1, M.wall, front - 0.08, 3.2, z), lit(box(0.03, 0.03, 2.7, M.glow, front, 2.84, z)));
    for (let r = 0; r < 9; r++) walls.pit.add(box(0.012, 0.012, 2.9, M.darkSteel, front - 0.025, 0.25 + r * 0.24, z));
  }

  // Engineer's desk and screens, against the back wall.
  const desk = group(box(0.72, 0.045, 3.1, M.chest, -3.6, 0.95, 0), box(0.62, 0.9, 0.05, M.wallDeep, -3.62, 0.48, -1.45), box(0.62, 0.9, 0.05, M.wallDeep, -3.62, 0.48, 1.45), box(0.04, 0.5, 2.86, M.wallDeep, -3.8, 0.68, 0));
  for (const z of [0.2, -0.95]) { // keyboards with keys, and mice
    desk.add(box(0.15, 0.014, 0.42, M.black, -3.4, 0.981, z), box(0.1, 0.022, 0.06, M.black, -3.4, 0.985, z - 0.3));
    for (let r = 0; r < 4; r++) for (let q = 0; q < 14; q++) desk.add(flat(box(0.025, 0.008, 0.023, M.magnesium, -3.45 + r * 0.031, 0.992, z - 0.185 + q * 0.0285)));
  }
  desk.add(cyl(0.036, 0.03, 0.09, M.red, -3.45, 1.017, 0.62), mesh(new THREE.TorusGeometry(0.024, 0.006, 8, 20), M.red, -3.45, 1.02, 0.665, 0, PI / 2), box(0.21, 0.012, 0.15, M.white, -3.42, 0.979, -1.36, 0, 0.2));
  for (const [z, ry] of [[0.25, 0.3], [-0.9, -0.5]]) { // stools
    const s = group(cyl(0.19, 0.17, 0.07, M.cloth, 0, 0.62, 0), cyl(0.19, 0.19, 0.012, M.magnesium, 0, 0.58, 0), cyl(0.025, 0.025, 0.5, M.steel, 0, 0.33, 0), mesh(new THREE.TorusGeometry(0.16, 0.01, 10, 40), M.steel, 0, 0.27, 0, PI / 2));
    for (let i = 0; i < 5; i++) { const a = i * 1.2566; s.add(rod5(a)); s.add(cyl(0.028, 0.028, 0.025, M.black, 0.25 * Math.cos(a), 0.028, 0.25 * Math.sin(a), PI / 2, 0, a)); }
    s.position.set(-2.95, 0, z); s.rotation.y = ry; B.add(s);
  }
  const data = group(screen('title', 1.3, -4.02, 2.14, 0), screen('board', 1.05, -3.92, 2.14, -1.24, PI / 2 + 0.2), screen('trace', 1.05, -3.92, 2.14, 1.24, PI / 2 - 0.2),
    screen('track', 0.62, -3.72, 1.27, -0.95), screen('trace', 0.62, -3.72, 1.27, 0.2), cyl(0.03, 0.03, 3.4, M.darkSteel, -4.1, 2.14, 0, PI / 2));
  for (const z of [-0.95, 0.2]) data.add(box(0.04, 0.24, 0.07, M.magnesium, -3.79, 1.1, z), box(0.18, 0.012, 0.24, M.magnesium, -3.74, 0.98, z));
  B.add(desk);

  const cans = headset(); cans.scale.setScalar(1.7);
  const radio = group(cans); radio.position.set(-3.48, 1.36, 1.12);
  B.add(cyl(0.09, 0.1, 0.015, M.magnesium, -3.48, 0.981, 1.12), cyl(0.01, 0.01, 0.57, M.steel, -3.48, 1.26, 1.12));

  const lid = helmet(); lid.scale.setScalar(1.35);
  const helm = group(lid); helm.position.set(1.0, 1.36, -2.25); helm.rotation.y = -0.75;
  base.add(cyl(0.2, 0.23, 0.035, M.magnesium, 1.0, 0.018, -2.25), cyl(0.035, 0.035, 1.07, M.steel, 1.0, 0.55, -2.25), cyl(0.19, 0.19, 0.03, M.carbon, 1.0, 1.1, -2.25, 0, 0, 0, 64), cyl(0.085, 0.12, 0.08, M.cloth, 1.0, 1.15, -2.25));

  [base, ...Object.values(walls), data, radio, helm, rack].forEach(bake);
  const room = group(base, ...Object.values(walls), data, radio, helm, rack);
  return { room, walls, shade, parts: { data, radio, helmet: helm, rack } };
}
const rod5 = a => tube([[0, 0.1, 0], [0.12 * Math.cos(a), 0.08, 0.12 * Math.sin(a)], [0.25 * Math.cos(a), 0.055, 0.25 * Math.sin(a)]], 0.014, M.magnesium, 8);
