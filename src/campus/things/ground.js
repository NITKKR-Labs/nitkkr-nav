import { shrub } from '../architecture/shrubs.js';
import { pottedFlowers } from '../architecture/flower-beds.js';
import {treeWell} from '../architecture/tree-well.js';
// What lies on the campus's ground or grows low out of it: a paved apron, a zebra crossing with its rumble blocks,
// the letters clipped out of hedge on the lawn before the administrative building, clipped shrubs and pots in rows,
// the flag mast's steps, a manhole's slab, a court's net, the open-air theatre's terraces.
import { flagBase } from '../architecture/forecourt.js';
import { jubileeGarden } from '../architecture/parterre.js';
import { COLOUR } from '../world.js';
import { FINISH, maker } from './paint.js';

/** Places about `gap` metres apart along a line of [x, z] points, evenly, both its ends among them. */
function along(line, gap) {
  const marks = [0];
  for (let i = 1; i < line.length; i++) marks.push(marks[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const total = marks[marks.length - 1];
  const count = Math.max(1, Math.round(total / gap));
  const out = [];
  for (let k = 0, i = 1; k <= count; k++) {
    const s = (total * k) / count;
    while (i < line.length - 1 && marks[i] < s) i++;
    const t = (s - marks[i - 1]) / (marks[i] - marks[i - 1]);
    out.push([line[i - 1][0] + (line[i][0] - line[i - 1][0]) * t, line[i - 1][1] + (line[i][1] - line[i - 1][1]) * t]);
  }
  return out;
}

/** A paved piece of ground: `ring` is its outline in the campus's metres, `finish` what it is laid in (paint.js), `colour`. */
export function paving(field, entry) {
  const m = maker(field);
  m.colour = entry.colour ?? [0.62, 0.3, 0.26];
  m.finish = FINISH[entry.finish ?? 'paver'];
  m.flat(entry.ring, 0.03, entry.wells ?? []);
  for(const ring of entry.wells??[]){
    m.finish=FINISH.plaster;
    m.colour=[.112,.079,.053];
    m.flat(ring,.014);
    const x=ring.reduce((s,p)=>s+p[0],0)/ring.length;
    const z=ring.reduce((s,p)=>s+p[1],0)/ring.length;
    const [a,b]=ring, angle=Math.atan2(a[1]-b[1],b[0]-a[0]);
    m.at(x,z,angle,()=>treeWell(m,.414,.014,.558,12,1,25));
    m.finish=FINISH.cement;
    m.colour=[.139,.123,.099];
    m.prism(ring,.002,.036,false);
  }
  return m.build();
}

/**
 * A zebra crossing: `turn` is the road's bearing and `width` its asphalt. With `rumble`, a row of orange blocks
 * bolted to the road lies across it a little before the stripes on each side (web-refs
 * nit-post-junction/npj-sphere-main-road-east-zebra-whitewash.jpg, where they are orange and stand a gap apart).
 */
export function zebra(field, entry) {
  const m = maker(field);
  const half = (entry.width ?? 7) / 2;
  m.colour = [0.8, 0.8, 0.76];
  m.finish = FINISH.white;
  const gap=entry.stripes?(2*half-.46)/entry.stripes:1;
  const ink=gap*.5,margin=entry.stripes?.23+.25*gap:.6;
  for (let x = -half + margin; x + ink <= half - (entry.stripes?.22:.4); x += gap)
    m.face([[x,.03,-1.5,0,0],[x+ink,.03,-1.5,0,0],[x+ink,.03,1.5,0,0],[x,.03,1.5,0,0]],[0,1,0]);
  if (entry.rumble) {
    m.colour = [0.86, 0.36, 0.05];
    m.finish = FINISH.plain;
    for (const z of [-2.6, 2.3]) for (let x = -half + 0.5; x + 0.34 <= half - 0.4; x += 0.6) m.box(x, 0.02, z, x + 0.34, 0.07, z + 0.24);
  }
  return m.build();
}

// the strokes of a letter, in a box one wide and one high: each a four-cornered shape, [x, y] with y up the page
const STROKES = {
  N: (w, h, s) => [[[0, 0], [s, 0], [s, h], [0, h]], [[w - s, 0], [w, 0], [w, h], [w - s, h]], [[0, h], [s * 1.2, h], [w, 0], [w - s * 1.2, 0]]],
  I: (w, h, s) => [[[0, 0], [s, 0], [s, h], [0, h]]],
  T: (w, h, s) => [[[0, h - s], [w, h - s], [w, h], [0, h]], [[w / 2 - s / 2, 0], [w / 2 + s / 2, 0], [w / 2 + s / 2, h - s], [w / 2 - s / 2, h - s]]],
};

/** Letters clipped out of low hedge, lying on a lawn: read from +z, their tops away from the reader. */
export function hedgeletters(field, entry) {
  if (entry.text==='NIT') return jubileeGarden(field);
  const m = maker(field);
  const { height: h = 4.5, wide: w = 3.6, stroke: s = 0.9, gap = 1.2, text = 'NIT' } = entry;
  const widths = [...text].map((c) => (c === 'I' ? s : w));
  let x = -(widths.reduce((a, b) => a + b, 0) + gap * (text.length - 1)) / 2;
  m.colour = entry.colour ?? [0.06, 0.2, 0.06];
  m.finish = FINISH.leaf;
  [...text].forEach((c, i) => {
    for (const shape of STROKES[c](widths[i], h, s)) m.prism(shape.map(([px, py]) => [x + px, h / 2 - py]), 0, 0.6);
    x += widths[i] + gap;
  });
  return m.build();
}

/**
 * Clipped shrubs in a row, `gap` metres apart along `line`: `shape` "mushroom" (a dome on a short clean stem, as
 * the ones by the main building's forecourt are: web-refs main-building/mb-sphere-approach-palms-topiary-low-wall.jpg)
 * or "ball" (a dome sitting on the grass). `wide` across.
 */
export function topiary(field, entry) {
  const m = maker(field);
  const r = (entry.wide ?? 1.9) / 2;
  const foot = entry.shape === 'ball' ? 0 : 0.5;
  for (const [x, z] of along(entry.line, entry.gap ?? 4)) {
    if (foot) {
      m.colour = [0.2, 0.16, 0.12];
      m.finish = FINISH.plain;
      m.post(x, z, 0.07, 0.06, 0, foot + 0.2, 5, false);
    }
    m.colour = entry.colour ?? COLOUR.hedge_leaf.map((c) => c * 1.5);
    shrub(m,x,z,foot,r,r*1.35,m.colour,0,84);
    m.solids.push({ post: [x, z, r * 0.8, 1.5] });
  }
  return m.build();
}

/** The maroon pots on the forecourt follow the edge of the island. */
export function pots(field, entry) {
  const m = maker(field);
  for (const [x, z] of along(entry.line, entry.gap ?? 0.8)) {
    pottedFlowers(m,x,z,field.liteMaps);
  }
  return m.build();
}

/**
 * The flag mast's foot: round steps of red stone, each `rise` high, their radii in `steps` from the lowest (web-refs
 * main-building/flag-mast-plinth-and-lawn-sign.jpg has three).
 */
export function plinth(field, entry) {
  if(entry.mast)return flagBase(field,entry);
  const m = maker(field);
  const rise = entry.rise ?? 0.2;
  m.colour = entry.colour ?? COLOUR.plinth_red;
  m.finish = FINISH.granite;
  entry.steps.forEach((r, k) => m.post(0, 0, r, r, k * rise, (k + 1) * rise, 24));
  m.solids.push({ post: [0, 0, entry.steps[entry.steps.length - 1], entry.steps.length * rise] });
  return m.build();
}

/** A manhole: a square slab of concrete a hand above the ground, its cover a smaller one on it (web-refs h789-ground-sphere/gs-ground-closeup-manhole-litter.jpg). */
export function manhole(field) {
  const m = maker(field);
  m.colour = COLOUR.wall_concrete.map((c) => c * 1.25);
  m.box(-0.6, 0, -0.6, 0.6, 0.1, 0.6);
  m.colour = COLOUR.wall_concrete;
  m.box(-0.33, 0.1, -0.33, 0.33, 0.15, 0.33);
  return m.build();
}

/**
 * A badminton net, `wide` metres of it across +x, its tape a man's chest high. With `poles` it has its own two, of
 * blue steel pipe (web-refs h8-harihar/h8-court-between-wings-day.jpg; h789-ground-sphere/gs-cycle-shed-lamp-tower-base-ya189.jpg).
 */
export function net(field, entry) {
  const m = maker(field);
  const half = (entry.wide ?? 6.6) / 2;
  if (entry.poles) {
    m.colour = [0.2, 0.42, 0.62];
    m.finish = FINISH.metal;
    m.param = 0.5;
    for (const x of [-half, half]) {
      m.post(x, 0, 0.035, 0.035, 0, 1.6, 6);
      m.solids.push({ post: [x, 0, 0.1, 1.6] });
    }
  }
  m.colour = [0.12, 0.12, 0.11];
  m.finish = FINISH.rails;
  m.param = 0.76;
  m.quad([-half, 0.79, 0], [half, 0.79, 0], [half, 1.55, 0], [-half, 1.55, 0]);
  m.colour = [0.8, 0.8, 0.76];
  m.finish = FINISH.plain;
  m.box(-half, 1.52, -0.006, half, 1.57, 0.006, '');
  return m.build();
}

