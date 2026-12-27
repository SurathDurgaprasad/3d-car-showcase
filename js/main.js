import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { buildCar, createMaterials, SPEC } from './car.js';
import { ViewCube, cssColor } from './viewcube.js';

const $ = (id) => document.getElementById(id);
const stage = $('stage');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- Renderer, scene, cameras ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.localClippingEnabled = true;
renderer.domElement.id = 'gl';
renderer.domElement.setAttribute('aria-label', '3D view of the car. Drag to orbit, right-drag to pan, scroll to zoom.');
renderer.domElement.setAttribute('role', 'img');
stage.appendChild(renderer.domElement);

const labelRenderer = new CSS2DRenderer();
labelRenderer.domElement.className = 'labels';
stage.appendChild(labelRenderer.domElement);

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 1.05;

const persp = new THREE.PerspectiveCamera(35, 1, 0.05, 200);
const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, -100, 200);
let camera = persp;
persp.position.set(6.2, 2.6, 6.0);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = !reduceMotion;
controls.dampingFactor = 0.08;
controls.target.set(0, 0.55, 0);
controls.minDistance = 1.2;
controls.maxDistance = 30;
controls.minZoom = 0.15;
controls.maxZoom = 14;
controls.zoomToCursor = true;
controls.screenSpacePanning = true;
controls.autoRotateSpeed = 1.2;
controls.keys = { LEFT: 'ArrowLeft', UP: 'ArrowUp', RIGHT: 'ArrowRight', BOTTOM: 'ArrowDown' };
controls.listenToKeyEvents(window);

// ---------- Lights and floor ----------
const key = new THREE.DirectionalLight(0xffffff, 2.2);
key.position.set(4, 9, 3);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.camera.left = -4; key.shadow.camera.right = 4;
key.shadow.camera.top = 4; key.shadow.camera.bottom = -4;
key.shadow.camera.near = 1; key.shadow.camera.far = 25;
key.shadow.bias = -0.0004;
key.shadow.normalBias = 0.02;
key.shadow.radius = 6;
scene.add(key);
const rim = new THREE.DirectionalLight(0xdfe8ff, 0.8);
rim.position.set(-6, 4, -5);
scene.add(rim);
scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8f98, 0.35));

const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.28 }));
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

// Soft contact shadow under the car.
const contact = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(128, 128, 10, 128, 128, 128);
  grad.addColorStop(0, 'rgba(0,0,0,0.55)'); grad.addColorStop(0.6, 'rgba(0,0,0,0.18)'); grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 256, 256);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 2.8), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.002; m.renderOrder = -1;
  return m;
})();
scene.add(contact);

let grid = null;
const axes = new THREE.AxesHelper(1.2);
axes.position.set(0, 0.003, 0);
axes.visible = false;
scene.add(axes);
function buildGrid() {
  if (grid) scene.remove(grid);
  grid = new THREE.GridHelper(20, 40, cssColor('--grid-major'), cssColor('--grid-minor'));
  grid.position.y = 0.001;
  grid.material.transparent = true;
  grid.material.opacity = 0.7;
  grid.visible = state.grid;
  scene.add(grid);
}

// ---------- The car ----------
const mats = createMaterials();
const { car, parts } = buildCar(mats);
scene.add(car);
const carMeshes = [];
car.traverse((o) => { if (o.isMesh) { carMeshes.push(o); o.userData.mat = o.material; } });
const triCount = carMeshes.reduce((n, m) => n + (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3, 0);

// ---------- State ----------
const state = {
  mode: 'shaded', grid: true, axes: false, dims: false, ortho: false,
  doors: false, lights: true, spin: false, turntable: false,
  steer: 0, explode: 0, section: false, secAxis: 'x', secPos: 0.5,
  paint: '#a8131d', finish: 'metallic', view: 'Iso',
};
let doorT = 0, lightT = 1, explodeT = 0;

// ---------- Display modes ----------
const clipPlane = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0);
const modeMats = {
  wire: new THREE.MeshBasicMaterial({ color: 0x2448c9, wireframe: true, transparent: true, opacity: 0.2, depthWrite: false }),
  xray: new THREE.MeshStandardMaterial({ color: 0x7f9cff, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide, roughness: 0.4, metalness: 0 }),
  clay: new THREE.MeshStandardMaterial({ color: 0xc9c5bd, roughness: 0.78, metalness: 0, side: THREE.DoubleSide }),
};
const edgeMat = new THREE.LineBasicMaterial({ color: 0x18202b, transparent: true, opacity: 0.55 });
const allMats = () => [...new Set([...Object.values(mats), ...Object.values(modeMats), edgeMat])];

function ensureEdges(m) {
  if (m.userData.edges) return m.userData.edges;
  const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 32), edgeMat);
  e.raycast = () => {};
  e.visible = false;
  m.add(e);
  m.userData.edges = e;
  return e;
}

function applyMode() {
  const mode = state.mode;
  const ink = cssColor('--ink');
  const accent = cssColor('--accent');
  edgeMat.color.set(mode === 'xray' ? accent : ink);
  edgeMat.opacity = mode === 'xray' ? 0.7 : 0.5;
  modeMats.wire.color.set(accent);
  modeMats.xray.color.set(accent);
  for (const m of carMeshes) {
    const base = m.userData.mat;
    const isLight = base === mats.led || base === mats.tail;
    if (mode === 'wire') m.material = modeMats.wire;
    else if (mode === 'xray') m.material = isLight ? base : modeMats.xray;
    else if (mode === 'clay') m.material = isLight ? base : modeMats.clay;
    else m.material = base;
    m.castShadow = mode !== 'xray' && mode !== 'wire';
    const wantEdges = mode === 'edges' || mode === 'xray';
    if (wantEdges) ensureEdges(m).visible = true;
    else if (m.userData.edges) m.userData.edges.visible = false;
  }
  floor.visible = mode !== 'xray';
  contact.visible = mode !== 'wire' && mode !== 'xray';
}

function applySection() {
  const box = new THREE.Box3().setFromObject(car);
  const ax = state.secAxis;
  const min = box.min[ax], max = box.max[ax];
  const normal = new THREE.Vector3(ax === 'x' ? -1 : 0, ax === 'y' ? -1 : 0, ax === 'z' ? -1 : 0);
  const at = min + (max - min) * state.secPos;
  clipPlane.normal.copy(normal);
  clipPlane.constant = at;
  for (const m of allMats()) { m.clippingPlanes = state.section ? [clipPlane] : []; m.needsUpdate = true; }
  $('secReadout').textContent = state.section ? `${ax.toUpperCase()} = ${fmt(at * 1000)} mm` : 'Off';
}

// ---------- Paint ----------
const FINISH = {
  gloss: { metalness: 0.05, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.02 },
  metallic: { metalness: 0.6, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.035 },
  satin: { metalness: 0.25, roughness: 0.62, clearcoat: 0, clearcoatRoughness: 0.4 },
};
function applyPaint() {
  mats.paint.color.set(state.paint);
  Object.assign(mats.paint, FINISH[state.finish]);
  mats.paint.needsUpdate = true;
  $('paintName').textContent = (PAINTS.find((p) => p.hex.toLowerCase() === state.paint.toLowerCase())?.name) || 'Custom colour';
}
const PAINTS = [
  { name: 'Ignition red', hex: '#a8131d' },
  { name: 'Halcyon blue', hex: '#1f4fb8' },
  { name: 'Glacier white', hex: '#e7e9ec' },
  { name: 'Graphite', hex: '#2c3038' },
  { name: 'Solar yellow', hex: '#e6b417' },
  { name: 'Lagoon teal', hex: '#0d7f7a' },
  { name: 'Ember orange', hex: '#d4501a' },
  { name: 'Deep plum', hex: '#4f2563' },
];

// ---------- Dimensions ----------
const dims = new THREE.Group();
dims.visible = false;
scene.add(dims);
const fmt = (mm) => Math.round(mm).toLocaleString('en-US');
function buildDims() {
  dims.clear();
  const accent = cssColor('--accent');
  const lineMat = new THREE.LineBasicMaterial({ color: accent, depthTest: false, transparent: true });
  const extMat = new THREE.LineDashedMaterial({ color: accent, dashSize: 0.05, gapSize: 0.04, depthTest: false, transparent: true, opacity: 0.7 });
  const saved = parts.explode.map((e) => e.obj.position.clone());
  parts.explode.forEach((e) => e.obj.position.copy(e.base));
  const doorRot = parts.doors.map((d) => d.group.rotation.clone());
  parts.doors.forEach((d) => d.group.rotation.set(0, 0, 0));
  car.updateMatrixWorld(true);
  // Overall size, leaving out the mirrors (as maker specs usually do).
  const box = new THREE.Box3();
  car.traverse((o) => { if (o.isMesh && !/Mirror/.test(o.name)) box.expandByObject(o, true); });
  parts.explode.forEach((e, i) => e.obj.position.copy(saved[i]));
  parts.doors.forEach((d, i) => d.group.rotation.copy(doorRot[i]));
  const L = box.max.x - box.min.x, W = box.max.z - box.min.z, H = box.max.y;
  const off = 0.45;
  const seg = (a, b, mat = lineMat) => {
    const g = new THREE.BufferGeometry().setFromPoints([a, b]);
    const l = new THREE.Line(g, mat); l.renderOrder = 10;
    if (mat.isLineDashedMaterial) l.computeLineDistances();
    dims.add(l);
  };
  const tick = (p, dir) => { const t = 0.06; seg(p.clone().addScaledVector(dir, -t), p.clone().addScaledVector(dir, t)); };
  const label = (text, p, cls = '') => {
    const el = document.createElement('div'); el.className = 'dim ' + cls; el.textContent = text;
    const o = new CSS2DObject(el); o.position.copy(p); dims.add(o);
  };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const y0 = 0.004;
  // Length, along the left side.
  const zL = box.min.z - off;
  seg(V(box.min.x, y0, zL), V(box.max.x, y0, zL));
  seg(V(box.min.x, y0, box.min.z + 0.2), V(box.min.x, y0, zL - 0.08), extMat);
  seg(V(box.max.x, y0, box.min.z + 0.2), V(box.max.x, y0, zL - 0.08), extMat);
  tick(V(box.min.x, y0, zL), V(1, 0, -1).normalize()); tick(V(box.max.x, y0, zL), V(1, 0, -1).normalize());
  label(`Length ${fmt(L * 1000)} mm`, V((box.min.x + box.max.x) / 2, y0, zL - 0.12));
  // Wheelbase, a little inside the length line.
  // Wheelbase, axle to axle at hub height on the right side.
  const zW = box.max.z + 0.2, yW = SPEC.wheelR;
  seg(V(SPEC.axleR, yW, zW), V(SPEC.axleF, yW, zW));
  tick(V(SPEC.axleR, yW, zW), V(0, 1, 0)); tick(V(SPEC.axleF, yW, zW), V(0, 1, 0));
  label(`Wheelbase ${fmt((SPEC.axleF - SPEC.axleR) * 1000)} mm`, V((SPEC.axleF + SPEC.axleR) / 2, yW + 0.09, zW), 'minor');
  // Width, across the front.
  const xF = box.max.x + off;
  seg(V(xF, y0, box.min.z), V(xF, y0, box.max.z));
  seg(V(box.max.x - 0.3, y0, box.min.z), V(xF + 0.08, y0, box.min.z), extMat);
  seg(V(box.max.x - 0.3, y0, box.max.z), V(xF + 0.08, y0, box.max.z), extMat);
  tick(V(xF, y0, box.min.z), V(1, 0, 1).normalize()); tick(V(xF, y0, box.max.z), V(1, 0, 1).normalize());
  label(`Width ${fmt(W * 1000)} mm`, V(xF + 0.14, y0, 0));
  // Height, at the rear left corner.
  const hp = V(box.min.x - off, 0, box.min.z + 0.3);
  seg(V(hp.x, 0, hp.z), V(hp.x, H, hp.z));
  seg(V(box.min.x + 0.5, H, hp.z), V(hp.x - 0.08, H, hp.z), extMat);
  tick(V(hp.x, 0, hp.z), V(1, 0, 0)); tick(V(hp.x, H, hp.z), V(1, 0, 0));
  label(`Height ${fmt(H * 1000)} mm`, V(hp.x - 0.05, H / 2, hp.z));
  return { L, W, H };
}
const DIMS = buildDims();

// ---------- View cube and camera moves ----------
let fly = null;
function setView(name) {
  state.view = name;
  $('viewName').textContent = name;
  document.querySelectorAll('[data-view]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === name)));
}
const VIEWS = {
  Front: [1, 0.0, 0], Back: [-1, 0, 0], Right: [0, 0, 1], Left: [0, 0, -1],
  Top: [-0.0008, 1, 0], Bottom: [-0.0008, -1, 0], Iso: [0.78, 0.42, 0.62],
};
function currentDistance() {
  if (camera.isOrthographicCamera) return perspDistanceForOrtho();
  return camera.position.distanceTo(controls.target);
}
function fitDistance() {
  const r = 2.75;
  const aspect = stage.clientWidth / Math.max(1, stage.clientHeight);
  const vf = THREE.MathUtils.degToRad(persp.fov) / 2;
  const hf = Math.atan(Math.tan(vf) * aspect);
  return (r / Math.sin(Math.min(vf, hf))) * 1.02;
}
function flyTo(dir, { dist = null, target = null, name = null } = {}) {
  const d = new THREE.Vector3(...(Array.isArray(dir) ? dir : dir.toArray())).normalize();
  const fromT = controls.target.clone();
  const toT = target ? target.clone() : new THREE.Vector3(0, 0.55, 0);
  const fromDir = camera.position.clone().sub(fromT).normalize();
  const fromDist = camera.position.distanceTo(fromT);
  const want = dist ?? fitDistance();
  const isOrtho = camera.isOrthographicCamera;
  const toDist = isOrtho ? fromDist : want;
  const fromZoom = camera.zoom;
  const toZoom = isOrtho ? orthoZoomFor(want) : camera.zoom;
  if (fromDir.dot(d) < -0.98) fromDir.add(new THREE.Vector3(0, 0.3, 0.3)).normalize();
  fly = { t: 0, dur: reduceMotion ? 0.001 : 0.75, fromT, toT, fromDir, d, fromDist, toDist, fromZoom, toZoom };
  if (name) setView(name);
  else setView('Custom');
}
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
function stepFly(dt) {
  if (!fly) return;
  fly.t = Math.min(1, fly.t + dt / fly.dur);
  const k = ease(fly.t);
  const dir = fly.fromDir.clone().lerp(fly.d, k).normalize();
  const tgt = fly.fromT.clone().lerp(fly.toT, k);
  const dist = THREE.MathUtils.lerp(fly.fromDist, fly.toDist, k);
  controls.target.copy(tgt);
  camera.position.copy(tgt).addScaledVector(dir, dist);
  if (camera.isOrthographicCamera) { camera.zoom = THREE.MathUtils.lerp(fly.fromZoom, fly.toZoom, k); camera.updateProjectionMatrix(); }
  camera.lookAt(tgt);
  if (fly.t >= 1) fly = null;
}

const cube = new ViewCube($('cube'), (dir, raw) => {
  const names = { '1,0,0': 'Front', '-1,0,0': 'Back', '0,1,0': 'Top', '0,-1,0': 'Bottom', '0,0,1': 'Right', '0,0,-1': 'Left' };
  const k = [raw.x, raw.y, raw.z].join(',');
  const n = names[k];
  if (n) flyTo(VIEWS[n], { name: n });
  else flyTo(dir, { name: 'Custom' });
});

// ---------- Projection ----------
function orthoZoomFor(dist) {
  // An orthographic frustum one unit high scaled so it shows what the perspective view would at dist.
  const h = 2 * dist * Math.tan(THREE.MathUtils.degToRad(persp.fov) / 2);
  return 2 / h;
}
function perspDistanceForOrtho() {
  const h = 2 / ortho.zoom;
  return h / (2 * Math.tan(THREE.MathUtils.degToRad(persp.fov) / 2));
}
function setProjection(toOrtho) {
  if (toOrtho === camera.isOrthographicCamera) return;
  const target = controls.target.clone();
  const dir = camera.position.clone().sub(target).normalize();
  if (toOrtho) {
    const dist = persp.position.distanceTo(target);
    ortho.zoom = orthoZoomFor(dist);
    ortho.position.copy(target).addScaledVector(dir, 20);
    ortho.up.copy(persp.up);
    camera = ortho;
  } else {
    const dist = perspDistanceForOrtho();
    persp.position.copy(target).addScaledVector(dir, dist);
    camera = persp;
  }
  camera.lookAt(target);
  controls.object = camera;
  resize();
  controls.update();
  state.ortho = toOrtho;
  $('projName').textContent = toOrtho ? 'Orthographic' : 'Perspective';
}

// ---------- Resize ----------
function resize() {
  const w = stage.clientWidth, h = stage.clientHeight;
  renderer.setSize(w, h, false);
  labelRenderer.setSize(w, h);
  const a = w / Math.max(1, h);
  persp.aspect = a; persp.updateProjectionMatrix();
  ortho.left = -a; ortho.right = a; ortho.top = 1; ortho.bottom = -1; ortho.updateProjectionMatrix();
  cube.resize();
}
new ResizeObserver(resize).observe(stage);

// ---------- Interaction: focus on double click, hover readout ----------
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
function pick(e) {
  const r = renderer.domElement.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hits = ray.intersectObjects(carMeshes, false).filter((h) => !state.section || clipPlane.distanceToPoint(h.point) >= 0);
  return hits[0] || null;
}
renderer.domElement.addEventListener('dblclick', (e) => {
  const hit = pick(e);
  if (!hit) { flyTo(VIEWS[state.view] || camera.position.clone().sub(controls.target), { name: state.view === 'Custom' ? 'Custom' : state.view }); return; }
  const dir = camera.position.clone().sub(controls.target).normalize();
  const dist = Math.max(1.4, currentDistance() * 0.6);
  flyTo(dir, { dist, target: hit.point, name: 'Custom' });
});
let hoverBusy = false;
renderer.domElement.addEventListener('pointermove', (e) => {
  if (e.buttons || hoverBusy || e.pointerType === 'touch') return;
  hoverBusy = true;
  setTimeout(() => {
    hoverBusy = false;
    const hit = pick(e);
    $('partName').textContent = hit ? hit.object.name : 'None';
    $('pointer').textContent = hit ? `${fmt(hit.point.x * 1000)}, ${fmt(hit.point.y * 1000)}, ${fmt(hit.point.z * 1000)}` : 'Off the model';
  }, 90);
});
controls.addEventListener('start', () => { fly = null; if (state.view !== 'Custom') setView('Custom'); });

// ---------- UI wiring ----------
function bindToggle(id, keyName, after) {
  const el = $(id);
  el.checked = state[keyName];
  el.addEventListener('change', () => { state[keyName] = el.checked; after?.(); });
}
document.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => {
  const v = b.dataset.view;
  if (v === 'Fit') flyTo(camera.position.clone().sub(controls.target), { name: state.view });
  else flyTo(VIEWS[v], { name: v });
}));
document.querySelectorAll('input[name=mode]').forEach((r) => r.addEventListener('change', () => { state.mode = r.value; applyMode(); }));
bindToggle('optGrid', 'grid', () => { grid.visible = state.grid; });
bindToggle('optAxes', 'axes', () => { axes.visible = state.axes; });
bindToggle('optDims', 'dims', () => { dims.visible = state.dims; });
bindToggle('optOrtho', 'ortho', () => setProjection(state.ortho));
bindToggle('optDoors', 'doors');
bindToggle('optLights', 'lights');
bindToggle('optSpin', 'spin');
bindToggle('optTurn', 'turntable', () => { controls.autoRotate = state.turntable; });
bindToggle('optSection', 'section', () => { $('secControls').hidden = !state.section; applySection(); });
$('secAxis').addEventListener('change', (e) => { state.secAxis = e.target.value; applySection(); });
$('secPos').addEventListener('input', (e) => { state.secPos = +e.target.value / 100; applySection(); });
$('steer').addEventListener('input', (e) => { state.steer = +e.target.value; $('steerOut').textContent = `${state.steer}°`; });
$('explode').addEventListener('input', (e) => { state.explode = +e.target.value / 100; $('explodeOut').textContent = `${e.target.value}%`; });

const swatches = $('swatches');
swatches.innerHTML = PAINTS.map((p) => `<button type="button" class="swatch" style="--c:${p.hex}" data-hex="${p.hex}" aria-label="${p.name}" title="${p.name}"></button>`).join('');
function markSwatch() { swatches.querySelectorAll('.swatch').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.hex === state.paint))); $('customPaint').value = state.paint; }
swatches.addEventListener('click', (e) => { const b = e.target.closest('.swatch'); if (!b) return; state.paint = b.dataset.hex; applyPaint(); markSwatch(); });
$('customPaint').addEventListener('input', (e) => { state.paint = e.target.value; applyPaint(); markSwatch(); });
document.querySelectorAll('input[name=finish]').forEach((r) => r.addEventListener('change', () => { state.finish = r.value; applyPaint(); }));

$('panelToggle').addEventListener('click', () => {
  const open = document.body.classList.toggle('panel-open');
  $('panelToggle').setAttribute('aria-expanded', String(open));
});
$('helpBtn').addEventListener('click', () => $('help').showModal());
$('helpClose').addEventListener('click', () => $('help').close());
$('shotBtn').addEventListener('click', screenshot);
$('shotClose').addEventListener('click', () => $('shot').close());

function screenshot() {
  render(0, true);
  const url = renderer.domElement.toDataURL('image/png');
  $('shotImg').src = url;
  $('shotSave').href = url;
  $('shot').showModal();
}

const KEYMAP = { '1': 'Front', '2': 'Back', '3': 'Left', '4': 'Right', '5': 'Top', '6': 'Bottom', '0': 'Iso' };
window.addEventListener('keydown', (e) => {
  if (e.target.closest('input, select, textarea, dialog') && !e.target.matches('input[type=checkbox], input[type=radio]')) return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key.toLowerCase();
  const click = (id) => $(id).click();
  if (KEYMAP[e.key]) flyTo(VIEWS[KEYMAP[e.key]], { name: KEYMAP[e.key] });
  else if (k === 'f') flyTo(camera.position.clone().sub(controls.target), { name: state.view });
  else if (k === 'o') click('optOrtho');
  else if (k === 'g') click('optGrid');
  else if (k === 'm') click('optDims');
  else if (k === 'd') click('optDoors');
  else if (k === 'l') click('optLights');
  else if (k === 'w') click('optSpin');
  else if (k === 't') click('optTurn');
  else if (k === 'x') click('optSection');
  else if (k === 'p') screenshot();
  else if (k === '?' || k === 'h') $('help').open ? $('help').close() : $('help').showModal();
  else if (k === 'v') {
    const order = ['shaded', 'edges', 'wire', 'xray', 'clay'];
    const next = order[(order.indexOf(state.mode) + 1) % order.length];
    document.querySelector(`input[name=mode][value=${next}]`).click();
  } else return;
  e.preventDefault();
});

// Theme changes (the page may switch light and dark).
function restyle() {
  buildGrid();
  buildDims();
  dims.visible = state.dims;
  applyMode();
  cube.restyle();
}
new MutationObserver(restyle).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', restyle);

// ---------- Animation loop ----------
const clock = new THREE.Clock();
const camOut = $('camPos');
let frames = 0, fpsT = 0;
function approach(cur, target, rate, dt) { return cur + (target - cur) * (1 - Math.exp(-rate * dt)); }
function render(dt, force = false, real = dt) {
  // Doors.
  doorT = approach(doorT, state.doors ? 1 : 0, reduceMotion ? 60 : 3.2, dt);
  for (const d of parts.doors) {
    d.group.rotation.z = -1.2 * doorT;
    d.group.rotation.x = -d.side * 0.16 * doorT;
  }
  // Lights.
  lightT = approach(lightT, state.lights ? 1 : 0, 8, dt);
  mats.led.emissiveIntensity = 0.15 + 3.6 * lightT;
  mats.tail.emissiveIntensity = 0.1 + 1.3 * lightT;
  // Wheels: spin and steer.
  for (const w of parts.wheels) {
    if (state.spin) w.spin.rotation.z -= dt * 9;
    if (w.front) w.mount.rotation.y = THREE.MathUtils.degToRad(state.steer);
  }
  // Exploded view.
  explodeT = approach(explodeT, state.explode, reduceMotion ? 60 : 7, dt);
  for (const e of parts.explode) e.obj.position.copy(e.base).addScaledVector(e.to, explodeT);

  stepFly(Math.min(real, 0.25));
  if (!fly) controls.update(dt);
  renderer.render(scene, camera);
  labelRenderer.render(scene, camera);
  cube.render(camera, controls.target);
  if (!force) {
    const p = camera.position;
    camOut.textContent = `${fmt(p.x * 1000)}, ${fmt(p.y * 1000)}, ${fmt(p.z * 1000)}`;
  }
}
function loop() {
  const real = clock.getDelta();
  const dt = Math.min(0.05, real);
  frames++; fpsT += real;
  if (fpsT > 0.5) { $('fps').textContent = Math.round(frames / fpsT); frames = 0; fpsT = 0; }
  render(dt, false, real);
  requestAnimationFrame(loop);
}

// ---------- Start ----------
buildGrid();
applyPaint(); markSwatch(); applyMode(); applySection();
$('tris').textContent = fmt(triCount);
$('specL').textContent = fmt(DIMS.L * 1000);
$('specW').textContent = fmt(DIMS.W * 1000);
$('specH').textContent = fmt(DIMS.H * 1000);
resize();
persp.position.copy(new THREE.Vector3(...VIEWS.Iso).normalize().multiplyScalar(fitDistance() * 1.25)).add(controls.target);
controls.update();
flyTo(VIEWS.Iso, { name: 'Iso' });
document.fonts?.ready.then(() => cube.restyle());
document.body.classList.add('ready');
if (matchMedia('(min-width: 900px)').matches) { document.body.classList.add('panel-open'); $('panelToggle').setAttribute('aria-expanded', 'true'); }
loop();
window.__viewer = { state, camera: () => camera, controls, parts, flyTo, VIEWS };
