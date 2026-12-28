// The 3D view. A double helix unwinds as the enzyme moves along it, and the bases
// near the enzyme lie in a flat zone facing the camera. The camera never moves
// while the player types; it is only set again when the screen size changes.
// Frames are drawn only while something is moving, which saves battery.

import { hydrogenBonds, isPurine, pairFor } from '../logic/bases.js';
import { createSpeedCheck } from '../logic/speed-check.js';
import { h } from '../ui/dom.js';
import { BOND_GAP, createPath, PAIR_HEIGHT, PURINE_LENGTH, PYRIMIDINE_LENGTH, RADIUS } from './helix-path.js';
import { createLabels } from './labels.js';
import { dropScene, getScene, THREE, TILE_DEPTH, TILE_WIDTH } from './scene3d.js';

const CAMERA_DISTANCE = 12;
const FOLLOW_SPEED = 13; // how quickly the enzyme catches up, per second
const PLACE_MS = 190;
const WRONG_MS = 450;
const BACKBONE = 0.12;
const EDGE = 0.09; // black outline of a base, both sides together
// Low graphics: simpler shapes, no edge smoothing, fewer pixels and a shorter helix.
// Letters keep enough pixels to stay sharp.
const QUALITY = {
  full: { pixelRatio: 2, reach: { narrow: 22, wide: 32 } },
  low: { pixelRatio: 1.5, reach: { narrow: 16, wide: 20 } },
};

const clamp = (x, low, high) => Math.min(high, Math.max(low, x));
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = (t) => 1 - (1 - t) ** 3;
const kindOf = (base) => (isPurine(base) ? 'purine' : 'pyrimidine');
const lengthOf = (base) => (isPurine(base) ? PURINE_LENGTH : PYRIMIDINE_LENGTH);

export function createView3D({ mode, template, codons = null, showNumbers = true, low = false, onLost, onSlow }) {
  const stage = getScene(low);
  const quality = low ? QUALITY.low : QUALITY.full;
  let maxPixelRatio = quality.pixelRatio;
  const isTooSlow = low ? () => false : createSpeedCheck();
  const { renderer, canvas, scene, camera, batches, markers, ghostLetter, enzyme, colours } = stage;
  const labels = createLabels({ mode, codons, showNumbers });
  const otherName = h('span', { class: 'other-name' }, mode === 'transcribe' ? 'Coding strand' : 'Other strand, copied in fragments');
  const el = h('div', { class: 'view3d', 'aria-hidden': 'true' }, canvas, labels.topRow, labels.codonRow, labels.bottomRow, otherName);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  let placed = '';
  let position = 0; // where the enzyme is drawn; follows placed.length smoothly
  let path = null;
  let size = null;
  let frameId = 0;
  let lastTime = 0;
  let isFirstFrame = true; // the first frame after a rest says nothing about speed
  const placedAt = new Map(); // base index -> time it was placed, while it flies in
  let wrong = null; // { base, at } while the rejected base is shown

  // ---------- Size and camera ----------

  function layout() {
    const width = el.clientWidth;
    const height = el.clientHeight;
    if (!width || !height) return;
    const row = labels.topRow.offsetHeight;
    const codonRow = labels.codonRow?.offsetHeight ?? 0;
    const tight = height < 220;
    const space = tight ? 3 : 8;
    const labelsHeight = row * 2 + codonRow + space * 4;

    const isNarrow = width < 520;
    const column = Math.floor(clamp(Math.min(width / (isNarrow ? 9.2 : 8.6), (height - labelsHeight) / (PAIR_HEIGHT + 0.3)), 24, 64));
    const pair = (PAIR_HEIGHT + 0.3) * column;
    const active = Math.round(width * (isNarrow ? 0.36 : 0.4));
    const spare = Math.max(0, height - labelsHeight - pair);

    // Upright phones have room above the bases, so there the helix curves up and
    // back over them. On wide screens it simply runs on to the right.
    const upright = isNarrow ? clamp((spare / column - 1) / 1.8, 0, 1) : 0;
    const tall = clamp((spare / column - 3.5) / 2.5, 0, 1); // more room: climb instead of folding back
    const pairTop = row + space * 2 + spare * lerp(0.35, 0.82, upright);
    const centre = pairTop + pair / 2;
    const below = pairTop + pair + space;

    const ahead = clamp(Math.floor(((width - active) / column) * 0.42), 3, 5);
    const behind = clamp(Math.floor(active / column - 2.5), 3, 4);
    const labelsBottom = below + codonRow + space + row;
    const deeper = (CAMERA_DISTANCE + 1.9) / CAMERA_DISTANCE; // the free strand is further away
    const drop = Math.max(0.7, ((labelsBottom + 12 - centre) / column) * deeper - RADIUS);
    path = createPath({ mode, ahead, behind, reach: isNarrow ? quality.reach.narrow : quality.reach.wide, bend: lerp(0.32, lerp(2.75, 2.15, tall), upright), bendBehind: 0.32, tilt: 0.6, drop });

    size = { width, height, column, active, behind, ahead };
    labels.topRow.style.top = `${pairTop - space - row}px`;
    if (labels.codonRow) labels.codonRow.style.top = `${below}px`;
    labels.bottomRow.style.top = `${below + codonRow + (codonRow ? space : 0)}px`;
    el.style.setProperty('--column', `${column}px`);
    el.style.setProperty('--active', `${active}px`);
    el.style.setProperty('--flat-start', `${active - (behind + 0.7) * column}px`);
    el.style.setProperty('--flat-end', `${active + (ahead + 0.7) * column}px`);

    const viewHeight = height / column;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, maxPixelRatio));
    renderer.setSize(width, height, false);
    camera.fov = (2 * Math.atan(viewHeight / 2 / CAMERA_DISTANCE) * 180) / Math.PI;
    camera.aspect = width / height;
    camera.position.set((width / 2 - active) / column, (centre - height / 2) / column, CAMERA_DISTANCE);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    // Name of the strand that is not copied, just under it, if there is room.
    const spot = new THREE.Vector3(1, -RADIUS - drop - 0.35, -1.9).project(camera);
    const nameTop = ((1 - spot.y) / 2) * height;
    otherName.hidden = nameTop + 22 > height;
    otherName.style.top = `${nameTop}px`;
    otherName.style.left = `${((spot.x + 1) / 2) * width}px`;

    placedAt.clear();
    position = placed.length;
    draw(performance.now());
  }

  // ---------- Drawing ----------

  const pose = new Float32Array(9);
  const nextPose = new Float32Array(9);
  const matrix = new THREE.Matrix4();
  const tint = new THREE.Color();
  const from = new THREE.Vector3();
  const to = new THREE.Vector3();
  const middle = new THREE.Vector3();
  const axisY = new THREE.Vector3(0, 1, 0);
  const spin = new THREE.Quaternion();
  const scale = new THREE.Vector3();

  // A flat shape centred `along` units from the backbone, towards the partner strand.
  function place(p, inward, along, lift, sx, sy, sz) {
    const [x, y, z, ux, uy, uz, rx, ry, rz] = p;
    const nx = ry * uz - rz * uy;
    const ny = rz * ux - rx * uz;
    const nz = rx * uy - ry * ux;
    const d = inward * along;
    return matrix.set(
      rx * sx, ux * sy, nx * sz, x + ux * d + nx * lift,
      ry * sx, uy * sy, ny * sz, y + uy * d + ny * lift,
      rz * sx, uz * sy, nz * sz, z + uz * d + nz * lift,
      0, 0, 0, 1,
    );
  }

  // Bases get slimmer as they wind up, so that single rungs of the helix can be seen.
  function drawTile(p, inward, base, colour, showLetter, grow = 1, wound = 0) {
    const along = lengthOf(base) / 2;
    const width = grow * lerp(1, 0.5, wound);
    batches[kindOf(base)].add(place(p, inward, along, 0, width, grow, grow), colour);
    batches[`${kindOf(base)}Edge`].add(
      place(p, inward, along, 0, width + EDGE / TILE_WIDTH, grow + EDGE / lengthOf(base), grow + EDGE / TILE_DEPTH),
    );
    if (!showLetter) return;
    // Letters shrink away as a base turns its edge to the viewer.
    const facing = p[6] * p[4] - p[7] * p[3];
    const letter = clamp((facing - 0.35) * 2.5, 0, 1) * grow;
    if (letter > 0.02) batches[`letter${base}`].add(place(p, inward, along, TILE_DEPTH / 2 + 0.015, letter, letter, letter));
  }

  function drawBonds(p, base) {
    const count = hydrogenBonds(base);
    for (let i = 0; i < count; i++) {
      const side = (i - (count - 1) / 2) * 0.2;
      place(p, -1, lengthOf(base) + BOND_GAP / 2, 0, 0.055, BOND_GAP * 0.72, 0.055);
      matrix.elements[12] += p[6] * side;
      matrix.elements[13] += p[7] * side;
      matrix.elements[14] += p[8] * side;
      batches.bond.add(matrix);
    }
  }

  // Backbone of one base: a bead, and two short rods to the neighbours.
  function drawBackbone(name, u, colour, isFirst, isLast) {
    path.sample(name, u, pose);
    batches.bead.add(matrix.makeScale(0.17, 0.17, 0.17).setPosition(pose[0], pose[1], pose[2]), colour);
    for (const half of [-0.5, 0.5]) {
      if ((half < 0 && isFirst) || (half > 0 && isLast)) continue;
      path.sample(name, u + half, nextPose);
      from.set(pose[0], pose[1], pose[2]);
      to.set(nextPose[0], nextPose[1], nextPose[2]);
      middle.addVectors(from, to).multiplyScalar(0.5);
      to.sub(from);
      const length = to.length();
      spin.setFromUnitVectors(axisY, to.divideScalar(length));
      batches.backbone.add(matrix.compose(middle, spin, scale.set(BACKBONE, length * 1.12, BACKBONE)), colour);
    }
  }

  function draw(now) {
    if (!path) return;
    for (const batch of Object.values(batches)) batch.start();

    const active = placed.length;
    const shake = wrong && !calm.matches ? Math.sin((now - wrong.at) / 24) * 0.075 * (1 - (now - wrong.at) / WRONG_MS) : 0;
    const first = Math.max(0, Math.ceil(position + path.first + 1));
    const last = Math.min(template.length - 1, Math.floor(position + path.last - 1));

    for (let i = first; i <= last; i++) {
      const u = i - position;
      const base = template[i];
      const isDone = i < active;
      const wound = path.wound(u);
      const atEnds = [i === 0, i === template.length - 1];

      // Template strand
      path.sample('template', u, pose);
      if (i === active) pose[0] += shake;
      tint.copy(colours[base]);
      if (i > active) tint.lerp(colours.paper, 0.34);
      drawTile(pose, -1, base, tint, true, 1, wound);
      const pairedWithOther = u > size.ahead + 2.4 || (mode === 'transcribe' && u < -size.behind - 2.4);
      const isPaired = isDone && (mode === 'replicate' || u > -size.behind - 0.4);
      if (isPaired || pairedWithOther) drawBonds(pose, base);
      if (i === active) markActive(pose, base);
      drawBackbone('template', u, colours.template, ...atEnds);

      // The strand that is not copied. Grey until answered, because it would give
      // the answer away.
      const otherBase = pairFor('replicate', base);
      const isKnown = isDone && mode === 'transcribe';
      path.sample('other', u, pose);
      drawTile(pose, 1, otherBase, isKnown ? tint.copy(colours[otherBase]).lerp(colours.paper, 0.45) : colours.unknown, false, 1, mode === 'replicate' && u < 0 ? 0 : wound);
      drawBackbone('other', u, colours.other, ...atEnds);

      // The new strand
      if (isDone) {
        path.sample('product', u, pose);
        const started = placedAt.get(i);
        const t = started === undefined ? 1 : easeOut(clamp((now - started) / PLACE_MS, 0, 1));
        pose[1] -= (1 - t) * 0.9;
        pose[2] += (1 - t) * 1.6;
        drawTile(pose, 1, placed[i], colours[placed[i]], true, lerp(0.75, 1, t), mode === 'replicate' ? wound : 0);
        drawBackbone('product', u, colours.product, i === 0, i === active - 1);
      }
    }

    for (const batch of Object.values(batches)) batch.finish();
    drawSlotAndGhost(now, shake);

    const sinceLast = placedAt.get(active - 1);
    const squeeze = sinceLast === undefined ? 0 : Math.sin(clamp((now - sinceLast) / PLACE_MS, 0, 1) * Math.PI) * 0.035;
    enzyme.scale.set(1 - squeeze, 1 + squeeze, 1);
    enzyme.position.x = shake;
    stage.slideGrid(position);
    labels.slide(size.active - (position + 0.5) * size.column);
    renderer.render(scene, camera);
  }

  function markActive(p, base) {
    const frame = markers.frame[kindOf(base)];
    frame.matrixAutoUpdate = false;
    frame.matrix.copy(place(p, -1, lengthOf(base) / 2, TILE_DEPTH / 2 + 0.01, 1, 1, 1));
  }

  function drawSlotAndGhost(now, shake) {
    const active = placed.length;
    const isOver = active >= template.length;
    const kind = isOver ? null : kindOf(template[active]);
    const slotKind = isOver ? null : kind === 'purine' ? 'pyrimidine' : 'purine';
    const u = active - position;
    for (const name of ['purine', 'pyrimidine']) {
      markers.frame[name].visible = name === kind;
      markers.slot[name].visible = name === slotKind;
      markers.ghost[name].visible = markers.cross[name].visible = false;
    }
    ghostLetter.visible = false;
    if (isOver) return;
    const slotLength = slotKind === 'purine' ? PURINE_LENGTH : PYRIMIDINE_LENGTH;
    markers.slot[slotKind].position.set(u, -RADIUS + slotLength / 2, 0.02);

    if (!wrong) return;
    // The wrong base comes up, is shaken, and falls away.
    const t = clamp((now - wrong.at) / WRONG_MS, 0, 1);
    const wrongKind = kindOf(wrong.base);
    const fall = calm.matches ? 0 : Math.max(0, t - 0.6) / 0.4;
    const y = -RADIUS + lengthOf(wrong.base) / 2 - fall * fall * 2.4;
    const z = 0.35 + fall * 0.5;
    const parts = [
      [markers.ghost[wrongKind], 0],
      [markers.cross[wrongKind], TILE_DEPTH / 2 + 0.02],
      [ghostLetter, TILE_DEPTH / 2 + 0.015],
    ];
    for (const [mesh, lift] of parts) {
      mesh.visible = true;
      mesh.position.set(u + shake, y, z + lift);
      mesh.scale.setScalar(1 - fall * 0.35);
    }
    markers.ghost[wrongKind].material.color.copy(colours[wrong.base]);
    ghostLetter.material.map = stage.letterMaterials[wrong.base].map;
  }

  // ---------- Movement ----------

  function step(now) {
    frameId = 0;
    const gap = now - lastTime;
    const seconds = Math.min(0.05, Math.max(0, gap / 1000));
    lastTime = now;
    if (!isFirstFrame && isTooSlow(gap)) {
      // Help at once with fewer pixels; the next level uses low graphics fully.
      maxPixelRatio = 1;
      layout();
      onSlow?.();
    }
    isFirstFrame = false;
    const target = placed.length;
    position += (target - position) * (1 - Math.exp(-FOLLOW_SPEED * seconds));
    if (calm.matches || Math.abs(target - position) < 0.002) position = target;
    for (const [i, at] of placedAt) if (now - at > PLACE_MS) placedAt.delete(i);
    if (wrong && now - wrong.at > WRONG_MS) wrong = null;
    draw(now);
    if (position !== target || placedAt.size > 0 || wrong) requestStep();
  }

  function requestStep() {
    if (frameId || !size) return;
    frameId = requestAnimationFrame(step);
  }

  // Starts moving from rest, so that the first step is not a jump.
  function wake() {
    if (!frameId) {
      lastTime = performance.now();
      isFirstFrame = true;
    }
    requestStep();
  }

  function renderLabels() {
    if (!size) return;
    const index = placed.length;
    labels.render(index, Math.max(0, index - size.behind - 5), Math.min(template.length - 1, index + size.ahead + 3), size.column);
  }

  function handleLost(event) {
    event.preventDefault();
    dropScene();
    onLost?.();
  }
  canvas.addEventListener('webglcontextlost', handleLost);

  const observer = new ResizeObserver(() => {
    layout();
    renderLabels();
  });
  observer.observe(el);

  return {
    el,
    update(nextPlaced) {
      if (nextPlaced.length > placed.length && !calm.matches) placedAt.set(nextPlaced.length - 1, performance.now());
      placed = nextPlaced;
      wrong = null;
      renderLabels();
      wake();
    },
    showWrong(pressed) {
      wrong = { base: pressed, at: performance.now() };
      wake();
    },
    setHidden(hidden) {
      el.classList.toggle('is-hidden', hidden);
    },
    destroy() {
      cancelAnimationFrame(frameId);
      observer.disconnect();
      canvas.removeEventListener('webglcontextlost', handleLost);
      // The canvas is shared. After Restart the next view already holds it.
      if (canvas.parentNode === el) canvas.remove();
    },
  };
}
