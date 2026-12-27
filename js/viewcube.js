// A small orientation cube, like the one in CAD tools. It turns with the main camera,
// and clicking a face, edge or corner flies the main camera to that direction.
import * as THREE from 'three';

// Resolve a CSS custom property (which may use light-dark()) to an rgb() string.
export function cssColor(name, fallback = '#888') {
  const el = document.createElement('span');
  el.style.color = `var(${name}, ${fallback})`;
  el.style.display = 'none';
  document.body.appendChild(el);
  const c = getComputedStyle(el).color;
  el.remove();
  return c || fallback;
}

const FACES = [
  { label: 'Front', dir: [1, 0, 0] },
  { label: 'Back', dir: [-1, 0, 0] },
  { label: 'Top', dir: [0, 1, 0] },
  { label: 'Bottom', dir: [0, -1, 0] },
  { label: 'Right', dir: [0, 0, 1] },
  { label: 'Left', dir: [0, 0, -1] },
];

function faceTexture(label, colors) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = colors.face;
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = colors.edge;
  g.lineWidth = 6;
  g.strokeRect(3, 3, 250, 250);
  g.fillStyle = colors.ink;
  g.font = '700 70px "Saira Semi Condensed", system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(label, 128, 132);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export class ViewCube {
  constructor(container, onPick) {
    this.onPick = onPick;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setClearColor(0x000000, 0);
    this.canvas = this.renderer.domElement;
    this.canvas.setAttribute('aria-hidden', 'true');
    container.appendChild(this.canvas);
    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1.7, 1.7, 1.7, -1.7, 0.1, 20);
    this.group = new THREE.Group();
    this.scene.add(this.group);
    this.hover = null;
    this.build(this.palette());
    this.resize();
    const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
    const pickAt = (e) => {
      const r = this.canvas.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, this.camera);
      const hit = ray.intersectObject(this.cube, false)[0];
      if (!hit) return null;
      // Snap the local hit point to the 26 directions: faces, edges, corners.
      const p = hit.point.clone();
      this.group.worldToLocal(p);
      const snap = (v) => (v > 0.55 ? 1 : v < -0.55 ? -1 : 0);
      const d = new THREE.Vector3(snap(p.x), snap(p.y), snap(p.z));
      if (d.lengthSq() === 0) d.copy(hit.face.normal);
      return d;
    };
    this.canvas.addEventListener('pointermove', (e) => {
      const d = pickAt(e);
      this.setHover(d);
      this.canvas.style.cursor = d ? 'pointer' : 'default';
    });
    this.canvas.addEventListener('pointerleave', () => this.setHover(null));
    this.canvas.addEventListener('click', (e) => {
      const d = pickAt(e);
      if (d) this.onPick(d.clone().normalize(), d);
    });
  }

  palette() {
    return {
      face: cssColor('--cube-face', '#f4f5f7'),
      edge: cssColor('--line', '#c3c8d0'),
      ink: cssColor('--ink', '#18202b'),
      accent: cssColor('--accent', '#2448c9'),
    };
  }

  build(colors) {
    this.group.clear();
    const mats = FACES.map((f) => new THREE.MeshBasicMaterial({ map: faceTexture(f.label, colors) }));
    this.cube = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), mats);
    this.group.add(this.cube);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(this.cube.geometry),
      new THREE.LineBasicMaterial({ color: colors.ink, transparent: true, opacity: 0.35 }));
    this.group.add(edges);
    this.marker = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 12),
      new THREE.MeshBasicMaterial({ color: colors.accent, transparent: true, opacity: 0.85, depthTest: false }));
    this.marker.visible = false;
    this.marker.renderOrder = 2;
    this.group.add(this.marker);
  }

  restyle() { this.build(this.palette()); }

  setHover(d) {
    if (!d) { this.marker.visible = false; return; }
    this.marker.visible = true;
    this.marker.position.copy(d).multiplyScalar(1.02);
  }

  resize() {
    const r = this.canvas.parentElement.getBoundingClientRect();
    const s = Math.max(60, Math.min(r.width, r.height));
    this.renderer.setSize(s, s, false);
    this.canvas.style.width = s + 'px';
    this.canvas.style.height = s + 'px';
  }

  render(mainCamera, target) {
    const dir = new THREE.Vector3().subVectors(mainCamera.position, target).normalize();
    this.camera.position.copy(dir).multiplyScalar(6);
    this.camera.up.copy(mainCamera.up);
    this.camera.quaternion.copy(mainCamera.quaternion);
    this.camera.updateMatrixWorld();
    this.renderer.render(this.scene, this.camera);
  }
}
