// Brings the tree survey into the scene: src/campus/data/trees.json, the survey trimmed to what the scene reads.
//   node tools/campus-import-trees.mjs <campus-drone/map/trees.json> [<campus-drone/map/earth/mosaic400.json>]
// The survey (made by map/trees-check/detect-trees.mjs from the straight-down imagery) has one entry per tree, with
// how it was found and how sure; the scene wants only where, how wide and which look. Kept: `kinds` (the looks'
// names), `trees` as [x, z, crown diameter, index into kinds], `belts` as { kind, per_ha, runs } with each run
// [z of the row's middle, x from, x to] in cells `cell` metres square, and `reach`: how far past the campus's
// outline the survey went, so the planting by rule (world.js) knows where to begin.
//
// With the imagery given as well, the rows along the main roads are measured again. The survey cuts a mass of
// crowns into discs, biggest first, which makes a row of touching crowns a tree to every disc's width: a guess at
// their size, and for the avenues a low one. Across the road the picture does say how wide a row's canopy is: from
// each such tree's middle the dark of crown is followed both ways along the road's normal until it ends, the shadow
// that lies at one end is taken off, and that is the tree's crown if it is wider than the survey's (where the dark
// has no end, a wood stands behind the row and the survey's width is kept). Trees that then
// stand inside a wider one's crown were pieces of it and are left out, and the row's trees are given the kind
// `avenue`. `avenue` in the file says how many were widened and dropped.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = resolve(fileURLToPath(import.meta.url), '..', '..');
const survey = JSON.parse(readFileSync(resolve(process.argv[2]), 'utf8'));

const NEAR = 16; // metres from a main road's kerb within which a shade tree is one of its row
const CROWN = 40; // a pixel darker than this (mean of r, g, b of 255) is crown or shadow: asphalt is 55, lawn 47
const GAP = 0.9; // metres of lighter picture the dark may be followed across
const WIDEST = 18; // metres: no crown is taken for wider
const SHADOW = { bearing: 308, per: 0.51 }; // where shadows fall in the picture and how long to a metre of height (the survey's README)
const TALL = 1.1; // a shade tree's height, in crown widths (the frames: clips 0001 and 0002 against the lamp posts)
let avenue = null;
if (process.argv[3]) {
  const file = resolve(process.argv[3]);
  const mosaic = JSON.parse(readFileSync(file, 'utf8'));
  const [W, H] = mosaic.size_px;
  const rgb = execFileSync('ffmpeg', ['-v', 'error', '-i', resolve(dirname(file), mosaic.image), '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: W * H * 3 + 1024 });
  const dark = (x, z) => {
    const i = Math.round(mosaic.origin_pixel[0] + x / mosaic.metres_per_pixel);
    const j = Math.round(mosaic.origin_pixel[1] + z / mosaic.metres_per_pixel);
    return i >= 0 && j >= 0 && i < W && j < H && rgb[(i + j * W) * 3] + rgb[(i + j * W) * 3 + 1] + rgb[(i + j * W) * 3 + 2] < CROWN * 3;
  };
  const map = JSON.parse(readFileSync(resolve(here, 'src/campus/data/campus.json'), 'utf8'));
  const overrides = JSON.parse(readFileSync(resolve(here, 'src/campus/data/overrides.json'), 'utf8'));
  const MAIN = ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified'];
  const roads = map.roads.map((r) => ({ ...r, ...overrides[r.id] })).filter((r) => MAIN.includes(r.kind));
  /** The nearest main road to a place: how far its kerb is, and the way across it there. */
  const road = (x, z) => {
    let best = { off: Infinity };
    for (const r of roads) {
      const half = (Number(r.width_m) || 7) / 2;
      for (let n = 1; n < r.centre_line.length; n++) {
        const [ax, az] = r.centre_line[n - 1];
        const [bx, bz] = r.centre_line[n];
        const length = Math.hypot(bx - ax, bz - az);
        const t = Math.min(length, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / length));
        const off = Math.hypot(x - ax - ((bx - ax) * t) / length, z - az - ((bz - az) * t) / length) - half;
        if (off < best.off) best = { off, nx: -(bz - az) / length, nz: (bx - ax) / length };
      }
    }
    return best;
  };
  const STEP = mosaic.metres_per_pixel;
  /** How far the dark runs from (x, z) the way (dx, dz). */
  const run = (x, z, dx, dz) => {
    let reach = 0;
    for (let d = STEP; d < WIDEST && d - reach <= GAP + STEP; d += STEP) if (dark(x + dx * d, z + dz * d)) reach = d;
    return reach;
  };
  const turn = (SHADOW.bearing * Math.PI) / 180;
  const row = [];
  for (const t of survey.trees) {
    if (t.kind !== 'shade') continue;
    const by = road(t.x, t.z);
    if (by.off > NEAR || by.off < 0 || !dark(t.x, t.z)) continue;
    // the dark across the road is the crown and, at the end the shadow falls to, as much shadow as its height throws that way
    const [one, other] = [run(t.x, t.z, by.nx, by.nz), run(t.x, t.z, -by.nx, -by.nz)];
    // (dark with no end to it is a wood behind the row, and says nothing of this tree)
    const across = Math.max(one, other) > WIDEST - GAP - 2 * STEP ? 0 : one + other;
    const shadow = Math.abs(Math.sin(turn) * by.nx - Math.cos(turn) * by.nz) * SHADOW.per * TALL;
    t.measured = Math.min(WIDEST, across / (1 + shadow));
    row.push(t);
  }
  let widened = 0;
  const kept = [];
  const dropped = new Set();
  for (const t of row.sort((a, b) => Math.max(b.d, b.measured) - Math.max(a.d, a.measured))) {
    const d = Math.max(t.d, t.measured);
    if (kept.some((k) => Math.hypot(k.x - t.x, k.z - t.z) < 0.42 * k.d)) {
      dropped.add(t);
      continue;
    }
    if (d > t.d + 0.5) widened++;
    t.d = Math.round(d * 10) / 10;
    if (t.d >= 7) t.kind = 'avenue';
    kept.push(t);
  }
  survey.trees = survey.trees.filter((t) => !dropped.has(t));
  avenue = { near: NEAR, of: row.length, widened, dropped: dropped.size, kind: kept.filter((t) => t.kind === 'avenue').length, source: `crown widths across the road from ${mosaic.image}` };
}
const kinds = [...new Set([...survey.trees, ...survey.belts].map((t) => t.kind))].sort();
const out = {
  source: 'h8-refs/campus-drone/map/trees.json, by way of tools/campus-import-trees.mjs',
  reach: 60,
  cell: survey.cell,
  kinds,
  trees: survey.trees.map((t) => [t.x, t.z, t.d, kinds.indexOf(t.kind)]),
  belts: survey.belts.map((b) => ({ kind: kinds.indexOf(b.kind), per_ha: b.per_ha, runs: b.runs })),
  ...(avenue ? { avenue } : {}),
};
writeFileSync(resolve(here, 'src/campus/data/trees.json'), JSON.stringify(out));
console.log(`${out.trees.length} trees, ${out.belts.length} belts, kinds ${kinds.join(' ')}`, avenue ?? '');
