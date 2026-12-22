// Shared materials and shape builders for the garage. Units are metres.
// Car axes: +x is the nose, +y is up, z is across the car.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
const std = (color, roughness, metalness = 0, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
const coat = (color, roughness, extra = {}) =>
  new THREE.MeshPhysicalMaterial({ color, roughness, clearcoat: 1, clearcoatRoughness: 0.05, ...extra });

// Fine surface detail computed from each point's position, so no part needs texture coordinates.
const NOISE = `
varying vec3 vP; varying vec3 vQ;
float h31(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
const DETAIL = {
  // 2x2 twill: tows alternate direction, each catching light differently.
  carbon: `vec3 an = abs(vQ); vec2 q = (an.y > max(an.x, an.z) ? vP.xz : an.z > an.x ? vP.xy : vP.zy) / .0045;
    vec2 fw = fwidth(q); float vis = 1. - smoothstep(.2, .8, max(fw.x, fw.y));
    vec2 c = floor(q), l = fract(q) - .5; float over = step(2., mod(c.x + c.y, 4.));
    float bow = over > .5 ? l.x : l.y, weave = mix(.45, 1.7, over) * (1. - 1.6 * bow * bow);
    diffuseColor.rgb *= mix(1.05, weave, vis); roughnessFactor *= mix(1., mix(1.25, .75, over), vis);`,
  // Tread is scrubbed and dusty; the sidewall is smoother. Wheels turn about z.
  rubber: `float r = length(vP.xy), tread = smoothstep(.345, .356, r), a = atan(vP.y, vP.x);
    float scrub = vn(vec3(a * 9., vP.z * 130., 1.)) * .6 + vn(vec3(a * 60., vP.z * 40., 4.)) * .4;
    diffuseColor.rgb *= mix(.8 + .35 * vn(vP * 30.), .9 + 1.5 * scrub, tread); roughnessFactor = mix(.62, .93, tread);`,
  metal: `roughnessFactor *= .75 + .6 * vn(vP * vec3(30., 260., 260.));`,
  heat: `float t = vn(vP * 7.) * .7 + vn(vP * 23.) * .3;
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.16,.13,.3), vec3(.55,.36,.16), smoothstep(.35,.7,t)), .6); roughnessFactor *= .8 + .5 * t;`,
  wall: `float w = vn(vP * 3.); diffuseColor.rgb *= .94 + .1 * w; roughnessFactor *= .85 + .3 * w;`,
  cloth: `diffuseColor.rgb *= .75 + .5 * vn(vP * vec3(380., 380., 380.)) * (.7 + .6 * vn(vP * 9.));`,
};
function detail(m, kind) {
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP; varying vec3 vQ;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position; vQ = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n{ ${DETAIL[kind]} }`);
  };
  m.customProgramCacheKey = () => kind;
  return m;
}
// Material.clone() drops shader edits, so carry them across.
export function cloneMat(m, extra = {}) {
  const c = m.clone();
  c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey;
  return Object.assign(c, extra);
}

export const M = {
  red: coat(0xc20d14, 0.4),
  white: coat(0xe9e6dc, 0.45),
  blue: coat(0x0f3fc0, 0.4),
  carbon: detail(coat(0x1b1d1f, 0.5, { metalness: 0.35, clearcoat: 0.7, clearcoatRoughness: 0.16 }), 'carbon'),
  black: std(0x0b0c0d, 0.78),
  gap: std(0x050505, 0.95),
  rubber: detail(std(0x1a1a1b, 0.8), 'rubber'),
  steel: detail(std(0xb4babc, 0.3, 1), 'metal'),
  darkSteel: detail(std(0x3c4244, 0.42, 0.9), 'metal'),
  magnesium: std(0x34373a, 0.36, 0.8),
  gold: detail(std(0xb98a3c, 0.4, 1), 'metal'),
  heat: detail(std(0x9a7350, 0.34, 1), 'heat'),
  wall: detail(std(0x1d3f8a, 0.5), 'wall'),
  wallDeep: detail(std(0x13264f, 0.55), 'wall'),
  dark: detail(std(0x14191b, 0.7), 'wall'),
  chest: detail(std(0xcfcfc8, 0.42, 0.05), 'wall'),
  cloth: detail(std(0x17191b, 0.95), 'cloth'),
  glass: new THREE.MeshPhysicalMaterial({ color: 0x07090b, roughness: 0.05, metalness: 0.5, clearcoat: 1, clearcoatRoughness: 0.02 }),
  mirror: std(0xdfe6ee, 0.06, 1),
  glow: new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 5.2, 5.4) }),
};

export function mesh(geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = m.receiveShadow = true;
  return m;
}
// Every box gets a small rounded edge: real edges catch the light.
export const box = (w, h, d, mat, x, y, z, rx, ry, rz) => {
  const r = Math.min(0.008, Math.min(w, h, d) * 0.3);
  return mesh(r < 0.0012 ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, 1, r), mat, x, y, z, rx, ry, rz);
};
export const cyl = (r1, r2, h, mat, x, y, z, rx, ry, rz, seg = 28) =>
  mesh(new THREE.CylinderGeometry(r1, r2, h, seg), mat, x, y, z, rx, ry, rz);

export function group(...kids) {
  const g = new THREE.Group();
  if (kids.length) g.add(...kids);
  return g;
}

// Joins closed rings of points into one solid. `skip(i, j)` leaves a hole and
// `pick(i, j)` chooses a material index per quad, so colour breaks follow the surface.
export function skin(rings, mats, { skip, pick, caps = [0, 0] } = {}) {
  mats = [].concat(mats);
  const n = rings[0].length, pos = [], faces = mats.map(() => []);
  for (const r of rings) for (const p of r) pos.push(p.x, p.y, p.z);
  for (let i = 0; i < rings.length - 1; i++)
    for (let j = 0; j < n; j++) {
      if (skip?.(i, j)) continue;
      const a = i * n + j, b = i * n + ((j + 1) % n), c = a + n, d = b + n;
      faces[pick ? pick(i, j) : 0].push(a, c, b, b, c, d);
    }
  // End caps get their own vertices so their edges stay sharp.
  [[rings[0], 1, caps[0]], [rings.at(-1), 0, caps[1]]].forEach(([ring, first, mat]) => {
    if (mat === null) return;
    const base = pos.length / 3, mid = V(0, 0, 0);
    ring.forEach(p => { pos.push(p.x, p.y, p.z); mid.add(p); });
    mid.divideScalar(n);
    pos.push(mid.x, mid.y, mid.z);
    for (let j = 0; j < n; j++) {
      const a = base + j, b = base + ((j + 1) % n), c = base + n;
      faces[mat].push(...(first ? [a, b, c] : [b, a, c]));
    }
  });
  // Turn the solid the right way out, whatever order the rings came in.
  let vol = 0;
  const at = i => V(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
  for (const f of faces) for (let k = 0; k < f.length; k += 3) vol += at(f[k]).dot(at(f[k + 1]).cross(at(f[k + 2])));
  const geo = new THREE.BufferGeometry(), index = [];
  faces.forEach((f, m) => {
    if (vol < 0) for (let k = 0; k < f.length; k += 3) [f[k], f[k + 1]] = [f[k + 1], f[k]];
    if (f.length) geo.addGroup(index.length, f.length, m);
    for (const v of f) index.push(v);
  });
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return mesh(geo, mats);
}

const spline = (a, b, c, d, t) => {
  const m1 = (c - a) / 2, m2 = (d - b) / 2, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * b + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * c + (t3 - t2) * m2;
};

// Bodywork: each section is [x, y, z, halfWidth, up, down, squareness].
// skip and pick receive (position along body 0..1, angle, x), angle PI/2 being the top.
export function sectionAt(S, u) {
  const k = Math.min(Math.max(u, 0), 0.99999) * (S.length - 1), i = Math.floor(k);
  return S[i].map((_, q) => spline((S[i - 1] ?? S[i])[q], S[i][q], S[i + 1][q], (S[i + 2] ?? S[i + 1])[q], k - i));
}
function onSection([x, y, z, w, up, dn, e], a, out = 0) {
  const c = Math.cos(a), s = Math.sin(a);
  return V(x, y + Math.sign(s) * Math.abs(s) ** (2 / e) * ((s > 0 ? up : dn) + out), z + Math.sign(c) * Math.abs(c) ** (2 / e) * (w + out));
}
export const onBody = (S, u, a, out) => onSection(sectionAt(S, u), a, out);
export const uAt = (S, x) => { let lo = 0, hi = 1; const down = S.at(-1)[0] < S[0][0]; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; ((sectionAt(S, m)[0] > x) === down ? (lo = m) : (hi = m)); } return lo; };

// Shut lines: around the body at x, or along it at an angle.
const line = (pts, closed) => { const m = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed), pts.length, 0.0022, 4, closed), M.gap); m.castShadow = false; return m; };
export function seamAround(S, x, a0 = 0, a1 = Math.PI * 2) {
  const u = uAt(S, x), full = a1 - a0 > 6.28, n = 72;
  return line(Array.from({ length: full ? n : n + 1 }, (_, i) => onBody(S, u, a0 + (i / n) * (a1 - a0))), full);
}
export const seamAlong = (S, a, x0, x1) => { const u0 = uAt(S, x0), u1 = uAt(S, x1); return line(Array.from({ length: 33 }, (_, i) => onBody(S, u0 + (i / 32) * (u1 - u0), a)), false); };
const boltGeo = new THREE.CylinderGeometry(0.0055, 0.0055, 0.003, 10);
function frameAt(S, u, a) {
  const p = onBody(S, u, a), du = onBody(S, u + 0.004, a).sub(onBody(S, u - 0.004, a)).divideScalar(0.008), da = onBody(S, u, a + 0.01).sub(onBody(S, u, a - 0.01)).divideScalar(0.02);
  const n = du.clone().cross(da).normalize(), s = sectionAt(S, u);
  if (n.dot(p.clone().sub(V(p.x, s[1], s[2]))) < 0) n.negate();
  return { p, du, da, n };
}
export function bolts(S, list) {
  return list.map(([x, a]) => { const { p, n } = frameAt(S, uAt(S, x), a), m = mesh(boltGeo, M.steel); m.position.copy(p); m.quaternion.setFromUnitVectors(V(0, 1, 0), n); m.castShadow = false; return m; });
}
// A sticker that wraps over a lofted body, centred at x and angle a. `left` is the +z side of the car.
export function decal(S, x, a, len, high, mat, left) {
  const u = uAt(S, x), { du, da } = frameAt(S, u, a), U = len / du.length(), A = high / da.length(), nu = 40, na = 14, pos = [], uv = [], idx = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= na; j++) {
    const p = onBody(S, u + (i / nu - 0.5) * U, a + (j / na - 0.5) * A, 0.0016);
    pos.push(p.x, p.y, p.z);
    uv.push(left ? 1 - i / nu : i / nu, left ? j / na : 1 - j / na);
    if (i < nu && j < na) { const q = i * (na + 1) + j; idx.push(q, q + 1, q + na + 1, q + 1, q + na + 2, q + na + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const nrm = V().fromBufferAttribute(g.attributes.normal, 300), c = V(pos[900], pos[901], pos[902]), s = sectionAt(S, u);
  if (nrm.dot(c.sub(V(c.x, s[1], s[2]))) < 0) { for (let k = 0; k < idx.length; k += 3) [idx[k], idx[k + 1]] = [idx[k + 1], idx[k]]; g.setIndex(idx); g.computeVertexNormals(); }
  const m = mesh(g, mat); m.castShadow = false; return m;
}
const FONT = '"Sofia Sans Extra Condensed", "Arial Narrow", sans-serif';
export function textMat(text, color, aspect, style = 'italic 900') {
  const map = canvasTexture(Math.round(192 * aspect), 192, (c, w, h) => {
    c.fillStyle = color; c.font = `${style} 190px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, w / 2, h / 2 + 12, w - 12);
  });
  return coat(0xffffff, 0.42, { map, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
}

// Merges a group into one mesh per material, so the page can afford many passes per frame.
export function bake(root) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert(), bins = new Map(), kept = [], v = V(), nm = new THREE.Matrix3(), m4 = new THREE.Matrix4();
  root.traverse(o => {
    if (!o.isMesh) return;
    m4.multiplyMatrices(inv, o.matrixWorld);
    if (o.isInstancedMesh || o.userData.keep) { kept.push([o, m4.clone()]); return; }
    nm.getNormalMatrix(m4);
    const g = o.geometry, P = g.attributes.position, N = g.attributes.normal, T = g.attributes.uv, multi = Array.isArray(o.material), swap = m4.determinant() < 0;
    for (const { start, count, materialIndex } of multi ? g.groups : [{ start: 0, count: g.index ? g.index.count : P.count, materialIndex: 0 }]) {
      const mat = multi ? o.material[materialIndex] : o.material, key = `${mat.uuid}${o.castShadow}${o.receiveShadow}`;
      if (!bins.has(key)) bins.set(key, { mat, o, pos: [], nor: [], uv: [], idx: [] });
      const b = bins.get(key), seen = new Map();
      for (let k = 0; k < count; k++) {
        const i = start + (swap ? k - (k % 3) + [0, 2, 1][k % 3] : k), q = g.index ? g.index.getX(i) : i;
        if (!seen.has(q)) {
          seen.set(q, b.pos.length / 3);
          v.fromBufferAttribute(P, q).applyMatrix4(m4); b.pos.push(v.x, v.y, v.z);
          v.fromBufferAttribute(N, q).applyMatrix3(nm).normalize(); b.nor.push(v.x, v.y, v.z);
          if (mat.map) b.uv.push(T.getX(q), T.getY(q));
        }
        b.idx.push(seen.get(q));
      }
    }
  });
  root.clear();
  for (const { mat, o, pos, nor, uv, idx } of bins.values()) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    if (mat.map) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    const m = mesh(g, mat); m.castShadow = o.castShadow; m.receiveShadow = o.receiveShadow; root.add(m);
  }
  for (const [o, m] of kept) { root.add(o); m.decompose(o.position, o.quaternion, o.scale); }
  return root;
}

export function loft(sections, mats, { skip, pick, caps, steps = 10, seg = 48 } = {}) {
  const rings = [], xs = [], S = sections, total = (S.length - 1) * steps;
  for (let k = 0; k <= total; k++) {
    const i = Math.min(Math.floor(k / steps), S.length - 2), t = k / steps - i;
    const p = S[i].map((_, q) => spline((S[i - 1] ?? S[i])[q], S[i][q], S[i + 1][q], (S[i + 2] ?? S[i + 1])[q], t));
    const [x, y, z, w, up, dn, e] = p;
    xs.push(x);
    rings.push(Array.from({ length: seg }, (_, j) => {
      const a = (j / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      return V(x, y + Math.sign(s) * Math.abs(s) ** (2 / e) * (s > 0 ? up : dn), z + Math.sign(c) * Math.abs(c) ** (2 / e) * w);
    }));
  }
  const wrap = f => f && ((i, j) => f(i / total, ((j + 0.5) / seg) * Math.PI * 2, xs[i]));
  return skin(rings, mats, { skip: wrap(skip), pick: wrap(pick), caps });
}

// A wing element. at(s) gives { x, y, chord, tilt } for s from -1 to 1 across the span.
export function wing(half, at, mats, { thick = 0.1, camber = 0.09, stations = 30, pick } = {}) {
  const prof = [];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2, u = (1 - Math.cos(a)) / 2;
    prof.push([u, Math.sin(a) * thick * 0.5 * Math.sqrt(1.02 - u) - camber * 4 * u * (1 - u)]);
  }
  const rings = Array.from({ length: stations + 1 }, (_, k) => {
    const s = (k / stations) * 2 - 1, { x, y, chord, tilt = 0 } = at(s), c = Math.cos(tilt), n = Math.sin(tilt);
    return prof.map(([u, v]) => V(x - (u * c - v * n) * chord, y + (u * n + v * c) * chord, s * half));
  });
  return skin(rings, mats, { pick: pick && ((i) => pick((i + 0.5) / stations * 2 - 1)) });
}

export const tube = (pts, r, mat, seg = 60, closed = false) =>
  mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p)), closed, 'centripetal'), seg, r, r < 0.008 ? 6 : r < 0.02 ? 8 : 12, closed), mat);

export function rod(a, b, r, mat, flat = 0.45) {
  const A = V(...a), B = V(...b), m = cyl(r, r, A.distanceTo(B), mat, 0, 0, 0, 0, 0, 0, 12);
  m.position.copy(A).add(B).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(V(0, 1, 0), B.sub(A).normalize());
  m.scale.z = flat;
  return m;
}

// A flat plate cut from an outline of [u, v] points, standing in the x-y plane.
export function plate(pts, depth, mat, { smooth = false, bevel = 0 } = {}) {
  const s = new THREE.Shape();
  if (smooth) s.setFromPoints(new THREE.CatmullRomCurve3(pts.map(p => V(p[0], p[1], 0)), true, 'centripetal').getPoints(90).map(p => new THREE.Vector2(p.x, p.y)));
  else s.setFromPoints(pts.map(p => new THREE.Vector2(...p)));
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 });
  g.translate(0, 0, -depth / 2);
  return mesh(g, mat);
}

export function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const tyreShape = w => {
  const h = w / 2, r = 0.05;
  const p = [[0.226, -h + 0.03], [0.234, -h + 0.008], [0.25, -h - 0.002], [0.285, -h - 0.008], [0.31, -h - 0.004]];
  for (let i = 1; i <= 7; i++) { const a = (i / 7) * Math.PI / 2; p.push([0.36 - r + r * Math.sin(a), -h + r - r * Math.cos(a)]); }
  p.push([0.3615, -h * 0.4]);
  return [...p, ...p.map(([x, y]) => [x, -y]).reverse()].map(q => new THREE.Vector2(...q));
};
const lathe = (pts, mat, seg = 72) => mesh(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), seg).rotateX(Math.PI / 2), mat);

// Sidewall lettering with the band that marks soft, medium or hard.
const band = colour => canvasTexture(1024, 1024, (c, w) => {
  c.translate(w / 2, w / 2);
  c.strokeStyle = colour; c.lineWidth = 26; c.lineCap = 'butt';
  for (const a of [-0.62, Math.PI - 0.62]) { c.beginPath(); c.arc(0, 0, 420, a, a + 1.24); c.stroke(); }
  c.fillStyle = '#e8e4da'; c.textAlign = 'center'; c.textBaseline = 'middle';
  const arc = (text, mid, size, gap) => [...text].forEach((ch, i) => { c.save(); c.rotate(mid + (i - (text.length - 1) / 2) * gap); c.translate(0, -420); c.font = `900 ${size}px ${FONT}`; c.scale(1.35, 1); c.fillText(ch, 0, 4); c.restore(); });
  arc('BOROLE', 0, 96, 0.17); arc('BOROLE', Math.PI, 96, 0.17);
});
let maps, sidewall;
export const tyreMaps = () => maps ??= { S: band('#e01b22'), M: band('#f2c21a'), H: band('#f4f3ee') };
const sidewallMat = () => sidewall ??= new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, map: tyreMaps().S });

// A complete wheel facing +z: tyre, machined rim, spokes, brake disc and caliper.
export function wheel(w) {
  const h = w / 2, g = group(mesh(new THREE.LatheGeometry(tyreShape(w), 80).rotateX(Math.PI / 2), M.rubber));
  const barrel = sideBoth(M.magnesium);
  g.add(lathe([[0.234, -h + 0.012], [0.226, -h + 0.02], [0.216, -h + 0.05], [0.212, 0], [0.214, h - 0.06], [0.222, h - 0.02], [0.23, h - 0.004], [0.236, h - 0.002], [0.237, h - 0.012]], barrel));
  g.add(lathe([[0.2305, h - 0.0025], [0.234, h + 0.0005], [0.2375, h - 0.0025]], M.steel));
  const face = h - 0.045;
  for (let i = 0; i < 9; i++) { // paired, tapering spokes with bright machined edges
    const a = (i / 9) * Math.PI * 2;
    for (const k of [-1, 1]) {
      const s = plate([[0.03, -0.011], [0.12, -0.0065], [0.217, -0.0085], [0.217, 0.0085], [0.12, 0.0065], [0.03, 0.011]], 0.016, M.magnesium, { bevel: 0.003 });
      const edge = plate([[0.05, -0.0012], [0.212, -0.0012], [0.212, 0.0012], [0.05, 0.0012]], 0.002, M.steel); edge.position.z = 0.0112;
      const arm = group(s, edge); arm.rotation.set(0, 0.09, 0); arm.position.y = k * 0.013;
      const lean = group(arm); lean.rotation.z = a + k * 0.085; lean.position.z = face; g.add(lean);
    }
  }
  g.add(lathe([[0, face + 0.012], [0.03, face + 0.012], [0.056, face + 0.004], [0.06, face - 0.03], [0.06, -h + 0.06]], M.magnesium, 48));
  g.add(cyl(0.026, 0.031, 0.034, M.blue, 0, 0, face + 0.024, Math.PI / 2, 0, 0, 6), cyl(0.015, 0.017, 0.05, M.steel, 0, 0, face + 0.028, Math.PI / 2, 0, 0, 24));
  // Brake: drilled carbon disc, caliper, and the drum behind it.
  g.add(cyl(0.158, 0.158, 0.03, M.dark, 0, 0, face - 0.075, Math.PI / 2, 0, 0, 72), cyl(0.09, 0.09, 0.036, M.gold, 0, 0, face - 0.075, Math.PI / 2, 0, 0, 40));
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, r = 0.115 + 0.016 * (i % 3); const d = mesh(new THREE.CircleGeometry(0.004, 6), M.gap, r * Math.cos(a), r * Math.sin(a), face - 0.0595); d.castShadow = false; g.add(d); }
  const cal = plate(Array.from({ length: 18 }, (_, i) => { const o = i < 9, a = -0.55 + ((o ? i : 17 - i) / 8) * 1.1, r = o ? 0.178 : 0.112; return [r * Math.cos(a), r * Math.sin(a)]; }), 0.07, M.gold, { bevel: 0.004 });
  cal.position.z = face - 0.075; cal.rotation.z = 2.5; g.add(cal);
  g.add(cyl(0.2, 0.2, 0.012, M.carbon, 0, 0, -h + 0.05, Math.PI / 2, 0, 0, 64));
  const m = mesh(new THREE.RingGeometry(0.24, 0.345, 96, 6), sidewallMat(), 0, 0, 0); m.castShadow = false;
  const P = m.geometry.attributes.position, prof = tyreShape(w); // lay the lettering on the bulge of the tyre
  for (let i = 0; i < P.count; i++) {
    const r = Math.hypot(P.getX(i), P.getY(i)); let z = h;
    for (let k = prof.length - 1; k > 0; k--) { const a = prof[k], b = prof[k - 1]; if (a.y > 0 && b.y > 0 && r >= a.x && r <= b.x) z = a.y + ((r - a.x) / (b.x - a.x)) * (b.y - a.y); }
    P.setZ(i, z + 0.0012);
  }
  m.geometry.computeVertexNormals(); g.add(m);
  return g;
}
const twin = new Map();
export function sideBoth(m) { if (!twin.has(m)) twin.set(m, cloneMat(m, { side: THREE.DoubleSide })); return twin.get(m); }
