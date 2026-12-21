// Harihar Bhawan (H8), NIT Kurukshetra: where things stand. Everything of the hostel is laid out in the building's
// own metres, "local": x across block A, z along its corridor towards the terrace at its end, y up from the lawn.
// The whole of it is then turned on the land so that the evening sun comes in at the terrace door.
import { fbm, smooth } from '../valley/world.js';

/** Radians the hostel is turned round Y: local +z lies along (sin TURN, cos TURN) of the land. */
export const TURN = (104 * Math.PI) / 180;
const S = Math.sin(TURN);
const C = Math.cos(TURN);

/** Local (x, z) to the land's (x, z), and back. */
export const toLand = (x, z) => [x * C + z * S, -x * S + z * C];
export const toLocal = (x, z) => [x * C - z * S, x * S + z * C];

export const STOREY = 3.2;
export const FLOORS = 4;
/** The top floor's corridor: its floor, half its width, half its length (z from -HALF to HALF). */
export const FY = STOREY * (FLOORS - 1);
export const HALF_W = 0.98;
export const HALF = 16;
export const CEIL = 3.05;
/** Block A's shell: half its width, and the terrace that ends the corridor. */
export const A_HALF_W = 5.2;
export const TERRACE = { z: HALF + 0.25, r: 2.5 };

/** The other blocks you see from the terrace: centre (local x, z), turn in degrees, length, depth, a round tower at an end (-1, 0 or 1). */
export const BLOCKS = [
  // the wing on the right, running away from you: the evening sun rakes along its face
  { at: [23.5, 46.5], turn: 77, length: 42.7, depth: 10.5, tower: 1, seed: 3 },
  // the block that closes the lawn at its far side, against the light
  { at: [-10, 76], turn: 5, length: 47.3, depth: 10.5, tower: 0, seed: 11 },
  // and one on the left, mostly behind the great tree
  { at: [-43, 30], turn: 96, length: 42.7, depth: 10.5, tower: 0, seed: 7 },
];

/** Paved walks, as runs of local points, each 2.4 m wide: round block A and along the front of the block opposite. */
export const WALKS = [
  [[-9, -22], [-9, 24], [9, 24], [9, -22]],
  [[9, 24], [12.5, 34], [8, 62], [-30, 64]],
  [[-9, 24], [-30, 40], [-30, 64]],
];

function segmentDistance(px, pz, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const t = Math.min(1, Math.max(0, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(px - ax - dx * t, pz - az - dz * t);
}

/** Metres from (local) x, z to the nearest paved walk's middle. */
export function walkDistance(x, z) {
  let d = 1e9;
  for (const run of WALKS) for (let i = 1; i < run.length; i++) d = Math.min(d, segmentDistance(x, z, run[i - 1][0], run[i - 1][1], run[i][0], run[i][1]));
  return d;
}

/** How far inside a block's footprint a local point is (negative outside), for keeping grass and trees out of walls. */
export function insideBlocks(x, z, margin = 0) {
  if (Math.abs(x) < A_HALF_W + margin && Math.abs(z) < HALF + 0.3 + margin) return true;
  for (const b of BLOCKS) {
    const a = (b.turn * Math.PI) / 180;
    const dx = x - b.at[0];
    const dz = z - b.at[1];
    const u = dx * Math.cos(a) - dz * Math.sin(a);
    const v = dx * Math.sin(a) + dz * Math.cos(a);
    if (Math.abs(u) < b.length / 2 + margin + (b.tower ? 4 : 0) && Math.abs(v) < b.depth / 2 + margin + 1) return true;
  }
  return false;
}

/** The land is level: Kurukshetra is a plain. A lawn is never quite flat, though. */
export function heightAt(x, z) {
  return (fbm(x / 23 + 4.1, z / 23 - 2.7, 2, 91) - 0.5) * 0.16;
}

/** What grows where: kept lawn between the blocks, bare paving on the walks, nothing under a building. */
export function paint(x, z) {
  const [lx, lz] = toLocal(x, z);
  const ragged = (fbm(x / 1.9, z / 1.9, 2, 61) - 0.5) * 0.3;
  let growth = smooth(1.15, 1.5, walkDistance(lx, lz) + ragged);
  if (insideBlocks(lx, lz, 0.4)) growth = 0;
  // a lawn that is watered and one that is not, in broad patches; worn thin where people cut the corner
  const dry = 0.12 + 0.3 * smooth(0.5, 0.76, fbm(x / 31 + 2.2, z / 31 + 8.1, 3, 21));
  const worn = smooth(0.62, 0.74, fbm(x / 9 - 3.3, z / 9 + 5.5, 2, 77));
  growth *= 1 - 0.55 * worn;
  // marigold and the like in beds beside the walks
  const beds = smooth(1.4, 2.0, walkDistance(lx, lz)) * (1 - smooth(2.6, 4.2, walkDistance(lx, lz)));
  const flowers = Math.min(1, beds * 0.85 + 0.12 * smooth(0.5, 0.7, fbm(x / 17 - 6, z / 17 + 3, 2, 55)));
  return { dry, growth, wet: 0, flowers };
}

/** A fixed stream of random numbers. */
export function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The campus's trees for valley/trees.js: [x, z, kind, scale, turn] on the land. One great tree stands off the
 * terrace's left, its crown level with the top floor, as it does in life; tall ones rise behind the roofs.
 */
export function plantTrees() {
  const random = mulberry(4108);
  const TAU = Math.PI * 2;
  const trees = [];
  const put = (lx, lz, kind, scale) => {
    if (insideBlocks(lx, lz, kind > 6 ? 0.6 : 2.2)) return;
    const [x, z] = toLand(lx, lz);
    trees.push([x, z, kind, scale, random() * TAU]);
  };
  put(-12.5, 31, 0, 1.0);
  // on the lawns, between the blocks
  for (const [x, z, k, s] of [[-2, 52, 1, 1.25], [-22, 50, 3, 1.4], [3, 33, 2, 0.95], [-17, 12, 1, 1.4], [16, 6, 3, 1.3], [-14, -10, 2, 1.3], [17, -14, 1, 1.4], [-27, -4, 3, 1.5]]) put(x, z, k, s);
  // tall ones behind the block opposite and beside it: eucalyptus and silver oak stand over every roof here
  for (let i = 0; i < 30; i++) put(-50 + 110 * random(), 84 + 26 * random(), 1 + Math.floor(random() * 3), 1.7 + 0.9 * random());
  for (let i = 0; i < 22; i++) put(-58 - 22 * random(), -30 + 100 * random(), 1 + Math.floor(random() * 3), 1.5 + 0.9 * random());
  for (let i = 0; i < 26; i++) put(34 + 40 * random(), -34 + 110 * random(), 1 + Math.floor(random() * 3), 1.5 + 0.9 * random());
  for (let i = 0; i < 16; i++) put(-40 + 80 * random(), -34 - 30 * random(), 1 + Math.floor(random() * 3), 1.4 + 0.8 * random());
  // the campus beyond: the same trees seen far off, thick enough that the plain's edge is all leaves
  for (let i = 0; i < 300; i++) {
    const a = random() * TAU;
    const r = 95 + 150 * Math.sqrt(random());
    put(Math.cos(a) * r, 20 + Math.sin(a) * r, 4 + Math.floor(random() * 3), 1.3 + 1.1 * random());
  }
  // clipped hedges along the walks, with gaps
  for (const run of WALKS) {
    for (let i = 1; i < run.length; i++) {
      const [ax, az] = run[i - 1];
      const [bx, bz] = run[i];
      const length = Math.hypot(bx - ax, bz - az);
      for (const side of [-1, 1]) {
        for (let s = 1; s < length - 1; s += 1.25) {
          if (Math.sin(s / 6.5 + i * 2 + side) > 0.55) continue;
          const t = s / length;
          const nx = (-(bz - az) / length) * side * 2.0;
          const nz = ((bx - ax) / length) * side * 2.0;
          put(ax + (bx - ax) * t + nx, az + (bz - az) * t + nz, 7 + (random() < 0.5 ? 0 : 1), 0.5 + 0.2 * random());
        }
      }
    }
  }
  return trees;
}
