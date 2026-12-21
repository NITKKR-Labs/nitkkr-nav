// What stands at the foot of the campus's buildings: the way in to the ones whose way in was seen (a porch on
// columns with its board), a name board fixed to a wall, and what
// people leave by a door or in a yard: cycles on a stand, a scooter, a car, a water cooler, the cage a mess keeps
// its gas cylinders in, a line of washing. Each stands at its own origin, its front towards +z.
import { FINISH, maker } from './paint.js';
import { signShape } from './signs.js';

const STEEL = [0.6, 0.62, 0.63];
const DARK = [0.06, 0.06, 0.065];
const WHITE = [0.74, 0.747, 0.763];
const CONCRETE = [0.361, 0.35, 0.331];
const TYRE = [0.035, 0.035, 0.04];
// the paints cycles, scooters and cars come in
const PAINTS = [[0.05, 0.05, 0.06], [0.5, 0.06, 0.06], [0.08, 0.16, 0.42], [0.55, 0.56, 0.57], [0.7, 0.7, 0.68], [0.1, 0.3, 0.2], [0.62, 0.42, 0.08]];
const CLOTHS = [[0.82, 0.82, 0.78], [0.16, 0.3, 0.55], [0.6, 0.12, 0.1], [0.35, 0.37, 0.4], [0.75, 0.6, 0.2], [0.2, 0.42, 0.34]];

/** Numbers of a thing's own, the same every time: from where it stands. */
function chance(entry) {
  let n = (Math.abs(Math.round((entry.x ?? 0) * 3187 + (entry.z ?? 0) * 1723)) % 2147483646) + 1;
  const next = () => (n = (n * 16807) % 2147483647) / 2147483647;
  // (the first few of such a run follow their seed too closely)
  for (let k = 0; k < 4; k++) next();
  return next;
}

/** A wheel standing in the plane of x and y, its middle at (x, y, z): a ring of tyre. */
function wheel(m, x, y, z, r, thick = 0.02, sides = 8) {
  for (let k = 0; k < sides; k++) {
    const [a, b] = [(k / sides) * Math.PI * 2, ((k + 1) / sides) * Math.PI * 2];
    m.tube([x + Math.cos(a) * r, y + Math.sin(a) * r, z], [x + Math.cos(b) * r, y + Math.sin(b) * r, z], thick, 3);
  }
}

/** One cycle, its length along x and its front towards +x. */
function cycle(m, paint) {
  m.finish = FINISH.plain;
  m.colour = TYRE;
  for (const x of [-0.52, 0.52]) wheel(m, x, 0.33, 0, 0.32);
  m.colour = paint;
  m.finish = FINISH.metal;
  m.param = 0.25;
  const bar = (a, b) => m.tube([a[0], a[1], 0], [b[0], b[1], 0], 0.016, 3);
  bar([0.08, 0.33], [-0.06, 0.86]);
  bar([-0.04, 0.8], [0.4, 0.82]);
  bar([0.08, 0.33], [0.43, 0.76]);
  bar([0.52, 0.33], [0.4, 0.98]);
  bar([-0.52, 0.33], [0.08, 0.33]);
  bar([-0.52, 0.33], [-0.03, 0.78]);
  m.colour = DARK;
  m.tube([0.4, 0.99, -0.26], [0.4, 0.99, 0.26], 0.014, 3);
  m.finish = FINISH.plain;
  m.box(-0.2, 0.86, -0.07, 0.04, 0.91, 0.07, '');
}

/**
 * Cycles on a stand: `count` of them side by side along a low steel rail, each a little askew, a gap here and there
 * where one has been taken. `stand: false` for cycles left leaning in a row with no rail.
 */
export function cycles(field, entry) {
  const m = maker(field);
  const random = chance(entry);
  const count = entry.count ?? 8;
  const pitch = 0.58;
  const wide = count * pitch;
  if (entry.stand !== false) {
    m.colour = STEEL;
    m.finish = FINISH.metal;
    m.param = 0.5;
    m.tube([-wide / 2 - 0.2, 0.45, -0.55], [wide / 2 + 0.2, 0.45, -0.55], 0.022, 4);
    for (const x of [-wide / 2 - 0.2, 0, wide / 2 + 0.2]) m.tube([x, 0, -0.55], [x, 0.45, -0.55], 0.022, 4);
  }
  for (let k = 0; k < count; k++) {
    if (random() < 0.18) continue;
    const paint = PAINTS[Math.floor(random() * PAINTS.length)];
    m.at(-wide / 2 + (k + 0.5) * pitch + (random() - 0.5) * 0.1, (random() - 0.5) * 0.25, -Math.PI / 2 + (random() - 0.5) * 0.3, () => cycle(m, paint));
  }
  m.solids.push({ box: [0, 0, wide + 0.4, 1.8, 1.1, 0] });
  return m.build();
}

export { car, scooter } from './vehicles.js';

/** A water cooler: a steel cabinet on a tiled step, two taps over a tray, the wall of rust the taps have left down its front. */
export function cooler(field) {
  const m = maker(field);
  m.colour = [0.74, 0.74, 0.7];
  m.finish = FINISH.tile;
  m.box(-0.55, 0, -0.5, 0.55, 0.16, 0.55);
  m.colour = STEEL;
  m.finish = FINISH.metal;
  m.param = 0.45;
  m.box(-0.36, 0.16, -0.33, 0.36, 1.5, 0.33);
  m.colour = [0.3, 0.31, 0.32];
  m.param = 0.7;
  m.box(-0.3, 0.72, 0.33, 0.3, 0.76, 0.5, '');
  m.colour = DARK;
  m.finish = FINISH.plain;
  for (const x of [-0.14, 0.14]) m.box(x - 0.02, 0.98, 0.33, x + 0.02, 1.03, 0.42, '');
  m.box(-0.3, 0.2, 0.331, 0.3, 0.6, 0.335, 'tb');
  m.solids.push({ box: [0, 0, 1.1, 1.05, 1.5, 0] });
  return m.build();
}

/** The cage a mess keeps its gas cylinders in: angle iron and bars, red cylinders standing inside. `wide` metres of it. */
export function cage(field, entry) {
  const m = maker(field);
  const wide = entry.wide ?? 2.2;
  const [deep, high] = [0.9, 1.55];
  m.colour = [0.2, 0.22, 0.2];
  m.finish = FINISH.metal;
  m.param = 0.6;
  for (const x of [-wide / 2, wide / 2]) for (const z of [0, deep]) m.box(x - 0.025, 0, z - 0.025, x + 0.025, high, z + 0.025);
  m.box(-wide / 2, high - 0.03, -0.025, wide / 2, high, deep + 0.025, '');
  m.finish = FINISH.rails;
  m.param = high;
  m.quad([-wide / 2, 0, deep], [wide / 2, 0, deep], [wide / 2, high, deep], [-wide / 2, high, deep]);
  for (const x of [-wide / 2, wide / 2]) m.quad([x, 0, 0], [x, 0, deep], [x, high, deep], [x, high, 0]);
  m.finish = FINISH.metal;
  m.param = 0.35;
  for (let x = -wide / 2 + 0.3; x < wide / 2 - 0.2; x += 0.42) {
    m.colour = [0.55, 0.08, 0.07];
    m.post(x, deep / 2, 0.16, 0.16, 0, 0.72, 7, false);
    m.post(x, deep / 2, 0.16, 0.07, 0.72, 0.84, 7, false);
    m.colour = [0.2, 0.2, 0.2];
    m.post(x, deep / 2, 0.09, 0.09, 0.84, 0.95, 6);
  }
  m.solids.push({ box: [0, deep / 2, wide, deep, high, 0] });
  return m.build();
}

/** A washing line between two posts, `wide` metres, with a family's washing on it. */
export function clothesline(field, entry) {
  const m = maker(field);
  const random = chance(entry);
  const wide = entry.wide ?? 4.5;
  m.colour = [0.42, 0.4, 0.37];
  m.finish = FINISH.metal;
  m.param = 0.5;
  for (const x of [-wide / 2, wide / 2]) {
    m.tube([x, 0, 0], [x, 1.95, 0], 0.03, 4);
    m.solids.push({ post: [x, 0, 0.12, 1.9] });
  }
  m.colour = [0.2, 0.3, 0.5];
  m.finish = FINISH.plain;
  m.tube([-wide / 2, 1.88, 0], [wide / 2, 1.88, 0], 0.008, 3);
  for (let x = -wide / 2 + 0.3; x < wide / 2 - 0.5; ) {
    const w = 0.35 + random() * 0.6;
    const drop = 0.45 + random() * 0.75;
    if (random() < 0.8) {
      m.colour = CLOTHS[Math.floor(random() * CLOTHS.length)];
      m.quad([x, 1.88 - drop, 0.01], [x + w, 1.88 - drop, -0.01], [x + w, 1.88, -0.005], [x, 1.88, 0.005]);
    }
    x += w + 0.08 + random() * 0.3;
  }
  return m.build();
}

/**
 * A board fixed flat to a wall, `foot` metres up: `sign` names lettering that was read (signs.js), `wide` its width;
 * without a sign it is `high` and painted `colour` with strokes for its words.
 */
export function nameboard(field, entry) {
  const m = maker(field);
  const wide = entry.wide ?? 3;
  const high = entry.sign ? wide / signShape(entry.sign) : (entry.high ?? 0.9);
  const foot = entry.foot ?? 3;
  m.colour = entry.colour ?? WHITE;
  m.box(-wide / 2, foot, 0, wide / 2, foot + high, 0.05, '');
  if (entry.sign) m.sign(entry.sign, [-wide / 2, foot, 0.06], [wide / 2, foot, 0.06], [wide / 2, foot + high, 0.06], [-wide / 2, foot + high, 0.06]);
  else {
    m.finish = FINISH.lines;
    m.param = entry.row ?? 0.09;
    m.quad([-wide * 0.44, foot + high * 0.1, 0.055], [wide * 0.44, foot + high * 0.1, 0.055], [wide * 0.44, foot + high * 0.9, 0.055], [-wide * 0.44, foot + high * 0.9, 0.055]);
  }
  return m.build();
}

/**
 * The way in to a building, standing out of its wall towards +z: a flat concrete roof `wide` by `deep`, its
 * underside `high` up, on square columns at its front (or, with `walls`, on a wall down each side, as Visvesvaraya
 * Bhawan's is); a slab of floor under it; `sign` a board that was read, `signWide` across, standing on its front
 * edge. `colour` its paint. A tube under it burns all night.
 */
export function porch(field, entry) {
  const m = maker(field);
  const { wide = 6, deep = 4, high = 3.2 } = entry;
  const paint = entry.colour ?? WHITE;
  m.colour = CONCRETE;
  m.box(-wide / 2 - 0.3, 0, 0, wide / 2 + 0.3, 0.14, deep + 0.4);
  m.colour = paint;
  m.finish = FINISH.plain;
  m.box(-wide / 2 - 0.25, high, 0, wide / 2 + 0.25, high + 0.32, deep + 0.25, '');
  if (entry.walls) {
    for (const s of [-1, 1]) {
      m.box(s * (wide / 2) - 0.13, 0, 0, s * (wide / 2) + 0.13, high, deep);
      m.solids.push({ box: [s * (wide / 2), deep / 2, 0.3, deep, high, 0] });
    }
  } else {
    const across = entry.columns ?? 2;
    for (let k = 0; k < across; k++) {
      const x = across === 1 ? 0 : -wide / 2 + 0.3 + ((wide - 0.6) * k) / (across - 1);
      for (const z of entry.rows === 1 ? [deep - 0.3] : [deep * 0.4, deep - 0.3]) {
        m.box(x - 0.2, 0, z - 0.2, x + 0.2, high, z + 0.2);
        m.solids.push({ post: [x, z, 0.3, high] });
      }
    }
  }
  if (entry.sign) {
    const across = entry.signWide ?? wide;
    const tall = across / signShape(entry.sign);
    const foot = entry.signFoot ?? high + 0.32;
    m.colour = [0.2, 0.2, 0.22];
    m.finish = FINISH.plain;
    m.box(-across / 2, foot, deep + 0.12, across / 2, foot + tall, deep + 0.2, '');
    m.sign(entry.sign, [-across / 2, foot, deep + 0.21], [across / 2, foot, deep + 0.21], [across / 2, foot + tall, deep + 0.21], [-across / 2, foot + tall, deep + 0.21]);
  }
  m.light([0, high - 0.15, deep * 0.6], { colour: [0.86, 0.95, 1.0], reach: 9, power: 0.55, bare: false });
  return m.build();
}
