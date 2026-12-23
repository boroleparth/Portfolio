const $ = s => document.querySelector(s);

// What each part opens. Change the pairing here.
// `cam` and `at` are the camera position and what it looks at; `move` shifts car parts while it is open.
const LIFT = [0, 0.85, 0];
const SECTIONS = [
  { id: 'engine', say: 'Predicts F1 races', bubble: 'carbon', part: 'Engine', title: 'f1sim', text: 'Formula 1 race and championship predictions, from a lap-by-lap simulator fitted to real results.', link: 'https://boroleparth.github.io/test-motorsport-project/', go: 'Open f1sim',
    pick: ['engine', 'cover', 'podL', 'podR'], glow: ['engine', 'cover', 'podL', 'podR'], lit: ['engine'], pin: [-0.72, 0.95, 0], cam: [-0.1, 2.0, 2.5], at: [-1.05, 0.62, 0],
    move: { cover: [-0.3, 1.15, -0.3], podL: [0.1, 0, 0.95], podR: [0, 0, -0.6], engine: [0, 0.12, 0] } },
  { id: 'gearbox', say: 'Picks PC parts that fit', bubble: 'carbon', part: 'Transmission', title: 'PC Harmony', text: 'Pick PC parts that work together. See compatibility and bottlenecks, and get balanced builds.', link: 'https://boroleparth.github.io/CPU-part-project/', go: 'Open PC Harmony',
    pick: ['gearbox'], glow: ['gearbox', 'cover'], pin: [-1.85, 0.6, 0.1], cam: [-1.1, 1.6, 1.95], at: [-1.56, 0.86, 0],
    move: { cover: [0.1, 1.15, -0.2], rear: [-0.55, 0.1, 0], gearbox: [0, 0.6, 0.12], rl: [0, 0, 0.5] } },
  { id: 'steering', say: 'A party game for phones', bubble: 'wheel', part: 'Steering wheel', code: 'STR', title: 'Gameshow', text: 'Everyone gets a weird question. Someone got a different one. A party game for 4 to 20 phones.', link: 'https://boroleparth.github.io/Gameshow/', go: 'Open Gameshow',
    pick: ['steering'], pin: [0.4, 0.74, 0], cam: [2.0, 1.75, 0.5], at: [0.44, 1.5, 0], move: { steering: [0, 0.87, 0] }, turn: Math.PI, scale: 2.1 },
  { id: 'wing', say: 'What I work with', bubble: 'carbon', part: 'Front wing', title: 'Skills', text: 'The skills list is coming soon.',
    pick: ['wing'], pin: [2.62, 0.24, 0.45], cam: [4.5, 1.25, 1.9], at: [2.75, 0.3, 0], move: { wing: [0.55, 0.06, 0] } },
  { id: 'helmet', say: 'Who I am', bubble: 'visor', part: 'Helmet', title: 'About Parth', text: 'Ride along for a lap of Spa. The car stops at seven corners, and each one tells part of the story.', act: 'Drive memory lane',
    pick: ['helmet'], pin: [1.0, 1.6, -2.25], cam: [2.2, 1.65, -1.15], at: [1.0, 1.36, -2.25], move: {} },
  { id: 'data', say: 'Computer-science lessons', bubble: 'monitor', part: 'Telemetry screens', title: 'Learn-bettR', text: 'A reels-style feed of computer-science lessons and reviews.', note: 'Accounts are invite-only.', link: 'https://boroleparth.github.io/Learn-bettR/', go: 'Open Learn-bettR',
    pick: ['data'], pin: [-4.0, 2.35, -1.2], cam: [0.75, 2.05, 0.2], at: [-4.0, 1.9, 0], move: {} },
  { id: 'radio', say: 'How to reach me', bubble: 'radio', part: 'Radio headset', title: 'Contact', text: 'GitHub is the best place to find Parth for now.', link: 'https://github.com/boroleparth', go: 'GitHub: boroleparth',
    pick: ['radio'], pin: [-3.48, 1.5, 1.12], cam: [-2.35, 1.62, 1.75], at: [-3.48, 1.32, 1.12], move: {} },
];
// The tyre rack isn't a section: it starts the race (race.js).
const SPOTS = [...SECTIONS, { id: 'race', bubble: 'tyre', part: 'Tyres', title: 'Go racing', pick: ['rack'], pin: [-2.1, 1.95, -3.2], move: {} }];
const APART = { cover: [-0.1, 1.05, 0], podL: [0, 0.12, 0.62], podR: [0, 0.12, -0.62], engine: [-0.05, 0.42, 0], gearbox: [-0.42, 0.3, 0], wing: [0.75, 0.1, 0], rear: [-0.75, 0.3, 0], chassis: [0.15, 0.36, 0], steering: [0.15, 0.95, 0], fl: [0, 0, 0.75], fr: [0, 0, -0.75], rl: [0, 0, 0.75], rr: [0, 0, -0.75] };
const VIEWS = { home: [[6.7, 2.5, 4.3], [0, 0.98, -0.2]], apart: [[7.6, 3.1, 4.9], [0, 0.85, -0.1]], front: [[7.4, 1.5, 0.01], [0, 0.85, 0]], side: [[0.1, 1.4, 6.6], [0, 0.8, 0]], top: [[0, 10, 0.01], [0, 0, 0]], rear: [[-5.4, 1.9, 1.9], [0, 0.6, 0]] };

// Buttons work with or without 3D.
const card = $('#card');
let open = -1, fly = () => {}, wake = () => {}, onShow = () => {}, race = null, seat = null, goRacing = () => {}, climbOut = () => {}, lap = null, openLap = () => stories();
function show(i, focus = true) {
  if (i >= SECTIONS.length) return goRacing();
  const from = open;
  open = i; setHover(-1); if (i !== from) onShow(i);
  document.body.classList.toggle('open', i >= 0);
  card.hidden = i < 0;
  if (i >= 0) {
    const s = SECTIONS[i], a = card.querySelector('.go');
    card.querySelector('.part').textContent = s.part;
    card.querySelector('h1').textContent = s.title;
    card.querySelector('.text').textContent = s.text;
    card.querySelector('.note').textContent = s.note ?? '';
    card.querySelector('.note').hidden = !s.note;
    a.hidden = !s.link; a.style.display = s.link ? '' : 'none'; $('#act').hidden = !s.act; $('#act').textContent = s.act ?? '';
    if (s.link) { a.href = s.link; a.textContent = s.go; }
    $('#back').textContent = seat?.on ? 'Close' : 'Garage';
    if (focus) card.querySelector('h1').focus({ preventScroll: true });
    if (seat?.on) wake(); else fly(s.cam, s.at);
  } else if (seat?.on) { wake(); document.querySelector(`#seat [data-i="${from}"]`)?.focus({ preventScroll: true }); }
  else { fly(...VIEWS.home); if (from >= 0) document.querySelector(`#pins [data-i="${from}"]`)?.focus({ preventScroll: true }); }
}
$('#list').innerHTML = SECTIONS.map((s, i) => `<button data-i="${i}">${s.title}</button>`).join('');
// The moving detail in each bubble; its look lives in the page's styles.
const many = (list, f) => list.map(f).join('');
const ART = {
  wheel: `<span class="leds">${many(['#e8eaee', '#e8eaee', '#e8eaee', '#ff3b43', '#ff3b43', '#ff3b43', '#5b92ff', '#5b92ff', '#5b92ff'], (c, n) => `<i style="--n:${n};--c:${c}"></i>`)}</span>`,
  carbon: '<span class="bolts"><i></i><i></i></span>',
  visor: '<span class="glint"></span>',
  monitor: '<svg viewBox="0 0 200 26" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M0 20H18L26 6H52L58 17 66 9 74 14H92L100 22H112L122 4H150L156 12 164 7 172 18H200"/></svg>',
  radio: `<span class="bars">${many([0.35, 0.7, 0.5, 1, 0.65, 0.9, 0.4, 0.75, 0.3], (h, n) => `<i style="--n:${n};--h:${h}"></i>`)}</span>`,
  tyre: '<span class="ring"></span>',
};
$('#pins').innerHTML = many(SPOTS, (s, i) => `<button data-i="${i}" data-bubble="${s.bubble}" aria-label="${s.part}: ${s.title}"><span class="tag"><span class="in">${ART[s.bubble]}${s.code ? `<span class="code">${s.code}</span>` : ''}<span class="name">${s.part}</span><span class="what">${s.title}</span></span></span></button>`);

$('#seat').innerHTML = many(SECTIONS, (s, i) => `<button data-i="${i}" aria-label="${s.title}"></button>`);

// Which bubble is showing. The page works without 3D, so the 3D code only listens in through `onHover`.
let hover = -1, next = -1, wait = 0, touch = false, onHover = () => {};
const pins = [...document.querySelectorAll('#pins button')];
function setHover(i) {
  clearTimeout(wait); next = i;
  if (i === hover) return;
  hover = i; pins.forEach((b, k) => b.classList.toggle('on', k === i)); onHover(i);
}
// Small delays: crossing another part on the way to a bubble doesn't snatch it away.
function aim(i) {
  if (i === next) return;
  next = i; clearTimeout(wait);
  if (i !== hover) wait = setTimeout(setHover, i < 0 ? 380 : hover < 0 ? 60 : 200, i);
}
addEventListener('pointerdown', e => { touch = e.pointerType !== 'mouse'; }, true);
pins.forEach((b, i) => {
  b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') setHover(i); });
  b.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && hover === i) aim(-1); });
  b.addEventListener('focus', () => { if (b.matches(':focus-visible')) setHover(i); });
  b.addEventListener('blur', () => { if (hover === i) aim(-1); });
});

for (const el of [$('#list'), $('#pins')]) el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const i = +b.dataset.i; if (touch && el.id === 'pins' && hover !== i) setHover(i); else show(i); });
$('#act').onclick = () => openLap();
// Without 3D, Memory lane is a plain list of its seven stories.
async function stories() {
  const { MEMORIES, fill } = await import('./memories.js'), box = $('#stories');
  box.querySelector('ol').replaceChildren(...MEMORIES.map(m => { const li = document.createElement('li'), part = document.createElement('div'), name = document.createElement('p'); name.textContent = m.corner; fill(part, m); li.append(name, part); return li; }));
  document.body.classList.add('reading'); box.querySelector('h1').focus();
}
$('#stories button').onclick = () => { document.body.classList.remove('reading'); $('#act').focus(); };
$('#back').onclick = () => show(-1);
$('#next').onclick = () => show((open + 1) % SECTIONS.length);
$('#prev').onclick = () => show((open + SECTIONS.length - 1) % SECTIONS.length);
addEventListener('keydown', e => { if (lap?.on) return lap.key(e); if (e.key !== 'Escape') return; if (document.body.classList.contains('reading')) $('#stories button').click(); else if (menuOpen()) { menu(false); dashes.focus(); } else if (race?.on) race.leave(); else if (open >= 0) show(-1); else if (seat?.on) climbOut(); });

// The menu stays open while trying out views, and closes for anything that leaves the garage view.
const dashes = $('#dashes'), menu = on => dashes.setAttribute('aria-expanded', on), menuOpen = () => dashes.getAttribute('aria-expanded') === 'true';
dashes.onclick = () => menu(!menuOpen());
$('#menu').addEventListener('click', e => { const b = e.target.closest('button'); if (b && (!b.dataset.v && b.id !== 'apart' || matchMedia('(max-width:760px)').matches)) menu(false); });
addEventListener('pointerdown', e => { if (menuOpen() && !e.target.closest('#menu,#dashes')) menu(false); });

start().catch(err => { console.error(err); document.body.classList.add('flat'); });

async function start() {
  await Promise.race([Promise.all(['900 40px "Sofia Sans Extra Condensed"', 'italic 900 40px "Sofia Sans Extra Condensed"'].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 2500))]).catch(() => {});
  const THREE = await import('three');
  const [{ OrbitControls }, { Reflector }, { FullScreenQuad }, { buildCar }, { buildRoom, ROOM }, { cloneMat }, { live }, { makeRace }, { makeSeat }, { tyreMaps, M }, { MeshBVH, acceleratedRaycast }] = await Promise.all([
    import('three/addons/controls/OrbitControls.js'), import('three/addons/objects/Reflector.js'), import('three/addons/postprocessing/Pass.js'), import('./car.js'), import('./room.js'), import('./kit.js'), import('./live.js'), import('./race.js'), import('./seat.js'), import('./kit.js'), import('three-mesh-bvh')]);
  const canvas = $('canvas'), small = matchMedia('(max-width:760px)'), calm = matchMedia('(prefers-reduced-motion:reduce)');
  const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false; // redrawn only when a light or a part moves
  renderer.shadowMap.needsUpdate = true;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, 1, 0.05, 60);
  scene.background = new THREE.Color(0x060d22);

  // Two lights cast shadows. Each still frame aims them at a new spot, and the picture averages
  // many such frames: `key` roams the light bars, `sky` roams the whole ceiling for soft contact shadows.
  const hemi = new THREE.HemisphereLight(0xe8f2f4, 0x4a5654, 1), lamp = (size, k) => {
    const l = new THREE.DirectionalLight(0xffffff, k); l.castShadow = true; l.shadow.mapSize.setScalar(size);
    Object.assign(l.shadow.camera, { left: -5.4, right: 5.4, top: 5.4, bottom: -5.4, near: 0.5, far: 18 });
    l.shadow.bias = -0.0003; l.shadow.normalBias = 0.012; l.shadow.radius = 1.5; l.target.position.set(0, 0.4, 0); scene.add(l, l.target); return l;
  };
  const key = lamp(small.matches ? 1024 : 1536, 2.4), sky = lamp(1024, 1.0);
  scene.add(hemi);

  const { car, parts: carParts } = buildCar(), { room, walls, shade, parts: roomParts } = buildRoom();
  scene.add(car, room);
  const parts = { ...carParts, ...roomParts };
  live.start(SECTIONS.map(s => s.part)); onShow = i => live.sector(i < 0 ? null : SECTIONS[i].part);
  if (open >= 0) onShow(open);
  key.position.set(0.8, 8, 2.6);

  { // Reflections are captured from the garage itself, plus daylight through the open door.
    const pm = new THREE.PMREMGenerator(renderer), door = new THREE.Mesh(new THREE.PlaneGeometry(9, 3.2), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.1, 1.25, 1.35), side: THREE.DoubleSide }));
    door.position.set(6.4, 1.7, 0); door.rotation.y = -Math.PI / 2; scene.add(door); car.visible = shade.visible = walls.pit.visible = false;
    let glow; room.traverse(o => { if (o.isMesh && o.material.isMeshBasicMaterial && !o.material.map) glow = o.material; });
    const was = glow.color.clone(); glow.color.multiplyScalar(3.2);
    scene.environment = pm.fromScene(scene, 0, 0.1, 40, { size: small.matches ? 256 : 512, position: new THREE.Vector3(0.2, 1.0, 0) }).texture;
    glow.color.copy(was); scene.remove(door); car.visible = shade.visible = true; pm.dispose();
    scene.environmentIntensity = 0.7;
  }

  let mirror = null;
  if (!small.matches) {
    mirror = new Reflector(new THREE.PlaneGeometry(ROOM.front - ROOM.back, ROOM.side * 2), { textureWidth: 896, textureHeight: 560, clipBias: 0.002, multisample: 2,
      shader: { uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, level: { value: null } },
        vertexShader: 'uniform mat4 textureMatrix, level; varying vec4 vUv; void main(){ vUv = textureMatrix * vec4(position, 1.); gl_Position = projectionMatrix * viewMatrix * level * vec4(position, 1.); }',
        fragmentShader: 'uniform sampler2D tDiffuse; varying vec4 vUv; void main(){ gl_FragColor = vec4(min(texture2DProj(tDiffuse, vUv).rgb, vec3(4.)), 1.); }' } });
    mirror.rotation.x = -Math.PI / 2; mirror.position.set((ROOM.front + ROOM.back) / 2, -0.004, 0);
    scene.add(mirror);
    // The mirror tips a hair each frame to blur its reflection. The surface itself is drawn level, or it would cut through the floor.
    mirror.updateMatrixWorld(); mirror.material.uniforms.level.value = mirror.matrixWorld.clone();
  }

  // Give each part its own materials so it can light up alone.
  const hits = [], rest = {}, now = {};
  for (const [name, g] of Object.entries(parts)) {
    const own = new Map(), glow = [];
    const copy = m => { if (!own.has(m)) { const c = cloneMat(m); own.set(m, c); if (c.emissive) glow.push([c, c.emissive.clone(), c.emissiveIntensity]); else glow.push([c, null, c.color.clone()]); } return own.get(m); };
    g.traverse(o => { if (o.isMesh) { o.material = Array.isArray(o.material) ? o.material.map(copy) : copy(o.material); o.userData.part = name; if (!o.isInstancedMesh) hits.push(o); } });
    rest[name] = g.position.clone();
    now[name] = { off: new THREE.Vector3(), glow: 0, mats: glow };
  }
  const owner = {}; SPOTS.forEach((s, i) => s.pick.forEach(p => { owner[p] = i; }));
  const blockers = []; room.traverse(o => { if (o.isMesh && !o.isInstancedMesh && !o.userData.part) blockers.push(o); });
  // Search trees make pointing at things nearly free. They are built one at a time after the first picture.
  const queue = [...new Set([...hits, ...blockers])];
  queue.forEach(o => { o.raycast = acceleratedRaycast; });
  const plant = () => { const o = queue.pop(); if (!o) return; o.geometry.boundsTree ??= new MeshBVH(o.geometry); setTimeout(plant, 4); };
  const lit = new THREE.Color(0x7fa8ff);

  const orbit = new OrbitControls(camera, canvas);
  Object.assign(orbit, { enableDamping: true, dampingFactor: 0.07, minDistance: 0.7, maxDistance: 11, maxPolarAngle: 1.53, enablePan: false, rotateSpeed: 0.6 });
  let shots = small.matches ? 20 : 40; // still frames averaged once the view settles
  let W = 1, H = 1, trip = null, count = 0, apart = false;
  const slide = { x: 0, y: 0 };
  wake = () => { count = 0; };
  orbit.addEventListener('change', wake);

  const spread = () => (W / H < 1.35 ? Math.min(2.4, 1.35 / (W / H)) : 1); // step back on narrow screens
  fly = (cam, at) => {
    const target = new THREE.Vector3(...at), s = new THREE.Vector3(...cam).sub(target);
    s.multiplyScalar(open >= 0 || race?.on ? Math.min(spread(), 1.5) : spread());
    const a = new THREE.Spherical().setFromVector3(camera.position.clone().sub(orbit.target)), b = new THREE.Spherical().setFromVector3(s);
    if (Math.abs(b.theta - a.theta) > Math.PI) b.theta += b.theta > a.theta ? -2 * Math.PI : 2 * Math.PI;
    orbit.maxDistance = Math.max(11, b.radius * 1.3);
    trip = { t: calm.matches ? 1 : 0, a, b, from: orbit.target.clone(), to: target };
    orbit.enabled = false; wake();
  };
  const place = (sph, target) => { orbit.target.copy(target); camera.position.setFromSpherical(sph).add(target); camera.lookAt(target); };

  // One frame goes to `shot`; frames are averaged in `sum`; `print` finishes the picture on screen.
  // `quick` is the smaller stand-in for `shot` while anything moves.
  const shot = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType }), quick = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: 4 });
  let detail = 1; // drops on slower machines
  const sum = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const uv = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
  const blend = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { t: { value: shot.texture }, k: { value: 1 } }, vertexShader: uv, depthTest: false, depthWrite: false, transparent: true, toneMapped: false,
    fragmentShader: 'uniform sampler2D t; uniform float k; varying vec2 vUv; void main(){ gl_FragColor = vec4(min(texture2D(t, vUv).rgb, vec3(12.)), k); }' }));
  const print = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { t: { value: sum.texture }, r: { value: 1 }, rush: { value: 0 } }, vertexShader: uv, depthTest: false, depthWrite: false,
    fragmentShader: `uniform sampler2D t; uniform float r, rush; varying vec2 vUv;
      vec3 soft(float l, float s){ vec3 c = vec3(0.); vec2 px = exp2(l) / vec2(textureSize(t, 0)); for (int i = 0; i < 8; i++) { float a = float(i) * .7854; c += textureLod(t, vUv + vec2(cos(a), sin(a)) * px * s, l).rgb; } return c / 8.; }
      void main(){ vec3 c = texture2D(t, vUv).rgb;
        if (rush > 0.) { float a = rush * .011 * smoothstep(.12, .6, length(vUv - .5)); for (int i = 1; i < 9; i++) c = mix(c, texture2D(t, .5 + (vUv - .5) * (1. - a * float(i))).rgb, 1. / float(i + 1)); } // speed blur towards the middle
        vec3 halo = soft(3., .9) * .4 + soft(4.5, .9) * .35 + soft(6., .9) * .25;
        c += max(halo - .9, 0.) * .16; // light bars bloom a little
        vec2 q = (vUv - .5) * vec2(min(r, 1.6), 1.); c *= 1. - .42 * smoothstep(.35, 1.15, length(q));
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453); gl_FragColor.rgb += (n - .5) / 110.; }` }));
  const resizeTargets = () => { const b = renderer.getDrawingBufferSize(new THREE.Vector2()); shot.setSize(b.x, b.y); quick.setSize(Math.ceil(W * detail), Math.ceil(H * detail)); sum.setSize(b.x, b.y); print.material.uniforms.r.value = b.x / b.y; };
  const seq = (i, k) => (0.5 + i * [0.8191725134, 0.6710436067, 0.5497004779, 0.4503, 0.7548776662, 0.5698402910][k]) % 1;
  const eye = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3();
  let partsMoved = true, wasStill = true, tick = 0, dim = 1;
  function expose() {
    const still = count > 0, n = count, i = ++tick; // i never repeats, so no single light position can take over
    shade.visible = !still; hemi.intensity = (still ? 0.38 : 1) * dim; sky.visible = still; sky.intensity = 1.35 * dim; key.intensity = 2.4 * dim;
    if (still) {
      // A point on the rectangle of light bars, and a point on the ceiling.
      const t = seq(i, 0) * 17, w = (seq(i, 1) - 0.5) * 0.15;
      if (t < 11.2) key.position.set((t % 5.6) - 2.7, 3.26, (t < 5.6 ? -1.5 : 1.5) + w); else key.position.set((t < 14.1 ? -2.63 : 2.83) + w, 3.26, ((t - 11.2) % 2.9) - 1.45);
      key.position.multiplyScalar(2.6);
      const a = seq(i, 2) * 6.28318, r = Math.sqrt(seq(i, 3)) * 0.985; sky.position.set(Math.cos(a) * r, Math.sqrt(1 - r * r), Math.sin(a) * r).multiplyScalar(9).add(sky.target.position);
    } else key.position.set(0.8, 8, 2.6);
    if (still || partsMoved || wasStill) renderer.shadowMap.needsUpdate = true;
    wasStill = still; partsMoved = false;
    if (mirror) mirror.rotation.set(-Math.PI / 2 + (still ? (seq(i, 4) - 0.5) * 0.011 : 0), still ? (seq(i, 5) - 0.5) * 0.011 : 0, 0);
    camera.setViewOffset(W, H, slide.x + (still ? seq(i, 1) - 0.5 : 0), slide.y + (still ? seq(i, 0) - 0.5 : 0), W, H);
    eye.copy(camera.position);
    if (still && open >= 0 && !seat.on) { // close-ups get a shallow depth of field
      const a = seq(i, 4) * 6.28318, r = Math.sqrt(seq(i, 5)) * 0.003 * eye.distanceTo(orbit.target);
      side.setFromMatrixColumn(camera.matrixWorld, 0); up.setFromMatrixColumn(camera.matrixWorld, 1);
      camera.position.addScaledVector(side, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r); camera.lookAt(orbit.target);
    }
    camera.updateMatrixWorld();
    const into = still ? shot : quick;
    renderer.setRenderTarget(into); renderer.render(scene, camera);
    if (!eye.equals(camera.position)) { camera.position.copy(eye); camera.lookAt(orbit.target); camera.updateMatrixWorld(); }
    const auto = renderer.autoClear; renderer.autoClear = false;
    // The quick first frame fades out as the soft ones arrive.
    blend.material.uniforms.t.value = into.texture;
    blend.material.uniforms.k.value = n < 2 ? (n ? 0.35 : 1) : 1 / (n + 1);
    renderer.setRenderTarget(sum); blend.render(renderer);
    renderer.setRenderTarget(null); renderer.autoClear = auto; print.render(renderer);
    count++;
  }

  const size = () => {
    W = innerWidth; H = innerHeight; renderer.setSize(W, H, false); resizeTargets(); camera.aspect = W / H; camera.updateProjectionMatrix(); wake();
  };
  addEventListener('resize', () => { size(); lap?.on && lap.fit(); if (!seat.on) fly(...(race?.view ? race.view : open >= 0 ? [SECTIONS[open].cam, SECTIONS[open].at] : VIEWS.home)); });

  // Pointing and clicking. A drag is not a click.
  const ray = new THREE.Raycaster(), pt = new THREE.Vector2(); let down = null, mouse = null;
  ray.firstHitOnly = true;
  const shown = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
  const find = e => {
    if (race?.on || seat?.on || lap?.on) return -1;
    const r = canvas.getBoundingClientRect();
    pt.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
    ray.setFromCamera(pt, camera);
    const h = ray.intersectObjects([...hits, ...blockers], false).find(q => shown(q.object));
    return h?.object.userData.part ? owner[h.object.userData.part] ?? -1 : -1;
  };
  onHover = i => { canvas.classList.toggle('hit', i >= 0); labels(); };
  canvas.addEventListener('pointermove', e => { mouse = e.pointerType === 'mouse' && !e.buttons ? e : null; });
  canvas.addEventListener('pointerleave', () => { mouse = null; if (!pins.some(b => b.matches(':hover'))) aim(-1); });
  // Grabbing the scene mid-move hands control straight to the visitor.
  addEventListener('pointerdown', e => { if (trip && e.target === canvas && !race.on && !lap?.on) { trip = null; orbit.enabled = true; } }, true);
  canvas.addEventListener('wheel', () => { if (trip && !race.on && !lap?.on) { trip = null; orbit.enabled = true; } }, { capture: true, passive: true });
  canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
  canvas.addEventListener('pointerup', e => { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6) { const i = find(e); if (touch && i !== hover && open < 0) setHover(i); else if (i >= 0 && i !== open) show(i, false); } down = null; });

  const setApart = on => { const b = $('#apart'); apart = on; b.textContent = on ? 'Put it back together' : 'Take the car apart'; b.setAttribute('aria-pressed', on); };
  $('#apart').onclick = () => { setApart(!apart); fly(...(apart ? VIEWS.apart : VIEWS.home)); wake(); };
  document.querySelectorAll('[data-v]').forEach(b => { b.onclick = () => fly(...VIEWS[b.dataset.v]); });

  // Keep each dot on its part, and the open bubble inside the window.
  const p = new THREE.Vector3();
  function labels() {
    if (seat?.on) return seat.labels();
    if (open >= 0 || race?.on) return;
    SPOTS.forEach((s, i) => {
      const g = s.pick[0], b = pins[i];
      p.fromArray(s.pin).add(now[g].off).project(camera);
      const x = (p.x + 1) / 2 * W, y = (1 - p.y) / 2 * H;
      b.style.visibility = p.z < 1 && x > 0 && x < W && y > 0 && y < H && shown(parts[g]) ? '' : 'hidden';
      b.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
      if (i !== hover) return;
      const tag = b.firstElementChild, half = tag.offsetWidth / 2 + 12;
      tag.style.setProperty('--dx', `${Math.max(half - x, 0) + Math.min(W - half - x, 0)}px`);
      b.classList.toggle('under', y < tag.offsetHeight + 30);
    });
  }

  const goal = new THREE.Vector3(), timer = new THREE.Timer(); timer.connect(document);
  let turn = 0, grow = 1;
  function step(dt, real = dt) {
    const k = calm.matches ? 1 : 1 - Math.exp(-dt * 5.5); let busy = false, tint = false;
    const s = open >= 0 && !seat.on ? SECTIONS[open] : null, layout = seat.on ? { steering: [-0.09, 0.035, 0] } : s ? s.move : apart ? APART : {};
    for (const [name, g] of Object.entries(parts)) {
      const n = now[name];
      goal.fromArray(layout[name] ?? [0, 0, 0]);
      if (n.off.distanceTo(goal) > 0.0005) { n.off.lerp(goal, k); busy = partsMoved = true; } else n.off.copy(goal);
      g.position.copy(rest[name]).add(n.off);
      const want = hover >= 0 && hover !== open && (SPOTS[hover].glow ?? SPOTS[hover].pick).includes(name) ? 1 : 0;
      if (Math.abs(n.glow - want) > 0.004) tint = true;
      n.glow += (want - n.glow) * Math.min(1, k * 2.4);
      for (const [m, base, amt] of n.mats) if (base) { m.emissive.copy(base).multiplyScalar(amt).lerp(lit, n.glow * 0.05); m.emissiveIntensity = 1; } else m.color.copy(amt).lerp(lit, n.glow * 0.25);
    }
    const t = s?.turn ?? 0, q = seat.on ? 1.25 : s?.scale ?? 1;
    if (Math.abs(turn - t) + Math.abs(grow - q) > 0.002) busy = partsMoved = true;
    turn += (t - turn) * k; grow += (q - grow) * k;
    parts.steering.rotation.y = turn; parts.steering.scale.setScalar(grow);
    if (race.step(dt)) busy = partsMoved = true;

    if (seat.step(dt)) busy = true;
    if (seat.on) orbit.enabled = false;
    else if (trip) {
      trip.t = Math.min(1, trip.t + dt / 1.25);
      const e = trip.t < 0.5 ? 4 * trip.t ** 3 : 1 - (2 - 2 * trip.t) ** 3 / 2, { a, b } = trip;
      place(new THREE.Spherical(a.radius + (b.radius - a.radius) * e, a.phi + (b.phi - a.phi) * e, a.theta + (b.theta - a.theta) * e), goal.lerpVectors(trip.from, trip.to, e));
      if (trip.t === 1) { trip = null; orbit.enabled = true; orbit.update(); }
      busy = true;
    } else orbit.update(dt);
    if (!seat.on && live.feed(camera.position, orbit.getAzimuthalAngle(), real)) busy = true; // the wall screens plot this movement
    // Keep the subject clear of the card.
    const side = open >= 0 || race.wide, sx = side && !small.matches ? 186 : 0, sy = small.matches ? (side ? Math.min(150, H * 0.18) : 40) : 0;
    if (Math.abs(slide.x - sx) + Math.abs(slide.y - sy) > 0.3) busy = true;
    slide.x += (sx - slide.x) * k; slide.y += (sy - slide.y) * k;
    // Hide any wall the camera has gone behind.
    const c = camera.position;
    if (seat.on && seat.inside) for (const g of [...Object.values(walls), parts.data, parts.radio, parts.rack]) g.visible = true;
    else { walls.back.visible = parts.data.visible = parts.radio.visible = c.x > ROOM.back + 0.1;
    walls.left.visible = parts.rack.visible = c.z > -ROOM.side + 0.1; walls.right.visible = c.z < ROOM.side - 0.7; walls.roof.visible = c.y < 3.2; walls.pit.visible = c.x < 4.2; if (race.on) walls.back.visible = parts.data.visible = parts.radio.visible = true; }
    if (tint) count = Math.min(count, 10); // a colour change keeps the settled shadows
    return busy;
  }
  let lag = 0.016, moved = 0, rested = 0;
  // Memory lane has its own scene and camera, and is only fetched when someone opens it. The garage waits, untouched.
  const drawLap = (world, cam, rush) => {
    renderer.setRenderTarget(quick); renderer.render(world, cam); const auto = renderer.autoClear; renderer.autoClear = false;
    blend.material.uniforms.t.value = quick.texture; blend.material.uniforms.k.value = 1; print.material.uniforms.rush.value = rush;
    renderer.setRenderTarget(sum); blend.render(renderer); renderer.setRenderTarget(null); renderer.autoClear = auto; print.render(renderer); print.material.uniforms.rush.value = 0;
  };
  let sharp = 1, late = 0, opening = false; const resolve = d => { sharp = d; quick.setSize(Math.ceil(W * d), Math.ceil(H * d)); lap.redraw(); };
  openLap = async () => {
    if (opening || lap?.on) return; opening = true; const w = $('#wait'); w.textContent = 'Opening the circuit'; w.classList.remove('done');
    try {
      const { makeLap } = await import('./lap.js'); await new Promise(r => setTimeout(r, 60));
      lap ??= makeLap({ renderer, car, parts: carParts, hidden: [carParts.engine, carParts.gearbox], calm, small, draw: drawLap, size: () => ({ w: W, h: H }), cut: flash, contact: () => show(SECTIONS.findIndex(s => s.id === 'radio')),
        onLeave: focus => { orbit.enabled = !seat.on && !trip; resizeTargets(); renderer.shadowMap.needsUpdate = partsMoved = true; wake(); step(0); expose(); labels(); if (focus) $('#act').focus({ preventScroll: true }); } });
      orbit.enabled = false; await lap.enter(); lag = 0.016; moved = late = 0; resolve(1); lap.paint();
    } catch (err) { console.error(err); lap?.on && lap.leave(); stories(); }
    w.classList.add('done'); opening = false;
  };
  function lapFrame(real) {
    lap.step(Math.min(real, 0.05)); if (!lap.paint()) return;
    // Fewer pixels on slower machines, more on faster ones once the first stop shows there is room.
    lag = lag * 0.92 + Math.min(real, 0.2) * 0.08; if (real > 0.021) late++; if (++moved < 25) return;
    // A few late frames in a row of good ones look like stutter, even when the average is fine.
    const uneven = moved >= 60 && late > 6; if (moved >= 60 && !uneven) moved = 25, late = 0;
    if (lag > 0.022 && sharp > 0.55 || uneven && sharp > 0.7) { resolve(Math.max(lag > 0.022 ? 0.55 : 0.7, sharp * 0.82)); moved = late = 0; } else if (lag < 0.0185 && sharp === 1 && lap.mode === 'stop' && devicePixelRatio > 1) { resolve(Math.min(1.5, devicePixelRatio)); moved = 0; }
  }
  function frame(now) {
    timer.update(now); // the time this picture will be shown, which is steadier than the time the code runs
    if (lap?.on) { if (!opening) lapFrame(timer.getDelta()); return; }
    if (mouse && !trip) { const i = find(mouse); canvas.classList.toggle('hit', i >= 0); aim(i); mouse = null; }
    const real = timer.getDelta(), busy = step(Math.min(real, 0.05), real);
    if (busy) wake();
    if (count >= shots) return;
    if (count === 0) {
      rested = 0;
      // Too slow while moving? Draw fewer pixels rather than stutter.
      lag = lag * 0.9 + Math.min(real, 0.2) * 0.1;
      if (++moved > 15 && lag > 0.021 && detail > 0.55) { detail = Math.max(0.55, detail * 0.82); quick.setSize(Math.ceil(W * detail), Math.ceil(H * detail)); moved = 0; }
    } else {
      // Wait for a real pause before polishing, so a stop-start drag stays light.
      rested += real;
      if (rested < 0.14) return;
      if (count > 6 && real > 0.05) shots = Math.max(14, Math.min(shots, count + 6));
    }
    const first = count < 2;
    expose(); if (first || trip) labels();
  }

  const box = { w: 1, h: 1 }, place2 = new THREE.Vector3(), aim2 = new THREE.Vector3();
  seat = makeSeat({ THREE, camera, canvas, car, parts, calm, sections: SECTIONS, wake: () => wake(), press: i => show(i), box: () => Object.assign(box, { w: W, h: H }),
    home: () => { const [c, a] = VIEWS.home; aim2.fromArray(a); return [place2.fromArray(c).sub(aim2).multiplyScalar(spread()).add(aim2), aim2]; } });
  const settleHome = () => { const [c, a] = seat.home(); place(new THREE.Spherical().setFromVector3(c.clone().sub(a)), a); trip = null; orbit.enabled = true; orbit.update(); wake(); };
  $('#climb').onclick = () => { setApart(false); setHover(-1); trip = null; seat.enter(); };
  climbOut = () => seat.leave(() => { settleHome(); $('#dashes').focus({ preventScroll: true }); });
  $('#out').onclick = () => climbOut(); $('#seatgo').onclick = () => goRacing();
  const lamps = M.glow.color.clone(), flash = () => { $('#cut').classList.remove('run'); void $('#cut').offsetWidth; $('#cut').classList.add('run'); };
  race = makeRace({ THREE, car, parts, shade, tyreMaps: tyreMaps(), rack: parts.rack.userData.rack, mats: Object.keys(carParts).flatMap(k => now[k].mats), calm, seat, jump: (...v) => { fly(...(v.length ? v : VIEWS.home)); trip.t = 1; flash(); }, wake: () => { partsMoved = true; wake(); },
    fly: (...v) => fly(...(v.length ? v : VIEWS.home)),
    setDim: v => { if (v === dim) return; dim = v; scene.environmentIntensity = 0.7 * v; M.glow.color.copy(lamps).multiplyScalar(v * v); } });
  goRacing = () => { if (open >= 0) show(-1, false); setApart(false); setHover(-1); race.begin(); };
  $('#go').onclick = goRacing;
  size();
  { const [c, a] = VIEWS.home, t = new THREE.Vector3(...a); place(new THREE.Spherical().setFromVector3(new THREE.Vector3(...c).sub(t).multiplyScalar(spread())), t); orbit.maxDistance = Math.max(11, camera.position.length() * 1.3); }
  window.garage = { THREE, scene, car, room, renderer, camera, parts, race, seat, get lap() { return lap; }, openLap: () => openLap(), settle(n = 28) { if (trip) trip.t = 1; for (let i = 0; i < 90; i++) step(0.05); wake(); for (let i = 0; i < n; i++) expose(); labels(); }, expose, step, labels, wake: () => wake(), get count() { return count; }, get shots() { return shots; }, tick(dt) { step(dt); if (count) expose(); }, stop() { renderer.setAnimationLoop(null); } };
  // Prepare both ways of drawing behind the loading screen, so neither causes a hitch later.
  step(0.05); wake(); expose(); expose(); wake(); setTimeout(plant, 300);
  if (!location.hash.includes('still')) renderer.setAnimationLoop(frame);
  else { step(0.05); garage.settle(1); }
  $('#wait').classList.add('done');
}
