// Close-up surfaces for the circuit: asphalt, kerbs, grass, gravel, forest floor and needles.
// Detail comes from one small noise picture, read at several sizes, so there is nothing to download.
import * as THREE from 'three';

// Red: fine stones. Green: soft clouds. Both repeat without a seam.
export function noisePicture() {
  const n = 256, d = new Uint8Array(n * n * 4), rnd = (() => { let s = 11; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  const cloud = new Float32Array(n * n); let sum = 0;
  for (let step = 64, amp = 1; step >= 2; step /= 2, amp *= 0.55) {
    const m = n / step, g = Float32Array.from({ length: m * m }, rnd); sum += amp;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = Math.floor(x / step), b = Math.floor(y / step); let u = x / step - a, v = y / step - b; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const G = (i, j) => g[(j % m) * m + i % m]; cloud[y * n + x] += amp * ((G(a, b) * (1 - u) + G(a + 1, b) * u) * (1 - v) + (G(a, b + 1) * (1 - u) + G(a + 1, b + 1) * u) * v); }
  }
  const stone = new Float32Array(n * n);
  for (let k = 0; k < 5200; k++) { const x = rnd() * n, y = rnd() * n, r = 1.1 + rnd() * 1.9, h = 0.35 + rnd() * 0.65; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const px = Math.floor(x) + i, py = Math.floor(y) + j, q = 1 - ((px + 0.5 - x) ** 2 + (py + 0.5 - y) ** 2) / (r * r); if (q > 0) { const at = ((py + n) % n) * n + (px + n) % n; stone[at] = Math.max(stone[at], h * Math.sqrt(q)); } } }
  for (let i = 0; i < n * n; i++) { d[i * 4] = 255 * stone[i]; d[i * 4 + 1] = 255 * Math.max(0, Math.min(1, (cloud[i] / sum - 0.5) * 1.7 + 0.5)); d[i * 4 + 2] = 255 * rnd(); d[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 2; t.needsUpdate = true; return t;
}

// `track` holds, for each point: metres off the centre line, metres off the car's line, metres round the lap.
// `spot` holds: braking, cornering, and whether the edge here is plain grass.
const VARY = 'varying vec3 vW, vTrack, vSpot;';
// Grass, stones and leaves have no shine, so they use a simpler light: the sun, plus a glow from sky above and ground below.
const SOFT = `#if defined( RE_IndirectDiffuse )
  irradiance += mix(vec3(.62, .55, .42), vec3(1.5, 1.42, 1.5), .5 + .5 * dot(normal, normalize(viewMatrix[1].xyz)));
#endif`;
const soften = s => { s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_maps>', SOFT).replace('#include <envmap_fragment>', ''); };
function dress(m, name, noise, code, bump = '') {
  m.onBeforeCompile = s => {
    s.uniforms.noise = { value: noise }; if (m.isMeshLambertMaterial) soften(s);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec3 track, spot; ${VARY}`).replace('#include <begin_vertex>', '#include <begin_vertex>\n vW = (modelMatrix * vec4(position, 1.)).xyz; vTrack = track; vSpot = spot;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D noise; ${VARY}\n#define N(p) texture2D(noise, p)\nfloat hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 4375.5); }`)
      .replace(m.isMeshLambertMaterial ? '#include <color_fragment>' : '#include <roughnessmap_fragment>', `${m.isMeshLambertMaterial ? '#include <color_fragment>' : '#include <roughnessmap_fragment>'}\n float away = length(vViewPosition), close = 1. - smoothstep(9., 48., away); vec3 c = diffuseColor.rgb;\n ${code}\n diffuseColor.rgb = c;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n ${bump}`);
  };
  m.customProgramCacheKey = () => 'track-' + name; return m;
}
// Tilts the surface by the slope of the stones, near the camera only.
const RELIEF = (size, deep) => `if (length(vViewPosition) < 22.) { vec2 q = vW.xz * ${size}; float e = .006, h = N(q).r, a = N(q + vec2(e, 0.)).r - h, b = N(q + vec2(0., e)).r - h; normal = normalize(normal - (viewMatrix * vec4(a, 0., b, 0.)).xyz * ${deep} * (1. - smoothstep(3., 22., length(vViewPosition)))); }`;

export function surfaces() {
  const noise = noisePicture(), std = o => new THREE.MeshStandardMaterial({ roughness: 0.95, ...o }), matt = o => new THREE.MeshLambertMaterial(o);
  return {
    noise,
    asphalt: dress(std({ color: 0xffffff, roughness: 0.9 }), 'asphalt', noise, `
      float w = vTrack.x, L = vTrack.y, d = vTrack.z, edge = abs(w); vec2 q = vW.xz;
      vec4 fine = away < 50. ? N(q * 1.25) : vec4(.4, .5, .5, 1.), mid = away < 90. ? N(q * .27 + .3) : fine; float big = N(q * .021).g, soft = N(q * .09 + .6).g;
      // Grass creeps over the edge of the road unevenly.
      if (vSpot.z > .5 && edge > 4.45 && edge > 4.52 + (N(vec2(d * .11, sign(w) * .3)).g - .3) * .5 + (fine.g - .5) * .16) discard;
      c = vec3(.058, .069, .077) * (.74 + .5 * big) * (.88 + .24 * soft);
      c *= mix(1., .5 + 1.05 * fine.r, close); c += vec3(.075, .077, .08) * smoothstep(.74, .95, fine.r) * close;
      // Repairs: some slabs are newer and darker, with a sealed join round them.
      vec2 slab = vec2(d / 23., (w + 4.6) / 3.07), id = floor(slab), in1 = fract(slab); float h = hash(id), rim = min(min(in1.x, 1. - in1.x) * 23., min(in1.y, 1. - in1.y) * 3.07);
      if (h > .8 && vSpot.y < .35) { c *= .76; c = mix(vec3(.02), c, smoothstep(.02, .055 + away * .0015, rim)); }
      float join = abs(w - .12 + (soft - .5) * .12); c *= .7 + .3 * smoothstep(.012, .03 + away * .001, join);
      if (away < 45. && big > .52) { float crack = abs(N(q * .055 + .15).g - .5) + (fine.g - .5) * .012; c *= 1. - .6 * (1. - smoothstep(.002, .008, crack)) * smoothstep(.52, .62, big) * (1. - smoothstep(12., 45., away)); }
      // Rubber on the line the cars take, streaks into the braking zones, and crumbs beside it.
      float band = exp(-pow(abs(L) / 1.25, 3.)), run = N(vec2(L * .35, d * .006)).g;
      c *= 1. - band * (.3 + .35 * run) * (.65 + .35 * vSpot.y); roughnessFactor = 1. - .12 * band * (.5 + run);
      if (vSpot.x + vSpot.y > .04 && abs(L) < 2.6) { float tyre = 1. - smoothstep(.1, .2, abs(abs(L + (N(vec2(d * .004, .7)).g - .5) * 1.6) - .79)), on = smoothstep(.5, .6, N(vec2(d * .009, floor(L) * .13 + .2)).g);
      c *= 1. - .62 * tyre * on * max(vSpot.x, vSpot.y * .6); }
      float crumbs = smoothstep(1.5, 2.3, abs(L)) * (1. - smoothstep(3.2, 4.3, abs(L))) * vSpot.y; c *= 1. - .8 * crumbs * step(.8, mid.r) * smoothstep(.4, .6, soft) * close;
      c = mix(c, vec3(.105, .09, .066), .5 * smoothstep(3.9, 4.6, edge + (soft - .5) * .9));
      // White lines, scuffed.
      float line = smoothstep(4.255, 4.265 + away * .0006, edge) * (1. - smoothstep(4.445, 4.455 + away * .0006, edge)), worn = smoothstep(.2, .42, mid.g * .55 + fine.r * .25 + soft * .3);
      c = mix(c, vec3(.62, .62, .6) * (.8 + .3 * fine.g), line * (.35 + .65 * worn) * (1. - .5 * vSpot.y * step(.62, run)));
    `, RELIEF('1.25', '.42')),
    kerb: dress(std({ color: 0xffffff, roughness: 0.75 }), 'kerb', noise, `
      float d = vTrack.z, u = vTrack.x; vec2 q = vW.xz; vec4 fine = N(q * 1.1), mid = N(q * .31); float big = N(q * .05).g;
      float s = fract(d / 2.4), aa = fwidth(d / 2.4) + .001, r = smoothstep(0., aa, s) * (1. - smoothstep(.5, .5 + aa, s));
      vec3 bare = vec3(.26, .25, .235) * (.75 + .5 * fine.r); c = mix(vec3(.68, .67, .64), vec3(.46, .022, .028), r) * (.82 + .3 * mid.g);
      c = mix(c, bare, smoothstep(.56, .74, mid.g * .6 + fine.g * .25 + big * .25) * .8);
      float marks = smoothstep(.52, .7, N(vec2(u * .5 + .1, d * .008)).g) * (1. - smoothstep(.35, .95, u)); c *= 1. - .72 * marks; c *= .8 + .2 * smoothstep(0., .06, u);
      roughnessFactor = 1. - .1 * mid.g;
    `, RELIEF('1.1', '.2')),
    runoff: dress(matt({ color: 0xffffff }), 'runoff', noise, `
      vec2 q = vW.xz; vec4 fine = N(q * 1.1); float big = N(q * .035).g, d = vTrack.z; c = vec3(.125, .13, .14) * (.75 + .5 * big) * mix(1., .6 + .8 * fine.r, close);
      c *= 1. - .55 * smoothstep(.55, .66, N(vec2(vTrack.x * .22, d * .007)).g) * smoothstep(.4, .7, N(vec2(d * .013, .4)).g);
    `, RELIEF('1.1', '.3')),
    gravel: dress(matt({ color: 0xffffff }), 'gravel', noise, `
      vec2 q = vW.xz; vec4 fine = away < 50. ? N(q * .8) : vec4(.4, .5, .5, 1.), mid = N(q * .23); float rake = sin((vTrack.x + (N(q * .06).g - .5) * .5) * 15.);
      c = mix(vec3(.33, .285, .215), vec3(.47, .425, .34), mid.g) * mix(1., .45 + 1.1 * fine.r, close) * (1. + .2 * rake * (1. - smoothstep(14., 60., away))); c *= .85 + .3 * N(q * .03).g;
    `, RELIEF('.8', '.9')),
    grass: dress(matt({ color: 0xffffff }), 'grass', noise, `
      vec2 q = vW.xz; vec4 fine = away < 50. ? N(q * vec2(1.4, .9)) : vec4(.4, .5, .5, 1.), mid = N(q * .2); float big = N(q * .018).g, mown = .5 + .5 * sin(vTrack.z * .52);
      c = mix(vec3(.075, .125, .026), vec3(.15, .19, .05), mid.g * .6 + big * .4) * (.93 + .12 * smoothstep(.35, .65, mown)); c = mix(c, vec3(.2, .175, .09), .5 * smoothstep(.55, .8, big * .5 + mid.g * .55));
      c *= mix(1., .5 + .6 * fine.b + .5 * fine.g, close); c = mix(c, vec3(.15, .115, .07) * (.7 + .5 * fine.r), .75 * (1. - smoothstep(.0, .55, abs(vTrack.x) - 4.5 + (mid.g - .5) * .9)) * vSpot.z);
    `),
    // Open ground, turning into painted forest where `spot.x` is 1.
    land: dress(matt({ vertexColors: true }), 'land', noise, `
      vec2 q = vW.xz; float rough = vSpot.x > .02 && vSpot.x < .98 ? (N(q * .014).g - .5) * .9 : 0., woody = smoothstep(.3, .7, vSpot.x + rough); vec3 field = vec3(0.), wood = vec3(0.);
      if (woody < 1.) { float patchy = N(q * .018).g, m2 = N(q * .2).g; field = mix(vec3(.075, .125, .026), vec3(.15, .19, .05), m2 * .6 + patchy * .4); field = mix(field, vec3(.2, .175, .09), .5 * smoothstep(.55, .8, patchy * .5 + m2 * .55)) * (away < 48. ? mix(1., .6 + .8 * N(q * .5).g, close) : 1.) * (1. - .5 * vSpot.y); }
      if (woody > 0.) { float crown = N(q * .021).r * .65 + N(q * .052 + .4).r * .45; vec4 wide = N(q * .0055); wood = mix(vec3(.012, .026, .014), mix(vec3(.05, .1, .036), vec3(.1, .14, .042), smoothstep(.35, .75, wide.g)), crown) * (.6 + .85 * N(q * .008).g); }
      c = mix(field, wood, woody);
    `, `if (vSpot.x > .3 && length(vViewPosition) < 380.) { vec2 q = vW.xz * .021; float e = .008, h = N(q).r; vec2 g = vec2(N(q + vec2(e, 0.)).r, N(q + vec2(0., e)).r) - h; normal = normalize(normal - (viewMatrix * vec4(g.x, 0., g.y, 0.)).xyz * 1.6 * vSpot.x); }`),
  };
}

// Leaves and grass are lit the same from both sides.
const EVEN = 'vec3 normal = normalize(vNormal), nonPerturbedNormal = normal;';
export function blades() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); m.onBeforeCompile = s => { soften(s); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', EVEN); }; m.customProgramCacheKey = () => 'blades'; return m;
}

// Leaves: ragged at the tips, darker inside, and gone before they reach the drone's lens.
export function foliage(noise, eye, ragged, round = false) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: ragged ? THREE.DoubleSide : THREE.FrontSide });
  m.onBeforeCompile = s => {
    soften(s); s.uniforms.eye = eye; s.uniforms.noise = { value: noise };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 eye; attribute float tip; varying float vTip; varying vec3 vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vTip = tip; vL = position + instanceMatrix[3].xyz; transformed *= smoothstep(7., 15., distance(instanceMatrix[3].xyz + vec3(0., 5., 0.), eye));');
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', EVEN).replace('#include <common>', '#include <common>\nuniform sampler2D noise; varying float vTip; varying vec3 vL;').replace('#include <color_fragment>', `#include <color_fragment>
      { vec4 a = texture2D(noise, vec2(vL.x + vL.z, vL.y) * .33), b = texture2D(noise, vec2(vL.x - vL.z, vL.y * 1.4) * .85);
        ${round ? 'if (vTip > .3 && abs(dot(normalize(vNormal), normalize(vViewPosition))) < .12 + .75 * a.r * b.g) discard;' : ragged ? 'if (vTip > .55 + .75 * b.g * a.g + .2 * b.r) discard;' : ''} diffuseColor.rgb *= .5 + .55 * a.g + .55 * b.r; }`);
  };
  m.customProgramCacheKey = () => 'leaf' + ragged + round; return m;
}
