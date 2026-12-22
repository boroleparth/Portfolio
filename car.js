// An original single-seater. No team livery, sponsor or series branding.
import * as THREE from 'three';
import { START } from './model.js';
import { M, V, mesh, box, cyl, group, loft, wing, tube, rod, plate, canvasTexture, wheel, bake, sideBoth, cloneMat, seamAround, seamAlong, bolts, decal, onBody, uAt, textMat } from './kit.js';

const PI = Math.PI, WHITE = '#f4f3ee';
// Stickers. Sponsors would go here on a real car; these are the projects.
const TEXT = {};
const sticker = (t, color, aspect) => TEXT[t + color] ??= textMat(t, color, aspect);
// The spine, sides and belly sit at fixed angles around the body; `up` is the angle above horizontal.
const flank = (k, up) => (k > 0 ? up : PI - up);
const both = f => [f(1), f(-1)];

function frontWing() {
  const g = group();
  // Nose cone: yellow with a white blade down the top.
  const NOSE = [
    [2.74, 0.235, 0, 0.055, 0.02, 0.02, 2.2],
    [2.66, 0.25, 0, 0.1, 0.045, 0.045, 2.3],
    [2.3, 0.325, 0, 0.135, 0.075, 0.075, 2.5],
    [1.9, 0.395, 0, 0.17, 0.11, 0.11, 2.8],
    [1.56, 0.43, 0, 0.2, 0.14, 0.13, 3],
  ];
  g.add(loft(NOSE, [M.red, M.white, M.carbon], { caps: [0, 2], pick: (t, a) => (Math.sin(a) < -0.45 ? 2 : Math.abs(a - PI / 2) < 0.3 ? 1 : 0) }));
  g.add(seamAround(NOSE, 1.6), seamAround(NOSE, 2.6), ...bolts(NOSE, [0.5, 1.1, PI - 1.1, PI - 0.5].flatMap(a => [[1.63, a], [2.57, a]])));
  both(k => {
    g.add(decal(NOSE, 1.98, flank(k, 0.42), 0.4, 0.085, sticker('PB', WHITE, 4), k > 0));
    // Nose camera and pitot tube.
    g.add(loft([[2.32, 0.42, k * 0.115, 0.014, 0.012, 0.012, 2.4], [2.26, 0.425, k * 0.12, 0.024, 0.02, 0.02, 2.6], [2.16, 0.43, k * 0.122, 0.02, 0.012, 0.014, 2.4]], M.black));
  });
  g.add(cyl(0.004, 0.006, 0.09, M.steel, 2.18, 0.475, 0), cyl(0.0035, 0.0035, 0.1, M.steel, 2.22, 0.52, 0, 0, 0, PI / 2), box(0.05, 0.02, 0.006, M.blue, 2.74, 0.235, 0));
  const lift = s => 0.075 * Math.cos(Math.min(1, Math.abs(s) / 0.75) * PI) ;
  const rows = [[2.8, 0.13, 0.27, -0.02, M.carbon], [2.6, 0.17, 0.2, 0.22, M.red], [2.46, 0.225, 0.17, 0.42, M.red], [2.345, 0.295, 0.13, 0.58, M.blue]];
  rows.forEach(([x, y, chord, tilt, mat], i) => g.add(wing(0.93, s => {
    const a = Math.abs(s);
    return { x: x - 0.2 * a * a, y: y + lift(s) * (i ? 0.45 : 0.6) - 0.015 * i * a, chord: chord * (1 - 0.22 * a), tilt: tilt * (1 - 0.35 * a) };
  }, [mat, M.carbon], { thick: i ? 0.065 : 0.09, stations: 44, pick: i ? s => (Math.abs(s) < 0.13 ? 1 : 0) : undefined })));
  both(k => {
    const e = plate([[2.68, 0.05], [2.7, 0.12], [2.5, 0.27], [2.2, 0.33], [2.12, 0.3], [2.14, 0.08], [2.2, 0.05]], 0.007, M.red, { bevel: 0.0025 });
    e.position.z = k * 0.935; e.rotation.x = k * 0.1; g.add(e);
    g.add(box(0.5, 0.012, 0.09, M.carbon, 2.42, 0.052, k * 0.95));
    g.add(rod([2.5, 0.22, k * 0.42], [2.36, 0.33, k * 0.42], 0.006, M.steel, 1), rod([2.6, 0.17, k * 0.68], [2.4, 0.26, k * 0.68], 0.005, M.steel, 1));
    g.add(box(0.2, 0.004, 0.03, M.carbon, 2.32, 0.2, k * 0.955, 0, 0, -0.35));
    const t = mesh(new THREE.PlaneGeometry(0.26, 0.065), sticker('GAMESHOW', WHITE, 4), 2.38, 0.185, k * 0.9445, 0, k > 0 ? 0 : PI); t.rotation.x = k * 0.1; t.castShadow = false; g.add(t);
  });
  return g;
}

function chassis() {
  const g = group();
  const hole = (t, a, x) => x < 0.62 && x > -0.3 && Math.abs(a - PI / 2) < 0.47; // cockpit opening
  const tub = [
    [1.56, 0.43, 0, 0.2, 0.14, 0.13, 3],
    [1.0, 0.43, 0, 0.265, 0.185, 0.2, 3.1],
    [0.6, 0.42, 0, 0.33, 0.225, 0.24, 3.2],
    [0.2, 0.42, 0, 0.375, 0.25, 0.27, 3.2],
    [-0.2, 0.42, 0, 0.385, 0.28, 0.28, 3.2],
    [-0.5, 0.42, 0, 0.35, 0.3, 0.28, 3],
  ];
  g.add(loft(tub, [M.red, M.white, M.carbon], {
    skip: hole, steps: 16, seg: 96, caps: [2, 2],
    pick: (t, a, x) => (Math.sin(a) < -0.35 ? 2 : x > 0.72 && Math.abs(a - PI / 2) < 0.3 ? 1 : 0),
  }));
  g.add(seamAround(tub, 1.5), seamAround(tub, 0.8), seamAlong(tub, 0.5, 1.5, 0.8), seamAlong(tub, PI - 0.5, 1.5, 0.8));
  g.add(...bolts(tub, [0.62, 1.15, PI - 1.15, PI - 0.62].flatMap(a => [[1.47, a], [0.83, a], [1.15, a]])));
  both(k => {
    g.add(decal(tub, 1.16, flank(k, 0.16), 0.5, 0.1, sticker('PC Harmony', WHITE, 5), k > 0));
    // Front brake ducts, tucked inside the wheels.
    g.add(loft([[1.93, 0.37, k * 0.655, 0.03, 0.09, 0.07, 3], [1.8, 0.37, k * 0.655, 0.035, 0.13, 0.13, 3], [1.62, 0.36, k * 0.655, 0.02, 0.1, 0.12, 3]], [M.carbon, M.gap], { caps: [1, 0] }));
    g.add(loft([[-1.58, 0.4, k * 0.59, 0.03, 0.08, 0.08, 3], [-1.76, 0.37, k * 0.59, 0.03, 0.14, 0.14, 3], [-1.92, 0.36, k * 0.59, 0.02, 0.1, 0.1, 3]], [M.carbon, M.gap], { caps: [1, 0] }));
  });
  const inside = sideBoth(M.black);
  g.add(loft(tub.slice(1).map(([x, y, z, w, u, d, e]) => [x, y, z, w - 0.02, u - 0.012, d - 0.03, e]), inside, { skip: hole, steps: 16 }));
  // Padded rim, headrest and seat.
  const half = [[0.655, 0.1], [0.64, 0.175], [0.57, 0.205], [0.4, 0.217], [0.2, 0.229], [-0.05, 0.235], [-0.28, 0.232]];
  const rim = [...half, ...half.map(([x, z]) => [x, -z]).reverse()].map(([x, z]) => [x, 0.669 - 0.064 * x, z]);
  g.add(tube(rim, 0.022, M.carbon, 120, true));
  g.add(loft([[-0.06, 0.66, 0, 0.2, 0.05, 0.12, 3], [-0.2, 0.7, 0, 0.2, 0.1, 0.16, 3], [-0.42, 0.7, 0, 0.18, 0.12, 0.16, 3]], M.carbon));
  g.add(box(0.5, 0.05, 0.36, M.carbon, 0.1, 0.27, 0), box(0.08, 0.42, 0.36, M.carbon, -0.12, 0.45, 0, 0, 0, 0.3));
  both(k => g.add(box(0.5, 0.004, 0.045, M.blue, 0.06, 0.3, k * 0.08)));
  g.add(cyl(0.035, 0.035, 0.02, M.steel, 0.02, 0.315, 0, 0, 0, 0, 24));
  both(k => g.add(tube([[-0.14, 0.64, k * 0.07], [-0.02, 0.5, k * 0.075], [0.06, 0.36, k * 0.05], [0.02, 0.32, 0]], 0.012, M.blue, 30), box(0.05, 0.03, 0.05, M.steel, 0.01, 0.49, k * 0.074, 0, 0, 0.5)));
  g.add(box(0.1, 0.05, 0.2, M.dark, 0.56, 0.6, 0));
  // Halo.
  g.add(tube([[-0.36, 0.72, 0.27], [-0.2, 0.83, 0.285], [0.1, 0.9, 0.275], [0.42, 0.905, 0.22], [0.66, 0.875, 0.1], [0.71, 0.865, 0], [0.66, 0.875, -0.1], [0.42, 0.905, -0.22], [0.1, 0.9, -0.275], [-0.2, 0.83, -0.285], [-0.36, 0.72, -0.27]], 0.027, M.carbon, 140));
  both(k => g.add(box(0.12, 0.05, 0.06, M.carbon, -0.36, 0.72, k * 0.272), cyl(0.009, 0.009, 0.01, M.steel, -0.34, 0.749, k * 0.272), cyl(0.009, 0.009, 0.01, M.steel, -0.39, 0.749, k * 0.272)));
  const post = tube([[0.7, 0.865, 0], [0.82, 0.78, 0], [0.98, 0.6, 0]], 0.03, M.carbon); post.scale.z = 0.55; g.add(post);
  both(k => {
    // Mirrors.
    g.add(rod([0.62, 0.6, k * 0.28], [0.6, 0.7, k * 0.5], 0.009, M.carbon), rod([0.5, 0.63, k * 0.31], [0.57, 0.68, k * 0.5], 0.009, M.carbon));
    g.add(loft([[0.66, 0.71, k * 0.56, 0.05, 0.02, 0.02, 2.4], [0.6, 0.71, k * 0.56, 0.1, 0.04, 0.035, 3], [0.55, 0.71, k * 0.56, 0.1, 0.04, 0.035, 3]], [M.blue, M.mirror], { caps: [0, 1] }));
    // Suspension arms.
    const f = [1.74, k * 0.68], r = [-1.76, k * 0.62];
    for (const [x, y] of [[1.98, 0.47], [1.5, 0.5]]) g.add(rod([x, y, k * 0.16], [f[0], 0.52, f[1]], 0.018, M.carbon));
    for (const [x, y] of [[1.96, 0.34], [1.44, 0.33]]) g.add(rod([x, y, k * 0.17], [f[0], 0.21, f[1]], 0.018, M.carbon));
    g.add(rod([1.4, 0.52, k * 0.2], [1.72, 0.24, k * 0.66], 0.015, M.carbon), rod([1.9, 0.42, k * 0.16], [1.88, 0.4, k * 0.68], 0.013, M.carbon));
    for (const x of [-1.45, -2.0]) g.add(rod([x, 0.42, k * 0.1], [r[0], 0.52, r[1]], 0.018, M.carbon), rod([x, 0.24, k * 0.12], [r[0], 0.21, r[1]], 0.018, M.carbon));
  });
  return g;
}

function engineCover() {
  const g = group();
  const COVER = [
    [-0.4, 0.76, 0, 0.115, 0.165, 0.12, 2.6],
    [-0.46, 0.76, 0, 0.135, 0.185, 0.16, 2.6],
    [-0.75, 0.69, 0, 0.2, 0.25, 0.26, 2.5],
    [-1.15, 0.56, 0, 0.27, 0.32, 0.3, 2.4],
    [-1.6, 0.45, 0, 0.2, 0.25, 0.2, 2.3],
    [-2.12, 0.38, 0, 0.09, 0.12, 0.1, 2.2],
  ];
  g.add(loft(COVER, [M.red, M.white, M.carbon, M.black], {
    caps: [3, 3], steps: 12, seg: 64,
    pick: (t, a, x) => { const d = Math.abs(a - PI / 2); return Math.sin(a) < -0.3 ? 2 : d < 0.34 ? 1 : 0; },
  }));
  g.add(seamAround(COVER, -0.62, 0.05, PI - 0.05), seamAround(COVER, -1.72, 0, PI), seamAlong(COVER, 0.12, -0.62, -1.72), seamAlong(COVER, PI - 0.12, -0.62, -1.72));
  g.add(...bolts(COVER, [-0.66, -0.9, -1.15, -1.4, -1.66].flatMap(x => [[x, 0.22], [x, PI - 0.22]])));
  g.add(tube(Array.from({ length: 40 }, (_, i) => onBody(COVER, uAt(COVER, -0.405), (i / 40) * PI * 2).toArray()), 0.007, M.carbon, 120, true));
  g.add(box(0.03, 0.27, 0.014, M.carbon, -0.395, 0.775, 0), box(0.03, 0.014, 0.21, M.carbon, -0.395, 0.79, 0));
  // Fin, carrying the driver's name instead of a sponsor's.
  const fin = plate([[-0.85, 0.8], [-1.05, 0.93], [-1.95, 0.86], [-2.12, 0.77], [-2.1, 0.46], [-1.6, 0.62], [-1.15, 0.8]], 0.006, M.red, { bevel: 0.0025 });
  g.add(fin);
  both(k => {
    const m = mesh(new THREE.PlaneGeometry(0.72, 0.135), sticker('PARTH BOROLE', WHITE, 5.33), -1.6, 0.79, k * 0.0085, 0, k > 0 ? 0 : PI, k * -0.07);
    m.castShadow = false; g.add(m);
  });
  // Camera pod and radio aerial.
  g.add(loft([[-0.42, 0.985, 0, 0.05, 0.016, 0.016, 2.4], [-0.5, 0.985, 0, 0.13, 0.024, 0.02, 2.6], [-0.6, 0.98, 0, 0.12, 0.01, 0.01, 2.4]], M.blue));
  g.add(cyl(0.004, 0.006, 0.2, M.black, -0.82, 1.0, 0));
  return g;
}

const sidepod = k => {
  const g = group();
  const POD = [
    [0.36, 0.52, k * 0.5, 0.185, 0.115, 0.075, 4],
    [0.3, 0.52, k * 0.51, 0.215, 0.14, 0.1, 3.8],
    [0.0, 0.48, k * 0.52, 0.255, 0.175, 0.19, 3.2],
    [-0.45, 0.42, k * 0.5, 0.275, 0.19, 0.25, 2.9],
    [-1.0, 0.33, k * 0.43, 0.26, 0.17, 0.2, 2.7],
    [-1.5, 0.235, k * 0.32, 0.18, 0.11, 0.12, 2.4],
    [-1.86, 0.18, k * 0.22, 0.09, 0.05, 0.05, 2.2],
  ];
  g.add(loft(POD, [M.red, M.carbon, M.black, M.blue], {
    caps: [2, 0], steps: 12, seg: 64,
    pick: (t, a) => { const s = Math.sin(a); return s < -0.42 ? 1 : s < -0.24 ? 3 : 0; },
  }));
  g.add(seamAround(POD, 0.12, 0.02 - 0.4, PI + 0.4), seamAround(POD, -1.12, -0.4, PI + 0.4), seamAlong(POD, flank(k, 1.05), 0.12, -1.12));
  g.add(...bolts(POD, [0.08, -0.25, -0.6, -1.08].flatMap(x => [[x, flank(k, 1.0)], [x, flank(k, 0.02)]])));
  g.add(decal(POD, -0.36, flank(k, 0.36), 0.86, 0.2, sticker('f1sim', WHITE, 4.3), k > 0));
  // Inlet lip and the radiator core behind it.
  g.add(tube(Array.from({ length: 48 }, (_, i) => onBody(POD, 0.002, (i / 48) * PI * 2).toArray()), 0.006, M.carbon, 160, true));
  for (let i = 0; i < 9; i++) g.add(box(0.006, 0.004, 0.31, M.darkSteel, 0.363, 0.462 + i * 0.0165, k * 0.5));
  for (let i = 0; i < 7; i++) { // cooling louvres
    const x = -0.5 - i * 0.075;
    g.add(box(0.012, 0.012, 0.17 - i * 0.008, M.black, x, 0.612 - i * i * 0.0021 - i * 0.012, k * (0.48 - i * 0.008), 0, 0, 0.25));
  }
  return g;
};

function powerUnit() {
  const g = group();
  g.add(box(0.62, 0.2, 0.26, M.darkSteel, -0.98, 0.32, 0), box(0.56, 0.06, 0.32, M.steel, -0.98, 0.2, 0));
  both(k => {
    const bank = group(box(0.56, 0.15, 0.13, M.steel, 0, 0.1, 0), box(0.58, 0.045, 0.15, M.magnesium, 0, 0.2, 0), box(0.4, 0.006, 0.05, M.blue, 0, 0.225, 0));
    for (let i = 0; i < 3; i++) bank.add(cyl(0.022, 0.022, 0.03, M.black, -0.19 + i * 0.19, 0.235, 0));
    bank.position.set(-0.98, 0.38, k * 0.09); bank.rotation.x = k * 0.62; g.add(bank);
    for (let i = 0; i < 3; i++) { // exhaust primaries into a collector
      const x = -0.79 - i * 0.19;
      g.add(tube([[x, 0.44, k * 0.21], [x - 0.02, 0.38, k * 0.29], [x - 0.1, 0.32, k * 0.3], [-1.36, 0.36 + i * 0.012, k * 0.2], [-1.44, 0.42, k * 0.1]], 0.02, M.heat, 40));
    }
    g.add(cyl(0.045, 0.045, 0.3, M.gold, -0.86, 0.24, k * 0.24, 0, 0, PI / 2));
  });
  // Loom, pipes, fixings and heat foil.
  both(k => {
    g.add(tube([[-0.5, 0.48, k * 0.1], [-0.7, 0.55, k * 0.09], [-1.0, 0.535, k * 0.035], [-1.3, 0.5, k * 0.05], [-1.6, 0.46, k * 0.06], [-2.0, 0.4, k * 0.05]], 0.009, M.black, 70));
    g.add(tube([[-0.5, 0.42, k * 0.17], [-0.62, 0.46, k * 0.2], [-0.8, 0.47, k * 0.215], [-1.2, 0.46, k * 0.2], [-1.42, 0.4, k * 0.13]], 0.007, M.blue, 60));
    g.add(tube([[-0.66, 0.25, k * 0.2], [-0.8, 0.2, k * 0.26], [-1.1, 0.2, k * 0.25], [-1.35, 0.27, k * 0.14]], 0.014, M.steel, 50));
    for (let i = 0; i < 6; i++) g.add(cyl(0.007, 0.007, 0.012, M.steel, -0.73 - i * 0.1, 0.235, k * 0.165, PI / 2, 0, 0, 6));
    for (let i = 0; i < 5; i++) g.add(box(0.012, 0.2, 0.006, M.darkSteel, -1.42 - i * 0.13, 0.33, k * (0.135 - i * 0.014)));
  });
  for (let i = 0; i < 5; i++) g.add(box(0.2, 0.012, 0.41, M.darkSteel, -0.58, 0.24 + i * 0.045, 0));
  // Airbox plenum, turbo, energy store.
  g.add(loft([[-0.68, 0.64, 0, 0.09, 0.05, 0.05, 3], [-0.78, 0.63, 0, 0.12, 0.07, 0.05, 3], [-1.18, 0.6, 0, 0.11, 0.06, 0.05, 3], [-1.26, 0.58, 0, 0.07, 0.04, 0.04, 3]], M.carbon));
  g.add(mesh(new THREE.TorusGeometry(0.075, 0.04, 14, 36), M.steel, -1.42, 0.47, 0, 0, PI / 2), cyl(0.05, 0.03, 0.1, M.darkSteel, -1.38, 0.47, 0, 0, 0, PI / 2));
  g.add(tube([[-1.46, 0.47, 0], [-1.7, 0.47, 0], [-2.2, 0.44, 0]], 0.045, M.heat), tube([[-1.42, 0.55, 0], [-1.36, 0.62, 0], [-1.22, 0.62, 0]], 0.035, M.steel));
  g.add(box(0.2, 0.26, 0.4, M.magnesium, -0.58, 0.33, 0), box(0.012, 0.2, 0.34, M.blue, -0.474, 0.33, 0));
  return g;
}

// A spur gear on a shaft that runs front to back.
function gear(r, wide, mat, x, y, z) {
  const n = Math.round(r * 420), pts = [];
  for (let i = 0; i < n; i++) for (const [at, out] of [[0.02, -0.004], [0.3, -0.004], [0.42, 0.005], [0.72, 0.005], [0.84, -0.004]]) { const a = (i + at) / n * PI * 2; pts.push([Math.cos(a) * (r + out), Math.sin(a) * (r + out)]); }
  const g = plate(pts, wide, mat, { bevel: 0.0012 }); g.rotation.y = PI / 2; return group(g, cyl(r * 0.45, r * 0.45, wide + 0.014, M.darkSteel, 0, 0, 0, 0, 0, PI / 2)).translateX(x).translateY(y).translateZ(z);
}

// The transmission: gear case, driveshafts and fixings. One side is cut open, like a display engine, to show the gears.
function gearbox() {
  const g = group(), alloy = cloneMat(M.magnesium, { color: new THREE.Color(0x8d949f), roughness: 0.5 }), CASE = [[-1.3, 0.33, 0, 0.145, 0.135, 0.135, 3.4], [-1.36, 0.33, 0, 0.135, 0.13, 0.13, 3.4], [-1.78, 0.33, 0, 0.115, 0.125, 0.12, 3.2], [-1.88, 0.325, 0, 0.09, 0.1, 0.1, 3], [-2.16, 0.31, 0, 0.065, 0.08, 0.08, 3]];
  const open = (t, a, x) => x < -1.41 && x > -1.7 && Math.cos(a) > 0.62;
  g.add(loft(CASE, sideBoth(alloy), { skip: open, steps: 14, seg: 96, caps: [0, 0] }));
  // Main shaft and layshaft: each pair of gears meets between them.
  for (const [y, z] of [[0.385, 0.045], [0.275, 0.045]]) g.add(cyl(0.014, 0.014, 0.5, M.steel, -1.55, y, z, 0, 0, PI / 2));
  [0.036, 0.043, 0.05, 0.057, 0.064, 0.07].forEach((r, i) => { const x = -1.435 - i * 0.046; g.add(gear(r, 0.022, i % 2 ? M.gold : M.steel, x, 0.385, 0.045), gear(0.11 - r, 0.022, M.steel, x, 0.275, 0.045)); });
  // Mounting flange, ribs, selector housing, and an oil line along the top.
  g.add(loft([[-1.285, 0.33, 0, 0.165, 0.15, 0.15, 3.4], [-1.305, 0.33, 0, 0.165, 0.15, 0.15, 3.4]], M.darkSteel, { caps: [0, 0] }));
  for (const x of [-1.385, -1.73, -1.8]) g.add(tube(Array.from({ length: 40 }, (_, i) => onBody(CASE, uAt(CASE, x), i / 40 * PI * 2).toArray()), 0.006, alloy, 80, true));
  g.add(...bolts(CASE, [-1.4, -1.5, -1.6, -1.7].flatMap(x => [[x, flank(1, 1.02)], [x, flank(1, -1.02)]])));
  g.add(box(0.2, 0.035, 0.09, M.black, -1.56, 0.465, -0.03), box(0.17, 0.006, 0.05, M.blue, -1.56, 0.485, -0.03), tube([[-1.33, 0.48, 0.05], [-1.5, 0.475, 0.055], [-1.7, 0.465, 0.05], [-1.84, 0.43, 0.03]], 0.008, M.blue, 40));
  both(k => g.add(cyl(0.062, 0.07, 0.05, M.darkSteel, -1.76, 0.36, k * 0.115, PI / 2), cyl(0.045, 0.045, 0.06, M.black, -1.76, 0.36, k * 0.16, PI / 2), rod([-1.76, 0.36, k * 0.08], [-1.76, 0.36, k * 0.62], 0.026, M.darkSteel, 1), cyl(0.04, 0.04, 0.05, M.black, -1.76, 0.36, k * 0.56, PI / 2)));
  return g;
}

function floor() {
  const g = group();
  const half = [[0.82, 0.26], [0.72, 0.56], [0.45, 0.72], [0.1, 0.78], [-0.9, 0.8], [-1.22, 0.74], [-1.36, 0.56], [-1.7, 0.52]];
  const f = plate([...half, ...half.map(([x, z]) => [x, -z]).reverse()], 0.022, M.carbon, { bevel: 0.004 });
  f.rotation.x = PI / 2; f.position.y = 0.075; g.add(f);
  g.add(box(2.3, 0.02, 0.28, M.gold, -0.4, 0.05, 0));
  for (let i = 0; i < 14; i++) both(k => { const b = cyl(0.007, 0.007, 0.003, M.steel, 0.55 - i * 0.13, 0.0815, k * (i < 2 ? 0.55 : 0.71), 0, 0, 0, 10); b.castShadow = false; g.add(b); });
  // Diffuser ramp.
  g.add(loft([[-1.68, 0.078, 0, 0.52, 0.012, 0.012, 12], [-1.95, 0.12, 0, 0.51, 0.01, 0.01, 12], [-2.2, 0.215, 0, 0.5, 0.01, 0.01, 12], [-2.32, 0.29, 0, 0.5, 0.008, 0.008, 12]], M.carbon));
  both(k => {
    for (const z of [0.16, 0.33, 0.5]) { const s = plate([[-1.7, 0.05], [-1.7, 0.078], [-1.95, 0.12], [-2.2, 0.215], [-2.32, 0.3], [-2.34, 0.12], [-2.2, 0.06]], 0.008, M.carbon); s.position.z = k * z; g.add(s); }
    for (let i = 0; i < 4; i++) { // turning vanes at the leading edge
      const v = plate([[0.86 - i * 0.04, 0.06], [0.82 - i * 0.04, 0.2], [0.55 - i * 0.05, 0.15], [0.42 - i * 0.05, 0.08], [0.42 - i * 0.05, 0.06]], 0.008, i === 3 ? M.blue : M.carbon);
      v.position.z = k * (0.33 + i * 0.11); v.rotation.y = k * 0.12; g.add(v);
    }
    g.add(tube([[0.3, 0.1, k * 0.77], [-0.3, 0.11, k * 0.815], [-0.95, 0.12, k * 0.81], [-1.2, 0.12, k * 0.75]], 0.01, M.blue));
  });
  return g;
}

function rearWing() {
  const g = group();
  g.add(wing(0.485, s => ({ x: -2.12, y: 0.79 - 0.035 * (1 - s * s), chord: 0.26, tilt: 0.12 }), M.carbon, { thick: 0.09 }));
  g.add(wing(0.485, () => ({ x: -2.33, y: 0.855, chord: 0.17, tilt: 0.62 }), [M.red], { thick: 0.09 }));
  g.add(wing(0.47, s => ({ x: -2.16, y: 0.5 + 0.03 * s * s, chord: 0.16, tilt: 0.35 }), M.carbon));
  both(k => {
    const e = plate([[-2.06, 0.62], [-2.1, 0.86], [-2.16, 0.96], [-2.48, 0.97], [-2.5, 0.72], [-2.4, 0.52], [-2.36, 0.24], [-2.22, 0.24], [-2.18, 0.5]], 0.008, [M.red, M.carbon], { bevel: 0.003 });
    e.position.z = k * 0.495; g.add(e);
    const t = mesh(new THREE.PlaneGeometry(0.27, 0.09), sticker('PB', WHITE, 3), -2.31, 0.78, k * 0.507, 0, k > 0 ? 0 : PI); t.castShadow = false; g.add(t);
    for (const [x, y] of [[-2.2, 0.64], [-2.42, 0.6], [-2.27, 0.53]]) { const b = cyl(0.006, 0.006, 0.004, M.steel, x, y, k * 0.506, PI / 2, 0, 0, 10); g.add(b); }
    const stripe = box(0.33, 0.05, 0.004, M.blue, -2.32, 0.9, k * 0.503); g.add(stripe);
  });
  g.add(tube([[-1.98, 0.42, 0], [-2.02, 0.7, 0], [-2.12, 0.87, 0], [-2.2, 0.8, 0]], 0.018, M.carbon));
  g.add(loft([[-2.1, 0.33, 0, 0.055, 0.06, 0.06, 3], [-2.32, 0.35, 0, 0.035, 0.05, 0.05, 3]], M.carbon));
  g.add(box(0.05, 0.13, 0.07, M.black, -2.33, 0.36, 0), box(0.012, 0.11, 0.05, new THREE.MeshStandardMaterial({ color: 0xff2a10, emissive: 0xff2a10, emissiveIntensity: 1.2 }), -2.36, 0.36, 0));
  return g;
}

// The big lit buttons, one for each section and in the same order as SECTIONS in main.js.
// Each carries a real race label that hints at where it goes: label, place, cap colour, lettering colour.
export const BUTTONS = [
  ['BOX', -0.0835, 0.046, '#c8141b', '#fff'], ['SOC', -0.0855, 0.004, '#1f4fd0', '#fff'], ['DRINK', -0.0765, -0.038, '#e9ebee', '#15181d'],
  ['MODE', 0.0835, 0.046, '#f0b81c', '#15181d'], ['N', 0.0855, 0.004, '#1f8f55', '#fff'], ['MARK', 0.0765, -0.038, '#e8641b', '#fff'], ['RADIO', 0, -0.0615, '#e9ebee', '#15181d']];
// Everything else on the face is there because a real wheel has it.
const SMALL = [['PL', -0.0632, 0.062, 'red'], ['+10', -0.0632, 0.0405, 'white'], ['-', -0.0632, 0.0195, 'blue'], ['OT', 0.0632, 0.062, 'red'], ['+1', 0.0632, 0.0405, 'white'], ['+', 0.0632, 0.0195, 'blue'],
  ['BB-', -0.108, 0.025, 'dark'], ['BB+', 0.108, 0.025, 'dark'], ['REC', -0.0405, -0.0655, 'blue'], ['OK', 0.0405, -0.0655, 'red']];
const DIALS = [['TYRE', -0.0385, -0.0285, 'red', 0.7], ['STRAT', 0, -0.0235, 'steel', -0.4], ['DIFF', 0.0385, -0.0285, 'blue', -1.1]];
// Where a button is, in the space of the whole wheel part.
export const buttonAt = (i, v) => v.set(BUTTONS[i][1], BUTTONS[i][2], 0.027).applyAxisAngle(V(0, 1, 0), -PI / 2).applyAxisAngle(V(0, 0, 1), -0.25);
// Its screen, shift lights and button caps are small pictures that can be redrawn.
const HEAD = '"Sofia Sans Extra Condensed", "Arial Narrow", sans-serif', again = (t, draw) => { draw(t.image.getContext('2d'), t.image.width, t.image.height); t.needsUpdate = true; };
const write = (c, t, x, y, px, col = '#fff', max, align = 'center', font = HEAD) => { c.textAlign = align; c.textBaseline = 'middle'; c.fillStyle = col; c.font = `${font === HEAD ? 900 : 600} ${px}px ${font}`; c.fillText(t, x, y, max); };
const BODY = '"Sofia Sans", sans-serif';
// The centre screen: a race display at rest, and a signpost when a lit button is pointed at.
const drawSign = (big, small, foot) => (c, w, h) => {
  c.fillStyle = '#070d1f'; c.fillRect(0, 0, w, h); c.fillStyle = '#e01b22'; c.fillRect(0, 0, w, 12);
  write(c, big, w / 2, 135, 190, '#fff', w - 50); write(c, small, w / 2, 256, 52, '#d3dcf2', w - 40, 'center', BODY);
  if (foot) { c.fillStyle = '#e01b22'; c.fillRect(0, h - 70, w, 70); write(c, foot, w / 2, h - 33, 46, '#fff', w - 40, 'center', BODY); }
};
const drawDrive = (gear, speed, foot) => (c, w, h) => {
  c.fillStyle = '#070d1f'; c.fillRect(0, 0, w, h); c.strokeStyle = '#2b3a63'; c.lineWidth = 4;
  c.strokeRect(218, 14, 224, 296); for (const [x, y] of [[12, 14], [12, 166], [454, 14], [454, 166]]) c.strokeRect(x, y, 194, 144);
  write(c, gear, w / 2, 172, 300, '#fff');
  for (const [t, v, x, y, col] of [['km/h', speed, 109, 14, '#fff'], ['Battery', '94%', 109, 166, '#5b92ff'], ['Start', `P${START}`, 551, 14, '#fff'], ['Brakes', '56.5', 551, 166, '#ff5a60']]) { write(c, t, x, y + 32, 32, '#9aa8c4', 180, 'center', BODY); write(c, v, x, y + 94, 88, col, 180); }
  write(c, foot, w / 2, h - 37, 44, '#d3dcf2', w - 30, 'center', BODY);
};
const drawLamps = on => (c, w, h) => { c.fillStyle = '#0b0c0f'; c.fillRect(0, 0, w, h); for (let i = 0; i < 11; i++) { c.fillStyle = i < on ? ['#e8eaee', '#ff3b43', '#5b92ff'][Math.floor(i / 4)] : '#24272d'; c.beginPath(); c.arc(w * (i + 0.5) / 11, h / 2, h * 0.32, 0, 7); c.fill(); } };
const drawCaps = lit => (c, w) => BUTTONS.forEach(([t, , , col, ink], i) => {
  const s = w / 4, x = (i % 4) * s + s / 2, y = Math.floor(i / 4) * s + s / 2, on = i === lit, disc = (r, f) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  c.fillStyle = '#0c0d10'; c.fillRect(x - s / 2, y - s / 2, s, s);
  disc(s / 2 - 2, on ? '#ffffff' : '#c9d2e2'); disc(s / 2 - (on ? 24 : 13), '#0c0d10'); disc(s / 2 - (on ? 32 : 24), col); // a ring of light marks the ones you can press
  write(c, t, x, y + 5, t.length > 4 ? 84 : t.length > 1 ? 104 : 150, ink, s - 70);
  if (lit >= 0 && !on) disc(s / 2, 'rgba(8,9,12,.68)'); // the others go dark, so the chosen one stands out
});
// Printed labels and scales, drawn straight on to the carbon.
const drawPrint = (c, w, h) => {
  const X = x => (x / 0.26 + 0.5) * w, Y = y => (0.5 - y / 0.18) * h, u = w / 0.26;
  for (const [t, x, y] of SMALL) write(c, t, X(x), Y(y - 0.0094), 0.0056 * u, '#e4e8ef');
  for (const [t, x, y] of DIALS) {
    c.strokeStyle = '#e4e8ef'; c.lineWidth = 0.0005 * u;
    for (let i = 0; i < 10; i++) { const a = -2.35 + i * 0.5222, r = 0.0143; write(c, i + 1, X(x + Math.sin(a) * r), Y(y + Math.cos(a) * r), 0.0044 * u, '#e4e8ef'); }
    write(c, t, X(x), Y(y - 0.0162), 0.0056 * u, '#ffffff');
  }
  write(c, 'PARTH BOROLE', X(0), Y(0.0828), 0.0052 * u, '#e4e8ef');
};
export const dash = {
  picture: canvasTexture(660, 390, drawDrive('N', 0, 'Ready')), lamps: canvasTexture(440, 46, drawLamps(11)), caps: canvasTexture(1024, 512, drawCaps(-1)), print: canvasTexture(1820, 1260, drawPrint),
  sign(...t) { again(this.picture, drawSign(...t)); }, drive(...t) { again(this.picture, drawDrive(...t)); }, lights(n) { again(this.lamps, drawLamps(n)); }, press(i) { again(this.caps, drawCaps(i)); },
};

// Built facing -x, towards the driver, with its centre at the origin.
function steeringWheel() {
  const g = group();
  const s = plate([[-0.13, 0.055], [-0.09, 0.085], [0, 0.088], [0.09, 0.085], [0.13, 0.055], [0.128, -0.02], [0.1, -0.075], [0.05, -0.085], [0, -0.08], [-0.05, -0.085], [-0.1, -0.075], [-0.128, -0.02]], 0.022, M.carbon, { smooth: true, bevel: 0.004 });
  g.add(s);
  both(k => g.add(tube([[k * 0.105, 0.078, 0], [k * 0.142, 0.055, 0.004], [k * 0.15, 0, 0.006], [k * 0.135, -0.055, 0.004], [k * 0.1, -0.082, 0]], 0.019, M.rubber)));
  // Seen from the seat: a bright edge round the plate, stitching on the grips, and shift paddles behind.
  const rim = [[-0.13, 0.055], [-0.09, 0.085], [0, 0.088], [0.09, 0.085], [0.13, 0.055], [0.128, -0.02], [0.1, -0.075], [0.05, -0.085], [0, -0.08], [-0.05, -0.085], [-0.1, -0.075], [-0.128, -0.02]];
  g.add(tube(rim.map(([x, y]) => [x * 0.955, y * 0.94, 0.0135]), 0.0012, M.steel, 160, true));
  both(k => {
    const grip = new THREE.CatmullRomCurve3([[k * 0.105, 0.078, 0.0175], [k * 0.137, 0.055, 0.0215], [k * 0.144, 0, 0.0235], [k * 0.13, -0.055, 0.0215], [k * 0.098, -0.08, 0.0175]].map(p => V(...p)));
    for (let i = 1; i < 24; i++) { const p = grip.getPointAt(i / 24), q = grip.getTangentAt(i / 24); g.add(box(0.007, 0.0013, 0.0013, M.red, p.x, p.y, p.z, 0, 0, Math.atan2(q.y, q.x) + PI / 2 + 0.35 * k)); }
    g.add(plate([[k * 0.05, 0.03], [k * 0.125, 0.05], [k * 0.165, 0.035], [k * 0.165, -0.02], [k * 0.12, -0.03], [k * 0.05, 0]], 0.004, M.carbon).translateZ(-0.03));
  });
  const face = (t, w, h, x, y, z) => { const m = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t }), x, y, z); m.castShadow = false; g.add(m); };
  g.add(box(0.116, 0.086, 0.012, M.black, 0, 0.037, 0.0125));
  face(dash.picture, 0.105, 0.062, 0, 0.032, 0.0192); face(dash.lamps, 0.105, 0.011, 0, 0.0715, 0.0192);
  const print = mesh(new THREE.PlaneGeometry(0.26, 0.18), new THREE.MeshStandardMaterial({ map: dash.print, transparent: true, depthWrite: false, roughness: 0.6, emissive: 0xffffff, emissiveMap: dash.print, emissiveIntensity: 0.25 }), 0, 0, 0.0154); print.castShadow = false; g.add(print);
  // The big lit buttons share one picture for their caps.
  const cap = new THREE.MeshStandardMaterial({ map: dash.caps, emissiveMap: dash.caps, emissive: 0xffffff, emissiveIntensity: 0.45, roughness: 0.4 });
  BUTTONS.forEach(([, x, y], i) => {
    const disc = new THREE.CircleGeometry(0.0132, 40), U = disc.attributes.uv;
    for (let k = 0; k < U.count; k++) U.setXY(k, (i % 4 + U.getX(k)) / 4, 1 - (Math.floor(i / 4) + 1 - U.getY(k)) / 2);
    const top = mesh(disc, cap, x, y, 0.0262); top.castShadow = false;
    g.add(cyl(0.0137, 0.0137, 0.011, M.dark, x, y, 0.0205, PI / 2, 0, 0, 40), cyl(0.0158, 0.0166, 0.004, M.magnesium, x, y, 0.0165, PI / 2, 0, 0, 40), top);
  });
  const tint = { red: M.red, white: M.white, blue: M.blue, dark: M.darkSteel, steel: M.steel };
  for (const [, x, y, col] of SMALL) g.add(cyl(0.0054, 0.0062, 0.003, M.magnesium, x, y, 0.0165, PI / 2, 0, 0, 24), cyl(0.0039, 0.0043, 0.007, tint[col], x, y, 0.0195, PI / 2, 0, 0, 24));
  for (const [, x, y, col, at] of DIALS) { // a knurled knob with a pointer
    const knob = group(cyl(0.0092, 0.0102, 0.009, tint[col], 0, 0, 0.0045, PI / 2, 0, 0, 40), cyl(0.0074, 0.0078, 0.004, M.dark, 0, 0, 0.0105, PI / 2, 0, 0, 40), box(0.0016, 0.0085, 0.0012, M.white, 0, 0.0036, 0.0129));
    for (let i = 0; i < 20; i++) { const a = i * PI / 10; knob.add(box(0.0012, 0.0014, 0.0085, M.dark, Math.cos(a) * 0.0098, Math.sin(a) * 0.0098, 0.0047, 0, 0, a)); }
    knob.position.set(x, y, 0.015); knob.rotation.z = -at; g.add(knob);
  }
  // Thumb rollers at the edge of each grip, and the bolts that hold the face on.
  both(k => {
    const roll = group(box(0.0085, 0.021, 0.004, M.black, 0, 0, 0), cyl(0.0075, 0.0075, 0.0048, k > 0 ? M.red : M.blue, 0, 0, 0.0005, 0, 0, PI / 2, 28));
    for (let i = 0; i < 14; i++) { const a = i * PI / 7; roll.add(box(0.0052, 0.001, 0.001, M.black, 0, Math.sin(a) * 0.0076, 0.0005 + Math.cos(a) * 0.0076)); }
    roll.position.set(k * 0.1075, -0.018, 0.0165); g.add(roll);
    for (const [x, y] of [[0.06, 0.0795], [0.0265, -0.0745], [0.098, 0.067]]) g.add(cyl(0.0022, 0.0022, 0.002, M.steel, k * x, y, 0.016, PI / 2, 0, 0, 6));
    g.add(box(0.05, 0.022, 0.006, M.steel, k * 0.1, 0.03, -0.022, 0, k * 0.2));
  });
  g.add(cyl(0.028, 0.03, 0.07, M.darkSteel, 0, 0, -0.045, PI / 2));
  g.rotation.set(0, -PI / 2, 0);
  const hold = group(g); hold.rotation.z = -0.25;
  return group(hold);
}

export function buildCar() {
  const parts = {
    wing: frontWing(), chassis: chassis(), cover: engineCover(), podL: sidepod(1), podR: sidepod(-1),
    engine: powerUnit(), gearbox: gearbox(), floor: floor(), rear: rearWing(), steering: steeringWheel(),
  };
  parts.steering.position.set(0.44, 0.63, 0);
  for (const [name, x, k, z, w] of [['fl', 1.74, 1, 0.83, 0.3], ['fr', 1.74, -1, 0.83, 0.3], ['rl', -1.76, 1, 0.81, 0.39], ['rr', -1.76, -1, 0.81, 0.39]]) {
    const g = wheel(w); g.rotation.y = k > 0 ? 0 : PI; g.position.set(x, 0.362, k * z); parts[name] = g;
  }
  Object.values(parts).forEach(bake);
  const car = group(...Object.values(parts));
  return { car, parts };
}
