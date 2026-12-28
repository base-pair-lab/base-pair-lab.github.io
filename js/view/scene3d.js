// The Three.js scene: renderer, lights, shapes and materials. It is built once and
// reused for every level, because browsers allow only a few WebGL canvases.
// Equal shapes are drawn together (instancing), so a frame needs few draw calls.

import * as THREE from '../../vendor/three/three.module.min.js';
import { BASES } from '../logic/bases.js';
import { PURINE_LENGTH, PYRIMIDINE_LENGTH } from './helix-path.js';

export { THREE };

const MAX_BASES = 90; // most bases of one strand on screen at once
export const TILE_WIDTH = 0.84;
export const TILE_DEPTH = 0.16;
const ENZYME_EDGE = 0.055; // width of the black outline
const LETTER_SIZE = 0.66;

const cssColour = (name) =>
  new THREE.Color(getComputedStyle(document.documentElement).getPropertyValue(name).trim());

// Many copies of one shape. Call start(), add() for each copy, then finish().
class Batch {
  constructor(scene, geometry, material, capacity) {
    this.mesh = new THREE.InstancedMesh(geometry, material, capacity);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.capacity = capacity;
    scene.add(this.mesh);
  }

  start() {
    this.count = 0;
  }

  add(matrix, colour) {
    if (this.count >= this.capacity) return;
    this.mesh.setMatrixAt(this.count, matrix);
    if (colour) this.mesh.setColorAt(this.count, colour);
    this.count += 1;
  }

  finish() {
    this.mesh.count = this.count;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

function roundedRect(width, height, radius) {
  const x = width / 2;
  const y = height / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-x + radius, -y);
  shape.lineTo(x - radius, -y);
  shape.quadraticCurveTo(x, -y, x, -y + radius);
  shape.lineTo(x, y - radius);
  shape.quadraticCurveTo(x, y, x - radius, y);
  shape.lineTo(-x + radius, y);
  shape.quadraticCurveTo(-x, y, -x, y - radius);
  shape.lineTo(-x, -y + radius);
  shape.quadraticCurveTo(-x, -y, -x + radius, -y);
  return shape;
}

function tileGeometry(length, low) {
  if (low) return new THREE.BoxGeometry(TILE_WIDTH, length, TILE_DEPTH);
  const bevel = 0.03;
  const geometry = new THREE.ExtrudeGeometry(roundedRect(TILE_WIDTH - bevel * 2, length - bevel * 2, 0.09), {
    depth: TILE_DEPTH - bevel * 2,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 1,
    curveSegments: 3,
  });
  geometry.center();
  return geometry;
}

// Black outlines are a slightly larger copy of a shape, of which only the inside
// is drawn. It shows as a border all round, from every side.
function edgeGeometry(length, low) {
  if (low) return new THREE.BoxGeometry(TILE_WIDTH, length, TILE_DEPTH);
  const geometry = new THREE.ExtrudeGeometry(roundedRect(TILE_WIDTH, length, 0.12), { depth: TILE_DEPTH, bevelEnabled: false, curveSegments: 2 });
  geometry.center();
  return geometry;
}

function frameGeometry(length, border) {
  const shape = roundedRect(TILE_WIDTH + border, length + border, 0.14);
  shape.holes.push(roundedRect(TILE_WIDTH - border * 0.6, length - border * 0.6, 0.08));
  return new THREE.ShapeGeometry(shape, 4);
}

function canvasTexture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  // This option makes the browser draw in software. Some graphics drivers leave
  // holes in letters when they draw text on a canvas themselves.
  draw(canvas.getContext('2d', { willReadFrequently: true }), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

const FONT = '"Segoe UI", system-ui, -apple-system, Roboto, sans-serif';

function writeCentred(ctx, text, x, y, px, colour) {
  ctx.font = `800 ${px}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = colour;
  const { actualBoundingBoxAscent: up, actualBoundingBoxDescent: down } = ctx.measureText(text);
  ctx.fillText(text, x, y + (up - down) / 2);
}

// The dashed space with a question mark where the next base goes.
function slotTexture(length, ink) {
  const scale = 160;
  return canvasTexture(Math.round(TILE_WIDTH * scale), Math.round(length * scale), (ctx, w, height) => {
    ctx.strokeStyle = ink;
    ctx.lineWidth = 7;
    ctx.setLineDash([17, 11]);
    ctx.beginPath();
    ctx.roundRect?.(6, 6, w - 12, height - 12, 14);
    if (!ctx.roundRect) ctx.rect(6, 6, w - 12, height - 12);
    ctx.stroke();
    writeCentred(ctx, '?', w / 2, height / 2, 72, ink);
  });
}

// A smooth, slightly uneven blob. Built from noise-like waves, so no random numbers.
function blobGeometry(detail) {
  const geometry = new THREE.IcosahedronGeometry(1, detail);
  const position = geometry.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i).normalize();
    const bump = 1 + 0.07 * Math.sin(3.1 * v.x + 1.7) * Math.cos(2.7 * v.y) + 0.05 * Math.sin(4.3 * v.z + 2 * v.x);
    v.multiplyScalar(bump);
    position.setXYZ(i, v.x, v.y, v.z);
  }
  // Same point, same normal: keeps the surface smooth although triangles are separate.
  const normal = geometry.attributes.normal;
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i).normalize();
    normal.setXYZ(i, v.x, v.y, v.z);
  }
  return geometry;
}

function buildEnzyme(low) {
  const group = new THREE.Group();
  const material = new THREE.MeshLambertMaterial({ color: '#b794ff' });
  const jaws = new THREE.MeshLambertMaterial({ color: '#9a6bff' });
  const outline = new THREE.MeshBasicMaterial({ color: '#111111', side: THREE.BackSide });
  const blob = blobGeometry(low ? 3 : 6);
  const part = (surface, [x, y, z], [sx, sy, sz]) => {
    for (const [paint, extra] of [[surface, 0], [outline, ENZYME_EDGE]]) {
      const mesh = new THREE.Mesh(blob, paint);
      mesh.position.set(x, y, z);
      mesh.scale.set(sx + extra, sy + extra, sz + extra);
      group.add(mesh);
    }
  };
  // The body sits behind the bases. Two jaws reach round the strands above and
  // below, leaving the letters uncovered.
  part(material, [0.15, 0, -1.25], [1.75, 2.05, 0.8]);
  part(jaws, [0.1, 1.62, -0.25], [1.2, 0.5, 0.85]);
  part(jaws, [0.1, -1.62, -0.25], [1.2, 0.5, 0.85]);
  return group;
}

function buildScene(low) {
  const renderer = new THREE.WebGLRenderer({ antialias: !low });
  const canvas = renderer.domElement;
  canvas.className = 'view3d-canvas';

  const paper = new THREE.Color('#ffffff');
  const scene = new THREE.Scene();
  scene.background = paper;
  scene.fog = new THREE.Fog(paper, 12, 22);
  const camera = new THREE.PerspectiveCamera(30, 1, 1, 60);

  // Mostly even light, so the colours stay close to those on the buttons.
  scene.add(new THREE.HemisphereLight('#ffffff', '#c9d5ea', 2.45));
  const sun = new THREE.DirectionalLight('#ffffff', 1.15);
  sun.position.set(-3, 5, 7);
  scene.add(sun);

  const ink = cssColour('--ink');
  const inkText = `#${ink.getHexString()}`;
  const solid = new THREE.MeshLambertMaterial();
  const outline = new THREE.MeshBasicMaterial({ color: ink, side: THREE.BackSide });
  const batches = {
    purineEdge: new Batch(scene, edgeGeometry(PURINE_LENGTH, low), outline, MAX_BASES * 3),
    pyrimidineEdge: new Batch(scene, edgeGeometry(PYRIMIDINE_LENGTH, low), outline, MAX_BASES * 3),
    purine: new Batch(scene, tileGeometry(PURINE_LENGTH, low), solid, MAX_BASES * 3),
    pyrimidine: new Batch(scene, tileGeometry(PYRIMIDINE_LENGTH, low), solid, MAX_BASES * 3),
    backbone: new Batch(scene, new THREE.CylinderGeometry(1, 1, 1, low ? 5 : 7, 1, true), solid, MAX_BASES * 6),
    bead: new Batch(scene, new THREE.IcosahedronGeometry(1, low ? 0 : 1), solid, MAX_BASES * 3),
    bond: new Batch(scene, new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: ink }), MAX_BASES * 6),
  };

  const letterPlane = new THREE.PlaneGeometry(LETTER_SIZE, LETTER_SIZE);
  const letterMaterials = {};
  for (const base of Object.keys(BASES)) {
    const map = canvasTexture(128, 128, (ctx) => writeCentred(ctx, base, 64, 64, 112, inkText));
    letterMaterials[base] = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
    batches[`letter${base}`] = new Batch(scene, letterPlane, letterMaterials[base], MAX_BASES * 2);
  }

  // Graph paper that slides past, so the enzyme seems to travel along the DNA.
  const gridMap = canvasTexture(64, 64, (ctx) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = '#dfe8f4';
    ctx.fillRect(0, 0, 64, 3);
    ctx.fillRect(0, 0, 3, 64);
  });
  gridMap.wrapS = gridMap.wrapT = THREE.RepeatWrapping;
  const GRID = 80;
  gridMap.repeat.set(GRID, GRID);
  const grid = new THREE.Mesh(new THREE.PlaneGeometry(GRID, GRID), new THREE.MeshBasicMaterial({ map: gridMap, fog: false }));
  grid.position.z = -12;
  scene.add(grid);

  const enzyme = buildEnzyme(low);
  scene.add(enzyme);

  // Markers for the base being copied, one for each tile length.
  const flat = (geometry, options) => {
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, ...options }));
    mesh.visible = false;
    scene.add(mesh);
    return mesh;
  };
  const lengths = { purine: PURINE_LENGTH, pyrimidine: PYRIMIDINE_LENGTH };
  const markers = { frame: {}, slot: {}, cross: {}, ghost: {} };
  for (const [kind, length] of Object.entries(lengths)) {
    markers.frame[kind] = flat(frameGeometry(length, 0.13), { color: ink });
    markers.slot[kind] = flat(new THREE.PlaneGeometry(TILE_WIDTH, length), { map: slotTexture(length, inkText) });
    markers.cross[kind] = flat(frameGeometry(length, 0.15), { color: cssColour('--wrong') });
    markers.ghost[kind] = new THREE.Mesh(batches[kind].mesh.geometry, new THREE.MeshLambertMaterial());
    markers.ghost[kind].visible = false;
    scene.add(markers.ghost[kind]);
  }
  const ghostLetter = flat(letterPlane, {});

  return {
    renderer,
    canvas,
    scene,
    camera,
    batches,
    markers,
    ghostLetter,
    letterMaterials,
    enzyme,
    slideGrid: (x) => (gridMap.offset.x = x % 1),
    colours: {
      ...Object.fromEntries(Object.keys(BASES).map((base) => [base, cssColour(`--base-${base}`)])),
      paper,
      template: cssColour('--strand-template'),
      product: cssColour('--strand-product'),
      unknown: new THREE.Color('#e3e7ed'),
      other: new THREE.Color('#aab4c3'),
    },
  };
}

let shared = null;

export function getScene(low = false) {
  if (shared && shared.low !== low) {
    const { renderer } = shared;
    shared = null;
    renderer.dispose();
    renderer.forceContextLoss(); // frees the graphics memory at once
  }
  shared ??= { ...buildScene(low), low };
  return shared;
}

// After the graphics are lost, the next level tries again from the start.
export function dropScene() {
  shared = null;
}
