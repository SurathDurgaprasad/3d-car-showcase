import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildCar, createMaterials, poseDoor, RIM_STYLES } from './car.js';
import { CARS, carById } from './cars.js';
import { ViewCube, cssColor } from './viewcube.js';

const $ = (id) => document.getElementById(id);
const stage = $('stage');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fmt = (mm) => Math.round(mm).toLocaleString('en-US');

// ---------- Renderer, scene, cameras ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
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
// A photo-studio environment: a dark room with long softboxes, which gives car paint
// the crisp reflection lines you see in real car photography.
function studioEnvironment() {
  const env = new THREE.Scene();
  const room = new THREE.Mesh(new THREE.BoxGeometry(30, 14, 30), new THREE.MeshBasicMaterial({ color: 0x24272c, side: THREE.BackSide }));
  room.position.y = 6.9;
  env.add(room);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshBasicMaterial({ color: 0x4a4d52 }));
  ground.rotation.x = -Math.PI / 2;
  env.add(ground);
  const box = (w, h, power, pos, rot) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color().setScalar(power), side: THREE.DoubleSide }));
    m.position.set(...pos); m.rotation.set(...rot);
    env.add(m);
  };
  box(16, 2.4, 9, [0, 13.5, 0], [Math.PI / 2, 0, 0]);
  box(16, 0.9, 6, [0, 13.4, 3.6], [Math.PI / 2, 0, 0]);
  box(16, 0.9, 6, [0, 13.4, -3.6], [Math.PI / 2, 0, 0]);
  box(12, 2.6, 4, [0, 4.5, 14.8], [0, 0, 0]);
  box(12, 2.6, 4, [0, 4.5, -14.8], [0, 0, 0]);
  box(5, 5, 3, [14.8, 4, 0], [0, Math.PI / 2, 0]);
  box(5, 5, 2, [-14.8, 4, 0], [0, Math.PI / 2, 0]);
  return env;
}
scene.environment = pmrem.fromScene(studioEnvironment(), 0.02).texture;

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

// Glow (bloom) for lights, used in the night scene or when switched on.
const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(scene, camera);
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.45, 0.45, 0.9);
composer.addPass(renderPass);
composer.addPass(bloom);
composer.addPass(new OutputPass());

// ---------- Lights and floor ----------
const key = new THREE.DirectionalLight(0xffffff, 2.2);
key.position.set(4, 9, 3);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -4.5, right: 4.5, top: 4.5, bottom: -4.5, near: 1, far: 25 });
key.shadow.bias = -0.0004;
key.shadow.normalBias = 0.02;
key.shadow.radius = 6;
scene.add(key);
const rim = new THREE.DirectionalLight(0xdfe8ff, 0.8);
rim.position.set(-6, 4, -5);
scene.add(rim);
const hemi = new THREE.HemisphereLight(0xffffff, 0x8a8f98, 0.35);
scene.add(hemi);

const shadowFloor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.28 }));
shadowFloor.rotation.x = -Math.PI / 2;
shadowFloor.receiveShadow = true;
scene.add(shadowFloor);
// A dark, slightly glossy floor that headlight beams can light (night scene).
const showFloor = new THREE.Mesh(new THREE.CircleGeometry(18, 96), new THREE.MeshStandardMaterial({ color: 0x0c0f14, roughness: 0.55, metalness: 0.15 }));
showFloor.rotation.x = -Math.PI / 2;
showFloor.position.y = -0.001;
showFloor.receiveShadow = true;
showFloor.visible = false;
scene.add(showFloor);

const contact = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(128, 128, 10, 128, 128, 128);
  grad.addColorStop(0, 'rgba(0,0,0,0.55)'); grad.addColorStop(0.6, 'rgba(0,0,0,0.18)'); grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 256, 256);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 2.9), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.002; m.renderOrder = -1;
  return m;
})();
scene.add(contact);

let grid = null;
const axes = new THREE.AxesHelper(1.2);
axes.position.set(0, 0.003, 0);
axes.visible = false;
scene.add(axes);

// ---------- State ----------
const state = {
  car: 'halcyon-s1', scene: 'studio', glow: false,
  mode: 'shaded', grid: true, axes: false, dims: false, ortho: false,
  doors: false, lights: true, spin: false, turntable: false, measure: false,
  steer: 0, explode: 0, ride: 0, section: false, secAxis: 'x', secPos: 0.5,
  paint: '#a8131d', finish: 'metallic', caliper: '#e0a526', rim: null, view: 'Iso',
  stripes: false, stripe: '#f4f5f7', rimColor: '#2b2e33',
};
let doorT = 0, lightT = 1, explodeT = 0, rideT = 0;

// ---------- Scenes ----------
const SCENES = {
  studio: { label: 'Studio', bg: null, key: [0xffffff, 2.2, [4, 9, 3]], rim: [0xdfe8ff, 0.8], hemi: 0.35, env: 1.05, exposure: 1.0, floor: 'shadow', glow: false, beams: false },
  night: { label: 'Night', bg: ['#1b2330', '#06080c'], key: [0xaebfe0, 0.35, [3, 9, 2]], rim: [0x5a7cff, 0.5], hemi: 0.06, env: 0.22, exposure: 1.05, floor: 'show', glow: true, beams: true },
  sunset: { label: 'Sunset', bg: ['#f4a46b', '#3a2b48'], key: [0xffb27a, 2.8, [-7, 2.6, 4]], rim: [0xff7fb0, 0.9], hemi: 0.3, env: 0.75, exposure: 1.0, floor: 'shadow', glow: false, beams: false },
  blueprint: { label: 'Blueprint', bg: ['#1f4b9a', '#0c2350'], key: [0xffffff, 1.2, [4, 9, 3]], rim: [0xffffff, 0.4], hemi: 0.5, env: 0.6, exposure: 1.0, floor: 'none', glow: false, beams: false },
};
let bgTexture = null;
function makeBackground() {
  const S = SCENES[state.scene];
  const [inner, outer] = S.bg || [cssColor('--bg', '#e6e8ec'), cssColor('--bg-far', '#c3c8cf')];
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(256, 200, 20, 256, 230, 400);
  grad.addColorStop(0, inner); grad.addColorStop(0.35, inner); grad.addColorStop(1, outer);
  g.fillStyle = grad; g.fillRect(0, 0, 512, 512);
  if (state.scene === 'blueprint') {
    g.strokeStyle = 'rgba(200,220,255,0.10)'; g.lineWidth = 1;
    for (let i = 0; i <= 512; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 512); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(512, i); g.stroke(); }
  }
  bgTexture?.dispose();
  bgTexture = new THREE.CanvasTexture(c);
  bgTexture.colorSpace = THREE.SRGBColorSpace;
  scene.background = bgTexture;
}
function buildGrid() {
  if (grid) scene.remove(grid);
  const blue = state.scene === 'blueprint', dark = state.scene === 'night';
  const major = blue ? '#9fc0ff' : dark ? '#2f3a4c' : cssColor('--grid-major');
  const minor = blue ? '#4f78c4' : dark ? '#1b2230' : cssColor('--grid-minor');
  grid = new THREE.GridHelper(20, 40, major, minor);
  grid.position.y = 0.001;
  grid.material.transparent = true;
  grid.material.opacity = blue ? 0.9 : 0.7;
  grid.visible = state.grid;
  scene.add(grid);
}
function applyScene() {
  const S = SCENES[state.scene];
  document.body.dataset.scene = state.scene;
  key.color.set(S.key[0]); key.intensity = S.key[1]; key.position.set(...S.key[2]);
  rim.color.set(S.rim[0]); rim.intensity = S.rim[1];
  hemi.intensity = S.hemi;
  scene.environmentIntensity = S.env;
  renderer.toneMappingExposure = S.exposure;
  shadowFloor.visible = S.floor === 'shadow' && state.mode !== 'xray';
  showFloor.visible = S.floor === 'show';
  contact.visible = S.floor !== 'none' && state.mode !== 'wire' && state.mode !== 'xray';
  makeBackground();
  buildGrid();
  document.querySelectorAll('input[name=scene]').forEach((r) => { r.checked = r.value === state.scene; });
}

// ---------- Cars ----------
const mats = createMaterials();
const carCache = new Map();
let def = carById(state.car);
let car = null, parts = null, carMeshes = [], beams = [];
const modeMats = {
  wire: new THREE.MeshBasicMaterial({ color: 0x2448c9, wireframe: true, transparent: true, opacity: 0.2, depthWrite: false }),
  xray: new THREE.MeshStandardMaterial({ color: 0x7f9cff, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide, roughness: 0.4, metalness: 0 }),
  clay: new THREE.MeshStandardMaterial({ color: 0xc9c5bd, roughness: 0.78, metalness: 0, side: THREE.DoubleSide }),
};
const edgeMat = new THREE.LineBasicMaterial({ color: 0x18202b, transparent: true, opacity: 0.55 });
const allMats = () => [...new Set([...Object.values(mats), ...Object.values(modeMats), edgeMat])];

function getCar(id, rimStyle) {
  const k = `${id}|${rimStyle}`;
  if (!carCache.has(k)) {
    const built = buildCar(mats, carById(id), { rim: rimStyle });
    built.car.traverse((o) => { if (o.isMesh) o.userData.mat = o.material; });
    // Headlight beams for the night scene.
    built.beams = built.parts.beams.map((p) => {
      const s = new THREE.SpotLight(0xe8f0ff, 0, 16, 0.42, 0.55, 1.4);
      s.position.copy(p);
      s.target.position.copy(p).add(new THREE.Vector3(4, -0.45, 0));
      built.parts.sprung.add(s, s.target);
      return s;
    });
    carCache.set(k, built);
  }
  return carCache.get(k);
}

function loadCar(id, { resetLook = true } = {}) {
  def = carById(id);
  state.car = def.id;
  const rimStyle = state.rim || def.rim;
  const built = getCar(def.id, rimStyle);
  if (car) scene.remove(car);
  car = built.car; parts = built.parts; beams = built.beams;
  scene.add(car);
  carMeshes = [];
  car.traverse((o) => { if (o.isMesh) carMeshes.push(o); });
  if (resetLook) {
    state.paint = def.paint; state.caliper = def.caliper; state.rimColor = def.rimColor || '#2b2e33';
  }
  clearMeasure();
  applyPaint(); markSwatch(); applyCaliper(); applyRim(); applyStripes(); applyMode(); applySection();
  buildDims(); dims.visible = state.dims;
  updateSpec();
  document.querySelectorAll('[data-car]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.car === def.id)));
  $('rimStyle').value = rimStyle;
  if (location.hash.slice(1) !== def.id) history.replaceState(null, '', '#' + def.id);
  document.title = `${def.name} model viewer`;
}

function updateSpec() {
  $('carName').textContent = def.name;
  $('carKind').textContent = def.kind;
  $('carBlurb').textContent = def.blurb;
  $('specDoors').textContent = def.doorsLabel;
  $('specL').textContent = fmt(DIMS.L * 1000);
  $('specW').textContent = fmt(DIMS.W * 1000);
  $('specH').textContent = fmt(DIMS.H * 1000);
  $('specWB').textContent = fmt((def.dims.axleF - def.dims.axleR) * 1000);
  const tris = carMeshes.reduce((n, m) => n + (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3, 0);
  $('tris').textContent = fmt(tris);
}

// ---------- Display modes ----------
const clipPlane = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0);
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
  const blue = state.scene === 'blueprint';
  const ink = blue ? '#e6efff' : state.scene === 'night' ? '#cfd8e6' : cssColor('--ink');
  const accent = blue ? '#e6efff' : cssColor('--accent');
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
    if (mode === 'edges' || mode === 'xray') ensureEdges(m).visible = true;
    else if (m.userData.edges) m.userData.edges.visible = false;
  }
  const S = SCENES[state.scene];
  shadowFloor.visible = S.floor === 'shadow' && mode !== 'xray';
  contact.visible = S.floor !== 'none' && mode !== 'wire' && mode !== 'xray';
  document.querySelectorAll('input[name=mode]').forEach((r) => { r.checked = r.value === mode; });
}
function applySection() {
  const box = new THREE.Box3().setFromObject(car);
  const ax = state.secAxis;
  const min = box.min[ax], max = box.max[ax];
  clipPlane.normal.set(ax === 'x' ? -1 : 0, ax === 'y' ? -1 : 0, ax === 'z' ? -1 : 0);
  const at = min + (max - min) * state.secPos;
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
const CALIPERS = [
  { name: 'Yellow', hex: '#e0a526' }, { name: 'Red', hex: '#c4161c' }, { name: 'Blue', hex: '#2f6bff' },
  { name: 'Silver', hex: '#b9bec5' }, { name: 'Black', hex: '#1b1d21' },
];
function applyPaint() {
  mats.paint.color.set(state.paint);
  Object.assign(mats.paint, FINISH[state.finish]);
  mats.paint.needsUpdate = true;
  $('paintName').textContent = (PAINTS.find((p) => p.hex.toLowerCase() === state.paint.toLowerCase())?.name) || 'Custom colour';
}
const STRIPES = [
  { name: 'White', hex: '#f4f5f7' }, { name: 'Black', hex: '#141619' }, { name: 'Gold', hex: '#c9a227' },
  { name: 'Red', hex: '#b3121b' }, { name: 'Blue', hex: '#1f4fb8' },
];
function applyStripes() {
  parts.stripes.visible = state.stripes;
  mats.stripe.color.set(state.stripe);
  document.querySelectorAll('#stripeColors .swatch').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.hex === state.stripe)));
}
const RIMS = [
  { name: 'Gunmetal', hex: '#2b2e33' }, { name: 'Silver', hex: '#c8ccd2' }, { name: 'Gloss black', hex: '#0f1012' },
  { name: 'Bronze', hex: '#8a6a3c' }, { name: 'Gold', hex: '#c9a227' },
];
function applyRim() {
  mats.rim.color.set(state.rimColor);
  document.querySelectorAll('#rimColors .swatch').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.hex === state.rimColor)));
}
function applyCaliper() {
  mats.caliper.color.set(state.caliper);
  document.querySelectorAll('#calipers .swatch').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.hex === state.caliper)));
}

// ---------- Dimensions ----------
const dims = new THREE.Group();
dims.visible = false;
scene.add(dims);
let DIMS = { L: 0, W: 0, H: 0 };
function measureBox() {
  const saved = parts.explode.map((e) => e.obj.position.clone());
  parts.explode.forEach((e) => e.obj.position.copy(e.base));
  const doorRot = parts.doors.map((d) => d.group.rotation.clone());
  parts.doors.forEach((d) => d.group.rotation.set(0, 0, 0));
  const ride = parts.sprung.position.y;
  parts.sprung.position.y = 0;
  car.updateMatrixWorld(true);
  const box = new THREE.Box3();
  car.traverse((o) => { if (o.isMesh && !/Mirror/.test(o.name)) box.expandByObject(o, true); });
  parts.explode.forEach((e, i) => e.obj.position.copy(saved[i]));
  parts.doors.forEach((d, i) => d.group.rotation.copy(doorRot[i]));
  parts.sprung.position.y = ride;
  car.updateMatrixWorld(true);
  return box;
}
function buildDims() {
  dims.clear();
  const accent = state.scene === 'blueprint' ? '#ffffff' : cssColor('--accent');
  const lineMat = new THREE.LineBasicMaterial({ color: accent, depthTest: false, transparent: true });
  const extMat = new THREE.LineDashedMaterial({ color: accent, dashSize: 0.05, gapSize: 0.04, depthTest: false, transparent: true, opacity: 0.7 });
  const box = measureBox();
  const L = box.max.x - box.min.x, W = box.max.z - box.min.z, H = box.max.y;
  DIMS = { L, W, H };
  const off = 0.45;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const seg = (a, b, mat = lineMat) => {
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([a, b]), mat);
    l.renderOrder = 10;
    if (mat.isLineDashedMaterial) l.computeLineDistances();
    dims.add(l);
  };
  const tick = (p, dir) => seg(p.clone().addScaledVector(dir, -0.06), p.clone().addScaledVector(dir, 0.06));
  const label = (text, p, cls = '') => {
    const el = document.createElement('div'); el.className = 'dim ' + cls; el.textContent = text;
    const o = new CSS2DObject(el); o.position.copy(p); dims.add(o);
  };
  const y0 = 0.004, dg = V(1, 0, -1).normalize(), dg2 = V(1, 0, 1).normalize();
  const zL = box.min.z - off;
  seg(V(box.min.x, y0, zL), V(box.max.x, y0, zL));
  seg(V(box.min.x, y0, box.min.z + 0.2), V(box.min.x, y0, zL - 0.08), extMat);
  seg(V(box.max.x, y0, box.min.z + 0.2), V(box.max.x, y0, zL - 0.08), extMat);
  tick(V(box.min.x, y0, zL), dg); tick(V(box.max.x, y0, zL), dg);
  label(`Length ${fmt(L * 1000)} mm`, V((box.min.x + box.max.x) / 2, y0, zL - 0.12));
  const D = def.dims, zW = box.max.z + 0.2, yW = D.wheelR;
  seg(V(D.axleR, yW, zW), V(D.axleF, yW, zW));
  tick(V(D.axleR, yW, zW), V(0, 1, 0)); tick(V(D.axleF, yW, zW), V(0, 1, 0));
  label(`Wheelbase ${fmt((D.axleF - D.axleR) * 1000)} mm`, V((D.axleF + D.axleR) / 2, yW + 0.09, zW), 'minor');
  const xF = box.max.x + off;
  seg(V(xF, y0, box.min.z), V(xF, y0, box.max.z));
  seg(V(box.max.x - 0.3, y0, box.min.z), V(xF + 0.08, y0, box.min.z), extMat);
  seg(V(box.max.x - 0.3, y0, box.max.z), V(xF + 0.08, y0, box.max.z), extMat);
  tick(V(xF, y0, box.min.z), dg2); tick(V(xF, y0, box.max.z), dg2);
  label(`Width ${fmt(W * 1000)} mm`, V(xF + 0.14, y0, 0));
  const hp = V(box.min.x - off, 0, box.min.z + 0.3);
  seg(V(hp.x, 0, hp.z), V(hp.x, H, hp.z));
  seg(V(box.min.x + 0.5, H, hp.z), V(hp.x - 0.08, H, hp.z), extMat);
  tick(V(hp.x, 0, hp.z), V(1, 0, 0)); tick(V(hp.x, H, hp.z), V(1, 0, 0));
  label(`Height ${fmt(H * 1000)} mm`, V(hp.x - 0.05, H / 2, hp.z));
}

// ---------- Measure tool ----------
const measureGroup = new THREE.Group();
scene.add(measureGroup);
let measurePts = [];
function clearMeasure() {
  measureGroup.clear();
  measurePts = [];
  $('measureOut').textContent = state.measure ? 'Click a first point on the car' : 'Off';
}
function addMeasurePoint(p) {
  const accent = state.scene === 'blueprint' ? '#ffffff' : '#ff3d7f';
  if (measurePts.length === 2) { measurePts = []; measureGroup.clear(); }
  measurePts.push(p.clone());
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.028, 16, 12), new THREE.MeshBasicMaterial({ color: accent, depthTest: false }));
  dot.renderOrder = 12;
  dot.position.copy(p);
  measureGroup.add(dot);
  if (measurePts.length === 1) { $('measureOut').textContent = 'Click a second point'; return; }
  const [a, b] = measurePts;
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([a, b]), new THREE.LineBasicMaterial({ color: accent, depthTest: false }));
  line.renderOrder = 11;
  measureGroup.add(line);
  const d = a.distanceTo(b) * 1000;
  const el = document.createElement('div'); el.className = 'dim measure'; el.textContent = `${fmt(d)} mm`;
  const o = new CSS2DObject(el); o.position.copy(a).add(b).multiplyScalar(0.5); measureGroup.add(o);
  $('measureOut').textContent = `${fmt(d)} mm (dx ${fmt(Math.abs(b.x - a.x) * 1000)}, dy ${fmt(Math.abs(b.y - a.y) * 1000)}, dz ${fmt(Math.abs(b.z - a.z) * 1000)})`;
}

// ---------- Camera moves ----------
let fly = null;
function setView(name) {
  state.view = name;
  $('viewName').textContent = name;
  document.querySelectorAll('[data-view]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === name)));
}
const VIEWS = {
  Front: [1, 0, 0], Back: [-1, 0, 0], Right: [0, 0, 1], Left: [0, 0, -1],
  Top: [-0.0008, 1, 0], Bottom: [-0.0008, -1, 0], Iso: [0.78, 0.42, 0.62],
};
function fitDistance() {
  const aspect = stage.clientWidth / Math.max(1, stage.clientHeight);
  const r = aspect < 1 ? 2.45 : 2.8;
  const vf = THREE.MathUtils.degToRad(persp.fov) / 2;
  const hf = Math.atan(Math.tan(vf) * aspect);
  return (r / Math.sin(Math.min(vf, hf))) * 1.02;
}
function orthoZoomFor(dist) { return 2 / (2 * dist * Math.tan(THREE.MathUtils.degToRad(persp.fov) / 2)); }
function perspDistanceForOrtho() { return (2 / ortho.zoom) / (2 * Math.tan(THREE.MathUtils.degToRad(persp.fov) / 2)); }
function currentDistance() { return camera.isOrthographicCamera ? perspDistanceForOrtho() : camera.position.distanceTo(controls.target); }
function flyTo(dir, { dist = null, target = null, name = null, dur = 0.75 } = {}) {
  const d = new THREE.Vector3(...(Array.isArray(dir) ? dir : dir.toArray())).normalize();
  const fromT = controls.target.clone();
  const toT = target ? target.clone() : new THREE.Vector3(0, 0.55, 0);
  const fromDir = camera.position.clone().sub(fromT).normalize();
  const fromDist = camera.position.distanceTo(fromT);
  const want = dist ?? fitDistance();
  const isOrtho = camera.isOrthographicCamera;
  if (fromDir.dot(d) < -0.98) fromDir.add(new THREE.Vector3(0, 0.3, 0.3)).normalize();
  fly = { t: 0, dur: reduceMotion ? 0.001 : dur, fromT, toT, fromDir, d, fromDist, toDist: isOrtho ? fromDist : want, fromZoom: camera.zoom, toZoom: isOrtho ? orthoZoomFor(want) : camera.zoom };
  setView(name || 'Custom');
}
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
function stepFly(dt) {
  if (!fly) return;
  fly.t = Math.min(1, fly.t + dt / fly.dur);
  const k = ease(fly.t);
  const dir = fly.fromDir.clone().lerp(fly.d, k).normalize();
  const tgt = fly.fromT.clone().lerp(fly.toT, k);
  controls.target.copy(tgt);
  camera.position.copy(tgt).addScaledVector(dir, THREE.MathUtils.lerp(fly.fromDist, fly.toDist, k));
  if (camera.isOrthographicCamera) { camera.zoom = THREE.MathUtils.lerp(fly.fromZoom, fly.toZoom, k); camera.updateProjectionMatrix(); }
  camera.lookAt(tgt);
  if (fly.t >= 1) fly = null;
}

// Guided tour: a slow sequence of camera moves.
const TOUR = [
  { dir: [0.9, 0.18, 0.55], f: 0.82, name: 'Iso' }, { dir: [0.05, 0.12, 1], f: 0.9, name: 'Right' },
  { dir: [-0.85, 0.3, 0.5], f: 0.85, name: 'Custom' }, { dir: [-0.001, 1, 0], f: 1.0, name: 'Top' },
  { dir: [0.95, 0.08, -0.3], f: 0.7, name: 'Custom' }, { dir: [0.4, 0.03, -0.92], f: 0.62, name: 'Custom' },
];
let tour = null;
function startTour() {
  stopTour();
  let i = 0;
  const step = () => {
    const s = TOUR[i % TOUR.length];
    flyTo(s.dir, { dist: fitDistance() * s.f, name: s.name, dur: 2.4 });
    i++;
    tour = setTimeout(step, 4200);
  };
  step();
  $('tourBtn').setAttribute('aria-pressed', 'true');
  $('tourBtn').textContent = 'Stop tour';
}
function stopTour() {
  if (tour) clearTimeout(tour);
  tour = null;
  $('tourBtn').setAttribute('aria-pressed', 'false');
  $('tourBtn').textContent = 'Play tour';
}

const cube = new ViewCube($('cube'), (dir, raw) => {
  stopTour();
  const names = { '1,0,0': 'Front', '-1,0,0': 'Back', '0,1,0': 'Top', '0,-1,0': 'Bottom', '0,0,1': 'Right', '0,0,-1': 'Left' };
  const n = names[[raw.x, raw.y, raw.z].join(',')];
  if (n) flyTo(VIEWS[n], { name: n });
  else flyTo(dir, { name: 'Custom' });
});

// ---------- Projection ----------
function setProjection(toOrtho) {
  if (toOrtho === camera.isOrthographicCamera) return;
  const target = controls.target.clone();
  const dir = camera.position.clone().sub(target).normalize();
  if (toOrtho) {
    ortho.zoom = orthoZoomFor(persp.position.distanceTo(target));
    ortho.position.copy(target).addScaledVector(dir, 20);
    ortho.up.copy(persp.up);
    camera = ortho;
  } else {
    persp.position.copy(target).addScaledVector(dir, perspDistanceForOrtho());
    camera = persp;
  }
  camera.lookAt(target);
  controls.object = camera;
  renderPass.camera = camera;
  resize();
  controls.update();
  state.ortho = toOrtho;
  $('projName').textContent = toOrtho ? 'Orthographic' : 'Perspective';
}

// ---------- Resize ----------
function resize() {
  const w = stage.clientWidth, h = stage.clientHeight;
  renderer.setSize(w, h, false);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(w, h);
  labelRenderer.setSize(w, h);
  const a = w / Math.max(1, h);
  persp.aspect = a; persp.updateProjectionMatrix();
  ortho.left = -a; ortho.right = a; ortho.top = 1; ortho.bottom = -1; ortho.updateProjectionMatrix();
  cube.resize();
}
new ResizeObserver(resize).observe(stage);

// ---------- Picking: focus, hover readout, measuring ----------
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
  if (state.measure) return;
  const hit = pick(e);
  if (!hit) { flyTo(camera.position.clone().sub(controls.target), { name: state.view }); return; }
  const dir = camera.position.clone().sub(controls.target).normalize();
  flyTo(dir, { dist: Math.max(1.4, currentDistance() * 0.6), target: hit.point, name: 'Custom' });
});
let downAt = null;
renderer.domElement.addEventListener('pointerdown', (e) => { downAt = { x: e.clientX, y: e.clientY }; });
renderer.domElement.addEventListener('pointerup', (e) => {
  if (!state.measure || !downAt) return;
  if (Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 5) return;
  const hit = pick(e);
  if (hit) addMeasurePoint(hit.point);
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
    renderer.domElement.style.cursor = state.measure ? (hit ? 'crosshair' : 'not-allowed') : '';
  }, 90);
});
controls.addEventListener('start', () => { fly = null; stopTour(); if (state.view !== 'Custom') setView('Custom'); });

// ---------- UI wiring ----------
$('garage').innerHTML = CARS.map((c) => `<button type="button" data-car="${c.id}" aria-pressed="false"><b>${c.name}</b><span>${c.kind}</span></button>`).join('');
$('garage').addEventListener('click', (e) => {
  const b = e.target.closest('[data-car]');
  if (!b || b.dataset.car === state.car) return;
  switchCar(b.dataset.car);
});
function switchCar(id) {
  document.body.classList.add('building');
  $('building').textContent = `Building ${carById(id).name}`;
  setTimeout(() => {
    try { loadCar(id); } finally { document.body.classList.remove('building'); }
    flyTo(VIEWS.Iso, { name: 'Iso', dur: 1.1 });
  }, 30);
}

function bindToggle(id, keyName, after) {
  const el = $(id);
  el.checked = state[keyName];
  el.addEventListener('change', () => { state[keyName] = el.checked; after?.(); });
}
document.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => {
  stopTour();
  const v = b.dataset.view;
  if (v === 'Fit') flyTo(camera.position.clone().sub(controls.target), { name: state.view });
  else flyTo(VIEWS[v], { name: v });
}));
document.querySelectorAll('input[name=mode]').forEach((r) => r.addEventListener('change', () => { state.mode = r.value; applyMode(); }));
document.querySelectorAll('input[name=scene]').forEach((r) => r.addEventListener('change', () => {
  state.scene = r.value;
  const S = SCENES[state.scene];
  state.glow = S.glow; $('optGlow').checked = state.glow;
  if (state.scene === 'blueprint') state.mode = 'xray';
  else if (state.mode === 'xray' && r.value !== 'blueprint') state.mode = 'shaded';
  applyScene(); applyMode(); buildDims(); dims.visible = state.dims; cube.restyle();
}));
bindToggle('optGlow', 'glow');
bindToggle('optGrid', 'grid', () => { grid.visible = state.grid; });
bindToggle('optAxes', 'axes', () => { axes.visible = state.axes; });
bindToggle('optDims', 'dims', () => { dims.visible = state.dims; });
bindToggle('optOrtho', 'ortho', () => setProjection(state.ortho));
bindToggle('optDoors', 'doors');
bindToggle('optLights', 'lights');
bindToggle('optSpin', 'spin');
bindToggle('optTurn', 'turntable', () => { controls.autoRotate = state.turntable; });
bindToggle('optMeasure', 'measure', () => { clearMeasure(); document.body.classList.toggle('measuring', state.measure); });
$('measureClear').addEventListener('click', clearMeasure);
bindToggle('optSection', 'section', () => { $('secControls').hidden = !state.section; applySection(); });
$('secAxis').addEventListener('change', (e) => { state.secAxis = e.target.value; applySection(); });
$('secPos').addEventListener('input', (e) => { state.secPos = +e.target.value / 100; applySection(); });
$('steer').addEventListener('input', (e) => { state.steer = +e.target.value; $('steerOut').textContent = `${state.steer}°`; });
$('explode').addEventListener('input', (e) => { state.explode = +e.target.value / 100; $('explodeOut').textContent = `${e.target.value}%`; });
$('ride').addEventListener('input', (e) => { state.ride = +e.target.value; $('rideOut').textContent = `${state.ride > 0 ? '+' : ''}${state.ride} mm`; });
$('rimStyle').innerHTML = Object.entries(RIM_STYLES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
$('rimStyle').addEventListener('change', (e) => {
  state.rim = e.target.value;
  document.body.classList.add('building');
  $('building').textContent = 'Fitting new wheels';
  setTimeout(() => { try { loadCar(state.car, { resetLook: false }); } finally { document.body.classList.remove('building'); } }, 30);
});
$('tourBtn').addEventListener('click', () => (tour ? stopTour() : startTour()));

const swatches = $('swatches');
swatches.innerHTML = PAINTS.map((p) => `<button type="button" class="swatch" style="--c:${p.hex}" data-hex="${p.hex}" aria-label="${p.name}" title="${p.name}"></button>`).join('');
function markSwatch() { swatches.querySelectorAll('.swatch').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.hex === state.paint))); $('customPaint').value = state.paint; }
swatches.addEventListener('click', (e) => { const b = e.target.closest('.swatch'); if (!b) return; state.paint = b.dataset.hex; applyPaint(); markSwatch(); });
$('customPaint').addEventListener('input', (e) => { state.paint = e.target.value; applyPaint(); markSwatch(); });
document.querySelectorAll('input[name=finish]').forEach((r) => r.addEventListener('change', () => { state.finish = r.value; applyPaint(); }));
$('calipers').innerHTML = CALIPERS.map((p) => `<button type="button" class="swatch small" style="--c:${p.hex}" data-hex="${p.hex}" aria-label="${p.name} calipers" title="${p.name}"></button>`).join('');
$('stripeColors').innerHTML = STRIPES.map((p) => `<button type="button" class="swatch small" style="--c:${p.hex}" data-hex="${p.hex}" aria-label="${p.name} stripes" title="${p.name}"></button>`).join('');
$('stripeColors').addEventListener('click', (e) => { const b = e.target.closest('.swatch'); if (!b) return; state.stripe = b.dataset.hex; if (!state.stripes) $('optStripes').click(); applyStripes(); });
bindToggle('optStripes', 'stripes', applyStripes);
$('rimColors').innerHTML = RIMS.map((p) => `<button type="button" class="swatch small" style="--c:${p.hex}" data-hex="${p.hex}" aria-label="${p.name} wheels" title="${p.name}"></button>`).join('');
$('rimColors').addEventListener('click', (e) => { const b = e.target.closest('.swatch'); if (!b) return; state.rimColor = b.dataset.hex; applyRim(); });
$('calipers').addEventListener('click', (e) => { const b = e.target.closest('.swatch'); if (!b) return; state.caliper = b.dataset.hex; applyCaliper(); });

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
  $('shotSave').download = `${def.id}.png`;
  $('shot').showModal();
}

const KEYMAP = { '1': 'Front', '2': 'Back', '3': 'Left', '4': 'Right', '5': 'Top', '6': 'Bottom', '0': 'Iso' };
window.addEventListener('keydown', (e) => {
  if (e.target.closest('input, select, textarea, dialog') && !e.target.matches('input[type=checkbox], input[type=radio]')) return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key.toLowerCase();
  const click = (id) => $(id).click();
  if (KEYMAP[e.key]) { stopTour(); flyTo(VIEWS[KEYMAP[e.key]], { name: KEYMAP[e.key] }); }
  else if (k === 'f') flyTo(camera.position.clone().sub(controls.target), { name: state.view });
  else if (k === 'o') click('optOrtho');
  else if (k === 'g') click('optGrid');
  else if (k === 'm') click('optDims');
  else if (k === 'd') click('optDoors');
  else if (k === 'l') click('optLights');
  else if (k === 'w') click('optSpin');
  else if (k === 't') click('optTurn');
  else if (k === 'x') click('optSection');
  else if (k === 'r') click('optMeasure');
  else if (k === 'b') click('optGlow');
  else if (k === 's') click('optStripes');
  else if (k === 'c') { const i = CARS.findIndex((c) => c.id === state.car); switchCar(CARS[(i + 1) % CARS.length].id); }
  else if (k === 'p') screenshot();
  else if (k === 'escape' && state.measure) click('optMeasure');
  else if (k === '?' || k === 'h') $('help').open ? $('help').close() : $('help').showModal();
  else if (k === 'v') {
    const order = ['shaded', 'edges', 'wire', 'xray', 'clay'];
    state.mode = order[(order.indexOf(state.mode) + 1) % order.length];
    applyMode();
  } else return;
  e.preventDefault();
});
window.addEventListener('hashchange', () => { const id = location.hash.slice(1); if (CARS.some((c) => c.id === id) && id !== state.car) switchCar(id); });

function restyle() {
  applyScene();
  buildDims(); dims.visible = state.dims;
  applyMode();
  cube.restyle();
}
new MutationObserver(restyle).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', restyle);

// ---------- Animation loop ----------
const clock = new THREE.Clock();
const camOut = $('camPos');
let frames = 0, fpsT = 0;
const approach = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));
function render(dt, force = false, real = dt) {
  doorT = approach(doorT, state.doors ? 1 : 0, reduceMotion ? 60 : 3.2, dt);
  for (const d of parts.doors) poseDoor(d, doorT);
  lightT = approach(lightT, state.lights ? 1 : 0, 8, dt);
  const glowing = state.glow;
  mats.led.emissiveIntensity = 0.15 + (glowing ? 4.5 : 3.6) * lightT;
  mats.tail.emissiveIntensity = 0.1 + (glowing ? 2.2 : 1.3) * lightT;
  const beamOn = SCENES[state.scene].beams ? lightT * 14 : 0;
  for (const b of beams) b.intensity = beamOn;
  for (const w of parts.wheels) {
    if (state.spin) w.spin.rotation.z -= dt * 9;
    if (w.front) w.mount.rotation.y = THREE.MathUtils.degToRad(state.steer);
  }
  explodeT = approach(explodeT, state.explode, reduceMotion ? 60 : 7, dt);
  for (const e of parts.explode) e.obj.position.copy(e.base).addScaledVector(e.to, explodeT);
  rideT = approach(rideT, state.ride / 1000, reduceMotion ? 60 : 6, dt);
  parts.sprung.position.y = rideT;

  stepFly(Math.min(real, 0.25));
  if (!fly) controls.update(dt);
  if (state.glow) composer.render(dt);
  else renderer.render(scene, camera);
  labelRenderer.render(scene, camera);
  cube.render(camera, controls.target);
  if (!force) {
    const p = camera.position;
    camOut.textContent = `${fmt(p.x * 1000)}, ${fmt(p.y * 1000)}, ${fmt(p.z * 1000)}`;
  }
}
function loop() {
  const real = clock.getDelta();
  frames++; fpsT += real;
  if (fpsT > 0.5) { $('fps').textContent = Math.round(frames / fpsT); frames = 0; fpsT = 0; }
  render(Math.min(0.05, real), false, real);
  requestAnimationFrame(loop);
}

// ---------- Start ----------
const startId = location.hash.slice(1);
applyScene();
loadCar(CARS.some((c) => c.id === startId) ? startId : CARS[0].id);
resize();
persp.position.copy(new THREE.Vector3(...VIEWS.Iso).normalize().multiplyScalar(fitDistance() * 1.25)).add(controls.target);
controls.update();
flyTo(VIEWS.Iso, { name: 'Iso' });
document.fonts?.ready.then(() => cube.restyle());
document.body.classList.add('ready');
if (matchMedia('(min-width: 900px)').matches) { document.body.classList.add('panel-open'); $('panelToggle').setAttribute('aria-expanded', 'true'); }
loop();
window.__viewer = { state, camera: () => camera, controls, flyTo, VIEWS, switchCar, startTour, stopTour, addMeasurePoint, beams: () => beams, scene };
