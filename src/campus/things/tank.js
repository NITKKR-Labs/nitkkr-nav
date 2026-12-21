// The T-55 by the main road (the drone's clip 0005, 0 s to 56 s): a tank in pale green, pink, cream and dark
// green patches on a plinth of polished black granite, two steps up to it at the front, a white board on steel legs
// at its front corner, and beside it a red brick wall with a steel plaque. Their own metres: z the way the gun points.
import { FINISH, maker } from './paint.js';
import { signShape } from './signs.js';

const TRACK = [0.09, 0.09, 0.085];
const STEEL = [0.6, 0.61, 0.62];

export function tank(field) {
  const m = maker(field);
  const [W, L, H] = [4.7, 9.0, 0.9];
  // the plinth, and its steps
  m.colour = [0.1, 0.1, 0.11];
  m.finish = FINISH.granite;
  m.box(-W / 2, 0, -L / 2, W / 2, H, L / 2);
  m.box(-0.3, 0, L / 2, 1.5, 0.6, L / 2 + 0.4);
  m.box(-0.3, 0, L / 2 + 0.4, 1.5, 0.3, L / 2 + 0.8);
  m.solids.push({ box: [0, 0, W, L, 2.4, 0] });

  /** A shape drawn side-on, as [z, y] points going round, carried across from one x to another. */
  const across = (shape, x0, x1) => {
    shape.forEach(([az, ay], i) => {
      const [bz, by] = shape[(i + 1) % shape.length];
      m.quad([x0, H + ay, az], [x1, H + ay, az], [x1, H + by, bz], [x0, H + by, bz]);
    });
    for (const x of [x0, x1]) {
      for (let i = 1; i + 1 < shape.length; i++) m.face([shape[0], shape[i], shape[i + 1]].map(([z, y]) => [x, H + y, z, z, y]), [x === x0 ? -1 : 1, 0, 0]);
    }
  };
  // tracks, with the road wheels drawn on their outer sides
  for (const side of [-1, 1]) {
    m.colour = TRACK;
    m.finish = FINISH.metal;
    m.param = 0.4;
    across([[-3.1, 0.5], [-2.8, 0.03], [2.6, 0.03], [3.15, 0.55], [3.05, 0.98], [-3.0, 0.98]], side * 1.05, side * 1.63);
    m.colour = [0.22, 0.3, 0.24];
    for (let w = 0; w < 5; w++) {
      const z = -2.3 + w * 1.12;
      const rim = [...Array(10)].map((_, k) => [side * 1.64, H + 0.44 + Math.sin((k / 10) * Math.PI * 2) * 0.4, z + Math.cos((k / 10) * Math.PI * 2) * 0.4]);
      for (let k = 1; k + 1 < rim.length; k++) m.face([rim[0], rim[k], rim[k + 1]].map((p) => [...p, p[2], p[1]]), [side, 0, 0]);
    }
  }
  // the hull between them, the fenders over them, the turret, the gun
  m.colour = [1, 1, 1];
  m.finish = FINISH.camo;
  m.param = 0.3;
  across([[-3.1, 0.5], [-2.9, 0.3], [2.6, 0.3], [3.15, 0.8], [1.9, 1.16], [-3.1, 1.16]], -1.05, 1.05);
  for (const side of [-1, 1]) {
    m.param = 0.3 + side * 0.2;
    across([[-3.15, 0.98], [3.2, 0.98], [3.2, 1.06], [-3.15, 1.06]], side * 1.02, side * 1.66);
  }
  m.param = 0.7;
  m.post(0, 0.45, 1.25, 1.2, H + 1.16, H + 1.75, 12, false);
  m.post(0, 0.45, 1.2, 0.9, H + 1.75, H + 2.2, 12, false);
  m.post(0, 0.45, 0.9, 0.45, H + 2.2, H + 2.38, 12);
  m.post(-0.5, 0.2, 0.32, 0.3, H + 2.25, H + 2.58, 8);
  // (the dark green boxes on the fenders' ends, which carry the number; the gun's mantlet; the gun)
  m.colour = [0.17, 0.27, 0.18];
  m.finish = FINISH.metal;
  m.param = 0.15;
  for (const side of [-1, 1]) m.box(side * 1.34 - 0.32, H + 0.74, 2.75, side * 1.34 + 0.32, H + 1.12, 3.3, '');
  m.box(-0.36, H + 1.5, 1.4, 0.36, H + 2.05, 1.95);
  m.colour = [0.5, 0.74, 0.62];
  m.param = 0.1;
  m.tube([0, H + 1.78, 1.7], [0, H + 2.16, 6.0], 0.11, 7);
  m.colour = [0.74, 0.43, 0.5];
  m.tube([0, H + 2.07, 5.05], [0, H + 2.13, 5.7], 0.19, 8);
  // (the lamp on the turret's cheek, and the machine gun on its roof)
  m.colour = [0.75, 0.76, 0.74];
  m.finish = FINISH.metal;
  m.param = 0.1;
  m.tube([0.68, H + 2.0, 1.35], [0.68, H + 2.03, 1.6], 0.19, 8);
  m.colour = TRACK;
  m.tube([-0.5, H + 2.62, 0.2], [-0.5, H + 2.74, 1.4], 0.035, 4);
  // what is written on it: the number on each front fender, the yellow disc on the bow, the army's name on the turret
  for (const x of [-1.34, 1.34]) m.sign('n220', [x - 0.27, H + 0.82, 3.32], [x + 0.27, H + 0.82, 3.32], [x + 0.27, H + 0.82 + 0.54 / signShape('n220'), 3.32], [x - 0.27, H + 0.82 + 0.54 / signShape('n220'), 3.32]);
  m.sign('disc40', [-0.16, H + 0.42, 2.76], [0.16, H + 0.42, 2.76], [0.16, H + 0.7, 3.07], [-0.16, H + 0.7, 3.07]);
  {
    const [a0, a1] = [0.5, 1.2];
    const p = (a, y) => [Math.sin(a) * 1.26, y, 0.45 + Math.cos(a) * 1.26];
    m.sign('army', p(a0, H + 1.36), p(a1, H + 1.36), p(a1, H + 1.52), p(a0, H + 1.52));
  }

  // the board at the plinth's front corner: its heading read, on two steel legs, leaning back
  m.colour = STEEL;
  m.finish = FINISH.metal;
  m.param = 0.1;
  const [bx, bz] = [1.75, L / 2 + 0.25];
  for (const x of [bx, bx + 1.3]) m.box(x - 0.03, 0, bz - 0.03, x + 0.03, 1.95, bz + 0.03);
  const high = 1.3 / signShape('tankBoard');
  m.colour = [0.8, 0.8, 0.78];
  m.finish = FINISH.plain;
  m.quad([bx + 1.33, 0.95, bz + 0.05], [bx - 0.03, 0.95, bz + 0.05], [bx - 0.03, 0.95 + high, bz - 0.2], [bx + 1.33, 0.95 + high, bz - 0.2]);
  m.sign('tankBoard', [bx - 0.03, 0.95, bz + 0.07], [bx + 1.33, 0.95, bz + 0.07], [bx + 1.33, 0.95 + high, bz - 0.18], [bx - 0.03, 0.95 + high, bz - 0.18]);

  // the spotlight beside it: a black lamp on a white tripod, turned on the tank (clip 0005 at 34 s and 40 s, on
  // the ground between the plinth and the brick wall; it was not seen lit)
  const [sx, sz] = [-3.7, 2.2];
  m.colour = [0.84, 0.84, 0.8];
  m.finish = FINISH.metal;
  m.param = 0.1;
  for (let k = 0; k < 3; k++) m.tube([sx + Math.cos(k * 2.1) * 0.45, 0, sz + Math.sin(k * 2.1) * 0.45], [sx, 0.9, sz], 0.02, 4);
  m.tube([sx, 0.9, sz], [sx, 1.25, sz], 0.02, 4);
  m.colour = [0.07, 0.07, 0.07];
  m.box(sx - 0.14, 1.25, sz - 0.1, sx + 0.14, 1.5, sz + 0.1, '');
  m.colour = [1.0, 0.92, 0.76];
  m.finish = FINISH.lamp;
  m.param = 2.4;
  m.quad([sx + 0.145, 1.27, sz + 0.08], [sx + 0.145, 1.27, sz - 0.08], [sx + 0.145, 1.48, sz - 0.08], [sx + 0.145, 1.48, sz + 0.08]);
  m.light([sx + 2.2, 3, sz - 1.2], { colour: [1.0, 0.92, 0.76], reach: 9, power: 0.9, top: 6, bare: false });
  m.light([sx + 0.2, 1.38, sz], { colour: [1.0, 0.92, 0.76], reach: 2.5, power: 0.25, top: 1.6, head: 0.9 });
  return m.build();
}

/** The brick wall beside the tank, with its steel plaque (the plaque's words were not read in full: strokes). */
export function plaque(field, entry) {
  const m = maker(field);
  const [wide, high] = [entry.wide ?? 2.3, entry.high ?? 2.3];
  m.colour = [0.66, 0.26, 0.17];
  m.finish = FINISH.brick;
  m.box(-wide / 2, 0, -0.23, wide / 2, high, 0.23);
  m.colour = [0.5, 0.5, 0.5];
  m.finish = FINISH.lines;
  m.param = 0.06;
  m.quad([-wide * 0.3, high * 0.5, 0.25], [wide * 0.3, high * 0.5, 0.25], [wide * 0.3, high * 0.86, 0.25], [-wide * 0.3, high * 0.86, 0.25]);
  m.solids.push({ box: [0, 0, wide, 0.5, high, 0] });
  return m.build();
}
