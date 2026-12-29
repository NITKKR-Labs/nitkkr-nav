// NIT Kurukshetra's ground and what grows on it. The map (map.js) says where roads, buildings, ponds and playing
// fields are; this says the rest, which no map has: where the lawn is green, where it is straw and where it is worn
// to earth (read off the satellite's picture: data/cover.png), where the woods stand, where each tree is, and what
// colour each thing on the ground is (measured from the drone's frames: data/palette.json). Kurukshetra is a plain,
// so the land is level.
import { fbm, smooth } from '../valley/world.js';
import { mulberry } from '../h8/world.js';
import covered from './data/cover.json';
import coverPicture from './data/cover.png';
import palette from './data/palette.json';
import things from './data/things.json';
import survey from './data/trees.json';
import roadTrees from './data/kerb-trees.json';
import { roughMargin, poolLawn } from './field-margin.js';
import { driveTree, northMastClear } from './architecture/sports-approach.js';
import { BUILDINGS, COMPASS, EXTENT, LAND, MIN, PATH, ROAD, roadsReady, ROADS, STYLE, STYLES, WALK, builtNear, inCampus, land, landAt, roadEdge, roadKindAtIndex } from './map.js';

const N = EXTENT;
const TAU = Math.PI * 2;
// The survey records crown centres. These few roadside trunks are
// inferred from the nearest soil behind the kerb, allowing for root flare.
const vergeRoots=new Map(roadTrees.map(([x,z,u,v])=>[x+','+z,[u,v]]));
// Flight 3, 01:20–01:44. The four crowns between the lettering and
// the main-road path are clipped above short whitewashed stems.
const clippedRow=new Map([['61.7,-76.8',4.18],['85.4,-73.2',3.83],
  ['98.4,-72',3.43],['107.96,-70.28',3.69]]);

export const heightAt = () => 0;

/** The palette: each colour as a shader mixes it (linear light), and each measured size in metres. */
export const COLOUR = Object.fromEntries(Object.entries(palette.colours).map(([name, c]) => [name, c.linear]));
export const SIZE = Object.fromEntries(Object.entries(palette.sizes).filter(([, s]) => s.value).map(([name, s]) => [name, s.value]));
/** A colour of the palette written out for a shader. */
export const glsl = (name) => `vec3(${COLOUR[name].map((v) => v.toFixed(3)).join(', ')})`;
/**
 * The lawn's paints, for the field: the three greens a meadow is laid in and its straw (src/lib/glsl.js, meadowGreen).
 * Grass at a walker's feet is painted between the deep green and the middle one, and far grass between the middle
 * one and the light; the measured lawn is set between the first two, so that what is seen from the road is what
 * was measured, and the thin dusty lawn of the verges is the light one.
 */
export const GRASS = {
  deep: [COLOUR.lawn[0] * 0.72, COLOUR.lawn[1] * 0.78, COLOUR.lawn[2] * 0.85],
  mid: COLOUR.lawn.map((v) => v * 1.1),
  light: COLOUR.lawn_thin.map((v) => v * 1.35),
  straw: COLOUR.lawn_dry,
};

// ---- what covers the ground, as the satellite saw it ------------------------------------------------------------
import {clearGarden,appendGardenTrees,aeLocal,aeWorld} from './architecture/ae-layout.js';
import { terrainPromise } from './terrain.js';
export const terrain = await terrainPromise;
if(!terrain)await roadsReady;
const cover = terrain ? null : await (async () => {
  if (globalThis.__coverPixels) return globalThis.__coverPixels;
  const picture = new Image();
  picture.src = coverPicture;
  await picture.decode();
  const canvas = document.createElement('canvas');
  canvas.width = covered.cols;
  canvas.height = covered.rows;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  g.drawImage(picture, 0, 0);
  return g.getImageData(0, 0, covered.cols, covered.rows).data;
})();
// (how much of the ground round a cell is under crowns: one crown is a tree on a lawn, crowns for 20 m are a wood)
const wooded = !cover ? null : (() => {
  const { cols, rows } = covered;
  let from = Float32Array.from({ length: cols * rows }, (_, k) => cover[k * 4 + 2] / 255);
  for (const step of [1, cols]) {
    const to = new Float32Array(cols * rows);
    for (let k = 0; k < cols * rows; k++) {
      let sum = 0;
      for (let d = -3; d <= 3; d++) sum += from[Math.min(cols * rows - 1, Math.max(0, k + d * step))];
      to[k] = sum / 7;
    }
    from = to;
  }
  return from;
})();
/**
 * The ground at (x, z) as the satellite's picture has it, each 0 to 1: `bare` earth, how `green` what grows is, how
 * much is under a `crown`, and how `wooded` the place is. Nothing where the picture does not reach. (What comes back
 * is the same object every time, written over: it is asked eight million times as the page loads.)
 */
const seen = { bare: 0, green: 0, crown: 0, wooded: 0 };
export function coverAt(x, z) {
  if(!cover)return null;
  const { cols, rows, cell } = covered;
  const fx = (x - covered.x0) / cell - 0.5;
  const fz = (z - covered.z0) / cell - 0.5;
  if (fx < 0 || fz < 0 || fx >= cols - 1 || fz >= rows - 1) return null;
  const i = Math.floor(fx);
  const j = Math.floor(fz);
  const k = i + j * cols;
  const a = (1 - (fx - i)) * (1 - (fz - j));
  const b = (fx - i) * (1 - (fz - j));
  const c = (1 - (fx - i)) * (fz - j);
  const d = (fx - i) * (fz - j);
  const [ka, kb, kc, kd] = [k * 4, (k + 1) * 4, (k + cols) * 4, (k + cols + 1) * 4];
  seen.bare = (cover[ka] * a + cover[kb] * b + cover[kc] * c + cover[kd] * d) / 255;
  seen.green = (cover[ka + 1] * a + cover[kb + 1] * b + cover[kc + 1] * c + cover[kd + 1] * d) / 255;
  seen.crown = (cover[ka + 2] * a + cover[kb + 2] * b + cover[kc + 2] * c + cover[kd + 2] * d) / 255;
  seen.wooded = wooded[k] * a + wooded[k + 1] * b + wooded[k + cols] * c + wooded[k + cols + 1] * d;
  return seen;
}

/** 0 to 1: how much of a wood this place is. The campus is half trees, in belts a few hundred metres across. */
export function woodAt(x, z) {
  return smooth(0.46, 0.54, fbm(x / 210 + 3.7, z / 210 - 1.3, 3, 41));
}

function inRing(x, z, ring) {
  let inside = false;
  for (let i = 0; i < ring.length; i++) {
    const [ax, az] = ring[i];
    const [bx, bz] = ring[(i + 1) % ring.length];
    if (az > z !== bz > z && x < ax + ((z - az) * (bx - ax)) / (bz - az)) inside = !inside;
  }
  return inside;
}

/**
 * A hostel's lawns are not a showpiece's: thin straw-coloured grass, worn to brown soil in patches, a path trodden
 * across them (web-refs h8-harihar/h8-court-between-wings-day.jpg, h789-ground-sphere). A building whose `grounds`
 * say `dry` has its lawns so: 1 to the texel on them. `paths` in the same grounds are lines trodden bare.
 */
const thin = terrain?null:new Uint8Array(N * N);
const trodden = [];
if(!terrain)for (const b of BUILDINGS) {
  if (!b.grounds?.dry) continue;
  for (const ring of b.grounds.lawns ?? []) {
    const xs = ring.map(([x]) => x);
    const zs = ring.map(([, z]) => z);
    for (let j = Math.floor(Math.min(...zs) - MIN[1]); j <= Math.ceil(Math.max(...zs) - MIN[1]); j++) {
      for (let i = Math.floor(Math.min(...xs) - MIN[0]); i <= Math.ceil(Math.max(...xs) - MIN[0]); i++) if (inRing(MIN[0] + i + 0.5, MIN[1] + j + 0.5, ring)) thin[i + j * N] = 1;
    }
  }
  trodden.push(...(b.grounds.paths ?? []));
}
/** Metres from (x, z) to the nearest trodden path's middle. */
function pathAway(x, z) {
  let best = 99;
  for (const line of trodden) {
    for (let i = 1; i < line.length; i++) {
      const [ax, az] = line[i - 1];
      const [dx, dz] = [line[i][0] - ax, line[i][1] - az];
      const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
      best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
    }
  }
  return best;
}

// The long pale trails in 0004 and 0009 are narrower than one 3 m cover
// cell. Trace the worn centres here, leaving the observed bare patches on
// either side intact. Work only in a narrow box around each span at bake
// time. Nothing is paved and there are no extra meshes or road collisions.
function wearSportsPaths(earth) {
  const tracks = [
    // North from the oval to the practice nets, bending behind the goal.
    [[8,-327],[21,-326],[36,-325],[42,-325.1],[49,-326.5],[54,-328.4],[59,-328.2],
      [66,-327.5],[78,-325.9],[92,-324.8],[119,-321.4],[123,-322.9],[127,-336]],
    // East touchline and the cut across the open ground to the road.
    [[119,-321.4],[119,-299],[117,-278],[115,-253],[114,-229],[112.5,-214.4],
      [116.2,-206.2],[126.1,-198.5],[134,-196],[159,-191],[197,-185],
      [228,-179],[255,-170.7],[267,-164]],
    // Between the two sizes of striped goals.
    [[26.15,-216.4],[37,-216.9],[56,-215.9],[70,-215.3],[84,-214.2],[103,-212.1],[112.5,-214.4]],
  ];
  for (const line of tracks) for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], [bx, bz] = line[i];
    const dx = bx - ax, dz = bz - az, ll = dx * dx + dz * dz;
    const x0 = Math.floor(Math.min(ax, bx)) - 2, x1 = Math.ceil(Math.max(ax, bx)) + 2;
    const z0 = Math.floor(Math.min(az, bz)) - 2, z1 = Math.ceil(Math.max(az, bz)) + 2;
    for (let z = z0 + .5; z < z1; z++) for (let x = x0 + .5; x < x1; x++) {
      const k = Math.floor(x - MIN[0]) + Math.floor(z - MIN[1]) * N;
      if (land[k] === LAND.built || land[k] === LAND.water || ROAD.edge[k] < .4) continue;
      const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / ll));
      const d = Math.hypot(x - ax - dx * t, z - az - dz * t);
      if (d >= 2) continue;
      const patch = fbm(x / 5 + 1.3, z / 5 + 7.7, 2, 31);
      const worn = 1 - smooth(.61, 1.67, d + (patch - .5) * .62);
      earth[k] = Math.max(earth[k], Math.round((216 + 39 * patch) * worn));
    }
  }
}

/**
 * Bare earth, 0 to 255 to the texel: where the satellite's picture shows it, and the floor of the woods in patches.
 * Beyond the picture, by rule. The ground under the grass and the paint laid over it (roads.js) both read this.
 * `litter`, beside it: how much of that earth is the dark floor under trees and not the pale earth of open ground.
 */
export let litter = terrain?.litter ?? new Uint8Array(N * N);
function layEarth() {
  const earth = new Uint8Array(N * N);
  for (let j = 0; j < N; j++) {
    const z = MIN[1] + j + 0.5;
    for (let i = 0; i < N; i++) {
      const x = MIN[0] + i + 0.5;
      const k = i + j * N;
      const what = landAt(x, z);
      if (what === LAND.built || what === LAND.water) continue;
      const patch = fbm(x / 26 + 5.1, z / 26 + 2.9, 3, 77);
      const here = coverAt(x, z);
      let bare = 0;
      if (thin[k]) {
        // a hostel's lawn: soil showing in patches, and bare along the path people take across it
        bare = Math.max(0.4 * (here?.bare ?? 0), 0.9 * smooth(0.55, 0.7, patch + 0.3 * (fbm(x / 5 + 1.3, z / 5 + 7.7, 2, 31) - 0.5)), 1 - smooth(0.5, 1.4, pathAway(x, z) + (patch - 0.5)));
      } else if (what === LAND.park || what === LAND.lawn) {
        // a kept lawn is worn only where the picture shows it worn
        if (here) bare = here.bare;
      } else if (here) {
        // under a real wood the floor is earth and fallen leaves, grass only where light gets in
        const wood = smooth(0.55, 0.8, here.wooded);
        bare = what === LAND.apron ? Math.max(0.7, here.bare) : Math.max(here.bare, wood * smooth(0.36, 0.52, patch));
        litter[k] = Math.round(255 * smooth(0.3, 0.75, here.wooded));
      } else {
        if (what === LAND.sports) bare = smooth(0.34, 0.5, patch);
        else if (what === LAND.apron) bare = 0.7;
        else bare = Math.max(woodAt(x, z) * smooth(0.44, 0.58, patch), smooth(0.64, 0.72, patch));
        // and the verge of every road, trodden
        const e = ROAD.edge[k];
        const kerb = STYLES[ROAD.kind[k]]?.kerb ?? 0;
        if (e < 6) bare = Math.max(bare, (1 - smooth(kerb + 0.4, kerb + 2.2, e)) * smooth(0.3, 0.5, patch));
        litter[k] = Math.round(255 * woodAt(x, z));
      }
      if(x>114 && x<250 && z> -334 && z< -171 && what!==LAND.apron){
        const rough=roughMargin(x,z),lawn=poolLawn(x,z);
        if(rough){
          // A darker mat of dry stems and clods in the scraped plot.
          // The two sizes of patches remain continuous across the trail.
          const tuft=fbm(x/4.9-.38,z/4.9+7.8,2,222);
          const soil=.31+.32*smooth(.34,.68,.51*patch+.49*tuft);
          bare+=(soil-bare)*rough;
          litter[k]=Math.round(litter[k]*(1-rough)+(.43+.25*tuft)*255*rough);
        }else if(lawn)bare*=1-.84*lawn;
      }
      earth[k] = Math.round(255 * bare);
    }
  }
  // a pond's bank is mud, a few metres of it
  for (let j = 4; j < N - 4; j++) {
    for (let i = 4; i < N - 4; i++) {
      if (land[i + j * N] !== LAND.water) continue;
      for (let dj = -4; dj <= 4; dj++) for (let di = -4; di <= 4; di++) if (land[i + di + (j + dj) * N] !== LAND.water) earth[i + di + (j + dj) * N] = Math.max(earth[i + di + (j + dj) * N], 255 - 28 * Math.hypot(di, dj));
    }
  }
  wearSportsPaths(earth);
  return earth;
}
export let earth = terrain?.earth ?? layEarth();

// Once packed, the surface and kind maps also serve CPU lookups. Keep
// their buffers for context restoration. The offline bake and the live
// evaluator still own their original input arrays.
let packedSurface;
export function dryAtIndex(k){return (earth?earth[k]:packedSurface[4*k])??0;}
export function woodAtIndex(k){
  if(litter)return litter[k]??0;
  // Baked litter values are multiples of eight and occupy [0,102]
  // after scaling. Reverse the packing without dropping a single step.
  const v=packedSurface[4*k+1];
  return v<=102?Math.round(v/3.2)*8:0;
}
export function retainTerrain(kinds,surface){
  if(!terrain)return;
  earth=terrain.earth=null;
  litter=terrain.litter=null;
  packedSurface=surface;
  ROAD.packed=kinds;
  ROAD.kind=ROAD.path=null;
}

/** What grows where, for the field: asked once for each texel of its maps. */
export function paint(x, z) {
  const k = Math.min(N - 1, Math.max(0, Math.floor(x - MIN[0]))) + Math.min(N - 1, Math.max(0, Math.floor(z - MIN[1]))) * N;
  if(terrain){
    const m=terrain.baked.map;
    return {dry:m[4*k]/255,growth:m[4*k+1]/255,wet:m[4*k+2]/255,flowers:m[4*k+3]/255};
  }
  const what = landAt(x, z);
  // green where the picture shows a watered lawn and straw where it shows dry grass, a little of each in the other
  const here = coverAt(x, z);
  const wash = fbm(x / 31 + 2.2, z / 31 + 8.1, 2, 21);
  // (and a hostel's lawn is straw whatever the picture's month)
  let dry = thin[k] ? 0.86 + 0.2 * (wash - 0.5) : here ? 0.12 + 0.7 * (1 - here.green) + 0.16 * (wash - 0.5) : 0.12 + 0.3 * smooth(0.5, 0.76, wash);
  if (what === LAND.built || what === LAND.water) return { dry, growth: 0, wet: 0, flowers: 0 };
  if(x>114&&x<250&&z> -334&&z< -171&&what!==LAND.apron){
    dry+=(.66+.31*wash-dry)*roughMargin(x,z);
    dry+=(.2-dry)*poolLawn(x,z);
  }
  // nothing grows on a road, its kerb, its footpath or the paver path set back from it
  const e = ROAD.edge[k];
  const kerb = STYLES[ROAD.kind[k]]?.kerb ?? 0;
  const path = ROAD.path[k] & 7;
  const reach = kerb + (path === PATH.footpath || path === PATH.old ? SIZE.footpath : 0);
  let growth = smooth(reach + 0.3, reach + 1.3, e);
  if (path === PATH.pavers) growth *= 1 - smooth(kerb + SIZE.paver_path_off - 0.6, kerb + SIZE.paver_path_off, e) * (1 - smooth(kerb + SIZE.paver_path_off + SIZE.paver_path, kerb + SIZE.paver_path_off + SIZE.paver_path + 0.6, e));
  growth *= 1 - smooth(0.35, 0.65, earth[k] / 255);
  const flowers = what === LAND.park ? 0.5 : 0.1 * smooth(0.5, 0.7, fbm(x / 17 - 6, z / 17 + 3, 2, 55));
  return { dry, growth, wet: 0, flowers };
}

/**
 * The looks this campus's trees have, each a set of growTree's options (valley/trees.js), from what the drone saw
 * (h8-refs/campus-drone/catalogue.md 5.5). Not species: a background painter's handful of shapes.
 * `far` ones are the same drawn with a few broad sprays, for the inside of a belt and beyond the wall.
 */
export const LOOKS = [
  // the big dark shade tree of the roads and paths (mango, jamun, neem): a heavy dome on a thick bole, clean to well
  // over a man's head as a roadside tree is kept (the drone's clip 0001 at 160 s and 190 s shows the boles of the
  // main road's bare for twice a man's height; nothing shows a hostel road's from the ground, and they are made
  // the same). With the bole at 2.6 m the leaves hung to 1.4 m over the road, and whoever walked there, and the
  // eye behind him, went through them. Two of them, so that a row is not one tree over and over; and the first
  // again in fewer, broader sprays for where no road passes near (the lanes between the laboratories are such
  // places, and are walked)
  { name: 'shade', seed: 211, trunk: 4.2, girth: 0.36, crown: 6.0, rise: 6.6, limbs: 5, clump: 2.3, fill: 12, cards: 34, spray: 1.4 },
  { name: 'shade2', seed: 223, trunk: 4.2, girth: 0.38, crown: 6.4, rise: 6.0, limbs: 6, clump: 2.2, fill: 10, cards: 34, spray: 1.4, lift: [0.3, 0.6] },
  { name: 'shadeDeep', seed: 211, trunk: 4.2, girth: 0.36, crown: 6.0, rise: 6.6, limbs: 3, clump: 3.0, fill: 7, cards: 26, spray: 1.9 },
  // the old trees of the main roads' rows, which stand well over the lamp posts (8 m) and the three-storey hostels
  // and reach out over the asphalt (clips 0001 at 160 s and 190 s, 0002 at 60 s, 0007 at 90 s): a clean bole to twice
  // a man's height and more, then the crown. Four of them, each its own tree: one broad with arching boughs, one
  // tall and leaning, one low and spreading as a mango is, one upright and open as a neem
  { name: 'avenue1', seed: 263, trunk: 4.6, girth: 0.5, crown: 7.2, rise: 9.5, limbs: 6, clump: 2.7, fill: 14, cards: 34, spray: 1.6, lift: [0.25, 0.5] },
  { name: 'avenue2', seed: 269, trunk: 5.4, girth: 0.46, crown: 6.2, rise: 11, limbs: 5, clump: 2.6, fill: 13, cards: 34, spray: 1.6, lean: 0.14 },
  { name: 'avenue3', seed: 271, trunk: 3.8, girth: 0.56, crown: 7.8, rise: 8.2, limbs: 7, clump: 2.5, fill: 12, cards: 32, spray: 1.5, lift: [0.15, 0.45] },
  { name: 'avenue4', seed: 277, trunk: 5.0, girth: 0.42, crown: 6.6, rise: 10, limbs: 5, clump: 3.0, fill: 10, cards: 30, spray: 1.7, lift: [0.4, 0.5] },
  // the round lime-green trees in tight rows by the hostel roads: lighter, in bright new leaf (and their boles as
  // clean as the shade trees', for the same reason)
  { name: 'round', seed: 227, trunk: 3.6, girth: 0.32, crown: 4.2, rise: 6.0, limbs: 4, clump: 1.8, fill: 9, cards: 34, spray: 1.15, dab: { colour: [0.4, 0.62, 0.1], share: 0.6 } },
  // gulmohar: a flat umbrella on spreading limbs, its top scarlet in flower
  { name: 'gulmohar', seed: 229, trunk: 3.0, girth: 0.42, crown: 6.8, rise: 4.0, limbs: 6, clump: 1.9, fill: 10, cards: 30, spray: 1.15, lift: [0.12, 0.3], dab: { colour: [0.86, 0.1, 0.03], share: 0.8, where: 'top' } },
  // amaltas: slight, light green, hung with chains of yellow
  { name: 'amaltas', seed: 233, trunk: 2.8, girth: 0.26, crown: 3.4, rise: 5.2, limbs: 4, clump: 1.5, fill: 6, cards: 26, spray: 1.05, dab: { colour: [0.95, 0.7, 0.05], share: 0.22, hang: 5 } },
  // eucalyptus and poplar: a tall pale pole with a narrow crown high up
  { name: 'eucalyptus', seed: 239, trunk: 7.5, girth: 0.3, crown: 2.4, rise: 10, limbs: 4, clump: 1.5, fill: 11, cards: 24, spray: 1.2, pale: 0.6, lean: 0.04, lift: [0.9, 0.5] },
  // royal palm: a smooth grey column and a head of arching fronds
  { name: 'palm', seed: 241, trunk: 10.5, girth: 0.3, crown: 3.6, rise: 3.4, limbs: 0, clump: 0, fill: 0, fronds: 28, frond: 4.4, cards: 5, spray: 1, pale: 0.9, lean: 0.012 },
  // the small trees of the verges and yards, cut back to a round head on a clean stem
  { name: 'small', seed: 251, trunk: 1.5, girth: 0.12, crown: 1.7, rise: 2.6, limbs: 3, clump: 0.95, fill: 3, cards: 18, spray: 0.9 },
  // ashoka, the mast tree: a clean stem and a close dark column of leaves, three times as high as wide (web-refs
  // central-park/park-fountain-basin-ashoka-whitewashed-lamps.jpg; hostels-other/h3-chakradhar-institute.jpg)
  { name: 'ashoka', seed: 281, trunk: 3.3, girth: 0.15, crown: 1.05, rise: 7.4, limbs: 3, clump: 1.0, fill: 9, cards: 26, spray: 1.0, lean: 0.01, lift: [1.1, 0.35] },
  // a fan palm: a stout rough stem and a round head of short stiff fans (the main gate's island side, web-refs
  // main-gate/gate-day-outside-front.jpg; the main building's porch, mb-sphere-entrance-island-pots-kerb-zoom.jpg)
  { name: 'fanpalm', seed: 283, trunk: 4.6, girth: 0.3, crown: 2.3, rise: 2.4, limbs: 0, clump: 0, fill: 0, fronds: 34, frond: 2.3, cards: 3, spray: 1, pale: 0.45, lean: 0.01 },
  // araucaria: a straight pole and whorls of dark boughs narrowing to a point (Harihar Bhawan's front bed, web-refs
  // h8-harihar/h8-front-round-tower-board-institute.jpg)
  { name: 'araucaria', seed: 293, trunk: 2.2, girth: 0.2, crown: 2.0, rise: 12, limbs: 5, clump: 1.05, fill: 14, cards: 20, spray: 0.9, lean: 0, lift: [0.05, 0.3] },
  { name: 'shadeFar', far: true, seed: 211, trunk: 2.6, girth: 0.36, crown: 6.0, rise: 6.6, limbs: 3, clump: 3.0, fill: 6, cards: 20, spray: 2.0 },
  { name: 'eucalyptusFar', far: true, seed: 239, trunk: 7.5, girth: 0.3, crown: 2.4, rise: 10, limbs: 2, clump: 1.9, fill: 7, cards: 14, spray: 2.0, pale: 0.6, lean: 0.04, lift: [0.9, 0.5] },
  // A young feather palm with basal growth, on the Kalpana Chawla lawn.
  { name: 'youngPalm', seed: 347, trunk: .48, girth: .148, crown: 3.789, rise: 2.72, limbs: 0, clump: 0, fill: 0, fronds: 36, frond: 2.83, cards: 6, spray: 1, pale: .263, lean: .061 },
  { name: 'mastTrim', seed: 351, trunk: 4.15, girth: .174, crown: .98, rise: 3.79, limbs: 3, clump: .95, fill: 9, cards: 22, spray: .87, lean: .013 },
];
/** valley/trees.js numbers a place's own kinds from here. */
const FIRST = 9;
const LOOK = Object.fromEntries(LOOKS.map((look, i) => [look.name, FIRST + i]));
/**
 * How wide a look's crown comes out at a scale of 1, as a radius: its boughs' reach and most of a clump on the end of
 * them. (Set by laying a still from straight above beside the satellite's picture: tools/campus-shots.mjs tr_top_close.)
 */
const crownOf = (name) => 0.5 * LOOKS[LOOK[name] - FIRST].crown + 0.85 * LOOKS[LOOK[name] - FIRST].clump;

/** The radius of a tree's bole where someone walks into it, metres; 0 for one that is only ever seen far off. */
export function trunkOf([, , kind, scale]) {
  const look = LOOKS[kind - FIRST];
  return !look || look.far ? 0 : Math.max(0.12, look.girth * scale * 1.2);
}

/**
 * A tree's leaves as the eye behind a walker meets them (main.js): an upright drum, [its foot's height, its top's,
 * its radius] in metres. The foot is where the sprays of the lowest clumps on the crown's rim hang to.
 */
export function leavesOf([, , kind, scale]) {
  const look = LOOKS[kind - FIRST];
  return [(look.trunk + 0.27 * look.rise - look.clump - 0.5 * look.spray) * scale, (look.trunk + look.rise) * scale, crownOf(look.name) * scale];
}

/**
 * Where trunks are limewashed and where they are not, as each was seen (data/things.json, kind "limewash": a `ring`
 * of ground, `high` metres of lime on every trunk in it or 0 for none, `band` the share of them with a band of red
 * oxide at the foot, `palms` whether palms are painted too, `near` only the trees so near a road's edge). The first
 * ring a tree stands in decides.
 */
const LIME = things.things.filter((thing) => thing.kind === 'limewash');
/** How a tree's foot is painted, for valley/trees.js: metres of lime, below 0 with the red band, 0 for bare bark. */
function limeOn(x, z, look, edge, pick) {
  const palm = look === 'palm' || look === 'fanpalm' || look === 'youngPalm';
  const zone = LIME.find((lime) => inRing(x, z, lime.ring) && (!lime.near || edge < lime.near));
  if (zone) return zone.high && (!palm || zone.palms) ? (pick < (zone.band ?? 0) ? -zone.high : zone.high) : 0;
  // outside them, the trees along the main road have their feet limewashed (the drone's clips 0001 and 0005, where
  // the lime stands a little over a metre); a palm never
  if(palm||edge>=11)return 0;
  const k=Math.floor(x-MIN[0])+Math.floor(z-MIN[1])*N;
  return roadKindAtIndex(k)===STYLE.main?1.15:0;
}

/**
 * Every tree, for valley/trees.js: [x, z, kind, scale, turn, limewashed (limeOn)]. Inside the campus and for sixty metres
 * past its wall each one is where the survey found it (data/trees.json: read off the satellite's picture, tree by
 * tree), as wide as it is there and of the look it was judged to have. A belt, where the survey could not tell crown
 * from crown, is filled by rule at the survey's density; so is the country beyond, by a rule of its own.
 */
export function plantTrees() {
  const random = mulberry(2909);
  const trees = [];
  const free = (x, z, clear) => x > WALK.x0 - 20 && z > WALK.z0 - 20 && x < WALK.x1 + 20 && z < WALK.z1 + 20 && landAt(x, z) !== LAND.water && !builtNear(x, z, clear);
  const name = survey.kinds;
  for (const [x0, z0, width, k] of survey.trees) {
    let x=x0,z=z0,wide=width;
    // (the survey's roofs and the scene's are the same map, but a crown's middle can still fall on a wall's foot)
    if (landAt(x, z) === LAND.built || landAt(x, z) === LAND.water || roadEdge(x, z) < 0.4) continue;
    const pick = random();
    const turn = random() * TAU;
    // Consume the survey seed before replacing a low patch. Otherwise
    // every later trunk would turn when a single shrub was reclassified.
    if(roughMargin(x,z)>.5||northMastClear(x,z)||clearGarden(x,z))continue;
    const root=vergeRoots.get(x+','+z);
    if(root)[x,z]=root;
    // Small, overlapping crown traces beside the pools are the palm row
    // seen edge-on from the drive, rather than separate broadleaf trees.
    if(x> -55&&x<23&&z> -26&&z< -5){
      const [u,v]=aeLocal(x,z);
      if(u> -54&&u<16.68&&v> -15.18&&v< -9.138)continue;
    }
    // The crown overhangs the added footpath beside the Jubilee plinth.
    // Place the trunk on the planting strip between the plinth and path.
    if(x===110.4&&z===-68.7){x=107.96;z=-70.28;}
    // The low crown plotted 1.3 m in front of the welcome board concealed
    // both lines from the gate. Keep it on this verge, behind the posts.
    if(x===547.8&&z===17.7){x=543.85;z=19.35;}
    // Resolve a few crown centres to the same soil strips as their
    // neighbours. Keep the tree, its width and the survey random stream.
    if(x===-55.5&&z===-96.6){x=-58.7;z=-95.6;} // parking board beside CCN
    if(x===119.1&&z===128.4){z=124.2;} // west OAT works notice
    if(x===-186.6&&z===162.6){x=-186.2;z=160.4;} // Bhagirathi gate lettering
    // Frame Indivar's approach between the two saplings. Both the blue
    // board at ground level and the portico lettering should be visible.
    if(x===75&&z===636)x=72.7;
    if(x===77.7&&z===637.8){x=79.5;z=637.4;}
    if(x===-76.1&&z===141.2){x=-75.5;z=139.4;} // Civil arrival
    if(x===328.2&&z===-98.7){x=331;z=-98.1;} // north-east quarters
    const corrected=driveTree(x,z);
    if(corrected===null)continue;
    if(corrected)[x,z,wide]=corrected;
    const edge = roadEdge(x, z);
    let look = corrected?.[3]||name[k];
    const clipped=clippedRow.get(x+','+z);
    if(clipped){wide=clipped;look='round';}
    if (look === 'shade') look = edge >= 38 ? 'shadeDeep' : pick < 0.5 ? 'shade' : 'shade2';
    // (a row's trees, measured again across their road: tools/campus-import-trees.mjs)
    if (look === 'avenue') look = `avenue${1 + Math.floor(pick * 4)}`;
    // Keep the neighbouring crown above the welcome and campus map boards.
    if(x===552.6&&z===20.1)look='avenue2';
    let scale = wide / 2 / crownOf(look);
    // (a palm or a eucalyptus is as tall as its kind grows, whatever its crown measured from above)
    if (look === 'palm') scale = Math.min(1.25, Math.max(0.85, 0.9 + (wide - 4) * 0.08));
    // On the flag approach the survey points lie at the crown centres.
    // The white feet stand on the verge between road and stepped railing.
    if(look==='palm' && x> -45 && x<116 && z> -42 && z< -5){
      const [u,v]=aeLocal(x,z);
      if(u> -44&&u<109&&v> -34&&v< -22){
        const lane=u>27.18&&u<73.61?-28.848:-25.089-.779*Math.max(0,u-99.37);
        [x,z]=aeWorld(u,lane+.104*Math.sin(2.847*u));
        scale*=.826;
      }
    }
    if (look === 'eucalyptus') scale = Math.min(1.5, Math.max(0.9, scale));
    trees.push([x, z, LOOK[look], scale, turn, limeOn(x, z, look, edge, pick)]);
  }
  // and the trees someone saw and the survey could not tell from their neighbours (data/things.json, kind "tree"):
  // each of the look it names, as wide as that look grows unless it says how wide
  const own = mulberry(3089);
  for (const tree of things.things) {
    if (tree.kind !== 'tree') continue;
    const turn = own() * TAU;
    trees.push([tree.x, tree.z, LOOK[tree.look], tree.wide ? tree.wide / 2 / crownOf(tree.look) : (tree.scale ?? 1), turn, limeOn(tree.x, tree.z, tree.look, roadEdge(tree.x, tree.z), own())]);
  }
  /** Did the survey look here: the campus, and as far past its outline as the survey reached. */
  const surveyed = (x, z) => {
    if (inCampus(x, z)) return true;
    for (let a = 0; a < 8; a++) if (inCampus(x + Math.cos((a * TAU) / 8) * survey.reach, z + Math.sin((a * TAU) / 8) * survey.reach)) return true;
    return false;
  };
  // the belts: a tree to a cell or nearly, whole ones where a road passes, the broad-brushed kind behind them, and
  // past the survey's reach (a belt is followed further than single trees are) fewer and bigger, as far woods are
  const CELL = survey.cell;
  for (const belt of survey.belts) {
    const tall = name[belt.kind] === 'eucalyptus';
    const share = Math.min(1, (belt.per_ha * CELL * CELL) / 10000);
    for (const [z0, xa, xb] of belt.runs) {
      for (let x0 = xa; x0 < xb; x0 += CELL) {
        const x = x0 + random() * CELL;
        const z = z0 + (random() - 0.5) * CELL;
        const size = random();
        const pick = random();
        const turn = random() * TAU;
        const far = !surveyed(x, z);
        if (pick > share * (far ? 0.5 : 1) || !free(x, z, 3) || roadEdge(x, z) < 2) continue;
        const near = roadEdge(x, z) < 30;
        const look = tall ? (near ? 'eucalyptus' : 'eucalyptusFar') : near ? 'shade' : 'shadeFar';
        trees.push([x, z, LOOK[look], (tall ? 1.1 + 0.45 * size : (4.5 + 2.5 * size) / crownOf(look)) * (far ? 1.3 : 1), turn, 0]);
      }
    }
  }
  // beyond the survey the woods go on by rule, thinner, in the broad-brushed kinds: nobody walks under them
  const GRID = 12;
  for (let gz = WALK.z0; gz < WALK.z1; gz += GRID) {
    for (let gx = WALK.x0; gx < WALK.x1; gx += GRID) {
      const x = gx + random() * GRID;
      const z = gz + random() * GRID;
      const pick = random();
      const size = random();
      const turn = random() * TAU;
      if (surveyed(x, z) || pick > 0.03 + 0.4 * woodAt(x, z) || roadEdge(x, z) < 7 || !free(x, z, 8)) continue;
      const tall = fbm(x / 160 + 9.1, z / 160 + 4.4, 2, 63) > 0.56;
      trees.push([x, z, LOOK[tall ? 'eucalyptusFar' : 'shadeFar'], tall ? 0.95 + 0.5 * size : (5 + 4 * size) / crownOf('shadeFar'), turn, 0]);
    }
  }
  appendGardenTrees(trees,LOOK);
  // The second palm row fronts the water gardens across the service road.
  for(let i=0;i<11;i++){
    const [x,z]=aeWorld(13.86-5.91*i,-11.041+.129*Math.sin(i*4.13));
    trees.push([x,z,LOOK.palm,.793+.081*Math.cos(1.938*i),i*2.39996,1.259]);
  }
  return trees;
}

/**
 * Hedges, as straight runs for hedges.js: [ax, az, bx, bz] along the middle of each. The clipped green ones stand
 * behind the kerbs of the streets, some streets and some sides, by rule. With `flowering`, the other kind: the low
 * hedge in red and yellow flower hard behind the main road's kerb, where the drone saw it (the road's `sides`).
 * Either is broken wherever something else is, and every forty metres for a way through.
 */
export function plantHedges(flowering = false) {
  const runs = [];
  // (and the clipped hedges someone saw standing apart from any street's row: data/things.json, kind "hedge", a `line`)
  if (!flowering) for (const hedge of things.things) if (hedge.kind === 'hedge') for (let i = 1; i < hedge.line.length; i++) runs.push([...hedge.line[i - 1], ...hedge.line[i]]);
  ROADS.forEach((road, r) => {
    const seen = road.sides.filter((s) => s.what === 'hedge');
    if (flowering ? !seen.length : road.style !== STYLE.street) return;
    const off = road.half + road.kerb + (flowering ? 0.55 : 0.75);
    for (let i = 1; i < road.pts.length; i++) {
      const [ax, az] = road.pts[i - 1];
      const [bx, bz] = road.pts[i];
      const length = road.marks[i] - road.marks[i - 1];
      const dx = (bx - ax) / length;
      const dz = (bz - az) / length;
      for (const side of [-1, 1]) {
        // (some streets have a hedge down one side only, some down neither)
        if (!flowering && fbm(r * 3.7 + side, i * 0.37, 1, 19) < 0.45) continue;
        const here = seen.filter((s) => (-dz * COMPASS[s.side][0] + dx * COMPASS[s.side][1]) * side > 0);
        let from = -1;
        for (let t = 0; t <= length + 0.5; t += 0.5) {
          const s = road.marks[i - 1] + t;
          const x = ax + dx * t - dz * side * off;
          const z = az + dz * t + dx * side * off;
          // The guide connects the north promenade to the road at each
          // junction. Leave room for the crossing between both hedge ends.
          const crossing = flowering && road.style === STYLE.main && side < 0 && Math.min(t, length - t) < 1.1;
          const stands = t <= length && !crossing && (!flowering || here.some((h) => s >= h.from && s <= h.to)) && (inCampus(x, z) || inCampus(x + 2 * dz * side * off, z - 2 * dx * side * off)) && Math.sin(s / 6.5 + r * 2.1 + side) < 0.97 && roadEdge(x, z) > off - road.half - 0.25 && !builtNear(x, z, 1) && landAt(x, z) !== LAND.water;
          if (stands && from < 0) from = t;
          if (!stands && from >= 0) {
            if (t - 0.5 - from > 1.5) runs.push([ax + dx * from - dz * side * off, az + dz * from + dx * side * off, ax + dx * (t - 0.5) - dz * side * off, az + dz * (t - 0.5) + dx * side * off]);
            from = -1;
          }
        }
      }
    }
  });
  return runs;
}
