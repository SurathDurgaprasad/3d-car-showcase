// Halcyon S1: an original, procedurally built supercar.
// Units are metres. +X points forward, +Y up, +Z to the car's right.
// Nothing here is traced from a real car; every surface comes from the curves below.
import * as THREE from 'three';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// Smooth curve through [x, value] keys (cubic Hermite with averaged slopes).
function curve(keys) {
  const n = keys.length;
  const slope = (j) => {
    if (j <= 0) return (keys[1][1] - keys[0][1]) / (keys[1][0] - keys[0][0]);
    if (j >= n - 1) return (keys[n - 1][1] - keys[n - 2][1]) / (keys[n - 1][0] - keys[n - 2][0]);
    return (keys[j + 1][1] - keys[j - 1][1]) / (keys[j + 1][0] - keys[j - 1][0]);
  };
  return (x) => {
    if (x <= keys[0][0]) return keys[0][1];
    if (x >= keys[n - 1][0]) return keys[n - 1][1];
    let i = 0;
    while (x > keys[i + 1][0]) i++;
    const [x0, y0] = keys[i], [x1, y1] = keys[i + 1];
    const h = x1 - x0, t = (x - x0) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * h * slope(i) +
      (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * h * slope(i + 1);
  };
}

export const SPEC = {
  name: 'Halcyon S1',
  length: 4.62,
  front: 2.31,
  rear: -2.31,
  axleF: 1.40,
  axleR: -1.30,
  wheelR: 0.355,
  trackF: 0.83,
  trackR: 0.845,
  tireWF: 0.27,
  tireWR: 0.33,
};

const ARCH_R = 0.405;

// Body section curves along the length.
const halfWidth = curve([[-2.31, 0.84], [-2.18, 0.96], [-1.9, 1.01], [-1.3, 1.02], [-0.7, 0.985],
  [0.0, 0.94], [0.6, 0.955], [1.4, 0.99], [1.9, 0.96], [2.17, 0.85], [2.31, 0.64]]);
const topLine = curve([[-2.31, 0.80], [-2.15, 0.92], [-1.75, 0.955], [-1.15, 1.0], [-0.55, 1.10],
  [-0.12, 1.15], [0.28, 1.12], [0.72, 0.95], [1.0, 0.855], [1.4, 0.80], [1.85, 0.69],
  [2.15, 0.56], [2.31, 0.44]]);
const beltLine = curve([[-2.31, 0.58], [-1.8, 0.61], [-1.0, 0.58], [0, 0.52], [1.0, 0.49],
  [1.9, 0.43], [2.31, 0.33]]);
const sillLine = curve([[-2.31, 0.32], [-2.05, 0.17], [-1.75, 0.135], [1.85, 0.135], [2.15, 0.15], [2.31, 0.21]]);
const squareness = curve([[-2.31, 3.0], [-1.6, 4.2], [0, 4.4], [1.6, 4.0], [2.31, 2.8]]);
// How much the upper body pulls inward toward the roof (the greenhouse).
const tumble = curve([[-2.31, 0.10], [-1.3, 0.14], [-0.75, 0.30], [-0.2, 0.36], [0.5, 0.33], [1.0, 0.16], [2.31, 0.10]]);
// Fender bulges over each axle.
const fender = (x) =>
  0.045 * Math.exp(-(((x - SPEC.axleF) / 0.38) ** 2)) + 0.06 * Math.exp(-(((x - SPEC.axleR) / 0.45) ** 2));

function archLift(x) {
  let y = 0;
  for (const a of [SPEC.axleF, SPEC.axleR]) {
    const d = Math.abs(x - a);
    if (d < ARCH_R) y = Math.max(y, SPEC.wheelR + Math.sqrt(ARCH_R * ARCH_R - d * d));
  }
  return y;
}

function section(x) {
  const top = topLine(x);
  const bottom = Math.max(sillLine(x), archLift(x));
  const yc = Math.max(beltLine(x), bottom + 0.025);
  return { w: halfWidth(x), top, bottom, yc, n: squareness(x), tum: tumble(x), fen: fender(x) };
}

// Point on the body skin. theta runs from -PI/2 (underside centre) round the right side,
// over the roof (PI/2), down the left side and back underneath (3PI/2).
export function skin(x, theta, out = new THREE.Vector3()) {
  const S = section(x);
  const c = Math.cos(theta), s = Math.sin(theta);
  const lat = Math.pow(Math.abs(c), 2 / S.n);
  let y, z;
  if (s >= 0) {
    const v = Math.pow(s, 2 / S.n);
    y = S.yc + (S.top - S.yc) * v;
    y += S.fen * Math.exp(-(((lat - 0.74) / 0.17) ** 2)) * Math.min(1, s * 3);
    z = Math.sign(c) * S.w * lat * (1 - S.tum * Math.pow(s, 1.6));
  } else {
    const v = Math.pow(-s, 2 / (S.n * 1.35));
    y = S.yc - (S.yc - S.bottom) * v;
    z = Math.sign(c) * S.w * lat * (1 - 0.06 * (-s));
  }
  return out.set(x, y, z);
}

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3();
function skinNormal(x, theta, out = new THREE.Vector3()) {
  const e = 1e-3;
  skin(x + e, theta, _a); skin(x - e, theta, _b);
  const dx = _a.sub(_b);
  skin(x, theta + e, _c); skin(x, theta - e, _d);
  const dt = _c.sub(_d);
  out.crossVectors(dt, dx).normalize();
  // Make sure it points away from the body's core.
  const p = skin(x, theta, _b);
  const core = _c.set(x, section(x).yc, 0);
  if (out.dot(p.sub(core)) < 0) out.negate();
  return out;
}

// A grid surface over (x, theta); range(x) returns [theta0, theta1].
function patch({ x0, x1, range, nx = 48, nt = 24, offset = 0.003, keep, flip = false }) {
  const pos = [], uv = [], idx = [];
  const p = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i <= nx; i++) {
    const x = x0 + (x1 - x0) * (i / nx);
    const [t0, t1] = range(x);
    for (let j = 0; j <= nt; j++) {
      const t = t0 + (t1 - t0) * (j / nt);
      skin(x, t, p); skinNormal(x, t, n);
      p.addScaledVector(n, offset);
      pos.push(p.x, p.y, p.z);
      uv.push(i / nx, j / nt);
    }
  }
  const row = nt + 1;
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < nt; j++) {
      if (keep && !keep(x0 + (x1 - x0) * ((i + 0.5) / nx), j, i)) continue;
      const a = i * row + j, b = a + row, c = b + 1, d = a + 1;
      idx.push(a, b, d, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  orient(g, flip);
  return g;
}

// Flip triangle winding if the shading normals ended up pointing inward.
function orient(g, invert = false) {
  const idx = g.index.array, pos = g.attributes.position;
  if (idx.length < 3) return g;
  const t = Math.floor(idx.length / 6) * 3;
  const A = new THREE.Vector3().fromBufferAttribute(pos, idx[t]);
  const B = new THREE.Vector3().fromBufferAttribute(pos, idx[t + 1]);
  const C = new THREE.Vector3().fromBufferAttribute(pos, idx[t + 2]);
  const fn = new THREE.Vector3().crossVectors(B.clone().sub(A), C.clone().sub(A));
  const core = new THREE.Vector3(A.x, section(A.x).yc, 0);
  let inward = fn.dot(A.clone().sub(core)) < 0;
  if (invert) inward = !inward;
  if (inward) {
    for (let i = 0; i < idx.length; i += 3) { const tmp = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = tmp; }
    g.index.needsUpdate = true;
    g.computeVertexNormals();
  }
  return g;
}

const asin = Math.asin;
const RIGHT = (f) => (x) => f(x);
const LEFT = (f) => (x) => { const [a, b] = f(x); return [Math.PI - b, Math.PI - a]; };

// Door cut on the right side, in (x, theta).
const DOOR = { x0: -0.6, x1: 0.8, t0: -0.5, tBelt: asin(0.40) };
const sideWindowTop = (x) => asin(lerp(0.52, 0.86, smooth(-0.6, -0.2, x)));
function lerp(a, b, t) { return a + (b - a) * t; }

function inDoorCut(x, theta) {
  // theta for the right side; mirrored for the left.
  let t = theta;
  if (t > Math.PI / 2) t = Math.PI - t;
  if (x < DOOR.x0 + 0.015 || x > DOOR.x1 - 0.015) return false;
  if (t < DOOR.t0 + 0.02) return false;
  const top = x < 0.27 ? sideWindowTop(x) - 0.02 : DOOR.tBelt - 0.02;
  return t < top;
}

function buildBody() {
  const NX = 260, NT = 104;
  const xs = [];
  for (let i = 0; i <= NX; i++) xs.push(SPEC.rear + (SPEC.front - SPEC.rear) * (i / NX));
  const ts = [];
  for (let j = 0; j <= NT; j++) ts.push(-Math.PI / 2 + TAU * (j / NT));
  const pos = [], idx = [];
  const p = new THREE.Vector3();
  for (const x of xs) for (const t of ts) { skin(x, t, p); pos.push(p.x, p.y, p.z); }
  const row = NT + 1;
  for (let i = 0; i < NX; i++) {
    const xm = (xs[i] + xs[i + 1]) / 2;
    for (let j = 0; j < NT; j++) {
      const tm = (ts[j] + ts[j + 1]) / 2;
      if (inDoorCut(xm, tm)) continue;
      const a = i * row + j, b = a + row, c = b + 1, d = a + 1;
      idx.push(a, b, d, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  // Weld the theta seam so normals are smooth there.
  g.computeVertexNormals();
  const nrm = g.attributes.normal;
  for (let i = 0; i <= NX; i++) {
    const a = i * row, b = i * row + NT;
    const nx = nrm.getX(a) + nrm.getX(b), ny = nrm.getY(a) + nrm.getY(b), nz = nrm.getZ(a) + nrm.getZ(b);
    const l = Math.hypot(nx, ny, nz) || 1;
    nrm.setXYZ(a, nx / l, ny / l, nz / l); nrm.setXYZ(b, nx / l, ny / l, nz / l);
  }
  orient(g);
  return g;
}

function cap(x, flipSign) {
  const NT = 112, pos = [], idx = [];
  const S = section(x), p = new THREE.Vector3();
  pos.push(x, (S.top + S.bottom) / 2, 0);
  for (let j = 0; j <= NT; j++) { skin(x, -Math.PI / 2 + TAU * (j / NT), p); pos.push(p.x, p.y, p.z); }
  for (let j = 1; j <= NT; j++) flipSign > 0 ? idx.push(0, j, j + 1) : idx.push(0, j + 1, j);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function airfoil(chord, thick) {
  const s = new THREE.Shape();
  const N = 40, up = [], lo = [];
  for (let i = 0; i <= N; i++) {
    const xx = (1 - Math.cos((i / N) * Math.PI)) / 2;
    const t = 5 * thick * (0.2969 * Math.sqrt(xx) - 0.126 * xx - 0.3516 * xx ** 2 + 0.2843 * xx ** 3 - 0.1036 * xx ** 4);
    const camber = 0.06 * (1 - (2 * xx - 1) ** 2);
    up.push([-xx * chord, (camber + t) * chord]);
    lo.push([-xx * chord, (camber - t) * chord * 0.6]);
  }
  s.moveTo(up[0][0], up[0][1]);
  for (const [a, b] of up) s.lineTo(a, b);
  for (let i = lo.length - 1; i >= 0; i--) s.lineTo(lo[i][0], lo[i][1]);
  return s;
}

function roundedBox(w, h, d, r = 0.02, seg = 3) {
  const shape = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  shape.moveTo(x + r, y);
  shape.lineTo(x + w - r, y); shape.quadraticCurveTo(x + w, y, x + w, y + r);
  shape.lineTo(x + w, y + h - r); shape.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  shape.lineTo(x + r, y + h); shape.quadraticCurveTo(x, y + h, x, y + h - r);
  shape.lineTo(x, y + r); shape.quadraticCurveTo(x, y, x + r, y);
  const g = new THREE.ExtrudeGeometry(shape, { depth: d - 2 * r, bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelSegments: seg, curveSegments: seg * 2 });
  g.translate(0, 0, -(d - 2 * r) / 2);
  return g;
}

function buildWheel(width, mats, side) {
  const R = SPEC.wheelR, hw = width / 2;
  const mount = new THREE.Group();
  const spin = new THREE.Group();
  const look = new THREE.Group();
  look.scale.z = side; // mirror so the face always points outward
  spin.add(look);
  mount.add(spin);

  // Tyre: a lathe around Y, turned to lie on Z.
  const rimR = 0.25;
  const prof = [
    [rimR - 0.005, -hw + 0.012], [0.29, -hw - 0.004], [0.325, -hw + 0.002], [0.347, -hw + 0.02],
    [R, -hw + 0.05], [R + 0.002, 0], [R, hw - 0.05], [0.347, hw - 0.02], [0.325, hw - 0.002],
    [0.29, hw + 0.004], [rimR - 0.005, hw - 0.012],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const tyreG = new THREE.LatheGeometry(prof, 72);
  tyreG.rotateX(Math.PI / 2);
  const tyre = new THREE.Mesh(tyreG, mats.tyre);
  tyre.name = 'Tyre';
  look.add(tyre);

  // Rim face: a disc with ten spoke windows cut out.
  const face = new THREE.Shape();
  face.absarc(0, 0, rimR, 0, TAU, false);
  const spokes = 10;
  for (let k = 0; k < spokes; k++) {
    const a0 = (k / spokes) * TAU + 0.075, a1 = ((k + 1) / spokes) * TAU - 0.075;
    const h = new THREE.Path();
    const rIn = 0.085, rOut = 0.215;
    h.moveTo(Math.cos(a0 + 0.06) * rIn, Math.sin(a0 + 0.06) * rIn);
    h.lineTo(Math.cos(a0) * rOut, Math.sin(a0) * rOut);
    h.absarc(0, 0, rOut, a0, a1, false);
    h.lineTo(Math.cos(a1 - 0.06) * rIn, Math.sin(a1 - 0.06) * rIn);
    h.absarc(0, 0, rIn, a1 - 0.06, a0 + 0.06, true);
    face.holes.push(h);
  }
  const faceG = new THREE.ExtrudeGeometry(face, { depth: 0.022, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 48 });
  faceG.translate(0, 0, hw - 0.055);
  const rim = new THREE.Mesh(faceG, mats.rim);
  rim.name = 'Wheel';
  look.add(rim);

  const barrelG = new THREE.CylinderGeometry(rimR, rimR, width - 0.03, 64, 1, true);
  barrelG.rotateX(Math.PI / 2);
  look.add(new THREE.Mesh(barrelG, mats.rimInner));

  const hubG = new THREE.CylinderGeometry(0.055, 0.06, 0.05, 6);
  hubG.rotateX(Math.PI / 2); hubG.translate(0, 0, hw - 0.03);
  look.add(new THREE.Mesh(hubG, mats.chrome));

  const discG = new THREE.CylinderGeometry(0.195, 0.195, 0.032, 64);
  discG.rotateX(Math.PI / 2); discG.translate(0, 0, hw - 0.12);
  look.add(new THREE.Mesh(discG, mats.disc));

  // Caliper: does not spin.
  const cal = new THREE.Shape();
  cal.absarc(0, 0, 0.215, 0.55, 1.65, false);
  cal.absarc(0, 0, 0.145, 1.65, 0.55, true);
  const calG = new THREE.ExtrudeGeometry(cal, { depth: 0.05, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 2, curveSegments: 24 });
  calG.translate(0, 0, hw - 0.145);
  const caliperHolder = new THREE.Group();
  caliperHolder.scale.z = side;
  const caliper = new THREE.Mesh(calG, mats.caliper);
  caliper.rotation.z = Math.PI * 0.62;
  caliperHolder.add(caliper);
  mount.add(caliperHolder);

  return { mount, spin };
}

export function createMaterials() {
  const m = {
    paint: new THREE.MeshPhysicalMaterial({ color: 0xa8131d, metalness: 0.55, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.035, side: THREE.DoubleSide }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x0b0f15, metalness: 0.1, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.0, transparent: true, opacity: 0.93 }),
    carbon: new THREE.MeshPhysicalMaterial({ color: 0x15171a, metalness: 0.3, roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.35, envMapIntensity: 0.5 }),
    trim: new THREE.MeshStandardMaterial({ color: 0x0c0d10, metalness: 0.2, roughness: 0.7, side: THREE.DoubleSide }),
    interior: new THREE.MeshStandardMaterial({ color: 0x2a2523, metalness: 0.0, roughness: 0.85, side: THREE.DoubleSide }),
    leather: new THREE.MeshStandardMaterial({ color: 0x5a3324, metalness: 0.0, roughness: 0.6 }),
    tyre: new THREE.MeshStandardMaterial({ color: 0x141414, metalness: 0.0, roughness: 0.88 }),
    rim: new THREE.MeshPhysicalMaterial({ color: 0x2b2e33, metalness: 0.9, roughness: 0.28, clearcoat: 0.5 }),
    rimInner: new THREE.MeshStandardMaterial({ color: 0x1a1b1e, metalness: 0.8, roughness: 0.5, side: THREE.DoubleSide }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xd8dadd, metalness: 1, roughness: 0.12 }),
    disc: new THREE.MeshStandardMaterial({ color: 0x8c8f94, metalness: 0.85, roughness: 0.38 }),
    caliper: new THREE.MeshStandardMaterial({ color: 0xe0a526, metalness: 0.3, roughness: 0.35 }),
    lampGlass: new THREE.MeshPhysicalMaterial({ color: 0x15181d, metalness: 0.6, roughness: 0.08, clearcoat: 1 }),
    led: new THREE.MeshStandardMaterial({ color: 0xf2f6ff, emissive: 0xdfe9ff, emissiveIntensity: 0.6, roughness: 0.3 }),
    tail: new THREE.MeshStandardMaterial({ color: 0x4a0508, emissive: 0xff0012, emissiveIntensity: 0.5, roughness: 0.3 }),
  };
  for (const [k, v] of Object.entries(m)) v.name = k;
  return m;
}

const LABELS = {
  paint: 'Body panel', glass: 'Glass', carbon: 'Carbon trim', trim: 'Trim', interior: 'Cabin',
  leather: 'Seat', tyre: 'Tyre', rim: 'Wheel', rimInner: 'Wheel barrel', chrome: 'Centre lock',
  disc: 'Brake disc', caliper: 'Brake caliper', lampGlass: 'Lamp housing', led: 'Headlight', tail: 'Tail light',
};

function mesh(g, mat, name) {
  const m = new THREE.Mesh(g, mat);
  m.name = name || LABELS[mat.name] || mat.name;
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export function buildCar(mats) {
  const car = new THREE.Group();
  car.name = SPEC.name;
  const parts = {};

  // ---- Body shell ----
  const bodyGroup = new THREE.Group(); bodyGroup.name = 'Body';
  bodyGroup.add(mesh(buildBody(), mats.paint, 'Body shell'));
  bodyGroup.add(mesh(cap(SPEC.front - 0.0005, 1), mats.paint, 'Nose'));
  const grille = mesh(roundedBox(0.03, 0.09, 0.9, 0.02), mats.trim, 'Front intake');
  grille.position.set(SPEC.front + 0.002, 0.29, 0);
  bodyGroup.add(grille);
  bodyGroup.add(mesh(cap(SPEC.rear + 0.0005, -1), mats.paint, 'Tail'));
  const rearGrille = mesh(roundedBox(0.03, 0.2, 1.3, 0.02), mats.trim, 'Rear grille');
  rearGrille.position.set(SPEC.rear - 0.003, 0.52, 0);
  bodyGroup.add(rearGrille);

  // Lower front intakes either side of the nose.
  const intakeRange = (x) => { const k = smooth(1.98, 2.25, x); return [lerp(-0.25, -0.95, k), lerp(-0.05, 0.12, k)]; };
  for (const f of [RIGHT, LEFT]) bodyGroup.add(mesh(patch({ x0: 1.98, x1: 2.305, range: f(intakeRange), nx: 30, nt: 16, offset: 0.004 }), mats.trim, 'Front intake'));
  // Headlights: dark housing plus a thin LED blade.
  const lampRange = (x) => { const k = smooth(1.84, 2.2, x); return [lerp(0.62, 0.22, k), lerp(0.92, 0.6, k)]; };
  const ledRange = (x) => { const k = smooth(1.9, 2.18, x); return [lerp(0.80, 0.40, k), lerp(0.85, 0.47, k)]; };
  for (const f of [RIGHT, LEFT]) {
    bodyGroup.add(mesh(patch({ x0: 1.84, x1: 2.22, range: f(lampRange), nx: 30, nt: 14, offset: 0.004 }), mats.lampGlass, 'Lamp housing'));
    bodyGroup.add(mesh(patch({ x0: 1.9, x1: 2.19, range: f(ledRange), nx: 30, nt: 4, offset: 0.007 }), mats.led, 'Headlight'));
  }
  // Side intakes ahead of the rear wheels.
  const sideRange = (x) => { const k = smooth(-1.0, -0.64, x); return [lerp(-0.32, -0.12, k), lerp(0.42, 0.16, k)]; };
  for (const f of [RIGHT, LEFT]) bodyGroup.add(mesh(patch({ x0: -1.02, x1: -0.66, range: f(sideRange), nx: 24, nt: 16, offset: 0.004 }), mats.trim, 'Side intake'));
  // Engine window behind the cabin.
  const engRange = (x) => { const k = smooth(-1.75, -0.95, x); const half = lerp(0.22, 0.42, k); return [Math.PI / 2 - half, Math.PI / 2 + half]; };
  bodyGroup.add(mesh(patch({ x0: -1.75, x1: -0.92, range: engRange, nx: 30, nt: 18, offset: 0.004 }), mats.lampGlass, 'Engine window'));
  for (let k = 0; k < 6; k++) {
    const x = -1.66 + k * 0.13;
    const half = 0.24 + 0.17 * smooth(-1.75, -0.95, x);
    const pL = skin(x, Math.PI / 2 - half), pR = skin(x, Math.PI / 2 + half), pC = skin(x, Math.PI / 2);
    const span = Math.abs(pL.z - pR.z) + 0.04;
    const slat = mesh(roundedBox(0.045, 0.014, span, 0.006), mats.carbon, 'Engine louvre');
    slat.position.set(x, pC.y + 0.012, 0);
    slat.rotation.z = 0.25;
    bodyGroup.add(slat);
  }
  // Full-width tail light bar.
  const tailG = roundedBox(0.03, 0.035, 1.56, 0.012);
  const tail = mesh(tailG, mats.tail, 'Tail light');
  tail.position.set(SPEC.rear - 0.004, 0.785, 0);
  bodyGroup.add(tail);
  for (const s of [-1, 1]) {
    const cluster = mesh(roundedBox(0.04, 0.1, 0.16, 0.015), mats.tail, 'Tail light');
    cluster.position.set(SPEC.rear + 0.02, 0.74, s * 0.72);
    bodyGroup.add(cluster);
  }
  // Exhausts.
  for (const s of [-1, 1]) {
    const exG = new THREE.CylinderGeometry(0.055, 0.055, 0.16, 32, 1, true);
    exG.rotateZ(Math.PI / 2);
    const ex = mesh(exG, mats.chrome, 'Exhaust');
    ex.position.set(SPEC.rear + 0.02, 0.5, s * 0.17);
    const plugG = new THREE.CircleGeometry(0.05, 32); plugG.rotateY(-Math.PI / 2);
    const plug = mesh(plugG, mats.trim, 'Exhaust');
    plug.position.set(SPEC.rear - 0.02, 0.5, s * 0.17);
    bodyGroup.add(ex, plug);
  }
  car.add(bodyGroup);
  parts.body = bodyGroup;

  // ---- Glass ----
  const glassGroup = new THREE.Group(); glassGroup.name = 'Glass';
  const wsRange = (x) => { const k = smooth(0.32, 0.92, x); const s0 = lerp(0.42, 0.40, k); return [asin(s0), Math.PI - asin(s0)]; };
  const ws = mesh(patch({ x0: 0.3, x1: 0.95, range: wsRange, nx: 40, nt: 60, offset: 0.004 }), mats.glass, 'Windscreen');
  glassGroup.add(ws);
  // Roof glass strip.
  const roofRange = (x) => [Math.PI / 2 - 0.36, Math.PI / 2 + 0.36];
  glassGroup.add(mesh(patch({ x0: -0.5, x1: 0.26, range: roofRange, nx: 30, nt: 20, offset: 0.004 }), mats.glass, 'Roof glass'));
  car.add(glassGroup);
  parts.glass = glassGroup;

  // ---- Doors (scissor-style, hinged at the front) ----
  parts.doors = [];
  for (const side of [1, -1]) {
    const f = side > 0 ? RIGHT : LEFT;
    const hinge = new THREE.Vector3(DOOR.x1 - 0.04, 0.86, side * 0.93);
    const door = new THREE.Group(); door.name = side > 0 ? 'Right door' : 'Left door';
    door.position.copy(hinge);
    const inner = new THREE.Group(); inner.position.copy(hinge).negate();
    door.add(inner);
    inner.add(mesh(patch({ x0: DOOR.x0, x1: DOOR.x1, range: f(() => [DOOR.t0, DOOR.tBelt]), nx: 60, nt: 30, offset: 0.0035 }), mats.paint, 'Door'));
    inner.add(mesh(patch({ x0: DOOR.x0, x1: DOOR.x1, range: f(() => [DOOR.t0, DOOR.tBelt]), nx: 30, nt: 16, offset: -0.03, flip: true }), mats.interior, 'Door card'));
    inner.add(mesh(patch({ x0: -0.58, x1: 0.27, range: f((x) => [DOOR.tBelt, sideWindowTop(x)]), nx: 40, nt: 16, offset: 0.004 }), mats.glass, 'Side window'));
    // Mirror on a short stalk.
    const mirror = new THREE.Group();
    const headG = new THREE.SphereGeometry(1, 32, 16);
    headG.scale(0.12, 0.05, 0.085);
    const head = mesh(headG, mats.paint, 'Mirror');
    head.position.set(0, 0.09, side * 0.1);
    const capG = new THREE.CircleGeometry(1, 32); capG.scale(0.05, 0.035, 1); capG.rotateY(-Math.PI / 2);
    const glassM = mesh(capG, mats.chrome, 'Mirror glass'); glassM.position.set(-0.11, 0.09, side * 0.1);
    const stalkG = roundedBox(0.07, 0.11, 0.025, 0.008);
    const stalk = mesh(stalkG, mats.carbon, 'Mirror arm'); stalk.position.set(0.01, 0.04, side * 0.045); stalk.rotation.x = side * 0.6;
    mirror.add(head, glassM, stalk);
    const mb = skin(0.68, side > 0 ? DOOR.tBelt : Math.PI - DOOR.tBelt);
    mirror.position.copy(mb);
    inner.add(mirror);
    car.add(door);
    parts.doors.push({ group: door, side });
  }

  // ---- Chassis: floor, wheel tubs, cabin ----
  const chassis = new THREE.Group(); chassis.name = 'Chassis';
  const floor = mesh(roundedBox(3.9, 0.04, 1.42, 0.015), mats.carbon, 'Floor');
  floor.position.set(0.05, 0.15, 0);
  chassis.add(floor);
  for (const a of [SPEC.axleF, SPEC.axleR]) {
    const tubG = new THREE.CylinderGeometry(ARCH_R - 0.012, ARCH_R - 0.012, 1.34, 40, 1, true, Math.PI / 2, Math.PI);
    tubG.rotateX(Math.PI / 2);
    const tub = mesh(tubG, mats.trim, 'Wheel well');
    tub.position.set(a, SPEC.wheelR, 0);
    chassis.add(tub);
  }
  // Cabin tub (dark inner skin) and seats.
  chassis.add(mesh(patch({ x0: -0.62, x1: 0.82, range: () => [-Math.PI / 2, Math.PI * 1.5], nx: 40, nt: 60, offset: -0.05, flip: true }), mats.interior, 'Cabin'));
  for (const s of [-1, 1]) {
    const base = mesh(roundedBox(0.5, 0.12, 0.48, 0.04), mats.leather, 'Seat');
    base.position.set(-0.12, 0.27, s * 0.37);
    const back = mesh(roundedBox(0.12, 0.62, 0.46, 0.05), mats.leather, 'Seat');
    back.position.set(-0.4, 0.55, s * 0.37); back.rotation.z = 0.32;
    chassis.add(base, back);
  }
  const dash = mesh(roundedBox(0.3, 0.16, 1.5, 0.05), mats.interior, 'Dashboard');
  dash.position.set(0.55, 0.66, 0);
  const wheelG = new THREE.TorusGeometry(0.17, 0.018, 12, 40);
  const steering = mesh(wheelG, mats.carbon, 'Steering wheel');
  steering.position.set(0.28, 0.66, 0.37);
  steering.rotation.set(0, Math.PI / 2, 0); steering.rotateX(-0.45);
  chassis.add(dash, steering);
  // Side skirts between the wheels.
  for (const sd of [1, -1]) {
    const x0 = SPEC.axleR + ARCH_R + 0.02, x1 = SPEC.axleF - ARCH_R - 0.02;
    const skirt = mesh(patch({ x0, x1, range: () => (sd > 0 ? [-0.72, -0.28] : [Math.PI + 0.28, Math.PI + 0.72]), nx: 40, nt: 8, offset: 0.012 }), mats.carbon, 'Side skirt');
    chassis.add(skirt);
  }
  // Front splitter and rear diffuser.
  const splitter = mesh(roundedBox(0.3, 0.022, 1.5, 0.01), mats.carbon, 'Splitter');
  splitter.position.set(SPEC.front - 0.17, 0.135, 0);
  chassis.add(splitter);
  const diffuser = new THREE.Group();
  for (let k = -3; k <= 3; k++) {
    const fin = mesh(roundedBox(0.5, 0.17, 0.012, 0.004), mats.carbon, 'Diffuser');
    fin.position.set(SPEC.rear + 0.3, 0.22, k * 0.19);
    fin.rotation.z = -0.32;
    diffuser.add(fin);
  }
  const diffPlate = mesh(roundedBox(0.55, 0.015, 1.4, 0.006), mats.carbon, 'Diffuser');
  diffPlate.position.set(SPEC.rear + 0.3, 0.2, 0); diffPlate.rotation.z = -0.32;
  diffuser.add(diffPlate);
  chassis.add(diffuser);
  car.add(chassis);
  parts.chassis = chassis;

  // ---- Rear wing ----
  const wing = new THREE.Group(); wing.name = 'Rear wing';
  const foilG = new THREE.ExtrudeGeometry(airfoil(0.42, 0.12), { depth: 1.62, bevelEnabled: false, curveSegments: 4 });
  foilG.translate(0, 0, -0.81);
  const foil = mesh(foilG, mats.carbon, 'Rear wing');
  foil.rotation.z = -0.1;
  foil.position.set(SPEC.rear + 0.52, 1.17, 0);
  wing.add(foil);
  for (const s of [-1, 1]) {
    const plate = mesh(roundedBox(0.46, 0.15, 0.01, 0.004), mats.carbon, 'Wing endplate');
    plate.position.set(SPEC.rear + 0.31, 1.18, s * 0.815);
    wing.add(plate);
    const strut = mesh(roundedBox(0.09, 0.22, 0.016, 0.006), mats.carbon, 'Wing strut');
    strut.position.set(SPEC.rear + 0.34, 1.06, s * 0.42); strut.rotation.z = 0.3;
    wing.add(strut);
  }
  car.add(wing);
  parts.wing = wing;

  // ---- Wheels ----
  parts.wheels = [];
  const wdefs = [
    { x: SPEC.axleF, z: SPEC.trackF, w: SPEC.tireWF, front: true },
    { x: SPEC.axleF, z: -SPEC.trackF, w: SPEC.tireWF, front: true },
    { x: SPEC.axleR, z: SPEC.trackR, w: SPEC.tireWR, front: false },
    { x: SPEC.axleR, z: -SPEC.trackR, w: SPEC.tireWR, front: false },
  ];
  for (const d of wdefs) {
    const side = Math.sign(d.z);
    const { mount, spin } = buildWheel(d.w, mats, side);
    mount.position.set(d.x, SPEC.wheelR, d.z);
    mount.name = (d.front ? 'Front ' : 'Rear ') + (side > 0 ? 'right' : 'left') + ' wheel';
    mount.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    car.add(mount);
    parts.wheels.push({ mount, spin, front: d.front, side, base: mount.position.clone() });
  }

  // Explode directions for each part.
  parts.explode = [
    { obj: bodyGroup, to: new THREE.Vector3(0, 0.55, 0) },
    { obj: glassGroup, to: new THREE.Vector3(0, 0.95, 0) },
    { obj: wing, to: new THREE.Vector3(-0.35, 1.25, 0) },
    ...parts.doors.map((d) => ({ obj: d.group, to: new THREE.Vector3(0, 0.6, d.side * 0.75) })),
    ...parts.wheels.map((w) => ({ obj: w.mount, to: new THREE.Vector3(0, 0, w.side * 0.7) })),
  ];
  for (const e of parts.explode) e.base = e.obj.position.clone();

  return { car, parts };
}
