// The campus as the map has it: data/campus.json read once into what the scene is built from. Roads become a
// field of distances a metre to the texel (how far from the nearest road's edge, which road that is, where along it),
// footprints become a grid of what is solid, and both are asked by everything else: the ground for where grass may
// grow, the road paint for its lines and kerbs, the planting for where a tree can stand, the walker for walls.
// Nothing here knows this campus: put another campus.json in its place and another campus stands.
//
// The file is the map agent's (h8-refs/campus-drone/map/campus.json), in local metres: x east, z south, origin at
// lat 29.9478 lon 76.8165. Read from it: frame.bbox_xz, boundaries[].polygon, buildings[] (footprint, holes,
// type, levels, label), roads[] (kind, centre_line, width_m, tags.junction), water[], sports[] and green[]
// (polygon). Fields the scene would also read, should someone add them: buildings[].kind (which module of
// buildings/index.js builds it), buildings[].colour ("#rrggbb", a plain building's wall).
//
// What the scene knows of a building that the map does not is kept apart, in data/overrides.json, so that it outlives
// the map file being replaced: keyed by the building's OSM id (failing that, its label), each value laid over the
// map's own entry. Its fields: kind, name, levels, colour; a kind may read more of its own (buildings/brick.js),
// and `grounds` is read here too: the paving and the lawns a building keeps round it. A road may be keyed there as
// well, by its id, to put right a centre line the map has wrong, to give it the width it was measured to have
// (`width_m`, kerb to kerb), and to say what runs beside it (`sides`, below). And the ground a thing keeps clear round itself
// (data/things.json: a `clear` outline, a paved piece's `ring`) is bare here, as a building's court is.
import './terrain.js';
import {residenceDetail} from './residences.js';
import surveyData from './data/campus.json';
import {senateWater} from './architecture/senate-layout.js';
// Flight 12, 01:28–01:32. The A9 trace outlines the two tiled basins.
// A69 and A70 are open-sided parking stands. Their actual posts, ramps
// and roof shells are built with the gardens and forecourt, so the old
// polygons must not bake walls, obstacles or building masks into the map.
const rebuilt=new Set(['A9','A69','A70']);
const data={...surveyData,buildings:surveyData.buildings.filter(b=>!rebuilt.has(b.label)),
  water:surveyData.water.map(senateWater)};
import overrides from './data/overrides.json';
import things from './data/things.json';

export const MAP = data;

const box = data.frame.bbox_xz;
/** The square of ground the field knows, a metre to the texel of its maps, and that square's corner. */
export const EXTENT = 2048;
export const CENTRE = [Math.round((box.x_min + box.x_max) / 2), Math.round((box.z_min + box.z_max) / 2)];
export const MIN = [CENTRE[0] - EXTENT / 2, CENTRE[1] - EXTENT / 2];
/** How far the walk goes: the map's own edge, less a margin. */
export const WALK = { x0: box.x_min + 30, z0: box.z_min + 30, x1: box.x_max - 30, z1: box.z_max - 30 };

const N = EXTENT;
const cell = (x, z) => {
  const i = Math.floor(x - MIN[0]);
  const j = Math.floor(z - MIN[1]);
  return i < 0 || j < 0 || i >= N || j >= N ? -1 : i + j * N;
};

// ---- roads --------------------------------------------------------------------------------------------------------
/**
 * What a road is, by the map's `kind`: half its carriageway, who keeps their paint where two meet (`rank`), and how
 * wide a kerb it has (0.3 m, or none).
 */
export const STYLE = { main: 1, street: 2, lane: 3, track: 4 };
export const STYLES = [
  null,
  { half: 3.5, rank: 3, kerb: 0.3 },
  { half: 2.75, rank: 2, kerb: 0.3 },
  { half: 1.9, rank: 1, kerb: 0 },
  { half: 1.4, rank: 0, kerb: 0 },
];
/**
 * What runs beside a road, where someone has seen it (a road's `sides` in data/overrides.json): each entry
 * { what, side, from, to, source }. `what` is "footpath" (the tiled one, behind the kerb; with `old`, weathered),
 * "pavers" (a grey path set back from the kerb), "hedge" (a low flowering one behind the kerb) or "opening" (a way
 * in off the road: no kerb along that stretch, and no line). `side` is the
 * side of the road it is on by the compass ("north", "south", "east", "west"), and `from` and `to` are metres along
 * the centre line from its first point. PATH is the first two as the field of roads has them, a number to the texel;
 * and a road with `gutter` has a strip of concrete between its asphalt and its kerb, which is PATH.gutter added.
 * A road with `surface: "concrete"` is laid in cast slabs and not asphalt, which is PATH.concrete added; one with
 * `kerb: false` has no kerb and no line along its edge, as a country road has not, which is PATH.bare added.
 */
export const PATH = { footpath: 1, old: 2, pavers: 3, gutter: 8, concrete: 16, bare: 32 };
export const COMPASS = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0] };
const KINDS = {
  motorway: 1, trunk: 1, primary: 1, secondary: 1, tertiary: 1, unclassified: 1,
  residential: 2, living_street: 2,
  service: 3, pedestrian: 3, footway: 3, cycleway: 3,
  track: 4, path: 4,
};

export const ROADS = data.roads.map((mapped) => {
  const road = { ...mapped, ...overrides[mapped.id] };
  const style = KINDS[road.kind] ?? STYLE.lane;
  const pts = road.centre_line;
  const marks = [0];
  for (let i = 1; i < pts.length; i++) marks.push(marks[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return {
    id: road.id,
    style,
    half: road.width_m ? Number(road.width_m) / 2 : STYLES[style].half,
    rank: STYLES[style].rank,
    kerb: road.kerb === false ? 0 : STYLES[style].kerb,
    sides: road.sides ?? [],
    gutter: Boolean(road.gutter),
    concrete: road.surface === 'concrete',
    // (round a roundabout no line is drawn down the middle)
    round: road.tags?.junction === 'roundabout',
    pts,
    marks,
    length: marks[marks.length - 1],
  };
});

/** How far past a road's edge the field still knows its distance, and the most it ever says. */
const REACH = 22;
/**
 * The white dashes down the middle: one every DASH metres (measured: data/palette.json, sizes). The kerb's blocks and
 * the footpath's tiles and panels divide it.
 */
export const DASH = 6;

export const BUILDINGS = data.buildings.map((b) => residenceDetail({ ...b, ...(overrides[b.id] ?? overrides[b.label]) }));
import {prepareRoads} from './road-preparation.js';
import {sampleEdge,roadClass} from './road-blocks.js';
const roadJob=prepareRoads({N,MIN,REACH,PATH,ROADS,STYLES,COMPASS,DASH,
  BUILDINGS:BUILDINGS.map(({footprint,holes})=>({footprint,holes}))});
export const roadBuffers=roadJob.buffers;

/** Metres from (x, z) to the nearest carriageway's edge: below 0 on a road, 22 where none is near. */
export function roadEdge(x, z) {
  const fx = Math.min(N - 1.001, Math.max(0, x - MIN[0] - 0.5));
  const fz = Math.min(N - 1.001, Math.max(0, z - MIN[1] - 0.5));
  const i = Math.floor(fx);
  const j = Math.floor(fz);
  if(ROAD.grid)return sampleEdge(ROAD.grid,i,j,fx-i,fz-j);
  const k = i + j * N;
  const { edge } = ROAD;
  const a = edge[k] + (edge[k + 1] - edge[k]) * (fx - i);
  const b = edge[k + N] + (edge[k + N + 1] - edge[k + N]) * (fx - i);
  return a + (b - a) * (fz - j);
}

// ---- footprints and other outlines ----------------------------------------------------------------------------------
/** Twice the area of a ring of [x, z], signed: above 0 when it turns from +x towards +z. */
export function turning(ring) {
  let sum = 0;
  for (let i = 0; i < ring.length; i++) {
    const [ax, az] = ring[i];
    const [bx, bz] = ring[(i + 1) % ring.length];
    sum += ax * bz - bx * az;
  }
  return sum;
}

// Horizontal rays only meet non-horizontal edges. Keep each edge's original
// direction and divide at the end so points on the boundary round as before.
function edgesOf(rings) {
  const edges = [];
  for (const ring of rings) {
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length];
      if (a[1] !== b[1]) edges.push({ ax: a[0], az: a[1], bz: b[1], dx: b[0] - a[0], dz: b[1] - a[1] });
    }
  }
  return edges;
}

const crosses = (e, z) => (e.az > z) !== (e.bz > z);
const crossingX = (e, z) => e.ax + ((z - e.az) * e.dx) / e.dz;

/** Half-open spans of texels with centres inside an outline, excluding its holes. */
function eachSpan(rings, fn) {
  const edges = edgesOf(rings);
  let z0 = Infinity;
  let z1 = -Infinity;
  for (const p of rings[0]) {
    z0 = Math.min(z0, p[1]);
    z1 = Math.max(z1, p[1]);
  }
  const j0 = Math.max(0, Math.ceil(z0 - MIN[1] - 0.5));
  const j1 = Math.min(N - 1, Math.floor(z1 - MIN[1] - 0.5));
  const hits = [];
  for (let j = j0; j <= j1; j++) {
    const z = MIN[1] + j + 0.5;
    hits.length = 0;
    for (let i = 0; i < edges.length; i++) {
      const e = edges[i];
      if (crosses(e, z)) hits.push(crossingX(e, z));
    }
    // Most rows cross a single span. Avoid a general sort for two hits.
    if (hits.length === 2) {
      if (hits[0] > hits[1]) hits.reverse();
    } else if (hits.length > 2) hits.sort((a, b) => a - b);
    for (let h = 0; h + 1 < hits.length; h += 2) {
      const i0 = Math.max(0, Math.ceil(hits[h] - MIN[0] - 0.5));
      const i1 = Math.min(N - 1, Math.floor(hits[h + 1] - MIN[0] - 0.5));
      if (i0 <= i1) fn(i0 + j * N, i1 + j * N + 1);
    }
  }
}

function inRing(x, z, edges) {
  let inside = false;
  for (let i = 0; i < edges.length; i++) {
    const e = edges[i];
    if (crosses(e, z) && x < crossingX(e, z)) inside = !inside;
  }
  return inside;
}

/** What the ground is, apart from its roads: a number to the texel. */
export const LAND = { open: 0, built: 1, apron: 2, water: 3, sports: 4, park: 5, lawn: 6 };
function layLand() {
  const land = new Uint8Array(N * N);
  function fill(ring, kind) {
    eachSpan([ring], (start, end) => land.fill(kind, start, end));
  }
  for (const area of data.green ?? []) fill(area.polygon, LAND.park);
  for (const area of data.sports ?? []) fill(area.polygon, LAND.sports);
  for (const area of data.water ?? []) fill(area.polygon, LAND.water);
  // What a building keeps in front of it: a paved court, where nothing grows, and lawns kept whole.
  for (const b of BUILDINGS) {
    for (const ring of b.grounds?.paved ?? []) fill(ring, LAND.apron);
    for (const ring of b.grounds?.lawns ?? []) fill(ring, LAND.lawn);
  }
  for (const thing of things.things) {
    if (thing.clear) fill(thing.clear, LAND.apron);
    if (thing.kind === 'paving' && thing.ring) fill(thing.ring, LAND.apron);
  }
  // Expand each occupied span by two texels on every side. Paint the
  // footprints last so neighbouring aprons can never overwrite a wall.
  const built = [];
  function wall(start, end) {
    built.push(start, end);
    for (let dj = -2; dj <= 2; dj++) {
      const a = start + dj * N - 2;
      const b = end + dj * N + 2;
      if (b > 0 && a < land.length) land.fill(LAND.apron, Math.max(0, a), b);
    }
  }
  for (const b of BUILDINGS) eachSpan([b.footprint, ...(b.holes ?? [])], wall);
  for (let i = 0; i < built.length; i += 2) land.fill(LAND.built, built[i], built[i + 1]);
  return land;
}
export const land = layLand();
// Diagram labels, scene construction and camera selection do not depend
// on CPU road distances. Wait only for the operations that use them.
export let ROAD=roadJob.field?.then?null:roadJob.field;
export const roadsReady=Promise.resolve(roadJob.field).then(field=>ROAD=field);
export function roadKindAtIndex(k) {
  if(ROAD.grid)return roadClass(ROAD.grid,k);
  return ROAD.kind?ROAD.kind[k]:ROAD.packed[2*k];
}

export const landAt = (x, z) => {
  const k = cell(x, z);
  return k < 0 ? LAND.open : land[k];
};

/** Is anything built within `r` metres of (x, z)? */
export function builtNear(x, z, r) {
  for (let dz = -r; dz <= r; dz += Math.max(1, r / 2)) {
    for (let dx = -r; dx <= r; dx += Math.max(1, r / 2)) if (landAt(x + dx, z + dz) === LAND.built) return true;
  }
  return false;
}

// the campus's own outline: of the outlines round the origin, the smallest. Without one, the whole map is campus.
const outline = (data.boundaries ?? [])
  .filter((b) => inRing(0, 0, edgesOf([b.polygon])))
  .sort((a, b) => Math.abs(turning(a.polygon)) - Math.abs(turning(b.polygon)))[0]?.polygon;
// Tree and hedge placement ask this hundreds of thousands of times. A
// horizontal ray need only test the edges crossing its 16 m band. Only
// candidate selection uses bands; the query itself stays sub-metre exact.
function indexOutline(ring) {
  let base = Infinity;
  for (const p of ring) base = Math.min(base, p[1]);
  const band = z => Math.floor((z - base) / 16);
  const bands = [];
  for (const e of edgesOf([ring])) {
    const lo = band(Math.min(e.az, e.bz)), hi = band(Math.max(e.az, e.bz));
    for (let i = lo; i <= hi; i++) (bands[i] ??= []).push(e);
  }
  return (x, z) => {
    const i = band(z);
    return i >= 0 && i < bands.length && inRing(x, z, bands[i]);
  };
}
export const inCampus = outline ? indexOutline(outline) : () => true;
export const OUTLINE = outline;
/** In the campus, or within `margin` metres of its outline: the outline is a mapper's, and leaves out the road inside the main gate. */
export const aboutCampus = (x, z, margin) => inCampus(x, z) || outlineDistance(x, z) < margin;

function outlineDistance(x, z) {
  let best = Infinity;
  for (let i = 0; outline && i < outline.length; i++) {
    const [ax, az] = outline[i];
    const [bx, bz] = outline[(i + 1) % outline.length];
    const dx = bx - ax;
    const dz = bz - az;
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
}

/**
 * Where the walk begins: on the main road, which is the longest of the grandest roads inside the campus, sixty
 * metres in from whichever end of it is at the campus's edge (its gate), looking up the road.
 * `bearing` is in degrees clockwise from north.
 */
function findStart() {
  let main = null;
  for (const road of ROADS) {
    const [mx, mz] = road.pts[road.pts.length >> 1];
    if (!inCampus(mx, mz)) continue;
    if (!main || road.rank > main.rank || (road.rank === main.rank && road.length > main.length)) main = road;
  }
  if (!main) return { x: 0, z: 0, bearing: 0, road: null };
  const first = main.pts[0];
  const last = main.pts[main.pts.length - 1];
  const pts = outlineDistance(...first) <= outlineDistance(...last) ? main.pts : [...main.pts].reverse();
  let left = Math.min(60, main.length / 2);
  for (let i = 1; i < pts.length; i++) {
    const dx = pts[i][0] - pts[i - 1][0];
    const dz = pts[i][1] - pts[i - 1][1];
    const length = Math.hypot(dx, dz);
    if (left <= length) return { x: pts[i - 1][0] + (dx / length) * left, z: pts[i - 1][1] + (dz / length) * left, bearing: (Math.atan2(dx, -dz) * 180) / Math.PI, road: main };
    left -= length;
  }
  return { x: first[0], z: first[1], bearing: 0, road: main };
}
export const START = findStart();

/** A place given from the start of the walk (metres to its right, metres ahead, degrees turned) as (x, z, bearing). */
export function fromStart(right, ahead, turn = 0) {
  const b = (START.bearing * Math.PI) / 180;
  return [START.x + Math.sin(b) * ahead + Math.cos(b) * right, START.z - Math.cos(b) * ahead + Math.sin(b) * right, START.bearing + turn];
}
