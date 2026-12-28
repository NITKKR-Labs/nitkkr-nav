// What stands along the campus's roads, each as the drone saw it on the main road (clips 0001, 0005 and 0007) and
// as the photographs gathered from the web show it at eye level and after dark (h8-refs/web-refs/findings.md):
// street lights of two kinds, the short lamps of the lawns, a court's floodlights, concrete electric poles, the
// white barricades, the post with the lit "NIT" box at the west junction, boards on legs, bollards, bins, benches.
// Each stands at its own origin, its front towards +z.
import { COLOUR } from '../world.js';
import { FINISH, maker } from './paint.js';
import { signShape } from './signs.js';

const STEEL = [0.6, 0.61, 0.62];
const WHITE = [0.84, 0.84, 0.8];
const BLACK = [0.05, 0.05, 0.055];
// What the lamps throw, as the photographs taken after dark have them. An LED head is a cool white (web-refs
// night/nit-post-night-red-sign-cool-led-lamp.jpg, walkway-lawn-night-cool-post-lamps.jpg); a sodium lamp a deep
// yellow-orange (night/h10-road-night-sodium-lamp-porch-cycles.jpg, campus-road-night-2019-yellow-lamps.jpg).
const LED = [0.8, 0.92, 1.0];
const SODIUM = [1.0, 0.55, 0.14];

/**
 * A street light, its arm reaching towards +z. `head` says which: "led" (as all the main road's are in the drone's
 * clips 0001 and 0005: a galvanised pole on a white block, a short straight arm, a flat head) or "sodium" (the
 * hostel roads': a white tapering pole, one curved arm, a long lantern).
 */
export function lamp(field, entry) {
  const m = maker(field);
  const sodium = entry.head === 'sodium';
  const tall = entry.height ?? (sodium ? 7 : 7.8);
  const light = sodium ? SODIUM : LED;
  m.colour = WHITE;
  m.box(-0.3, 0, -0.3, 0.3, 0.28, 0.3);
  m.colour = sodium ? WHITE : STEEL;
  m.finish = FINISH.metal;
  m.param = sodium ? 0.3 : 0.1;
  m.post(0, 0, 0.085, 0.055, 0.28, tall - 0.5, 6, false);
  // (where the arm ends, and the lantern on it)
  let end;
  if (sodium) {
    let from = [0, tall - 0.5, 0];
    for (const [z, y] of [[0.25, tall - 0.12], [0.75, tall + 0.08], [1.5, tall + 0.14]]) {
      m.tube(from, [0, y, z], 0.045, 5);
      from = [0, y, z];
    }
    end = [1.4, 2.15, tall + 0.08];
  } else {
    m.post(0, 0, 0.055, 0.055, tall - 0.5, tall - 0.2, 6);
    m.tube([0, tall - 0.3, 0], [0, tall - 0.02, 1.25], 0.04, 5);
    end = [1.15, 1.75, tall - 0.07];
  }
  const [z0, z1, y] = end;
  m.box(-0.14, y, z0, 0.14, y + 0.09, z1);
  m.colour = light;
  m.finish = FINISH.lamp;
  m.param = 2.6;
  m.quad([-0.11, y - 0.005, z0 + 0.05], [0.11, y - 0.005, z0 + 0.05], [0.11, y - 0.005, z1 - 0.05], [-0.11, y - 0.005, z1 - 0.05]);
  // (a sodium lamp's pool is small and the dark between two of them whole; moths come to either)
  m.light([0, y - 0.01, (z0 + z1) / 2], sodium ? { colour: light, reach: 19, power: 0.9, moths: 5 } : { colour: light, reach: 24, moths: 5 });
  m.solids.push({ post: [0, 0, 0.3, 3] });
  return m.build();
}

/**
 * A lawn's lamp: a black post half as high again as a man, a flat round head, a strong cool white under it (web-refs
 * night/walkway-lawn-night-cool-post-lamps.jpg; h11-vivekananda/h11-inner-court-day.jpg by day).
 */
export function postlamp(field, entry) {
  const m = maker(field);
  const tall = entry.height ?? 3;
  m.colour = BLACK;
  m.finish = FINISH.metal;
  m.param = 0.1;
  m.post(0, 0, 0.09, 0.07, 0, 0.3, 6, false);
  m.post(0, 0, 0.045, 0.04, 0.3, tall - 0.06, 6, false);
  m.post(0, 0, 0.3, 0.3, tall, tall + 0.05, 10);
  m.colour = LED;
  m.finish = FINISH.lamp;
  m.param = 2.4;
  m.post(0, 0, 0.2, 0.26, tall - 0.06, tall, 10, false);
  m.light([0, tall - 0.03, 0], { colour: LED, reach: 13, power: 0.8, head: 1.5, moths: 3 });
  m.solids.push({ post: [0, 0, 0.15, tall] });
  return m.build();
}

/**
 * A court's floodlight: a slim pole three storeys high, two cool-white heads on a bar at its top turned towards +z
 * (web-refs night/basketball-court-blue-hour-floodlights.jpg).
 */
export function floodlight(field, entry) {
  const m = maker(field);
  const tall = entry.height ?? 9;
  m.colour = WHITE;
  m.finish = FINISH.metal;
  m.param = 0.15;
  m.post(0, 0, 0.088, 0.052, 0, tall, 8);
  m.colour = STEEL;
  m.post(0, 0, .145, .13, 0, .33, 8);
  m.box(-.093, .7, -.16, .093, 1.12, -.085, '');
  m.box(-0.45, tall - 0.12, -0.03, 0.45, tall - 0.06, 0.03, '');
  for (const x of [-0.3, 0.3]) {
    m.colour = [0.2, 0.2, 0.21];
    m.finish = FINISH.plain;
    m.box(x - 0.16, tall - 0.3, 0.03, x + 0.16, tall - 0.06, 0.2, '');
    m.colour = LED;
    m.finish = FINISH.lamp;
    m.param = 3;
    m.quad([x - 0.13, tall - 0.28, 0.205], [x + 0.13, tall - 0.28, 0.205], [x + 0.13, tall - 0.08, 0.205], [x - 0.13, tall - 0.08, 0.205]);
    // Keep the luminous centre on each lens. Only the shared beam below
    // contributes to the light bake, which sums all six pairs of lamps.
    m.light([x, tall - .08, .218], { colour: LED, reach: 0, power: 0, head: 2.45 });
  }
  // Aiming the beam five metres inboard lights the lane. Overlapping
  // washes need headroom to preserve the lamp colour on upright faces.
  m.light([0, tall, 5], { colour: LED, reach: 24, power: .34, bare: false });
  m.solids.push({ post: [0, 0, 0.15, 3] });
  return m.build();
}

/** A concrete electric pole: square, tapering, its foot painted white with a red band, a cross-arm for the wires. */
export function pole(field, entry) {
  const m = maker(field);
  const tall = entry.height ?? 8;
  m.colour = [0.66, 0.63, 0.56];
  for (let i = 0; i < 4; i++) {
    const [a, b] = [0.14 - i * 0.012, 0.14 - (i + 1) * 0.012];
    const [y0, y1] = [1.7 + ((tall - 1.7) * i) / 4, 1.7 + ((tall - 1.7) * (i + 1)) / 4];
    m.post(0, 0, a * 1.41, b * 1.41, y0, y1, 4, i === 3);
  }
  m.colour = WHITE;
  m.post(0, 0, 0.2, 0.2, 0, 1.3, 4, false);
  m.colour = [0.5, 0.14, 0.12];
  m.post(0, 0, 0.2, 0.2, 1.3, 1.7, 4, false);
  m.colour = [0.4, 0.4, 0.4];
  m.finish = FINISH.metal;
  m.param = 0.5;
  m.box(-0.75, tall - 0.5, -0.04, 0.75, tall - 0.42, 0.04);
  for (const x of [-0.65, 0, 0.65]) m.post(x, 0, 0.04, 0.03, tall - 0.42, tall - 0.2, 5);
  m.solids.push({ post: [0, 0, 0.25, 3] });
  return m.build();
}

/** A "NIT STOP" barricade: a frame of white tube on small wheels, the board facing +z. */
export function barricade(field) {
  const m = maker(field);
  const [W, H, D] = [2.3, 1.12, 0.7];
  m.colour = WHITE;
  m.finish = FINISH.metal;
  m.param = 0.35;
  const r = 0.022;
  for (const x of [-W / 2, W / 2]) {
    m.tube([x, 0.12, -D / 2], [x, 0.12, D / 2], r);
    m.tube([x, 0.12, -D / 2], [x, H, 0], r);
    m.tube([x, 0.12, D / 2], [x, H, 0], r);
  }
  for (const y of [H, 0.45]) m.tube([-W / 2, y, 0], [W / 2, y, 0], r);
  for (const z of [-D / 2, D / 2]) m.tube([-W / 2, 0.12, z], [W / 2, 0.12, z], r);
  m.colour = [0.07, 0.07, 0.07];
  for (const x of [-W / 2 + 0.15, W / 2 - 0.15]) for (const z of [-D / 2, D / 2]) m.tube([x - 0.03, 0.07, z], [x + 0.03, 0.07, z], 0.07, 7);
  // the boards: STOP, and the small one above it; white on their backs
  const wide = 0.74 * signShape('stop');
  m.colour = WHITE;
  m.finish = FINISH.plain;
  m.box(-wide / 2, 0.28, -0.012, wide / 2, 1.02, 0.012);
  m.box(-0.37, 1.05, -0.012, 0.37, 1.31, 0.012);
  m.sign('stop', [-wide / 2, 0.28, 0.02], [wide / 2, 0.28, 0.02], [wide / 2, 1.02, 0.02], [-wide / 2, 1.02, 0.02]);
  m.sign('nit', [-0.37, 1.05, 0.02], [0.37, 1.05, 0.02], [0.37, 1.31, 0.02], [-0.37, 1.31, 0.02]);
  m.solids.push({ box: [0, 0, W, D, 1.2, 0] });
  return m.build();
}

/**
 * The post in the middle of the west junction: a maroon and white drum, a white pole stayed to it, a three-sided box
 * that says NIT on each side, a dish on top (the drone's clip 0007 at 0 s and 20 s, July 2024; the photo sphere of
 * February 2023, web-refs nit-post-junction/npj-sphere-nit-sign-lit-dusk.jpg, has the drum white with red patterns:
 * the later one is drawn). After dark the letters burn red and are the brightest thing at the junction
 * (night/nit-post-night-red-sign-cool-led-lamp.jpg).
 */
export function nitpost(field) {
  const m = maker(field);
  m.colour = [0.42, 0.07, 0.1];
  m.post(0, 0, 0.69, 0.69, 0, 0.62, 14, false);
  m.colour = WHITE;
  m.post(0, 0, 0.69, 0.69, 0.62, 0.9, 14, false);
  m.post(0, 0, 0.6, 0.6, 0.55, 0.8, 14);
  m.finish = FINISH.metal;
  m.param = 0.2;
  m.post(0, 0, 0.055, 0.05, 0.8, 3.6, 6, false);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + 0.6;
    m.tube([Math.cos(a) * 0.6, 0.9, Math.sin(a) * 0.6], [Math.cos(a) * 0.6, 1.25, Math.sin(a) * 0.6], 0.02, 4);
  }
  // (each face 1.35 m long, as the drone measured the box; three of them stand 0.39 m from the pole)
  const [w, out, y0, y1] = [0.675, 0.39, 3.6, 4.35];
  m.finish = FINISH.plain;
  const corners = [0, 1, 2].map((k) => [Math.sin((k * 2 * Math.PI) / 3 + Math.PI / 3) * 2 * out, Math.cos((k * 2 * Math.PI) / 3 + Math.PI / 3) * 2 * out]);
  for (const y of [y0, y1]) m.flat(corners, y);
  for (let k = 0; k < 3; k++) {
    m.at(0, 0, (k * 2 * Math.PI) / 3, () => {
      m.quad([-w, y0, out], [w, y0, out], [w, y1, out], [-w, y1, out]);
      m.sign('nitBox', [-w + 0.03, y0 + 0.02, out + 0.02], [w - 0.03, y0 + 0.02, out + 0.02], [w - 0.03, y1 - 0.02, out + 0.02], [-w + 0.03, y1 - 0.02, out + 0.02], 2);
    });
  }
  m.light([0, 4.0, 0], { colour: [1.0, 0.1, 0.06], reach: 9, power: 0.3, top: 4.6, head: 3.6 });
  // (the dish, tipped to the sky, and the cameras under the box)
  m.post(0.1, 0.05, 0.03, 0.03, y1, y1 + 0.3, 4);
  m.post(0.1, 0.05, 0.06, 0.3, y1 + 0.3, y1 + 0.42, 9);
  m.colour = [0.75, 0.75, 0.73];
  for (const [x, z] of [[0.3, 0.2], [-0.3, -0.2]]) m.box(x - 0.06, y0 - 0.18, z - 0.14, x + 0.06, y0 - 0.06, z + 0.14, '');
  m.solids.push({ post: [0, 0, 0.72, 3] });
  return m.build();
}

/**
 * A board on legs, facing +z: `sign` names lettering that was read (signs.js); without one the board is painted
 * `colour` with strokes for the words nobody could read. `wide`, `foot` (the board's lower edge above the ground),
 * `legs` (1 or 2).
 */
export function board(field, entry) {
  const m = maker(field);
  const wide = entry.wide ?? 1.2;
  const high = entry.sign ? wide / signShape(entry.sign) : (entry.high ?? 0.8);
  const foot = entry.foot ?? 1;
  m.colour = entry.legColour ?? WHITE;
  m.finish = FINISH.metal;
  m.param = 0.3;
  const legs = entry.legs === 1 ? [0] : [-wide / 2 + 0.06, wide / 2 - 0.06];
  for (const x of legs) m.box(x - 0.035, 0, -0.06, x + 0.035, foot + high, -0.01);
  m.colour = entry.colour ?? WHITE;
  m.finish = FINISH.plain;
  m.box(-wide / 2, foot, -0.01, wide / 2, foot + high, 0.02);
  if (entry.sign) m.sign(entry.sign, [-wide / 2, foot, 0.03], [wide / 2, foot, 0.03], [wide / 2, foot + high, 0.03], [-wide / 2, foot + high, 0.03]);
  else {
    m.finish = FINISH.lines;
    m.param = entry.row ?? 0.08;
    m.quad([-wide * 0.42, foot + high * 0.08, 0.025], [wide * 0.42, foot + high * 0.08, 0.025], [wide * 0.42, foot + high * 0.92, 0.025], [-wide * 0.42, foot + high * 0.92, 0.025]);
  }
  m.solids.push({ box: [0, 0, wide, 0.2, 2, 0] });
  return m.build();
}

/** A kerbside post, waist high: black, banded in red (web-refs nit-post-junction/npj-sphere-verge-bollard-hedge-poles.jpg). */
export function bollard(field) {
  const m = maker(field);
  m.colour = [0.7, 0.08, 0.08];
  m.finish = FINISH.blocks;
  m.param = -0.3;
  m.post(0, 0, 0.075, 0.075, 0, 0.82, 7, false);
  m.colour = BLACK;
  m.finish = FINISH.plain;
  m.post(0, 0, 0.075, 0.03, 0.82, 0.9, 7);
  return m.build();
}

/** A green litter bin hung in a frame. */
export function bin(field) {
  const m = maker(field);
  m.colour = [0.12, 0.42, 0.2];
  m.post(0, 0, 0.2, 0.26, 0.3, 0.95, 8, false);
  m.colour = [0.3, 0.3, 0.3];
  m.finish = FINISH.metal;
  m.param = 0.4;
  for (const x of [-0.32, 0.32]) m.box(x - 0.025, 0, -0.025, x + 0.025, 1.05, 0.025);
  m.solids.push({ post: [0, 0, 0.35, 1.1] });
  return m.build();
}

// Cast cream end panels, two low feet, timber-coloured slats and dark
// bolts. The sign-side bench is set back from the main drive kerb.
function castEndBench(field){
  const m=maker(field);
  m.finish=FINISH.timber;
  for(let i=0;i<3;i++){
    m.colour=[.391+i*.022,.074,.062];
    const z=-.219+i*.164;
    m.box(-.874,.445,z,.874,.499,z+.15,'');
  }
  for(let i=0;i<2;i++){
    m.colour=[.425+i*.022,.082,.071];
    const y=.639+i*.162;
    m.box(-.874,y,-.262,.874,y+.148,-.211,'');
  }
  for(const x of [-.742,.742]){
    m.finish=FINISH.cement;
    m.colour=[.725,.645,.446];
    m.box(x-.061,.161,-.279,x+.061,.441,.268,'');
    m.box(x-.059,.438,-.311,x+.059,.985,-.244,'');
    for(const z of [-.181,.159])m.box(x-.061,.012,z-.106,x+.061,.176,z+.106);
    m.finish=FINISH.metal;
    m.colour=[.151,.119,.091];
    for(const y of [.712,.875])m.tube([x,y,-.227],[x,y,-.199],.013,6);
    for(const z of [-.155,.004,.164])m.post(x,z,.013,.013,.498,.505,6);
  }
  m.solids.push({box:[0,0,1.741,.603,.991,0]});
  return m.build();
}

/** A bench of painted concrete: a slab seat and a back on two legs. */
export function bench(field,entry={}) {
  if(entry.castEnds)return castEndBench(field);
  const m = maker(field);
  m.colour = [0.5, 0.13, 0.12];
  m.box(-0.85, 0.42, -0.25, 0.85, 0.5, 0.25, '');
  m.box(-0.85, 0.62, -0.3, 0.85, 0.95, -0.24, '');
  m.colour = [0.74, 0.7, 0.62];
  for (const x of [-0.65, 0.65]) m.box(x - 0.06, 0, -0.3, x + 0.06, 0.42, 0.22);
  for (const x of [-0.65, 0.65]) m.box(x - 0.06, 0.42, -0.31, x + 0.06, 0.95, -0.23);
  m.solids.push({ box: [0, 0, 1.7, 0.6, 1, 0] });
  return m.build();
}

/**
 * A bench cast in pink concrete gone brown: slats for a seat and a back between two end frames (web-refs
 * h789-ground-sphere/gs-ground-closeup-manhole-litter.jpg; central-park/park-fountain-basin-ashoka-whitewashed-lamps.jpg).
 */
export function slatbench(field, entry = {}) {
  const m = maker(field);
  m.colour = entry.colour ?? COLOUR.bench_pink;
  for (const x of [-0.72, 0.72]) {
    m.box(x - 0.05, 0, -0.26, x + 0.05, 0.4, 0.24);
    m.box(x - 0.05, 0.4, -0.3, x + 0.05, 0.86, -0.2);
  }
  for (const z of [-0.14, 0.02, 0.18]) m.box(-0.85, 0.4, z - 0.06, 0.85, 0.45, z + 0.06, '');
  for (const y of [0.56, 0.74]) m.box(-0.85, y - 0.06, -0.21, 0.85, y + 0.06, -0.17, '');
  m.solids.push({ box: [0, 0, 1.7, 0.6, 0.9, 0] });
  return m.build();
}

/** A wheelie bin: `colour` its plastic (web-refs h789-ground-sphere/gs-cycle-shed-bins-zoom.jpg has blue ones and green). */
export function wheelie(field, entry) {
  const m = maker(field);
  m.colour = entry.colour ?? [0.06, 0.2, 0.5];
  m.box(-0.26, 0.12, -0.3, 0.26, 0.98, 0.3);
  m.colour = m.colour.map((c) => c * 0.8);
  m.box(-0.29, 0.98, -0.34, 0.29, 1.05, 0.33, '');
  m.colour = BLACK;
  for (const x of [-0.27, 0.27]) m.post(x, -0.26, 0.1, 0.1, 0, 0.2, 6);
  m.solids.push({ box: [0, 0, 0.6, 0.7, 1.05, 0] });
  return m.build();
}

/**
 * A desert cooler by a ground-floor window: a sheet-steel box with slatted sides on a stand of blue angle iron
 * (web-refs h789-ground-sphere/gs-wall-balconies-ground-floor-zoom.jpg; h8-harihar/h8-two-storey-block-across-lawn-day.jpg).
 * Its back is to the wall, at -z.
 */
export function desertcooler(field) {
  const m = maker(field);
  m.colour = [0.1, 0.25, 0.5];
  m.finish = FINISH.metal;
  m.param = 0.5;
  for (const x of [-0.36, 0.36]) for (const z of [-0.3, 0.3]) m.box(x - 0.02, 0, z - 0.02, x + 0.02, 0.9, z + 0.02);
  m.colour = [0.62, 0.64, 0.62];
  m.param = 0.6;
  m.box(-0.4, 0.9, -0.34, 0.4, 1.65, 0.34, '');
  m.colour = [0.2, 0.2, 0.19];
  m.finish = FINISH.jali;
  m.param = 0.07;
  m.quad([-0.33, 0.98, 0.345], [0.33, 0.98, 0.345], [0.33, 1.57, 0.345], [-0.33, 1.57, 0.345]);
  m.solids.push({ box: [0, 0, 0.85, 0.75, 1.65, 0] });
  return m.build();
}
