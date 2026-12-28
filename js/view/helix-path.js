// Where every base sits in the 3D view. Plain maths, no graphics.
//
// Everything depends only on u = (base index) - (position of the enzyme):
//   u = 0 is the base being copied, u > 0 is still to come, u < 0 is done.
// Near u = 0 the strands lie flat and face the camera (+z), so letters are easy
// to read. Further out the DNA turns into a right-handed double helix. Moving the
// enzyme along by one base therefore unwinds the helix ahead of it.
//
// Units: 1 = the width of one base in the flat part.

export const PAIR_HEIGHT = 2.3; // backbone to backbone
export const RADIUS = PAIR_HEIGHT / 2;
export const BASES_PER_TURN = 10; // as in NCERT
export const RISE = 0.39; // helix 2.3 wide and 0.39 per base, close to real 2 nm and 0.34 nm
export const PURINE_LENGTH = 1.2;
export const PYRIMIDINE_LENGTH = 0.84;
export const BOND_GAP = PAIR_HEIGHT - PURINE_LENGTH - PYRIMIDINE_LENGTH;

const TWIST = (2 * Math.PI) / BASES_PER_TURN;
const TRANSITION = 3; // bases needed to go from flat to fully wound
const STEP = 1 / 8;
const VALUES = 9; // position, up and right vectors
export const STRANDS = ['template', 'product', 'other'];

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};
const add = (a, b, scale = 1) => [a[0] + b[0] * scale, a[1] + b[1] * scale, a[2] + b[2] * scale];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mix = (a, b, sa, sb) => [a[0] * sa + b[0] * sb, a[1] * sa + b[1] * sb, a[2] * sa + b[2] * sb];

// ahead, behind: length of the flat part on each side of the enzyme, in bases
// reach: how many bases to work out beyond the flat part
// bend:  how far the helix ahead turns away from the flat line, in radians
// bendBehind: the same for the DNA behind the enzyme
// tilt:  direction of that turn; 0 = upwards, PI / 2 = straight back
// drop:  how far the strand that is not copied hangs below the flat part
export function createPath({ mode, ahead, behind, reach = 30, bend = 0.6, bendBehind = bend, tilt = 0.8, drop = 1.2 }) {
  const first = -(behind + reach);
  const last = ahead + reach;
  const count = Math.round((last - first) / STEP) + 1;
  const tables = Object.fromEntries(STRANDS.map((name) => [name, new Float32Array(count * VALUES)]));
  const zero = Math.round(-first / STEP);

  const store = (name, i, position, up, right) => {
    if (i >= 0 && i < count) tables[name].set([...position, ...up, ...right], i * VALUES);
  };

  function walk(side) {
    const edge = side > 0 ? ahead : behind;
    const away = [0, Math.cos(tilt), -Math.sin(tilt)];
    let axis = [0, 0, 0];
    let theta = 0;
    let travelled = 0; // distance along the axis since the flat part ended

    for (let k = 0; k <= (edge + reach) / STEP + 1e-6; k++) {
      const u = side * k * STEP;
      const out = Math.max(0, Math.abs(u) - edge);
      const wound = smooth(out / TRANSITION);
      const beta = (side > 0 ? bend : bendBehind) * smooth(travelled / 4);

      // The axis turns by beta from the x direction towards `away`.
      const outward = mix([side, 0, 0], away, Math.cos(beta), Math.sin(beta));
      const tangent = mix(outward, outward, side, 0);
      const turnedAway = mix([-side, 0, 0], away, Math.sin(beta), Math.cos(beta));
      const carry = (v) => {
        const along = v[1] * away[1] + v[2] * away[2];
        return add(v, mix(turnedAway, away, 1, -1), along);
      };
      const up = mix(carry([0, 1, 0]), carry([0, 0, 1]), Math.cos(theta), Math.sin(theta));

      // Flat bases face the camera. Wound bases are stacked across the axis.
      const roll = (wound * Math.PI) / 2;
      const right = mix(tangent, cross(up, tangent), Math.cos(roll), -side * Math.sin(roll));

      const i = zero + side * k;
      const partner = add(axis, up, -RADIUS);
      store('template', i, add(axis, up, RADIUS), up, right);
      store('product', i, ...productPose(u, out, partner, up, right));
      store('other', i, ...otherPose(u, wound, partner, up, right));

      const length = (1 + (RISE - 1) * wound) * STEP;
      axis = add(axis, outward, length);
      theta += side * TWIST * wound * STEP;
      if (out > 0) travelled += length;
    }
  }

  // The new DNA strand stays paired. mRNA leaves the template and trails away.
  function productPose(u, out, partner, up, right) {
    if (mode === 'replicate' || u > -behind) return [partner, up, right];
    const pull = (out * out) / (out + 2);
    return [[-behind - out * 0.9, -RADIUS - 0.35 * pull, 0.4 * pull], [0, 1, 0], [1, 0, 0]];
  }

  // The strand that is not being copied. In transcription it closes up again
  // behind the enzyme. In replication it leaves for good.
  function otherPose(u, wound, partner, up, right) {
    const back = -1.9;
    if (mode === 'replicate' && u < 0) {
      const pull = (u * u) / (2 - u);
      return [[u, -RADIUS - drop - 0.1 * pull, back - 0.35 * pull], [0, 1, 0], [1, 0, 0]];
    }
    const apart = 1 - wound;
    return [add(partner, [0, -drop, back], apart), up, right];
  }

  walk(1);
  walk(-1);

  return {
    first,
    last,
    // 0 where the bases lie flat, 1 where the double helix is fully wound.
    wound: (u) => smooth((u > 0 ? u - ahead : -behind - u) / TRANSITION),
    // Writes position, up and right (9 numbers) for a strand at u into `out`.
    sample(name, u, out) {
      const table = tables[name];
      const at = Math.min(count - 1.001, Math.max(0, (u - first) / STEP));
      const i = Math.floor(at);
      const f = at - i;
      for (let j = 0; j < VALUES; j++) {
        const a = table[i * VALUES + j];
        out[j] = a + (table[(i + 1) * VALUES + j] - a) * f;
      }
      return out;
    },
  };
}
