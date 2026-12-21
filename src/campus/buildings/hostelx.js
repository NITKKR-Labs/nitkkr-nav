// The three big four-wing boys' hostels at the south end of the campus: Girivar (H7), Harihar (H8) and Indivar (H9)
// Bhawan. One plan built three times. H7 and H9 stand the same way round; H8 is H7 turned half a turn, so that
// the two entrances face each other across the road between them.
//
// What the satellite view (Google Earth, 21 April 2025, 0.3 m a pixel), the drone's clip 0019 (t 104 to 130, 65 m
// up, looking south-south-west, read from its 4K frames), the institute's two photographs (Harihar's south-east
// wing end, Indivar's entrance) and two taken from an upper floor of Harihar's north-west wing show, with the
// measurements taken off the map's footprint in the building's own axes:
//
//   overall    105 m across the wings, 120 m along the spine. The wings lie along bearing 114, the spine along 24.
//   spine      61 m from the entrance block to the mess, 8.4 m wide and 12.6 m in its middle, 4 storeys, a pair of
//              wooden casements to each bay of each storey.
//   wings      four, two each side of the spine, 42 m from the spine to their end wall and 9.8 m deep (the map
//              draws one of them 11.2), 4 storeys: a corridor with rooms both sides, six balcony bays to each
//              face, a bay two rooms wide and 5.2 m with its pier, a half-round paved step at each bay's foot. The
//              two wings of a side are 33 m apart centre to centre with a lawn 21 m wide between them, open at its
//              outer end. One pair stands 14 to 19 m nearer the mess than the other, so no wing faces another
//              across the spine.
//   piers      each ends above the parapet in a turret open to the roof: a front with five slots and a cheek
//              running back from each side of it.
//   wing ends  three round things to each. At the corner on the lawn's side a D-shaped stair tower about 6 m across
//              with its round end outward, 2.6 m proud of the face, its wall carried 1.8 m over the roof round five
//              black tanks; between it and the last bay a narrow pier and open stair landings, a parapet to each.
//              Along the end wall a strip 4.6 m wide under a lid of its own at the parapet's height, which ends past
//              the far face in a round nose 3 m out. Between nose and D tower, on the end wall, the landings' bowed
//              fronts: a pierced screen over a solid parapet to each storey.
//   spine's    three more round-ended stair towers about 5 m wide: one beside the entrance block reaching out
//   towers     from the spine, two on the other side lying along it with their round ends to the mess and a small
//              balcony to each storey on their outer side.
//   mess       at the spine's far end, 42 by 30 m, 2 storeys under one flat roof, a low annexe behind it.
//   entrance   at the spine's near end, 20 by 13 m, 2 storeys, a porch 12 by 6 m before it: a flat roof at the
//              block's height, a broad pylon under one end of it, open in front and at the other end.
//   roofs      flat grey screed in a fine mottle with rows of stubs; a rack of solar heaters down the middle of
//              each wing, a tank on a stand by each D tower, lamps and aerials on the turrets.
//
// The axes, the spine, the four wings, the two end blocks and the spine's towers are read from the footprint
// (`survey`), so a corrected footprint moves them without this file changing. What a footprint cannot say is a
// rule here, the same for all three: a wing's D tower is at the corner nearer the other wing of its side and its
// nose on the far face; wings and spine are 4 storeys and the end blocks 2; the larger end block is the mess. The
// round things are built to the sizes above, not traced from the map's squared-off notches (which are a metre too
// generous each way). Seen in no image, and built by the rule: Harihar's north-east wing end, the far (north) face
// of its two east wings and the south face of its south-west wing, the east side of its spine, and its porch.
//
// What a building keeps round it is its entry's `grounds`, in the campus's metres. map.js reads `paved` (here the
// trodden yards and everything laid on them: nothing grows) and `lawns`; this file draws the rest: `concrete`
// (outlines, laid in slabs), `courts` (the middle of each badminton court, its length along the spine), `sheds`
// (each a line along its middle and how deep it is, open towards the building), `kerbs` (lines, limewashed) and
// `board` (where a name board stands and which way it looks). `hedges` are main.js's.
//
// A kind stops nobody (index.js), but two things here are not where the footprint is: what stands outside it is
// handed to main.js as `userData.solids`, and the porch, which the footprint counts as built, as `userData.open`.
//
// Harihar Bhawan can be gone into (hostelx-inside.js): its entrance doors, one bay's back wall and the walls its
// route passes through are cut here as that file asks, and what it builds is handed on as `userData.inside`.
import * as THREE from 'three';
import { COMMON } from '../../lib/index.js';
import { HEIGHT, PART, createBlockMaterial, face, roofThings, shell } from '../../h8/block.js';
import { STOREY, mulberry } from '../../h8/world.js';
import { hostelPorch } from '../architecture/porches.js';
import { createInside, layInside } from './hostelx-inside.js';

// Harihar Bhawan's paints, and Girivar's: a pale pink-peach on the walls, the balcony lips paler and greyer
const PEACH = { age: 1, built: 1, plaster: [0.95, 0.75, 0.66], lip: [0.86, 0.76, 0.63] };
// What the footprint cannot say of one building and not the others, by OSM id (or label): a number its washing
// and roof clutter are shuffled by, its paints where they are not Harihar Bhawan's, and the name over its porch
// where a photograph lets it be read; and whether its inside is built.
const DETAILS = {
  'way/258374570': { seed: 7, inside: true },
  'way/258374571': { seed: 8, inside: true },
  // Indivar Bhawan is cream (the map's override gives the wall), the backs of its bays and its sunk panels pink,
  // its doors and frames blue, its balcony lips weathered white, a pink band along its halls' parapets
  'way/258374572': { seed: 9, inside: true, paint: { lip: [0.7, 0.69, 0.62], back: [0.84, 0.47, 0.53], wood: [0.17, 0.33, 0.52], band: 1 }, name: 'indivar' },
};

/** The survey's grid, metres to the cell. */
const G = 0.25;
const BAYS = 6;
const PIER = 2.3;
/** A wing's neck where it leaves the spine: how long, and how far in from each face. */
const NECK = { length: 3.2, inset: 1.3 };
/** From the far face's last pier to the wing's end wall. */
const END = 6.4;
/** The strip along a wing's end wall: half its width (the radius of its nose), and how much straight wall past the far face before the round begins. */
const LOBE = { r: 2.3, out: 0.8 };
/** The D tower: radius, how proud of the face, how far its centre is past the end wall, its straight sides, its rise over the roof. */
const DRUM = { r: 3.1, proud: 2.6, past: 0.6, back: 2.6, rise: 1.8 };
/** On the lawn's face, between the D tower and the last bay: the open landings, and the narrow pier that ends the bays. */
const LANDING = 2.2;
const PILASTER = 1.6;
/** How much of the end wall, from the D tower, the landings' bowed fronts take. */
const BOWED = 4.6;
const HALL = 2 * STOREY;
/** How broad the pylon is that carries one end of the porch. */
const PYLON = 4.2;
const PARAPET = 0.6;
const TOP = 0.85;
/** A turret's top over the roof, and how far its cheeks run back. */
const TURRET = { top: 1.62, deep: 1.7 };
// what a cell of the survey is part of
const SPINE = 1;
const BLOCK = 2; // and 3, the block at the other end
const ANNEX = 4; // and 5

/**
 * Reads the plan out of a footprint: the building's own axes (x along the wings, z along the spine), and on a
 * grid in those axes what each cell belongs to. Returns the wings, the spine's towers and the two end blocks in
 * the building's own metres.
 */
export function survey(ring) {
  // x lies along the longest wall, which is a wing's face
  let longest = 0;
  let ux = 1;
  let uz = 0;
  ring.forEach(([ax, az], i) => {
    const [bx, bz] = ring[(i + 1) % ring.length];
    const d = Math.hypot(bx - ax, bz - az);
    if (d > longest) [longest, ux, uz] = [d, (bx - ax) / d, (bz - az) / d];
  });
  if (ux < 0) [ux, uz] = [-ux, -uz];
  const own = ring.map(([x, z]) => [x * ux + z * uz, -x * uz + z * ux]);
  const x0 = Math.min(...own.map((p) => p[0])) - 2 * G;
  const z0 = Math.min(...own.map((p) => p[1])) - 2 * G;
  const nx = Math.ceil((Math.max(...own.map((p) => p[0])) - x0) / G) + 2;
  const nz = Math.ceil((Math.max(...own.map((p) => p[1])) - z0) / G) + 2;
  const what = new Uint8Array(nx * nz);
  for (let j = 0; j < nz; j++) {
    const z = z0 + (j + 0.5) * G;
    const hits = [];
    own.forEach(([ax, az], i) => {
      const [bx, bz] = own[(i + 1) % own.length];
      if (az > z !== bz > z) hits.push(ax + ((z - az) * (bx - ax)) / (bz - az));
    });
    hits.sort((a, b) => a - b);
    for (let h = 0; h + 1 < hits.length; h += 2) {
      for (let i = Math.ceil((hits[h] - x0) / G - 0.5); i <= Math.floor((hits[h + 1] - x0) / G - 0.5); i++) what[i + j * nx] = SPINE;
    }
  }
  const at = (i, j) => (i < 0 || j < 0 || i >= nx || j >= nz ? 0 : what[i + j * nx]);

  // the spine's core: the columns built nearly from one end of the building to the other
  const cover = new Int32Array(nx);
  for (let k = 0; k < what.length; k++) cover[k % nx] += what[k];
  const full = Math.max(...cover);
  let c0 = cover.indexOf(full);
  let c1 = c0;
  while (cover[c0 - 1] >= 0.8 * full) c0--;
  while (cover[c1 + 1] >= 0.8 * full) c1++;
  /** How many cells are built in a row, one after another, outward from the core's edge on a side. */
  const reach = (j, side) => {
    let n = 0;
    for (let i = (side < 0 ? c0 : c1) + side; at(i, j); i += side) n++;
    return n;
  };

  // a wing is a band of rows that reach far out from the core on one side
  const wings = [];
  for (const side of [-1, 1]) {
    const out = Array.from({ length: nz }, (_, j) => reach(j, side));
    const far = 0.75 * Math.max(...out);
    for (let j = 0; j < nz; j++) {
      if (out[j] < far) continue;
      let e = j;
      while (out[e] >= far) e++;
      // (its end wall is where its shortest rows stop, all but a few: the rest run on into a tower)
      const cells = out.slice(j, e).sort((a, b) => a - b)[(e - j) >> 3];
      if ((e - j) * G >= 4) wings.push({ side, j0: j, j1: e, cells });
      j = e;
    }
  }
  for (const w of wings) {
    const edge = w.side < 0 ? c0 : c1 + 1;
    w.root = x0 + edge * G;
    w.end = w.root + w.side * w.cells * G;
    w.za = z0 + w.j0 * G;
    w.zb = z0 + w.j1 * G;
    // the lawn it shares is on the side of the other wing of its pair
    const other = wings.find((o) => o !== w && o.side === w.side);
    w.inner = other && other.j0 < w.j0 ? -1 : 1;
    // its rows beyond the core are its own, and so is whatever stands about its far half (the map's notches for
    // its towers)
    for (let j = Math.max(0, w.j0 - 5 / G); j < Math.min(nz, w.j1 + 5 / G); j++) {
      const first = (w.side < 0 ? c0 - 1 : c1 + 1) + (j >= w.j0 && j < w.j1 ? 0 : w.side * (w.cells >> 1));
      for (let i = first; i >= 0 && i < nx; i += w.side) what[i + j * nx] = 0;
    }
  }

  // an end block is where the building, coming in from an end of the spine, is much wider than a wing is deep.
  // What comes before that width is the block's annexe: a porch, a kitchen yard.
  const depths = wings.map((w) => w.j1 - w.j0).sort((a, b) => a - b);
  const fat = 1.6 * depths[depths.length >> 1];
  const width = (j) => {
    let a = -1;
    let b = -2;
    for (let i = 0; i < nx; i++) {
      if (!what[i + j * nx]) continue;
      if (a < 0) a = i;
      b = i;
    }
    return b - a + 1;
  };
  const blocks = [0, 1].map((n) => {
    const step = n ? -1 : 1;
    let j = n ? nz - 1 : 0;
    const box = () => ({ x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity, cells: 0 });
    const block = { ...box(), annex: box(), out: -step };
    const take = (into, as) => {
      for (let i = 0; i < nx; i++) {
        if (!what[i + j * nx]) continue;
        what[i + j * nx] = as + n;
        into.x0 = Math.min(into.x0, x0 + i * G);
        into.x1 = Math.max(into.x1, x0 + (i + 1) * G);
        into.z0 = Math.min(into.z0, z0 + j * G);
        into.z1 = Math.max(into.z1, z0 + (j + 1) * G);
        into.cells++;
      }
    };
    for (; j >= 0 && j < nz && width(j) < fat; j += step) take(block.annex, ANNEX);
    for (; j >= 0 && j < nz && width(j) >= fat; j += step) take(block, BLOCK);
    // (an annexe is as wide as its middle row: a footprint a degree off its axes gives it a sliver of the block's)
    const a = block.annex;
    if (a.cells) {
      const row = Math.floor(((a.z0 + a.z1) / 2 - z0) / G) * nx;
      const built = Array.from({ length: nx }, (_, i) => i).filter((i) => what[row + i]);
      [a.x0, a.x1] = [x0 + built[0] * G, x0 + (built[built.length - 1] + 1) * G];
    }
    return block;
  });
  const mess = blocks[0].cells > blocks[1].cells ? 0 : 1;

  // a tower of the spine is a short run of rows where the spine stands well out past its wall either side of them
  const mid = (c0 + c1) >> 1;
  const towers = [];
  for (const side of [-1, 1]) {
    const out = Array.from({ length: nz }, (_, j) => {
      let n = 0;
      for (let i = mid; at(i, j) === SPINE; i += side) n++;
      return n;
    });
    /** Where the spine's wall is, `n` cells out from its middle. */
    const wallAt = (n) => x0 + (side > 0 ? mid + n : mid - n + 1) * G;
    for (let j = 1; j < nz; j++) {
      let e = j;
      while (e < nz && Math.abs(out[e] - out[j]) <= 2) e++;
      const base = Math.max(out[j - 1], out[e] ?? 0);
      const long = (e - j) * G;
      if (long >= 3 && long <= 12 && (out[j] - base) * G >= 3) {
        towers.push({ side, xa: wallAt(base), xb: wallAt(Math.max(...out.slice(j, e))), za: z0 + j * G, zb: z0 + e * G });
        for (let r = j; r < e; r++) for (let i = mid + side * base; at(i, r) === SPINE; i += side) what[i + r * nx] = 0;
      }
      j = e - 1;
    }
  }
  return { ux, uz, x0, z0, nx, nz, what, wings, towers, blocks, mess };
}

/** The shader draws a window every 3.4 m of a wall, from 0: where a wall of this length starts for them to sit evenly along it. */
const windows = (length) => -(length - Math.floor((length - 2.2) / 3.4) * 3.4) / 2;

/** One upright wall from (ax, az) to (bx, bz), ground to `top`. A wall too short for a window is plain. */
function wall(m, ax, az, bx, bz, top, part, k) {
  const length = Math.hypot(bx - ax, bz - az);
  const a = windows(length);
  m.quad([ax, 0, az, a, 0], [bx, 0, bz, a + length, 0], [bx, top, bz, a + length, top], [ax, top, az, a, top], length < 2.2 ? PART.wall : part, k);
}

/**
 * The same wall with doorways cut in it: of `cuts`, each { at: a point on the wall's line, wide, ys: the heights it
 * is open between }, those that lie in this wall. Its windows stay where they were.
 */
function cutWall(m, ax, az, bx, bz, top, part, k, cuts = []) {
  const length = Math.hypot(bx - ax, bz - az);
  const [ux, uz] = [(bx - ax) / length, (bz - az) / length];
  const through = cuts
    .map((c) => ({ ...c, s: (c.at[0] - ax) * ux + (c.at[1] - az) * uz, off: Math.abs((c.at[0] - ax) * uz - (c.at[1] - az) * ux) }))
    .filter((c) => c.off < 0.2 && c.s - c.wide / 2 > -0.01 && c.s + c.wide / 2 < length + 0.01)
    .sort((p, q) => p.s - q.s);
  if (!through.length) return void wall(m, ax, az, bx, bz, top, part, k);
  const a = windows(length);
  const piece = (s0, s1, y0, y1) => {
    if (s1 - s0 < 1e-3 || y1 - y0 < 1e-3) return;
    m.quad([ax + ux * s0, y0, az + uz * s0, a + s0, y0], [ax + ux * s1, y0, az + uz * s1, a + s1, y0], [ax + ux * s1, y1, az + uz * s1, a + s1, y1], [ax + ux * s0, y1, az + uz * s0, a + s0, y1], length < 2.2 ? PART.wall : part, k);
  };
  let from = 0;
  for (const c of through) {
    piece(from, c.s - c.wide / 2, 0, top);
    let y = 0;
    for (const [y0, y1] of c.ys) {
      piece(c.s - c.wide / 2, c.s + c.wide / 2, y, y0);
      y = y1;
    }
    piece(c.s - c.wide / 2, c.s + c.wide / 2, y, top);
    from = c.s + c.wide / 2;
  }
  piece(from, length, 0, top);
}

/** A bar lying along a line: so wide either side of it, from y0 to y1. */
function bar(m, ax, az, bx, bz, half, y0, y1, part, k = 0) {
  const length = Math.hypot(bx - ax, bz - az);
  const nx = (-(bz - az) / length) * half;
  const nz = ((bx - ax) / length) * half;
  const c = [[ax + nx, az + nz], [bx + nx, bz + nz], [bx - nx, bz - nz], [ax - nx, az - nz]];
  c.forEach((p, i) => {
    const q = c[(i + 1) % 4];
    const run = Math.hypot(q[0] - p[0], q[1] - p[1]);
    m.quad([p[0], y0, p[1], 0, y0], [q[0], y0, q[1], run, y0], [q[0], y1, q[1], run, y1], [p[0], y1, p[1], 0, y1], part, k);
  });
  m.quad(...c.map(([x, z]) => [x, y1, z, x, z]), part, k);
}

/** Raises the cells that are `id`: their outline as walls from the ground to `top` (doorways cut in them where `cuts` says), a roof at `roof` inside it. */
function raise(m, plan, id, roof, top, part, k, cuts) {
  const { x0, z0, nx, nz, what } = plan;
  const is = (i, j) => i >= 0 && j >= 0 && i < nx && j < nz && what[i + j * nx] === id;
  // walls along x, then along z: on each grid line, the runs where one side is in and the other out
  for (const along of [0, 1]) {
    const [na, nb] = along ? [nz, nx] : [nx, nz];
    const cell = along ? (a, b) => is(b, a) : is;
    for (let b = 0; b <= nb; b++) {
      let start = 0;
      let was = 0;
      for (let a = 0; a <= na; a++) {
        const now = cell(a, b - 1) === cell(a, b) ? 0 : cell(a, b) ? 1 : -1;
        if (now === was) continue;
        if (was && along) cutWall(m, x0 + b * G, z0 + start * G, x0 + b * G, z0 + a * G, top, part, k, cuts);
        else if (was) cutWall(m, x0 + start * G, z0 + b * G, x0 + a * G, z0 + b * G, top, part, k, cuts);
        start = a;
        was = now;
      }
    }
  }
  // the roof: each row's runs, a run that is the same in the next row carried on into it
  const open = new Map();
  const close = (key, j) => {
    const [a, b, from] = open.get(key);
    const [xa, xb, za, zb] = [x0 + a * G, x0 + b * G, z0 + from * G, z0 + j * G];
    m.quad([xa, roof, zb, xa, zb], [xb, roof, zb, xb, zb], [xb, roof, za, xb, za], [xa, roof, za, xa, za], PART.roof, k);
    open.delete(key);
  };
  for (let j = 0; j <= nz; j++) {
    const runs = new Set();
    for (let i = 0; i < nx; i++) {
      if (!is(i, j)) continue;
      const a = i;
      while (is(i, j)) i++;
      runs.add(a * nx + i);
      if (!open.has(a * nx + i)) open.set(a * nx + i, [a, i, j]);
    }
    for (const key of [...open.keys()]) if (!runs.has(key)) close(key, j);
  }
}

/**
 * A round-ended tower: a half-round of radius r about (cx, cz) facing along (ax, az), straight sides running
 * `back` metres behind it to a flat back, from the ground to y1, the edge of its top standing a hand out from the
 * wall. Its floor on top is at `lid`: lower than y1, the wall stands round it as a parapet. `shift` moves its
 * windows round from straight ahead, metres along the wall: 2.6 gives it one each side. `flat` false leaves out its
 * back wall, where it stands against a wall that is gone into through.
 */
function dee(m, cx, cz, ax, az, r, back, y1, k, { lid = y1, shift = 0, flat = true } = {}) {
  const steps = 14;
  // (a window is cut by neither of the round's ends)
  const arc = Math.min(r, 2.9);
  const p = (t, by = r) => [cx + (ax * Math.cos(t) - az * Math.sin(t)) * by, cz + (az * Math.cos(t) + ax * Math.sin(t)) * by];
  const brim = r + 0.14;
  for (let i = 0; i < steps; i++) {
    const ta = (i / steps - 0.5) * Math.PI;
    const tb = ((i + 1) / steps - 0.5) * Math.PI;
    const [xa, za] = p(ta);
    const [xb, zb] = p(tb);
    const [oxa, oza] = p(ta, brim);
    const [oxb, ozb] = p(tb, brim);
    m.quad([xa, 0, za, ta * arc + shift, 0], [xb, 0, zb, tb * arc + shift, 0], [xb, y1, zb, tb * arc + shift, y1], [xa, y1, za, ta * arc + shift, y1], PART.drum, k);
    m.quad([cx, lid, cz, cx, cz], [xa, lid, za, xa, za], [xb, lid, zb, xb, zb], [cx, lid, cz, cx, cz], PART.roof, k);
    m.quad([oxa, y1 - 0.28, oza, 0, y1 - 0.28], [oxb, y1 - 0.28, ozb, 1, y1 - 0.28], [oxb, y1, ozb, 1, y1], [oxa, y1, oza, 0, y1], PART.wall, k);
    m.quad([xa, y1 - 0.28, za, 0, 0], [xb, y1 - 0.28, zb, 1, 0], [oxb, y1 - 0.28, ozb, 1, 0.14], [oxa, y1 - 0.28, oza, 0, 0.14], PART.cheek, k);
    m.quad([xa, y1, za, xa, za], [xb, y1, zb, xb, zb], [oxb, y1, ozb, oxb, ozb], [oxa, y1, oza, oxa, oza], PART.roof, k);
  }
  const [bx, bz] = [ax * back, az * back];
  for (const t of [-Math.PI / 2, Math.PI / 2]) {
    const [sx, sz] = p(t);
    const [ox, oz] = p(t, brim);
    wall(m, sx, sz, sx - bx, sz - bz, y1, PART.end, k);
    m.quad([ox, y1 - 0.28, oz, 0, y1 - 0.28], [ox - bx, y1 - 0.28, oz - bz, back, y1 - 0.28], [ox - bx, y1, oz - bz, back, y1], [ox, y1, oz, 0, y1], PART.wall, k);
    m.quad([sx, y1, sz, sx, sz], [sx - bx, y1, sz - bz, sx - bx, sz - bz], [ox - bx, y1, oz - bz, ox - bx, oz - bz], [ox, y1, oz, ox, oz], PART.roof, k);
  }
  const [lx, lz] = p(-Math.PI / 2);
  const [rx, rz] = p(Math.PI / 2);
  m.quad([lx, lid, lz, lx, lz], [rx, lid, rz, rx, rz], [rx - bx, lid, rz - bz, rx - bx, rz - bz], [lx - bx, lid, lz - bz, lx - bx, lz - bz], PART.roof, k);
  if (flat) wall(m, lx - bx, lz - bz, rx - bx, rz - bz, y1, PART.end, k);
}

/** Black tanks standing together on a roof at y. */
function tanks(m, spots, y, r = 0.78, tall = 1.45) {
  for (const [x, z] of spots) {
    m.round(x, z, r, y, y + tall, PART.dark, 0, 0, Math.PI * 2, 10);
    m.disc(x, z, r, y + tall, PART.dark, 0, 0, Math.PI * 2, 10);
    m.round(x, z, 0.28, y + tall, y + tall + 0.13, PART.dark, 0, 0, Math.PI * 2, 6);
  }
}

/** One black tank on an iron stand. */
function standTank(m, x, z, y) {
  for (const [dx, dz] of [[-0.75, -0.75], [0.75, -0.75], [-0.75, 0.75], [0.75, 0.75]]) m.box(x + dx - 0.05, y, z + dz - 0.05, x + dx + 0.05, y + 1.9, z + dz + 0.05, PART.dark);
  m.box(x - 0.8, y + 1.82, z - 0.8, x + 0.8, y + 1.9, z + 0.8, PART.dark);
  tanks(m, [[x, z]], y + 1.9);
}

/**
 * A pier's turret, on the face at z0 that looks along s: its slotted front standing on the parapet, a cheek running
 * back from each side of it, open to the roof behind and to the sky (the narrow pier beside the landings has no
 * slots). Now and then a lamp, an aerial or pigeons on it.
 */
function turret(m, px, wide, z0, s, k, random, slots = true) {
  const H = HEIGHT;
  const y1 = H + TURRET.top;
  const zt = z0 - s * TURRET.deep;
  // (the shader spaces its five slots for a pier 1.35 m wide: they are laid across most of this one's width)
  const a = 0.86;
  m.quad([px, H + TOP, z0, -a, TOP], [px + wide, H + TOP, z0, a, TOP], [px + wide, y1, z0, a, TURRET.top], [px, y1, z0, -a, TURRET.top], slots ? PART.turret : PART.wall, k);
  for (const x of [px, px + wide]) m.quad([x, H, z0, 0, H], [x, H, zt, TURRET.deep, H], [x, y1, zt, TURRET.deep, y1], [x, y1, z0, 0, y1], PART.wall, k);
  // the thickness of its walls, seen from above
  const t = 0.3;
  m.quad([px, y1, z0, 0, 0], [px + wide, y1, z0, wide, 0], [px + wide, y1, z0 - s * t, wide, t], [px, y1, z0 - s * t, 0, t], PART.slab, k);
  for (const x of [px, px + wide - t]) m.quad([x, y1, z0, 0, 0], [x + t, y1, z0, t, 0], [x + t, y1, zt, t, TURRET.deep], [x, y1, zt, 0, TURRET.deep], PART.slab, k);
  const what = random();
  const at = px + 0.3 + random() * (wide - 0.6);
  if (what < 0.14) {
    // a lamp on a short pole, looking down the face
    m.box(at - 0.03, y1, z0 - s * 0.16, at + 0.03, y1 + 1.5, z0 - s * 0.1, PART.steel);
    m.box(at - 0.14, y1 + 1.42, z0 - s * 0.2, at + 0.14, y1 + 1.56, z0 + s * 0.5, PART.white);
  } else if (what < 0.34) {
    const tall = 2 + 2.4 * random();
    m.quad([at - 0.02, y1, z0 - s * 0.13, 0, 0], [at + 0.02, y1, z0 - s * 0.13, 0.04, 0], [at + 0.02, y1 + tall, z0 - s * 0.13, 0.04, tall], [at - 0.02, y1 + tall, z0 - s * 0.13, 0, tall], PART.dark);
    m.quad([at, y1, z0 - s * 0.11, 0, 0], [at, y1, z0 - s * 0.15, 0.04, 0], [at, y1 + tall, z0 - s * 0.15, 0.04, tall], [at, y1 + tall, z0 - s * 0.11, 0, tall], PART.dark);
  } else if (what < 0.62) {
    for (let b = 1 + Math.floor(random() * 3); b > 0; b--) {
      const bx = px + 0.15 + random() * (wide - 0.4);
      m.box(bx, y1, z0 - s * 0.19, bx + 0.22, y1 + 0.13, z0 - s * 0.08, PART.bird);
      m.box(bx + 0.14, y1 + 0.1, z0 - s * 0.17, bx + 0.24, y1 + 0.21, z0 - s * 0.1, PART.bird);
    }
  }
}

/** The half-round paved step at a bay's foot, under its balconies. */
function step(m, xa, xb, z0, s, k) {
  const steps = 8;
  const y = 0.2;
  const out = (t) => z0 + s * 1.5 * Math.sin(Math.PI * t) ** 0.6;
  for (let j = 0; j < steps; j++) {
    const [ta, tb] = [j / steps, (j + 1) / steps];
    const [x1, x2] = [xa + (xb - xa) * ta, xa + (xb - xa) * tb];
    m.quad([x1, y, z0, x1, z0], [x2, y, z0, x2, z0], [x2, y, out(tb), x2, out(tb)], [x1, y, out(ta), x1, out(ta)], PART.paving, k);
    m.quad([x1, 0, out(ta), x1, 0], [x2, 0, out(tb), x2, 0], [x2, y, out(tb), x2, y], [x1, y, out(ta), x1, y], PART.slab, k);
  }
}

/**
 * One wing: its two faces of bays, its neck at the spine, and the three round things at its end. The map's notches
 * past its end wall are not the towers' own shapes: that ground is added to `open`, and what stands on it to `solid`.
 * `gone` lists the bays of its lawn face whose back wall is left out, [bay, storey].
 */
function wing(m, w, random, solid, open, gone = []) {
  const { side, root, end, za, zb, inner } = w;
  const H = HEIGHT;
  const T = H + TOP;
  // the face on its lawn's side, which the D tower stands at, and the other, which the nose passes
  const zd = inner > 0 ? zb : za;
  const zl = inner > 0 ? za : zb;
  const xa = root + side * NECK.length;
  const xb = end - side * END;
  // the D tower's middle, its flat back, and where the landings behind it meet the last, narrow pier
  const dx = end + side * DRUM.past;
  const dz = zd + inner * (DRUM.proud - DRUM.r);
  const xs = dx - side * DRUM.back;
  const xp = xs - side * LANDING;
  const from = Math.min(xa, xb);
  const length = Math.abs(xb - xa);
  const faces = [
    [zd, inner, face(m, Math.min(xa, xp), Math.abs(xp - xa), zd, inner < 0, random, { pier: PIER, bays: BAYS, top: false, open: gone, [side > 0 ? 'last' : 'first']: PILASTER })],
    [zl, -inner, face(m, from, length, zl, inner > 0, random, { pier: PIER, bays: BAYS, top: false })],
  ];
  for (const [z0, s, piers] of faces) {
    piers.forEach(([px, wide], i) => {
      turret(m, px, wide, z0, s, random(), random, wide === PIER);
      if (i) step(m, piers[i - 1][0] + piers[i - 1][1], px, z0, s, random());
    });
  }
  const k = random();
  // the neck, and the wing's shoulders either side of it
  wall(m, root, za + NECK.inset, xa, za + NECK.inset, T, PART.end, k);
  wall(m, root, zb - NECK.inset, xa, zb - NECK.inset, T, PART.end, k);
  wall(m, xa, za, xa, za + NECK.inset, T, PART.wall, k);
  wall(m, xa, zb, xa, zb - NECK.inset, T, PART.wall, k);
  m.quad([root, H, zb - NECK.inset, root, zb], [xa, H, zb - NECK.inset, xa, zb], [xa, H, za + NECK.inset, xa, za], [root, H, za + NECK.inset, root, za], PART.roof, k);
  m.quad([xa, H, zb, xa, zb], [end, H, zb, end, zb], [end, H, za, end, za], [xa, H, za, xa, za], PART.roof, k);

  // the far face runs on plain to the strip along the end wall, which stands a parapet higher than the roof
  // under a lid of its own, from the D tower's side to a round nose past the far face
  const zn = dz - inner * DRUM.r;
  wall(m, xb, zl, end, zl, T, PART.wall, k);
  dee(m, end - side * LOBE.r, zl - inner * LOBE.out, 0, -inner, LOBE.r, LOBE.out + Math.abs(zn - zl), T, random(), { shift: 2.6 });
  // (the nose stands on a round step)
  const facing = -inner * (Math.PI / 2);
  m.round(end - side * LOBE.r, zl - inner * LOBE.out, LOBE.r + 0.9, 0, 0.22, PART.slab, k, facing - Math.PI / 2, facing + Math.PI / 2, 12);
  m.disc(end - side * LOBE.r, zl - inner * LOBE.out, LOBE.r + 0.9, 0.22, PART.paving, k, facing - Math.PI / 2, facing + Math.PI / 2, 12);

  // the lawn's face ends in open stair landings, a parapet to each, and then the D tower, its wall carried up
  // round the tanks
  const zr = zd - inner * 1.2;
  m.quad([xp, 0, zr, 0, 0], [xs, 0, zr, LANDING, 0], [xs, H, zr, LANDING, H], [xp, H, zr, 0, H], PART.hollow, k);
  m.quad([xp, 0, zd, 0, 0], [xp, 0, zr, 1.2, 0], [xp, H, zr, 1.2, H], [xp, H, zd, 0, H], PART.hollow, k);
  for (let f = 1; f <= 4; f++) {
    const y = f * STOREY;
    m.quad([xp, y - 0.16, zd, 0, 0], [xs, y - 0.16, zd, LANDING, 0], [xs, y - 0.16, zr, LANDING, 1.2], [xp, y - 0.16, zr, 0, 1.2], PART.hollow, k);
    m.quad([xp, y - 0.16, zd, xp, y - 0.16], [xs, y - 0.16, zd, xs, y - 0.16], [xs, y + (f < 4 ? 0.98 : TOP), zd, xs, y + (f < 4 ? 0.98 : TOP)], [xp, y + (f < 4 ? 0.98 : TOP), zd, xp, y + (f < 4 ? 0.98 : TOP)], PART.wall, k + f * 0.07);
  }
  const top = H + DRUM.rise;
  dee(m, dx, dz, side, 0, DRUM.r, DRUM.back, top, random(), { lid: H, shift: 2.6 });
  tanks(m, [[-1.5, -1.1], [-1.5, 1.1], [0.45, -1.75], [0.45, 1.75], [1.9, 0]].map(([a, b]) => [dx + side * a, dz + b]), H, 0.9, 1.75);
  standTank(m, xs - side * 1.5, zd - inner * 2.7, H);

  // between the nose and the D tower, on the end wall, the landings' bowed fronts
  const z1 = zn - inner * BOWED;
  const chord = BOWED / 2;
  const bow = 1.5;
  const r = (chord * chord + bow * bow) / (2 * bow);
  const sweep = Math.asin(chord / r);
  const turn = side > 0 ? 0 : Math.PI;
  m.round(end - side * (r - bow), (z1 + zn) / 2, r, 0, H, PART.jaali, k, turn - sweep, turn + sweep, 10);
  m.disc(end - side * (r - bow), (z1 + zn) / 2, r, H + 0.02, PART.roof, k, turn - sweep, turn + sweep, 10);

  // on the roof: a rack down the middle, and on it a solar heater to every bay, its drum at one end of its panels
  const unit = (length - PIER) / BAYS;
  const zm = (za + zb) / 2 + 0.8;
  for (const z of [zm + 0.4, zm + 1.5]) m.box(from + PIER, H + 0.42, z - 0.03, from + length - 0.6, H + 0.48, z + 0.03, PART.steel);
  for (let x = from + PIER + unit / 2; x < from + length; x += unit) {
    m.box(x + 1.2, H + 1.0, zm - 0.3, x + 2.3, H + 1.6, zm + 0.3, PART.steel);
    m.quad([x - 2.3, H + 0.3, zm + 1.6, 0, 0], [x + 1.2, H + 0.3, zm + 1.6, 3.5, 0], [x + 1.2, H + 1.0, zm + 0.3, 3.5, 1.5], [x - 2.3, H + 1.0, zm + 0.3, 0, 1.5], PART.solar);
    for (const lx of [-2.2, 1.15, 2.2]) m.box(x + lx, H, zm + 0.28, x + lx + 0.05, H + 1.0, zm + 0.33, PART.dark);
  }
  // (and one more tank on a stand, somewhere along it)
  standTank(m, from + PIER + unit * (1.5 + Math.floor(random() * 4)), (za + zb) / 2 - 2.2, H);

  solid.push({ post: [dx, dz, DRUM.r] }, { box: [Math.min(dx, xs), dz - DRUM.r, Math.max(dx, xs), dz + DRUM.r] });
  solid.push({ post: [end - side * LOBE.r, zl - inner * LOBE.out, LOBE.r] });
  solid.push({ box: [Math.min(end, end + side * bow), Math.min(z1, zn), Math.max(end, end + side * bow), Math.max(z1, zn)] });
  open.push([[end + side * 0.3, zl - inner * 6], [end + side * 8, zl - inner * 6], [end + side * 8, zd + inner * 6], [end + side * 0.3, zd + inner * 6]]);
}

// ---- words -----------------------------------------------------------------------------------------------------
// Two boards could be read, both off the institute's photographs: the blue one that stands at Harihar Bhawan's
// south-east wing end (in full), and the name over Indivar Bhawan's porch (the line under it, the hostel's number,
// could not be read, and is strokes). Drawn once on one sheet: [x, y, wide, high] in its pixels, and what to draw.
const SHEET = 1024;
const SANS = '"DejaVu Sans Condensed", "Arial Narrow", "Noto Sans", Arial, sans-serif';
/** One line of words, shrunk until it fits the width given. `y` is its middle. */
function words(ctx, text, x, y, size, width, colour) {
  ctx.fillStyle = colour;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font='bold 100px '+SANS;
  const factor=Math.max(.06,Math.min(size/100,width/Math.max(1,ctx.measureText(text).width)));
  ctx.save();
  ctx.translate(x,y);ctx.scale(factor,factor);
  ctx.fillText(text,0,0);
  ctx.restore();
}
const WORDS = {
  harihar: [0, 0, 640, 992, (ctx, w, h) => {
    ctx.fillStyle = '#1f55c4';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#e9eef7';
    ctx.lineWidth = 3;
    ctx.strokeRect(18, 18, w - 36, h - 36);
    // (the institute's crest, too small to read: its ring and a toothed wheel)
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(104, 120, 40, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.arc(104, 120, 27, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    words(ctx, 'HARIHAR BHAWAN', 372, 104, 66, 420, '#f4f6fa');
    words(ctx, 'NATIONAL INSTITUTE OF TECHNOLOGY KURUKSHETRA', 372, 152, 22, 420, '#f4f6fa');
    ctx.fillStyle = '#eef2f8';
    ctx.beginPath();
    ctx.roundRect(214, 196, 216, 50, 12);
    ctx.fill();
    words(ctx, 'Sports Facilities', 322, 222, 26, 196, '#5a6f9a');
    // seven pale banners, from the left and from the right by turns, a picture in the broad end of each
    [['BADMINTON', 'COURT'], ['TABLE', 'TENNIS'], ['VOLLEYBALL', 'COURT'], ['GYMNASIUM'], ['BASKET', 'BALL'], ['CARROM'], ['CHESS']].forEach((lines, i) => {
      const y = 280 + i * 96;
      const left = i % 2 === 0;
      const [x0, x1] = left ? [112, 364] : [262, 514];
      ctx.fillStyle = '#d6e0f1';
      ctx.beginPath();
      ctx.moveTo(x0, y + 12);
      ctx.lineTo(x1 - 22, y + 12);
      ctx.lineTo(x1, y + 74);
      ctx.lineTo(x0 + 22, y + 74);
      ctx.closePath();
      ctx.fill();
      const cx = left ? x0 + 24 : x1 - 24;
      ctx.beginPath();
      for (let a = 0; a < 6; a++) ctx.lineTo(cx + 46 * Math.cos((a * Math.PI) / 3), y + 43 + 46 * Math.sin((a * Math.PI) / 3));
      ctx.closePath();
      ctx.fill();
      const tx = left ? x0 + 170 : x0 + 104;
      lines.forEach((line, n) => words(ctx, line, tx, y + 43 + (n - (lines.length - 1) / 2) * 26, 22, 150, '#2f4c8e'));
    });
  }],
  indivar: [648, 0, 368, 80, (ctx, w, h) => {
    ctx.fillStyle = '#a82531';
    ctx.fillRect(0, 0, w, h);
    words(ctx, 'INDIVAR BHAWAN', w / 2, h * 0.38, 44, w * 0.8, '#fbf6f8');
    words(ctx, 'HOSTEL No. 9', w/2,h*.78,16,w*.61,'#fbf6f8');
  }],
};

const wordsVertex = /* glsl */ `
${COMMON}
out vec3 vWorld;
out vec3 vNormal;
out vec2 vUv;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
  vUv = uv;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
// a board's paint in the light or in the sky's shade, as the block's walls are (h8/block.js)
const wordsFragment = /* glsl */ `
${COMMON}
layout(location = 0) out vec4 outC;
in vec3 vWorld;
in vec3 vNormal;
in vec2 vUv;
uniform sampler2D tWords;
void main() {
  vec3 N = normalize(vNormal);
  if (!gl_FrontFacing) N = -N;
  float lit = smoothstep(0.02, 0.14, dot(N, uSunDir)) * smoothstep(0.4, 0.8, cloudAt(vWorld.xz));
  vec3 sun = uSunColor * 0.42 + uSkyColor * 0.3;
  vec3 sky = mix(uSkyColor, vec3(dot(uSkyColor, vec3(0.333))), 0.55) * vec3(0.84, 0.9, 0.96) + 0.12;
  outC = vec4(applyFog(texture(tWords, vUv).rgb * mix(sky, sun, lit), vWorld), 0.4);
}
`;
let wordsMaterial = null;
/** The boards given, each { sign, corners: bottom left, bottom right, top right, top left as its reader sees it }, as one mesh. */
function lettering(field, boards) {
  if (!wordsMaterial) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = SHEET;
    const ctx = canvas.getContext('2d');
    for (const [x, y, w, h, draw] of Object.values(WORDS)) {
      ctx.save();
      ctx.translate(x, y);
      ctx.beginPath();
      ctx.rect(0, 0, w, h);
      ctx.clip();
      draw(ctx, w, h);
      ctx.restore();
    }
    const sheet = new THREE.CanvasTexture(canvas);
    sheet.colorSpace = THREE.NoColorSpace;
    sheet.anisotropy = 8;
    wordsMaterial = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: wordsVertex, fragmentShader: wordsFragment, uniforms: { ...field.uniforms, tWords: { value: sheet } }, side: THREE.DoubleSide });
  }
  const pos = [];
  const nor = [];
  const uv = [];
  for (const { sign, corners } of boards) {
    const [x, y, w, h] = WORDS[sign];
    const at = [[x, y + h], [x + w, y + h], [x + w, y], [x, y]].map(([u, v]) => [(u + (u === x ? 0.5 : -0.5)) / SHEET, 1 - (v + (v === y ? 0.5 : -0.5)) / SHEET]);
    const [a, b, , d] = corners.map((c) => new THREE.Vector3(...c));
    const n = b.clone().sub(a).cross(d.clone().sub(a)).normalize();
    for (const i of [0, 1, 2, 0, 2, 3]) {
      pos.push(...corners[i]);
      nor.push(n.x, n.y, n.z);
      uv.push(...at[i]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return new THREE.Mesh(g, wordsMaterial);
}

/** A board `wide` by `high` whose reader looks along -(fx, fz): its four corners about (x, z), its foot at y. */
const boardAt = (x, y, z, fx, fz, wide, high) => {
  const [rx, rz] = [(fz * wide) / 2, (-fx * wide) / 2];
  return [[x - rx, y, z - rz], [x + rx, y, z + rz], [x + rx, y + high, z + rz], [x - rx, y + high, z - rz]];
};

/**
 * What the building keeps round it and is not the map's to draw (see the top of this file), into m; what of it lies
 * flat on the ground into `lying`; its boards into `boards`.
 */
function yard(m, lying, grounds, plan, solid, boards) {
  const own = ([x, z]) => [x * plan.ux + z * plan.uz, -x * plan.uz + z * plan.ux];
  for (const ring of grounds.concrete ?? []) {
    const at = ring.map(own);
    for (const tri of THREE.ShapeUtils.triangulateShape(at.map(([x, z]) => new THREE.Vector2(x, z)), [])) {
      const [a, b, c] = tri.map((i) => [at[i][0], 0.04, at[i][1], at[i][0], at[i][1]]);
      lying.quad(a, b, c, a, PART.paving, 0.4);
    }
  }
  for (const court of grounds.courts ?? []) {
    const [x, z] = own(court);
    lying.quad([x - 3.4, 0.07, z + 7, -3.4, 7], [x + 3.4, 0.07, z + 7, 3.4, 7], [x + 3.4, 0.07, z - 7, 3.4, -7], [x - 3.4, 0.07, z - 7, -3.4, -7], PART.court, 0.3);
    // (the net's two posts)
    for (const px of [x - 3.3, x + 3.3]) m.box(px - 0.04, 0, z - 0.04, px + 0.04, 1.55, z + 0.04, PART.dark);
  }
  // which way the building is from a place: a shed is open towards it
  const [mx, mz] = [plan.x0 + (plan.nx * G) / 2, plan.z0 + (plan.nz * G) / 2];
  for (const shed of grounds.sheds ?? []) {
    const [[ax, az], [bx, bz]] = shed.line.map(own);
    const long = Math.hypot(bx - ax, bz - az);
    const [ux, uz] = [(bx - ax) / long, (bz - az) / long];
    const to = (mx - ax) * -uz + (mz - az) * ux > 0 ? 1 : -1;
    const [nx, nz] = [(-uz * to * shed.deep) / 2, (ux * to * shed.deep) / 2];
    // a sheet roof sloping to the back, on a post at the front and one behind every three metres
    m.quad([ax - nx, 2.15, az - nz, 0, 0], [bx - nx, 2.15, bz - nz, long, 0], [bx + nx * 1.15, 2.75, bz + nz * 1.15, long, shed.deep], [ax + nx * 1.15, 2.75, az + nz * 1.15, 0, shed.deep], PART.sheet, 0.5);
    const posts = Math.round(long / 3.1);
    for (let i = 0; i <= posts; i++) {
      const [x, z] = [ax + (ux * long * i) / posts, az + (uz * long * i) / posts];
      m.box(x + nx - 0.04, 0, z + nz - 0.04, x + nx + 0.04, 2.7, z + nz + 0.04, PART.dark);
      m.box(x - nx - 0.04, 0, z - nz - 0.04, x - nx + 0.04, 2.15, z - nz + 0.04, PART.dark);
    }
  }
  for (const line of grounds.kerbs ?? []) {
    const at = line.map(own);
    for (let i = 1; i < at.length; i++) bar(m, ...at[i - 1], ...at[i], 0.15, 0, 0.26, PART.white, 0.2 + i * 0.13);
  }
  const board = grounds.board;
  if (board) {
    // a sheet-metal board standing on the ground, 1.55 m wide: its back is plain
    const [x, z] = own(board.at);
    const [ex, ez] = [Math.sin((board.turn * Math.PI) / 180), -Math.cos((board.turn * Math.PI) / 180)];
    const [fx, fz] = [ex * plan.ux + ez * plan.uz, -ex * plan.uz + ez * plan.ux];
    const [, , wide, high] = WORDS[board.sign];
    const corners = boardAt(x, 0.25, z, fx, fz, 1.55, (1.55 * high) / wide);
    boards.push({ sign: board.sign, corners });
    m.quad(...corners.map(([px, py, pz], i) => [px - fx * 0.03, py, pz - fz * 0.03, i === 1 || i === 2 ? 1.55 : 0, py]), PART.steel);
    solid.push({ box: [x - 0.8, z - 0.8, x + 0.8, z + 0.8], turned: Math.atan2(fx, fz), thin: 0.3 });
  }
}

const materials = new Map();

export function hostelx(field, entry) {
  const detail = DETAILS[entry.id] ?? DETAILS[entry.label] ?? {};
  const plan = survey(entry.footprint);
  const random = mulberry((detail.seed ?? 1) * 977 + 5);
  const m = shell();
  const H = HEIGHT;
  // what stands outside the footprint, what of the footprint is open, the boards with words on: in the building's own metres
  const solid = [];
  const open = [];
  const boards = [];
  // (the inside, where there is one: laid first, for the cuts it asks of the walls)
  const inside = detail.inside ? layInside(plan) : null;
  for (const w of plan.wings) wing(m, w, random, solid, open, inside?.wing === w ? [inside.bay] : []);

  // the spine, and the round-ended stair towers that stand against it
  raise(m, plan, SPINE, H, H + PARAPET, PART.spine, 0.37, inside?.cuts);
  const mess = plan.blocks[plan.mess];
  for (const t of plan.towers) {
    const deep = Math.abs(t.xb - t.xa);
    const long = t.zb - t.za;
    const k = random();
    if (long >= 1.3 * deep) {
      // lying along the spine, its round end to the mess, and behind the round a small balcony to each storey
      const r = deep / 2;
      const zc = mess.out > 0 ? t.zb - r : t.za + r;
      dee(m, (t.xa + t.xb) / 2, zc, 0, mess.out, r, long - r, H + PARAPET, k);
      const [z0, z1] = [zc - mess.out * 0.4, zc - mess.out * 2.1].sort((a, b) => a - b);
      const [x0, x1] = [t.xb, t.xb + t.side * 1.05].sort((a, b) => a - b);
      for (let f = 1; f < 4; f++) {
        m.box(x0, f * STOREY - 0.14, z0, x1, f * STOREY + 0.95, z1, PART.wall, k + f * 0.09, PART.cheek);
        m.quad([t.xb + t.side * 0.03, f * STOREY, z0 + 0.35, 0, 0], [t.xb + t.side * 0.03, f * STOREY, z1 - 0.35, 1, 0], [t.xb + t.side * 0.03, f * STOREY + 2.1, z1 - 0.35, 1, 2.1], [t.xb + t.side * 0.03, f * STOREY + 2.1, z0 + 0.35, 0, 2.1], PART.dark);
      }
    } else {
      // reaching out from it, with a pair of tanks on its lid
      const r = long / 2;
      dee(m, t.xb - t.side * r, (t.za + t.zb) / 2, t.side, 0, r, deep - r, H + PARAPET, k, { flat: inside?.tower !== t });
      tanks(m, [[t.xb - t.side * (r + 0.4), (t.za + t.zb) / 2 - 0.9], [t.xb - t.side * (r + 0.4), (t.za + t.zb) / 2 + 0.9]], H + PARAPET);
    }
  }

  // the two end blocks, two storeys each: the mess with its low annexe, the entrance with its porch
  plan.blocks.forEach((block, n) => {
    raise(m, plan, BLOCK + n, HALL, HALL + PARAPET, PART.hall, 0.61 + n * 0.2, inside?.cuts);
    const a = block.annex;
    if (!a.cells) return;
    if (n === plan.mess) return void raise(m, plan, ANNEX + n, STOREY + 0.3, STOREY + 0.3 + PARAPET, PART.hall, 0.83);
    // a deep flat roof at the block's own height, carried at one end on a broad pylon and open in front and at
    // the other end (Indivar's is seen so; which end is the same in the plan, so Harihar's is the other way round),
    // and the doors behind it
    const zo = block.out > 0 ? a.z1 : a.z0;
    const zi = block.out > 0 ? a.z0 : a.z1;
    const under = HALL - 1.5;
    m.box(a.x0, under, a.z0, a.x1, HALL + 0.3, a.z1, PART.wall, 0.52, PART.cheek);
    m.quad([a.x0, HALL + 0.31, a.z1, a.x0, a.z1], [a.x1, HALL + 0.31, a.z1, a.x1, a.z1], [a.x1, HALL + 0.31, a.z0, a.x1, a.z0], [a.x0, HALL + 0.31, a.z0, a.x0, a.z0], PART.roof, 0.52);
    const pylon = block.out > 0 ? a.x1 - PYLON : a.x0;
    m.box(pylon, 0, a.z0, pylon + PYLON, under, a.z1, PART.wall, 0.52);
    solid.push({ box: [pylon, a.z0, pylon + PYLON, a.z1] });
    const mid = (a.x0 + a.x1 - block.out * PYLON) / 2;
    // (the walker passes under it, up to the doors; and through them, where there is an inside)
    if (inside) solid.push({ box: [a.x0, zi - 0.15, mid - 2.2, zi + 0.15] }, { box: [mid + 2.2, zi - 0.15, a.x1, zi + 0.15] });
    else {
      m.quad([mid - 2.2, 0, zi + block.out * 0.06, 0, 0], [mid + 2.2, 0, zi + block.out * 0.06, 4.4, 0], [mid + 2.2, 2.7, zi + block.out * 0.06, 4.4, 2.7], [mid - 2.2, 2.7, zi + block.out * 0.06, 0, 2.7], PART.dark);
      solid.push({ box: [a.x0, zi - 0.15, a.x1, zi + 0.15] });
    }
    open.push([[a.x0 - 0.4, zi], [a.x1 + 0.4, zi], [a.x1 + 0.4, zo + block.out * 0.4], [a.x0 - 0.4, zo + block.out * 0.4]]);
    // its name on the roof's edge, where it could be read
    if (detail.name) {
      const [, , wide, high] = WORDS[detail.name];
      boards.push({ sign: detail.name, corners: boardAt(mid, HALL - 1.2, zo + block.out * 0.05, 0, block.out, 5.2, (5.2 * high) / wide) });
    }
  });
  roofThings(m, mess.x0, mess.x1, (mess.z0 + mess.z1) / 2, HALL, random);
  const lying = shell();
  if (entry.grounds) yard(m, lying, entry.grounds, plan, solid, boards);

  const paint = { ...PEACH, ...detail.paint, ...(entry.colour && { plaster: new THREE.Color(entry.colour).toArray() }) };
  const key = JSON.stringify(paint);
  if (!materials.has(key)) {
    // (what lies on the ground is drawn as if a hair above the roads' sheet, as the things' paving is)
    const ground = createBlockMaterial(field, paint);
    Object.assign(ground, { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -16 });
    materials.set(key, [createBlockMaterial(field, paint), ground]);
  }
  const building = new THREE.Group();
  // (the inside adds its own plaster to the outside's shell: built before the shell is)
  const within = inside && createInside(field, inside, m);
  building.add(new THREE.Mesh(m.build(), materials.get(key)[0]));
  if (within) building.add(within.mesh);
  if (entry.grounds) building.add(new THREE.Mesh(lying.build(), materials.get(key)[1]));
  if (boards.length) building.add(lettering(field, boards));
  // (the building's own x lies along (ux, uz) of the campus)
  const turn = Math.atan2(-plan.uz, plan.ux);
  building.rotation.y = turn;
  const campus = (x, z) => [x * plan.ux - z * plan.uz, x * plan.uz + z * plan.ux];
  building.userData.solids = solid.map((s) => {
    if (s.post) return { x: campus(s.post[0], s.post[1])[0], z: campus(s.post[0], s.post[1])[1], radius: s.post[2], high: 6 };
    const [x0, z0, x1, z1] = s.box;
    const [x, z] = campus((x0 + x1) / 2, (z0 + z1) / 2);
    return { x, z, wide: x1 - x0, deep: s.thin ?? z1 - z0, high: 6, turn: turn + (s.turned ?? 0) };
  });
  building.userData.open = open.map((ring) => ring.map(([x, z]) => campus(x, z)));
  // the inside, for main.js: its light's switches, what stops a walker in it (the building's own metres, with the
  // way to the campus's), and how far indoors a place of the campus is
  if (within) {
    hostelPorch(field,inside,detail.seed,turn,building);
    building.userData.inside = {
      uniforms: within.uniforms,
      solids: within.solids,
      // (its tube lights, where each hangs on the campus: the walker is lit by the nearest)
      tubes: within.tubes.map(([x, y, z]) => [campus(x, z)[0], y, campus(x, z)[1]]),
      turn,
      campus,
      own: (x, z) => [x * plan.ux + z * plan.uz, -x * plan.uz + z * plan.ux],
      depth: (x, y, z) => within.depth(x * plan.ux + z * plan.uz, y, -x * plan.uz + z * plan.ux),
      // (which way the building's own -z lies, degrees from north; and the way through it, [name, x, y, z] on the campus)
      north: (Math.atan2(plan.uz, plan.ux) * 180) / Math.PI,
      route: inside.route.map(([name, x, y, z]) => [name, campus(x, z)[0], y, campus(x, z)[1]]),
    };
  }
  return building;
}
