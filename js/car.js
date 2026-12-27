// Procedural car builder. Every car in this viewer is an original design described by
// the numbers in js/cars.js; nothing is traced from a real car or brand.
// Units are metres. +X points forward, +Y up, +Z to the car's right.
import * as THREE from 'three';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;
const asin = Math.asin;

// Smooth curve through [x, value] keys (cubic Hermite with averaged slopes).
export function curve(keys) {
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

// ---------- Shared shapes ----------
export function roundedBox(w, h, d, r = 0.02, seg = 3) {
  r = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4);
  const shape = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  shape.moveTo(x + r, y);
  shape.lineTo(x + w - r, y); shape.quadraticCurveTo(x + w, y, x + w, y + r);
  shape.lineTo(x + w, y + h - r); shape.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  shape.lineTo(x + r, y + h); shape.quadraticCurveTo(x, y + h, x, y + h - r);
  shape.lineTo(x, y + r); shape.quadraticCurveTo(x, y, x + r, y);
  const depth = Math.max(1e-4, d - 2 * r);
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelSegments: seg, curveSegments: seg * 2 });
  g.translate(0, 0, -depth / 2);
  return g;
}

function airfoil(chord, thick, camberAmt = 0.06) {
  const s = new THREE.Shape();
  const N = 40, up = [], lo = [];
  for (let i = 0; i <= N; i++) {
    const xx = (1 - Math.cos((i / N) * Math.PI)) / 2;
    const t = 5 * thick * (0.2969 * Math.sqrt(xx) - 0.126 * xx - 0.3516 * xx ** 2 + 0.2843 * xx ** 3 - 0.1036 * xx ** 4);
    const camber = camberAmt * (1 - (2 * xx - 1) ** 2);
    up.push([-xx * chord, (camber + t) * chord]);
    lo.push([-xx * chord, (camber - t * 0.6) * chord]);
  }
  s.moveTo(up[0][0], up[0][1]);
  for (const [a, b] of up) s.lineTo(a, b);
  for (let i = lo.length - 1; i >= 0; i--) s.lineTo(lo[i][0], lo[i][1]);
  return s;
}

// ---------- Materials ----------
export function createMaterials() {
  const m = {
    paint: new THREE.MeshPhysicalMaterial({ color: 0xa8131d, metalness: 0.55, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.035, side: THREE.DoubleSide }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x0c1218, metalness: 0.0, roughness: 0.0, clearcoat: 1, clearcoatRoughness: 0.0, transparent: true, opacity: 0.55, envMapIntensity: 0.9 }),
    carbon: new THREE.MeshPhysicalMaterial({ color: 0x15171a, metalness: 0.3, roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.35, envMapIntensity: 0.5 }),
    trim: new THREE.MeshStandardMaterial({ color: 0x0c0d10, metalness: 0.2, roughness: 0.7, side: THREE.DoubleSide }),
    interior: new THREE.MeshStandardMaterial({ color: 0x2a2523, metalness: 0.0, roughness: 0.85, side: THREE.DoubleSide }),
    leather: new THREE.MeshStandardMaterial({ color: 0x5a3324, metalness: 0.0, roughness: 0.6 }),
    tyre: new THREE.MeshStandardMaterial({ color: 0x141414, metalness: 0.0, roughness: 0.88 }),
    rim: new THREE.MeshPhysicalMaterial({ color: 0x2b2e33, metalness: 0.9, roughness: 0.28, clearcoat: 0.5 }),
    rimInner: new THREE.MeshStandardMaterial({ color: 0x1a1b1e, metalness: 0.8, roughness: 0.5, side: THREE.DoubleSide }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xd8dadd, metalness: 1, roughness: 0.12, side: THREE.DoubleSide }),
    disc: new THREE.MeshStandardMaterial({ color: 0x8c8f94, metalness: 0.85, roughness: 0.38 }),
    caliper: new THREE.MeshStandardMaterial({ color: 0xe0a526, metalness: 0.3, roughness: 0.35 }),
    lampGlass: new THREE.MeshPhysicalMaterial({ color: 0x15181d, metalness: 0.6, roughness: 0.08, clearcoat: 1 }),
    led: new THREE.MeshStandardMaterial({ color: 0xf2f6ff, emissive: 0xdfe9ff, emissiveIntensity: 0.6, roughness: 0.3 }),
    tail: new THREE.MeshStandardMaterial({ color: 0x4a0508, emissive: 0xff0012, emissiveIntensity: 0.5, roughness: 0.3 }),
    stripe: new THREE.MeshPhysicalMaterial({ color: 0xf4f5f7, metalness: 0.1, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.04 }),
    gap: new THREE.MeshStandardMaterial({ color: 0x050506, roughness: 0.9, metalness: 0, side: THREE.DoubleSide }),
    handle: new THREE.MeshStandardMaterial({ color: 0x1d1f23, metalness: 0.7, roughness: 0.3 }),
    lens: new THREE.MeshStandardMaterial({ color: 0x9aa6b8, emissive: 0xe6eeff, emissiveIntensity: 0.4, metalness: 0.2, roughness: 0.1 }),
    screen: new THREE.MeshPhysicalMaterial({ color: 0x9fb4c8, metalness: 0, roughness: 0.05, transparent: true, opacity: 0.32, side: THREE.DoubleSide }),
  };
  for (const [k, v] of Object.entries(m)) v.name = k;
  return m;
}

const LABELS = {
  paint: 'Body panel', glass: 'Glass', carbon: 'Carbon trim', trim: 'Trim', interior: 'Cabin',
  leather: 'Seat', tyre: 'Tyre', rim: 'Wheel', rimInner: 'Wheel barrel', chrome: 'Centre lock',
  disc: 'Brake disc', caliper: 'Brake caliper', lampGlass: 'Lamp housing', led: 'Headlight', tail: 'Tail light', stripe: 'Racing stripe', screen: 'Windscreen', gap: 'Panel gap', handle: 'Door handle', lens: 'Headlight',
};
function mesh(g, mat, name) {
  const m = new THREE.Mesh(g, mat);
  m.name = name || LABELS[mat.name] || mat.name;
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// ---------- Body surface for one design ----------
function makeKit(def) {
  const D = def.dims, C = def.curves;
  const halfWidth = curve(C.halfWidth), topLine = curve(C.topLine), beltLine = curve(C.beltLine);
  const sillLine = curve(C.sillLine), squareness = curve(C.squareness), tumble = curve(C.tumble);
  const F = def.fender;
  const fender = (x) => F.f * Math.exp(-(((x - D.axleF) / F.fw) ** 2)) + F.r * Math.exp(-(((x - D.axleR) / F.rw) ** 2));
  const archLift = (x) => {
    let y = 0;
    for (const a of [D.axleF, D.axleR]) {
      const d = Math.abs(x - a);
      if (d < D.archR) y = Math.max(y, D.wheelR + Math.sqrt(D.archR * D.archR - d * d));
    }
    return y;
  };
  const section = (x) => {
    const top = topLine(x);
    const bottom = Math.max(sillLine(x), archLift(x));
    const yc = Math.max(beltLine(x), bottom + 0.025);
    return { w: halfWidth(x), top, bottom, yc, n: squareness(x), tum: tumble(x), fen: fender(x) };
  };
  // theta runs from -PI/2 (underside centre) round the right side, over the roof (PI/2),
  // down the left side and back underneath (3PI/2).
  const skin = (x, theta, out = new THREE.Vector3()) => {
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
  };
  const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3();
  const skinNormal = (x, theta, out = new THREE.Vector3()) => {
    const e = 1e-3;
    skin(x + e, theta, _a); skin(x - e, theta, _b);
    const dx = _a.sub(_b);
    skin(x, theta + e, _c); skin(x, theta - e, _d);
    const dt = _c.sub(_d);
    out.crossVectors(dt, dx).normalize();
    const p = skin(x, theta, _b);
    const core = _c.set(x, section(x).yc, 0);
    if (out.dot(p.sub(core)) < 0) out.negate();
    return out;
  };
  const orient = (g, invert = false) => {
    const idx = g.index.array, pos = g.attributes.position;
    if (idx.length < 3) return g;
    const t = Math.floor(idx.length / 6) * 3;
    const A = new THREE.Vector3().fromBufferAttribute(pos, idx[t]);
    const B = new THREE.Vector3().fromBufferAttribute(pos, idx[t + 1]);
    const Cc = new THREE.Vector3().fromBufferAttribute(pos, idx[t + 2]);
    const fn = new THREE.Vector3().crossVectors(B.clone().sub(A), Cc.clone().sub(A));
    const core = new THREE.Vector3(A.x, section(A.x).yc, 0);
    let inward = fn.dot(A.clone().sub(core)) < 0;
    if (invert) inward = !inward;
    if (inward) {
      for (let i = 0; i < idx.length; i += 3) { const tmp = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = tmp; }
      g.index.needsUpdate = true;
      g.computeVertexNormals();
    }
    return g;
  };
  // A grid surface over (x, theta); range(x) returns [theta0, theta1].
  const patch = ({ x0, x1, range, nx = 48, nt = 24, offset = 0.003, flip = false }) => {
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
    for (let i = 0; i < nx; i++) for (let j = 0; j < nt; j++) {
      const a = i * row + j, b = a + row, c = b + 1, d = a + 1;
      idx.push(a, b, d, b, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return orient(g, flip);
  };
  const buildBody = (cut) => {
    const NX = 260, NT = 104;
    const xs = [], ts = [];
    for (let i = 0; i <= NX; i++) xs.push(D.rear + (D.front - D.rear) * (i / NX));
    for (let j = 0; j <= NT; j++) ts.push(-Math.PI / 2 + TAU * (j / NT));
    const pos = [], idx = [];
    const p = new THREE.Vector3();
    for (const x of xs) for (const t of ts) { skin(x, t, p); pos.push(p.x, p.y, p.z); }
    const row = NT + 1;
    for (let i = 0; i < NX; i++) {
      const xm = (xs[i] + xs[i + 1]) / 2;
      for (let j = 0; j < NT; j++) {
        if (cut(xm, (ts[j] + ts[j + 1]) / 2)) continue;
        const a = i * row + j, b = a + row, c = b + 1, d = a + 1;
        idx.push(a, b, d, b, c, d);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const nrm = g.attributes.normal;
    for (let i = 0; i <= NX; i++) {
      const a = i * row, b = i * row + NT;
      const nx = nrm.getX(a) + nrm.getX(b), ny = nrm.getY(a) + nrm.getY(b), nz = nrm.getZ(a) + nrm.getZ(b);
      const l = Math.hypot(nx, ny, nz) || 1;
      nrm.setXYZ(a, nx / l, ny / l, nz / l); nrm.setXYZ(b, nx / l, ny / l, nz / l);
    }
    return orient(g);
  };
  const cap = (x, sign) => {
    const NT = 104, pos = [], idx = [];
    const S = section(x), p = new THREE.Vector3();
    pos.push(x, (S.top + S.bottom) / 2, 0);
    for (let j = 0; j <= NT; j++) { skin(x, -Math.PI / 2 + TAU * (j / NT), p); pos.push(p.x, p.y, p.z); }
    for (let j = 1; j <= NT; j++) sign > 0 ? idx.push(0, j, j + 1) : idx.push(0, j + 1, j);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };
  return { skin, skinNormal, patch, buildBody, cap, section, topLine };
}

const RIGHT = (f) => (x) => f(x);
const LEFT = (f) => (x) => { const [a, b] = f(x); return [Math.PI - b, Math.PI - a]; };
const SIDES = [RIGHT, LEFT];
// Range helper: blend between two theta ranges across x0..x1.
const sweep = (x0, x1, [a0, a1], [b0, b1]) => (x) => { const k = smooth(x0, x1, x); return [lerp(a0, b0, k), lerp(a1, b1, k)]; };

// ---------- Wheels ----------
export const RIM_STYLES = { tenSpoke: 'Ten spoke', fiveY: 'Twin five', mesh: 'Fine mesh', aero: 'Aero disc' };

function rimWindows(style) {
  const w = [];
  if (style === 'mesh') {
    for (let k = 0; k < 20; k++) { const a = (k / 20) * TAU; w.push([a + 0.05, a + TAU / 20 - 0.05, 0.1, 0.222]); }
  } else if (style === 'fiveY') {
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * TAU;
      w.push([a + 0.1, a + 0.72, 0.09, 0.22]);
      w.push([a + 0.84, a + TAU / 5 - 0.1, 0.13, 0.22]);
    }
  } else {
    for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU; w.push([a + 0.075, a + TAU / 10 - 0.075, 0.085, 0.215]); }
  }
  return w;
}

function buildWheel(D, width, mats, side, style) {
  const R = D.wheelR, hw = width / 2;
  const wall = D.tyreWall || 0.105;
  const mount = new THREE.Group();
  const spin = new THREE.Group();
  const look = new THREE.Group();
  look.scale.z = side; // mirror so the face always points outward
  spin.add(look);
  mount.add(spin);
  const rimR = R - wall;
  const prof = [
    [rimR - 0.005, -hw + 0.012], [rimR + 0.04, -hw - 0.004], [R - 0.03, -hw + 0.002], [R - 0.008, -hw + 0.02],
    [R, -hw + 0.05],
    ...[-0.36, 0, 0.36].flatMap((g) => [[R + 0.002, g * hw - 0.012], [R - 0.007, g * hw - 0.007], [R - 0.007, g * hw + 0.007], [R + 0.002, g * hw + 0.012]]),
    [R, hw - 0.05], [R - 0.008, hw - 0.02], [R - 0.03, hw - 0.002],
    [rimR + 0.04, hw + 0.004], [rimR - 0.005, hw - 0.012],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const tyreG = new THREE.LatheGeometry(prof, 72);
  tyreG.rotateX(Math.PI / 2);
  look.add(mesh(tyreG, mats.tyre, 'Tyre'));

  const face = new THREE.Shape();
  face.absarc(0, 0, rimR, 0, TAU, false);
  const sc = rimR / 0.25;
  if (style === 'aero') {
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * TAU + 0.3, h = new THREE.Path();
      h.absellipse(Math.cos(a) * 0.17 * sc, Math.sin(a) * 0.17 * sc, 0.045 * sc, 0.022 * sc, 0, TAU, true, a + Math.PI / 2);
      face.holes.push(h);
    }
  } else {
    for (const [a0, a1, ri, ro] of rimWindows(style)) {
      const rIn = ri * sc, rOut = ro * sc, h = new THREE.Path(), e = 0.05;
      h.moveTo(Math.cos(a0 + e) * rIn, Math.sin(a0 + e) * rIn);
      h.lineTo(Math.cos(a0) * rOut, Math.sin(a0) * rOut);
      h.absarc(0, 0, rOut, a0, a1, false);
      h.lineTo(Math.cos(a1 - e) * rIn, Math.sin(a1 - e) * rIn);
      h.absarc(0, 0, rIn, a1 - e, a0 + e, true);
      face.holes.push(h);
    }
  }
  const faceG = new THREE.ExtrudeGeometry(face, { depth: 0.022, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 48 });
  faceG.translate(0, 0, hw - (style === 'aero' ? 0.04 : 0.055));
  look.add(mesh(faceG, mats.rim, 'Wheel'));
  if (style === 'aero') {
    for (let k = 0; k < 15; k++) {
      const blade = mesh(roundedBox(0.012, 0.09 * sc, 0.03, 0.004), mats.rimInner, 'Wheel');
      const a = (k / 15) * TAU;
      blade.position.set(Math.cos(a) * 0.13 * sc, Math.sin(a) * 0.13 * sc, hw - 0.075);
      blade.rotation.z = a + 0.5;
      look.add(blade);
    }
  }
  const barrelG = new THREE.CylinderGeometry(rimR, rimR, width - 0.03, 64, 1, true);
  barrelG.rotateX(Math.PI / 2);
  look.add(mesh(barrelG, mats.rimInner, 'Wheel barrel'));
  const hubG = new THREE.CylinderGeometry(0.055, 0.06, 0.05, 6);
  hubG.rotateX(Math.PI / 2); hubG.translate(0, 0, hw - 0.03);
  look.add(mesh(hubG, mats.chrome, 'Centre lock'));
  if (style !== 'aero') for (let k = 0; k < 5; k++) {
    const a = (k / 5) * TAU + 0.31;
    const nutG = new THREE.CylinderGeometry(0.011, 0.011, 0.024, 6);
    nutG.rotateX(Math.PI / 2);
    const nut = mesh(nutG, mats.chrome, 'Wheel nut');
    nut.position.set(Math.cos(a) * 0.08 * sc, Math.sin(a) * 0.08 * sc, hw - 0.03);
    look.add(nut);
  }
  const discG = new THREE.CylinderGeometry(0.195 * sc, 0.195 * sc, 0.032, 64);
  discG.rotateX(Math.PI / 2); discG.translate(0, 0, hw - 0.12);
  look.add(mesh(discG, mats.disc, 'Brake disc'));
  const cal = new THREE.Shape();
  cal.absarc(0, 0, 0.215 * sc, 0.55, 1.65, false);
  cal.absarc(0, 0, 0.145 * sc, 1.65, 0.55, true);
  const calG = new THREE.ExtrudeGeometry(cal, { depth: 0.05, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 2, curveSegments: 24 });
  calG.translate(0, 0, hw - 0.145);
  const holder = new THREE.Group();
  holder.scale.z = side;
  const caliper = mesh(calG, mats.caliper, 'Brake caliper');
  caliper.rotation.z = Math.PI * 0.62;
  holder.add(caliper);
  mount.add(holder);
  return { mount, spin };
}

function plateTexture(text) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 112;
  const g = c.getContext('2d');
  g.fillStyle = '#f2f3f0'; g.fillRect(0, 0, 512, 112);
  g.strokeStyle = '#1a1c20'; g.lineWidth = 6; g.strokeRect(5, 5, 502, 102);
  g.fillStyle = '#16181c'; g.font = '700 64px "Saira Semi Condensed", Arial, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 256, 60);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------- Build one car ----------
export function buildCar(mats, def, opts = {}) {
  const K = makeKit(def);
  const D = def.dims;
  const rimStyle = opts.rim || def.rim;
  const car = new THREE.Group();
  car.name = def.name;
  const sprung = new THREE.Group(); sprung.name = 'Sprung mass';
  car.add(sprung);
  const parts = { sprung };

  // Doors: a list (front first). Older entries give one door plus a side window.
  const doorList = (def.doors || [{ ...def.door, window: def.sideWindow || null }]).map((d) => ({ ...d, top: d.window ? curve(d.window.top) : null }));
  const dr = doorList[0];
  const sw = dr.window;
  const open = def.roadster || null;
  const ws = def.windscreen;
  const wsS0 = ws ? (x) => lerp(ws.s0[0], ws.s0[1], smooth(ws.x0, ws.x1, x)) : null;
  const rgH = def.rearGlass ? (x) => lerp(def.rearGlass.half[0], def.rearGlass.half[1], smooth(def.rearGlass.x0, def.rearGlass.x1, x)) : null;
  const fixedWins = (def.fixedWindows || []).map((w) => ({ ...w, topC: curve(w.top) }));
  // Glass sits in openings, so the painted skin is cut away beneath it and the cabin shows through.
  const underGlass = (x, theta) => {
    const e = 0.012;
    if (ws && x > ws.x0 + e && x < ws.x1 - e && theta > asin(wsS0(x)) + e && theta < Math.PI - asin(wsS0(x)) - e) return true;
    const g = def.roofGlass;
    if (g && x > g.x0 + e && x < g.x1 - e && Math.abs(theta - Math.PI / 2) < g.half - e) return true;
    const r = def.rearGlass;
    if (r && x > r.x0 + e && x < r.x1 - e && Math.abs(theta - Math.PI / 2) < rgH(x) - e) return true;
    let t = theta > Math.PI / 2 ? Math.PI - theta : theta;
    for (const w of fixedWins) if (x > w.x0 + e && x < w.x1 - e && t > w.tBelt + e && t < asin(w.topC(x)) - e) return true;
    return false;
  };
  const inCut = (x, theta) => {
    let t = theta;
    if (t > Math.PI / 2) t = Math.PI - t;
    if (open && x > open.x0 && x < open.x1 && t > asin(open.s)) return true;
    if (underGlass(x, theta)) return true;
    for (const d of doorList) {
      if (x < d.x0 + 0.015 || x > d.x1 - 0.015 || t < d.t0 + 0.02) continue;
      const w = d.window;
      const top = w && x > w.x0 + 0.01 && x < w.x1 - 0.01 ? asin(d.top(x)) - 0.02 : d.tBelt - 0.02;
      if (t < top) return true;
    }
    return false;
  };
  // Thin dark shut lines between panels.
  const shutX = (x, range, side = null, w = 0.003) => mesh(K.patch({ x0: x - w, x1: x + w, range: side ? side(range) : range, nx: 1, nt: 24, offset: 0.0048 }), mats.gap, 'Panel gap');
  const shutT = (x0, x1, t, side = null, w = 0.005) => mesh(K.patch({ x0, x1, range: side ? side(() => [t - w, t + w]) : () => [t - w, t + w], nx: 40, nt: 1, offset: 0.0048 }), mats.gap, 'Panel gap');

  // ---- Body shell ----
  const body = new THREE.Group(); body.name = 'Body';
  body.add(mesh(K.buildBody(inCut), mats.paint, 'Body shell'));
  body.add(mesh(K.cap(D.front - 0.0005, 1), mats.paint, 'Nose'));
  body.add(mesh(K.cap(D.rear + 0.0005, -1), mats.paint, 'Tail'));
  const f = def.front;
  const grille = mesh(roundedBox(0.03, f.grilleH, f.grilleW, 0.02), mats.trim, 'Front intake');
  grille.position.set(D.front + 0.002, f.grilleY, 0);
  body.add(grille);
  for (const S of SIDES) {
    const I = f.intake;
    body.add(mesh(K.patch({ x0: I.x0, x1: D.front - 0.005, range: S(sweep(I.x0, D.front - 0.06, I.a, I.b)), nx: 30, nt: 16, offset: 0.004 }), mats.trim, 'Front intake'));
    const L = f.lamp;
    body.add(mesh(K.patch({ x0: L.x0, x1: L.x1, range: S(sweep(L.x0, L.x1, L.a, L.b)), nx: 30, nt: 14, offset: 0.004 }), mats.lampGlass, 'Lamp housing'));
    const E = f.led;
    body.add(mesh(K.patch({ x0: E.x0, x1: E.x1, range: S(sweep(E.x0, E.x1, E.a, E.b)), nx: 30, nt: 4, offset: 0.007 }), mats.led, 'Headlight'));
  }
  if (f.lightBar) {
    const bar = mesh(roundedBox(0.02, 0.022, f.lightBar.w, 0.009), mats.led, 'Headlight');
    bar.position.set(f.lightBar.x, f.lightBar.y, 0);
    body.add(bar);
  }
  const addPatchPair = (spec, mat, name, nx = 24, nt = 14) => {
    for (const S of SIDES) body.add(mesh(K.patch({ x0: spec.x0, x1: spec.x1, range: S(sweep(spec.x0, spec.x1, spec.a, spec.b)), nx, nt, offset: 0.004 }), mat, name));
  };
  if (def.sideIntake) addPatchPair(def.sideIntake, mats.trim, 'Side intake', 24, 16);
  if (def.fenderVent) addPatchPair(def.fenderVent, mats.trim, 'Fender vent', 16, 10);
  if (def.hoodVents) addPatchPair(def.hoodVents, mats.trim, 'Bonnet vent', 18, 8);
  if (def.engine) {
    const en = def.engine;
    const halfAt = (x) => lerp(en.half[0], en.half[1], smooth(en.x0, en.x1, x));
    body.add(mesh(K.patch({ x0: en.x0, x1: en.x1, range: (x) => [Math.PI / 2 - halfAt(x), Math.PI / 2 + halfAt(x)], nx: 30, nt: 18, offset: 0.004 }), mats.lampGlass, 'Engine window'));
    for (let k = 0; k < (en.louvres || 0); k++) {
      const x = en.x0 + 0.09 + k * ((en.x1 - en.x0 - 0.16) / (en.louvres - 1));
      const pL = K.skin(x, Math.PI / 2 - halfAt(x)), pR = K.skin(x, Math.PI / 2 + halfAt(x)), pC = K.skin(x, Math.PI / 2);
      const slat = mesh(roundedBox(0.045, 0.014, Math.abs(pL.z - pR.z) + 0.04, 0.006), mats.carbon, 'Engine louvre');
      slat.position.set(x, pC.y + 0.012, 0);
      slat.rotation.z = 0.25;
      body.add(slat);
    }
  }
  if (def.fenderLouvres) {
    const fl = def.fenderLouvres;
    for (const sd of [1, -1]) for (let k = 0; k < fl.n; k++) {
      const x = fl.x0 + k * fl.step;
      const p = K.skin(x, sd > 0 ? fl.t : Math.PI - fl.t);
      const slat = mesh(roundedBox(0.03, 0.012, 0.24, 0.005), mats.carbon, 'Fender louvre');
      slat.position.copy(p); slat.position.y += 0.008;
      slat.rotation.x = -sd * 0.35;
      body.add(slat);
    }
  }
  if (def.roofScoop) {
    const rs = def.roofScoop, p = K.skin(rs.x, Math.PI / 2);
    const scoop = mesh(roundedBox(0.42, 0.1, 0.3, 0.04), mats.carbon, 'Roof scoop');
    scoop.position.set(rs.x, p.y + 0.03, 0);
    const mouth = mesh(roundedBox(0.02, 0.06, 0.22, 0.008), mats.trim, 'Roof scoop');
    mouth.position.set(rs.x + 0.21, p.y + 0.045, 0);
    body.add(scoop, mouth);
  }
  if (def.fin) {
    const fn = def.fin, s = new THREE.Shape(), pts = [];
    for (let i = 0; i <= 20; i++) { const x = fn.x0 + (fn.x1 - fn.x0) * (i / 20); pts.push([x, K.topLine(x) - 0.01]); }
    s.moveTo(pts[0][0], pts[0][1]);
    for (const [x, y] of pts) s.lineTo(x, y);
    s.lineTo(fn.x0 + 0.1, K.topLine(fn.x0) + fn.h);
    s.lineTo(pts[0][0], pts[0][1]);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 1 });
    g.translate(0, 0, -0.006);
    body.add(mesh(g, mats.paint, 'Shark fin'));
  }
  const r = def.rearLights;
  const tail = mesh(roundedBox(0.03, r.barH, r.barW, Math.min(0.012, r.barH / 2 - 0.001)), mats.tail, 'Tail light');
  tail.position.set(D.rear - 0.004, r.y, 0);
  body.add(tail);
  if (r.clusters) for (const s of [-1, 1]) {
    const cl = mesh(roundedBox(0.04, 0.1, 0.16, 0.015), mats.tail, 'Tail light');
    cl.position.set(D.rear + 0.02, r.y - 0.045, s * r.clusterZ);
    body.add(cl);
  }
  const rg = mesh(roundedBox(0.03, r.grilleH, r.grilleW, 0.02), mats.trim, 'Rear grille');
  rg.position.set(D.rear - 0.003, r.grilleY, 0);
  body.add(rg);
  for (const ez of def.exhausts || []) {
    const exG = new THREE.CylinderGeometry(0.05, 0.05, 0.16, 32, 1, true);
    exG.rotateZ(Math.PI / 2);
    const ex = mesh(exG, mats.chrome, 'Exhaust');
    ex.position.set(D.rear + 0.02, r.grilleY - 0.02, ez);
    const plugG = new THREE.CircleGeometry(0.045, 32); plugG.rotateY(-Math.PI / 2);
    const plug = mesh(plugG, mats.trim, 'Exhaust');
    plug.position.set(D.rear - 0.02, r.grilleY - 0.02, ez);
    body.add(ex, plug);
  }
  const panels = def.panels || (ws ? [{ x0: ws.x1 + 0.12, x1: D.front - 0.2, half: 0.55 }] : []);
  for (const pn of panels) {
    const a = Math.PI / 2 - pn.half, b = Math.PI / 2 + pn.half;
    body.add(shutX(pn.x0, () => [a, b]), shutX(pn.x1, () => [a, b]), shutT(pn.x0, pn.x1, a), shutT(pn.x0, pn.x1, b));
  }
  if (def.plates) {
    const tex = plateTexture(def.plates.text || def.name.toUpperCase());
    const plateMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, metalness: 0.1 });
    plateMat.name = 'plate';
    for (const [x, y, rot] of [[D.front + 0.016, def.plates.front, Math.PI / 2], [D.rear - 0.016, def.plates.rear, -Math.PI / 2]]) {
      if (y === undefined) continue;
      const pg = new THREE.PlaneGeometry(0.52, 0.115); pg.rotateY(rot);
      const plate = mesh(pg, plateMat, 'Number plate');
      plate.position.set(x, y, 0);
      const back = mesh(roundedBox(0.012, 0.13, 0.54, 0.005), mats.trim, 'Plate holder');
      back.position.set(x - Math.sign(x) * 0.008, y, 0);
      body.add(plate, back);
    }
  }
  if (def.roofRails) {
    const rr = def.roofRails;
    // Find the roof height where the rails sit, out at their own width.
    let ymax = 0;
    for (let i = 0; i <= 10; i++) {
      const x = rr.x0 + (rr.x1 - rr.x0) * (i / 10);
      let t = Math.PI / 2;
      while (t > 0.2 && K.skin(x, t).z < rr.z) t -= 0.01;
      ymax = Math.max(ymax, K.skin(x, t).y);
    }
    for (const sd of [-1, 1]) {
      const rail = mesh(roundedBox(rr.x1 - rr.x0, 0.03, 0.035, 0.012), mats.chrome, 'Roof rail');
      rail.position.set((rr.x0 + rr.x1) / 2, ymax + 0.05, sd * rr.z);
      body.add(rail);
      for (const xx of [rr.x0 + 0.06, rr.x1 - 0.06]) {
        const foot = mesh(roundedBox(0.06, 0.07, 0.04, 0.012), mats.trim, 'Roof rail');
        foot.position.set(xx, ymax + 0.02, sd * rr.z);
        body.add(foot);
      }
    }
  }
  // Projector lenses inside each headlight.
  for (const sd of [1, -1]) {
    const L = def.front.lamp;
    for (const k of [0.38, 0.66]) {
      const x = lerp(L.x0, L.x1, k);
      const [ta, tb] = sweep(L.x0, L.x1, L.a, L.b)(x);
      const tm = (ta + tb) / 2, th = sd > 0 ? tm : Math.PI - tm;
      const p = K.skin(x, th), n = K.skinNormal(x, th);
      const ring = mesh(new THREE.CircleGeometry(0.028, 28), mats.chrome, 'Headlight');
      ring.position.copy(p).addScaledVector(n, 0.0055);
      ring.lookAt(ring.position.clone().add(n));
      const lens = mesh(new THREE.CircleGeometry(0.017, 24), mats.lens, 'Headlight');
      lens.position.copy(p).addScaledVector(n, 0.0065);
      lens.lookAt(lens.position.clone().add(n));
      body.add(ring, lens);
    }
  }
  sprung.add(body);
  parts.body = body;

  // ---- Glass ----
  const glass = new THREE.Group(); glass.name = 'Glass';
  if (ws) {
    glass.add(mesh(K.patch({ x0: ws.x0, x1: ws.x1, range: (x) => [asin(wsS0(x)), Math.PI - asin(wsS0(x))], nx: 40, nt: 60, offset: 0.004 }), mats.glass, 'Windscreen'));
    // Black ceramic band round the screen, and wipers parked at its base.
    glass.add(mesh(K.patch({ x0: ws.x1 - 0.06, x1: ws.x1, range: (x) => [asin(wsS0(x)), Math.PI - asin(wsS0(x))], nx: 4, nt: 60, offset: 0.0045 }), mats.trim, 'Screen frit'));
    for (const k of [-1, 1]) {
      const xw = ws.x1 - 0.085;
      const a = k < 0 ? [asin(wsS0(xw)) + 0.08, Math.PI / 2 - 0.04] : [Math.PI / 2 + 0.06, Math.PI - asin(wsS0(xw)) - 0.25];
      glass.add(mesh(K.patch({ x0: xw - 0.008, x1: xw + 0.008, range: () => a, nx: 1, nt: 30, offset: 0.012 }), mats.trim, 'Wiper'));
    }
  }
  for (const w of fixedWins) for (const S of SIDES) {
    glass.add(mesh(K.patch({ x0: w.x0, x1: w.x1, range: S((x) => [w.tBelt, asin(w.topC(x))]), nx: 30, nt: 12, offset: 0.004 }), mats.glass, 'Quarter window'));
  }
  if (def.roofGlass) {
    const g = def.roofGlass;
    glass.add(mesh(K.patch({ x0: g.x0, x1: g.x1, range: () => [Math.PI / 2 - g.half, Math.PI / 2 + g.half], nx: 30, nt: 20, offset: 0.004 }), mats.glass, 'Roof glass'));
  }
  if (def.rearGlass) {
    const g = def.rearGlass;
    const h = (x) => lerp(g.half[0], g.half[1], smooth(g.x0, g.x1, x));
    glass.add(mesh(K.patch({ x0: g.x0, x1: g.x1, range: (x) => [Math.PI / 2 - h(x), Math.PI / 2 + h(x)], nx: 30, nt: 24, offset: 0.004 }), mats.glass, 'Rear window'));
  }
  sprung.add(glass);
  parts.glass = glass;

  // ---- Doors ----
  parts.doors = [];
  for (const d of doorList) for (const side of [1, -1]) {
    const S = side > 0 ? RIGHT : LEFT;
    const isFront = d === dr;
    let hinge;
    if (d.type === 'gullwing') hinge = new THREE.Vector3((d.x0 + d.x1) / 2, K.topLine((d.x0 + d.x1) / 2) - 0.01, side * 0.22);
    else if (d.type === 'conventional') hinge = K.skin(d.x1 - 0.02, side > 0 ? 0.1 : Math.PI - 0.1);
    else hinge = K.skin(d.x1 - 0.04, side > 0 ? d.tBelt : Math.PI - d.tBelt);
    const door = new THREE.Group(); door.name = (side > 0 ? 'Right' : 'Left') + (isFront ? ' door' : ' rear door');
    door.position.copy(hinge);
    const inner = new THREE.Group(); inner.position.copy(hinge).negate();
    door.add(inner);
    inner.add(mesh(K.patch({ x0: d.x0, x1: d.x1, range: S(() => [d.t0, d.tBelt]), nx: 60, nt: 30, offset: 0.0035 }), mats.paint, 'Door'));
    inner.add(mesh(K.patch({ x0: d.x0, x1: d.x1, range: S(() => [d.t0, d.tBelt]), nx: 30, nt: 16, offset: -0.03, flip: true }), mats.interior, 'Door card'));
    // Shut lines round the door skin and a flush handle.
    inner.add(shutX(d.x0, () => [d.t0, d.tBelt], S), shutX(d.x1, () => [d.t0, d.tBelt], S), shutT(d.x0, d.x1, d.t0, S));
    const hp = K.skin(d.x0 + 0.16, side > 0 ? d.tBelt - 0.09 : Math.PI - d.tBelt + 0.09);
    const hn = K.skinNormal(d.x0 + 0.16, side > 0 ? d.tBelt - 0.09 : Math.PI - d.tBelt + 0.09);
    const handle = mesh(roundedBox(0.14, 0.022, 0.016, 0.007), mats.handle, 'Door handle');
    handle.position.copy(hp).addScaledVector(hn, 0.006);
    handle.rotation.x = -Math.atan2(hn.y, Math.abs(hn.z)) * side;
    inner.add(handle);
    if (d.window) {
      const w = d.window;
      inner.add(mesh(K.patch({ x0: w.x0, x1: w.x1, range: S((x) => [d.tBelt, asin(d.top(x))]), nx: 40, nt: 16, offset: 0.004 }), mats.glass, 'Side window'));
      inner.add(mesh(K.patch({ x0: w.x0, x1: w.x1, range: S((x) => [asin(d.top(x)) - 0.006, asin(d.top(x)) + 0.012]), nx: 40, nt: 2, offset: 0.006 }), mats.trim, 'Window frame'));
      inner.add(mesh(K.patch({ x0: w.x0, x1: w.x1, range: S(() => [d.tBelt - 0.004, d.tBelt + 0.012]), nx: 40, nt: 2, offset: 0.006 }), mats.trim, 'Window seal'));
    }
    sprung.add(door);
    parts.doors.push({ group: door, side, type: d.type });
    if (!isFront) continue;
    const mirror = new THREE.Group();
    const headG = new THREE.SphereGeometry(1, 32, 16);
    headG.scale(0.12, 0.05, 0.085);
    const head = mesh(headG, mats.paint, 'Mirror'); head.position.set(0, 0.09, side * 0.1);
    const capG = new THREE.CircleGeometry(1, 32); capG.scale(0.05, 0.035, 1); capG.rotateY(-Math.PI / 2);
    const mg = mesh(capG, mats.chrome, 'Mirror glass'); mg.position.set(-0.11, 0.09, side * 0.1);
    const stalk = mesh(roundedBox(0.07, 0.11, 0.025, 0.008), mats.carbon, 'Mirror arm');
    stalk.position.set(0.01, 0.04, side * 0.045); stalk.rotation.x = side * 0.6;
    mirror.add(head, mg, stalk);
    mirror.position.copy(K.skin(def.mirrorX, side > 0 ? dr.tBelt : Math.PI - dr.tBelt));
    inner.add(mirror);
  }

  // ---- Chassis ----
  const chassis = new THREE.Group(); chassis.name = 'Chassis';
  const floorLen = D.front - D.rear - 0.7;
  const floor = mesh(roundedBox(floorLen, 0.04, 1.42, 0.015), mats.carbon, 'Floor');
  const fy = def.floorY ?? 0.15, dy = fy - 0.15;
  floor.position.set((D.front + D.rear) / 2 + 0.05, fy, 0);
  chassis.add(floor);
  for (const a of [D.axleF, D.axleR]) {
    const tubG = new THREE.CylinderGeometry(D.archR - 0.012, D.archR - 0.012, 1.34, 40, 1, true, Math.PI / 2, Math.PI);
    tubG.rotateX(Math.PI / 2);
    const tub = mesh(tubG, mats.trim, 'Wheel well');
    tub.position.set(a, D.wheelR, 0);
    chassis.add(tub);
  }
  const cab = { ...def.cabin };
  // Stretch the dark cabin shell under every piece of glass so nothing hollow shows through.
  for (const v of [ws?.x0, ws?.x1, def.roofGlass?.x0, def.roofGlass?.x1, def.rearGlass?.x0, def.rearGlass?.x1, ...fixedWins.flatMap((w) => [w.x0, w.x1]), ...doorList.flatMap((d) => (d.window ? [d.window.x0, d.window.x1] : []))]) {
    if (v === undefined) continue;
    cab.x0 = Math.min(cab.x0, v - 0.03); cab.x1 = Math.max(cab.x1, v + 0.03);
  }
  const cabRange = open ? () => [Math.PI - asin(open.s) + 0.02, 2 * Math.PI + asin(open.s) - 0.02] : () => [-Math.PI / 2, Math.PI * 1.5];
  chassis.add(mesh(K.patch({ x0: cab.x0, x1: cab.x1, range: cabRange, nx: 40, nt: 60, offset: -0.05, flip: true }), mats.interior, 'Cabin'));
  if (open) {
    // Raked wind deflector, roll hoops and headrest fairings.
    const sy = K.topLine(open.screenX);
    const screen = mesh(roundedBox(0.012, 0.3, open.screenW, 0.006), mats.screen, 'Windscreen');
    screen.position.set(open.screenX - 0.08, sy + 0.1, 0);
    screen.rotation.z = 1.0;
    const frame = mesh(roundedBox(0.03, 0.03, open.screenW + 0.02, 0.01), mats.carbon, 'Screen frame');
    frame.position.set(open.screenX - 0.2, sy + 0.2, 0);
    chassis.add(screen, frame);
    for (const s of [-1, 1]) {
      const hy = K.topLine(open.hoopX);
      const hoop = mesh(new THREE.TorusGeometry(0.17, 0.022, 10, 28, Math.PI), mats.chrome, 'Roll hoop');
      hoop.rotation.y = Math.PI / 2;
      hoop.position.set(open.hoopX, hy - 0.02, s * 0.37);
      const hump = mesh(roundedBox(0.7, 0.16, 0.34, 0.08), mats.paint, 'Headrest fairing');
      hump.position.set(open.hoopX - 0.4, hy - 0.04, s * 0.37);
      hump.rotation.z = 0.12;
      chassis.add(hoop, hump);
    }
  }
  for (const s of [-1, 1]) {
    const base = mesh(roundedBox(0.5, 0.12, 0.48, 0.04), mats.leather, 'Seat');
    base.position.set(cab.seatX, 0.27 + dy, s * 0.37);
    const back = mesh(roundedBox(0.12, 0.62, 0.46, 0.05), mats.leather, 'Seat');
    back.position.set(cab.seatX - 0.28, 0.55 + dy, s * 0.37); back.rotation.z = 0.32;
    chassis.add(base, back);
  }
  if (cab.rearSeatX !== undefined) for (const s of [-1, 1]) {
    const base = mesh(roundedBox(0.46, 0.12, 0.5, 0.04), mats.leather, 'Rear seat');
    base.position.set(cab.rearSeatX, 0.31 + dy, s * 0.36);
    const back = mesh(roundedBox(0.12, 0.6, 0.5, 0.05), mats.leather, 'Rear seat');
    back.position.set(cab.rearSeatX - 0.27, 0.6 + dy, s * 0.36); back.rotation.z = 0.25;
    chassis.add(base, back);
  }
  const dash = mesh(roundedBox(0.3, 0.16, 1.5, 0.05), mats.interior, 'Dashboard');
  dash.position.set(cab.seatX + 0.67, 0.66 + dy, 0);
  const steering = mesh(new THREE.TorusGeometry(0.17, 0.018, 12, 40), mats.carbon, 'Steering wheel');
  steering.position.set(cab.seatX + 0.4, 0.66 + dy, 0.37);
  steering.rotation.set(0, Math.PI / 2, 0); steering.rotateX(-0.45);
  chassis.add(dash, steering);
  for (const sd of [1, -1]) {
    const x0 = D.axleR + D.archR + 0.02, x1 = D.axleF - D.archR - 0.02;
    chassis.add(mesh(K.patch({ x0, x1, range: () => (sd > 0 ? [-0.72, -0.28] : [Math.PI + 0.28, Math.PI + 0.72]), nx: 40, nt: 8, offset: 0.012 }), mats.carbon, 'Side skirt'));
  }
  const splitter = mesh(roundedBox(0.3, 0.022, def.splitterW || 1.5, 0.01), mats.carbon, 'Splitter');
  splitter.position.set(D.front - 0.17, 0.135 + dy, 0);
  chassis.add(splitter);
  const diffuser = new THREE.Group();
  const fins = def.diffuserFins ?? 7;
  for (let k = 0; k < fins; k++) {
    const fin = mesh(roundedBox(0.5, 0.17, 0.012, 0.004), mats.carbon, 'Diffuser');
    fin.position.set(D.rear + 0.3, 0.22 + dy, (k - (fins - 1) / 2) * 0.19);
    fin.rotation.z = -0.32;
    diffuser.add(fin);
  }
  const diffPlate = mesh(roundedBox(0.55, 0.015, 1.4, 0.006), mats.carbon, 'Diffuser');
  diffPlate.position.set(D.rear + 0.3, 0.2 + dy, 0); diffPlate.rotation.z = -0.32;
  diffuser.add(diffPlate);
  chassis.add(diffuser);
  if (def.rally) {
    const R = def.rally;
    const ry = K.topLine(R.barX);
    const rack = mesh(roundedBox(0.09, 0.06, 1.05, 0.02), mats.carbon, 'Roof light bar');
    rack.position.set(R.barX, ry + 0.07, 0);
    const leds = mesh(roundedBox(0.012, 0.03, 0.96, 0.006), mats.led, 'Roof light bar');
    leds.position.set(R.barX + 0.048, ry + 0.07, 0);
    for (const s of [-1, 1]) {
      const leg = mesh(roundedBox(0.05, 0.07, 0.03, 0.01), mats.carbon, 'Roof light bar');
      leg.position.set(R.barX, ry + 0.02, s * 0.45);
      chassis.add(leg);
    }
    chassis.add(rack, leds);
    const skid = mesh(roundedBox(0.5, 0.02, 1.2, 0.01), mats.chrome, 'Skid plate');
    skid.position.set(D.front - 0.35, (D.wheelR + 0.02) * 0.45, 0); skid.rotation.z = 0.18;
    chassis.add(skid);
    for (const a of [D.axleF, D.axleR]) for (const s of [-1, 1]) {
      const flap = mesh(roundedBox(0.012, 0.2, 0.26, 0.005), mats.trim, 'Mud flap');
      flap.position.set(a - D.archR - 0.01, 0.2, s * (a > 0 ? D.trackF : D.trackR));
      chassis.add(flap);
    }
  }
  sprung.add(chassis);
  parts.chassis = chassis;

  // ---- Racing stripes (shown on request) ----
  const stripes = new THREE.Group(); stripes.name = 'Racing stripes'; stripes.visible = false;
  const glassStart = Math.min(ws ? ws.x1 : D.front, open ? open.x1 : D.front);
  const rearEnd = Math.min(...[def.engine?.x0, def.rearGlass?.x0, sw?.x0, open?.x0, def.roadster ? open.hoopX - 0.85 : undefined].filter((v) => v !== undefined)) - 0.04;
  const segs = [[glassStart + 0.03, D.front - 0.03], [D.rear + 0.03, rearEnd]];
  for (const [x0, x1] of segs) {
    if (x1 - x0 < 0.1) continue;
    for (const S of SIDES) stripes.add(mesh(K.patch({ x0, x1, range: S(() => [Math.PI / 2 - 0.2, Math.PI / 2 - 0.07]), nx: 60, nt: 4, offset: 0.0052 }), mats.stripe, 'Racing stripe'));
  }
  sprung.add(stripes);
  parts.stripes = stripes;

  // ---- Rear wing ----
  const wing = new THREE.Group(); wing.name = 'Rear wing';
  const W = def.wing;
  if (W.type === 'fixed' || W.type === 'swan') {
    const foilG = new THREE.ExtrudeGeometry(airfoil(W.chord, 0.12), { depth: W.span, bevelEnabled: false, curveSegments: 4 });
    foilG.translate(0, 0, -W.span / 2);
    const foil = mesh(foilG, mats.carbon, 'Rear wing');
    foil.rotation.z = -0.1;
    foil.position.set(D.rear + W.x, W.y, 0);
    wing.add(foil);
    for (const s of [-1, 1]) {
      const plate = mesh(roundedBox(W.chord + 0.06, 0.15, 0.01, 0.004), mats.carbon, 'Wing endplate');
      plate.position.set(D.rear + W.x - W.chord / 2, W.y + 0.01, s * (W.span / 2 + 0.005));
      wing.add(plate);
    }
    const deckY = K.topLine(D.rear + W.x - W.chord / 2);
    for (const s of [-1, 1]) {
      if (W.type === 'swan') {
        const h = W.y - deckY + 0.06;
        const neck = mesh(roundedBox(0.07, h, 0.016, 0.006), mats.carbon, 'Wing strut');
        neck.position.set(D.rear + W.x - W.chord * 0.35, deckY + h / 2 - 0.02, s * W.strutZ);
        neck.rotation.z = -0.22;
        const hook = mesh(roundedBox(0.16, 0.03, 0.016, 0.006), mats.carbon, 'Wing strut');
        hook.position.set(D.rear + W.x - W.chord * 0.45, W.y + 0.06, s * W.strutZ);
        wing.add(neck, hook);
      } else {
        const h = W.y - deckY;
        const strut = mesh(roundedBox(0.09, h + 0.04, 0.016, 0.006), mats.carbon, 'Wing strut');
        strut.position.set(D.rear + W.x - W.chord * 0.45, deckY + h / 2, s * W.strutZ);
        strut.rotation.z = 0.3;
        wing.add(strut);
      }
    }
  } else if (W.type === 'ducktail') {
    const lipG = new THREE.ExtrudeGeometry(airfoil(W.chord, 0.08, 0.14), { depth: W.span, bevelEnabled: false, curveSegments: 4 });
    lipG.translate(0, 0, -W.span / 2);
    const lip = mesh(lipG, mats.paint, 'Ducktail');
    lip.position.set(D.rear + W.x, K.topLine(D.rear + W.x) - 0.012, 0);
    lip.rotation.z = -0.28;
    wing.add(lip);
  }
  sprung.add(wing);
  parts.wing = wing;

  // ---- Wheels ----
  parts.wheels = [];
  const wdefs = [
    { x: D.axleF, z: D.trackF, w: D.tireWF, front: true },
    { x: D.axleF, z: -D.trackF, w: D.tireWF, front: true },
    { x: D.axleR, z: D.trackR, w: D.tireWR, front: false },
    { x: D.axleR, z: -D.trackR, w: D.tireWR, front: false },
  ];
  for (const d of wdefs) {
    const side = Math.sign(d.z);
    const { mount, spin } = buildWheel(D, d.w, mats, side, rimStyle);
    mount.position.set(d.x, D.wheelR, d.z);
    mount.name = (d.front ? 'Front ' : 'Rear ') + (side > 0 ? 'right' : 'left') + ' wheel';
    car.add(mount);
    parts.wheels.push({ mount, spin, front: d.front, side });
  }

  // Where the headlight beams start, for the night scene.
  const L = def.front.led, tb = (L.b[0] + L.b[1]) / 2;
  parts.beams = [1, -1].map((s) => K.skin(L.x1 - 0.03, s > 0 ? tb : Math.PI - tb));

  parts.explode = [
    { obj: body, to: new THREE.Vector3(0, 0.55, 0) },
    { obj: glass, to: new THREE.Vector3(0, 0.95, 0) },
    { obj: wing, to: new THREE.Vector3(-0.35, 1.25, 0) },
    ...parts.doors.map((d) => ({ obj: d.group, to: new THREE.Vector3(0, 0.6, d.side * 0.75) })),
    ...parts.wheels.map((w) => ({ obj: w.mount, to: new THREE.Vector3(0, 0, w.side * 0.7) })),
  ];
  for (const e of parts.explode) e.base = e.obj.position.clone();
  return { car, parts };
}

// Pose a door for an opening amount t (0 shut, 1 open).
export function poseDoor(d, t) {
  const g = d.group;
  g.rotation.set(0, 0, 0);
  if (d.type === 'gullwing') g.rotation.x = -d.side * 1.15 * t;
  else if (d.type === 'conventional') g.rotation.y = d.side * 1.05 * t;
  else if (d.type === 'butterfly') { g.rotation.z = -1.0 * t; g.rotation.x = -d.side * 0.5 * t; }
  else { g.rotation.z = -1.2 * t; g.rotation.x = -d.side * 0.16 * t; }
}
