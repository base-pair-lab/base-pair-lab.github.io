// The shape of the 3D helix, and the choice between the 3D and 2D views.

import { equal, ok, test } from './harness.js';
import { getCodons } from '../js/logic/codons.js';
import { getLevel } from '../js/logic/levels.js';
import { levelRun } from '../js/logic/runs.js';
import { BASES_PER_TURN, createPath, PAIR_HEIGHT, RADIUS, RISE, STRANDS } from '../js/view/helix-path.js';
import { createView } from '../js/view/index.js';

const near = (a, b, tolerance, message) => ok(Math.abs(a - b) <= tolerance, `${message}: expected ${b}, got ${a}`);
const pose = (path, name, u) => {
  const v = [...path.sample(name, u, new Float32Array(9))];
  return { p: v.slice(0, 3), up: v.slice(3, 6), right: v.slice(6, 9) };
};
const minus = (a, b) => a.map((x, i) => x - b[i]);
const dot = (a, b) => a.reduce((sum, x, i) => sum + x * b[i], 0);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const size = (a) => Math.sqrt(dot(a, a));

const shapes = [
  { ahead: 3, behind: 3, bend: 1.3, tilt: 0.6, drop: 1.8 },
  { ahead: 6, behind: 4, bend: 0.4, tilt: 1.2, drop: 1 },
  { ahead: 3, behind: 3, bend: 2.75, bendBehind: 0.32, tilt: 0.6, drop: 1.5 }, // upright phone
];
const eachPath = (run) => {
  for (const mode of ['replicate', 'transcribe']) {
    for (const shape of shapes) run(createPath({ mode, ...shape }), { mode, ...shape });
  }
};

test('3D shape', 'the typing zone is flat, evenly spaced and faces the camera', () => {
  eachPath((path, { ahead, behind }) => {
    for (let u = -behind; u <= ahead; u++) {
      const { p, up, right } = pose(path, 'template', u);
      [u, RADIUS, 0].forEach((value, i) => near(p[i], value, 1e-4, `template position ${i} at ${u}`));
      near(right[0], 1, 1e-4, 'letters run left to right');
      near(up[1], 1, 1e-4, 'letters stand upright');
      if (u <= 0) near(pose(path, 'product', u).p[1], -RADIUS, 1e-4, `product row at ${u}`);
    }
  });
});

test('3D shape', 'the DNA ahead is a right-handed helix with 10 bases per turn', () => {
  eachPath((path, { ahead }) => {
    const u = ahead + 12;
    const at = (x) => {
      const a = pose(path, 'template', x).p;
      const b = pose(path, 'other', x).p;
      return { axis: a.map((v, i) => (v + b[i]) / 2), radial: minus(a, b) };
    };
    const [a, b] = [at(u), at(u + 1)];
    const forward = minus(b.axis, a.axis);
    near(size(forward), RISE, 0.01, 'rise per base');
    near(size(a.radial), PAIR_HEIGHT, 0.01, 'helix width');
    const angle = Math.acos(dot(a.radial, b.radial) / size(a.radial) / size(b.radial));
    near(angle, (2 * Math.PI) / BASES_PER_TURN, 0.02, 'twist per base');
    ok(dot(cross(a.radial, b.radial), forward) > 0, 'the helix must be right-handed');
  });
});

test('3D shape', 'the strand that is not copied is apart at the enzyme', () => {
  eachPath((path, { mode, behind }) => {
    const gap = (u) => size(minus(pose(path, 'template', u).p, pose(path, 'other', u).p));
    ok(gap(0) > PAIR_HEIGHT + 0.5, 'strands must be open at the enzyme');
    if (mode === 'transcribe') near(gap(-behind - 10), PAIR_HEIGHT, 0.01, 'DNA closes behind RNA polymerase');
    else ok(gap(-behind - 10) > PAIR_HEIGHT + 2, 'parent strands stay apart after replication');
  });
});

test('3D shape', 'new DNA stays paired, but mRNA leaves the template', () => {
  eachPath((path, { mode, behind }) => {
    const gap = size(minus(pose(path, 'template', -behind - 8).p, pose(path, 'product', -behind - 8).p));
    if (mode === 'replicate') near(gap, PAIR_HEIGHT, 0.01, 'new double helix');
    else ok(gap > PAIR_HEIGHT + 1, 'mRNA must leave');
  });
});

// The steepest honest movement is the free strand closing up: about 2.6 units over
// 3 bases while it also winds, close to 2.1 units per base. Anything above 2.2 is a jump.
test('3D shape', 'strands are smooth, with no jumps', () => {
  eachPath((path) => {
    for (const name of STRANDS) {
      const end = name === 'product' ? 0 : path.last - 0.1;
      for (let u = path.first + 0.1; u < end; u += 0.1) {
        const step = size(minus(pose(path, name, u + 0.1).p, pose(path, name, u).p));
        ok(step < 0.22, `${name} jumps by ${step.toFixed(2)} at ${u.toFixed(1)}`);
      }
    }
  });
});

const viewOptions = () => {
  const run = levelRun(getLevel('signal'));
  return { mode: 'transcribe', template: run.template, codons: getCodons(run) };
};

test('View choice', 'falls back to 2D when 3D is missing or cannot start', () => {
  for (const create3D of [null, () => { throw new Error('no WebGL'); }]) {
    const view = createView(viewOptions(), create3D);
    ok(view.el.querySelector('.view2d'), '2D view expected');
    view.destroy();
  }
});

test('View choice', 'switches to 2D in the middle of a level if the graphics are lost', () => {
  let lose;
  const calls = [];
  const fake3D = ({ onLost }) => {
    lose = onLost;
    return { el: document.createElement('canvas'), update: (p) => calls.push(p), showWrong() {}, setHidden() {}, destroy: () => calls.push('destroyed') };
  };
  const view = createView(viewOptions(), fake3D);
  view.update('AU');
  lose();
  equal(calls, ['AU', 'destroyed']);
  ok(view.el.querySelector('.view2d') && !view.el.querySelector('canvas'), '2D view expected');
  view.update('AUG');
  view.destroy();
});
