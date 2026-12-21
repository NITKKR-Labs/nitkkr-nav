// Reads what covers the campus's ground off the straight-down imagery: src/campus/data/cover.png and cover.json.
//   node tools/campus-import-cover.mjs <campus-drone/map/earth/mosaic400.json>
// Nothing but node and ffmpeg (which unpacks the jpg and packs the png). The picture is cut into cells CELL metres
// square. In each, the pixels that are neither crown nor shadow give the ground's colour, and from that colour:
//   red    how bare it is: 255 is earth, 0 is covered (pale and not green is earth; dry grass is as brown but darker)
//   green  how green what grows there is: 255 a watered lawn, 0 straw
//   blue   how much of the cell is under a crown or in a shadow
// A cell on a roof, a road or water, or wholly under trees, has no ground to read: it is given its neighbours', from
// as far as REACH cells off, so that a lawn runs on under the trees that stand in it. The imagery is dark and blue
// (lawn about 39, 48, 54 of 255; bare yard 78, 75, 78; crown 15, 17, 36), so the numbers below are its own and no
// other picture's; they were set by laying the cells back on the picture (campus-drone/renders-ground/compare-cover*.jpg).
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = resolve(fileURLToPath(import.meta.url), '..', '..');
const CELL = 3; // metres to a cell
const DARK = 32; // a pixel darker than this (mean of r, g, b) is crown or shadow
const GREEN = 10; // green over red by this much is a watered lawn
const PALE = [45, 85]; // the ground's brightness, from none of it to all of it
const BARE = [0.45, 0.75]; // of pale and not green: where earth begins, and where it is nothing else
const REACH = 12;

const file = resolve(process.argv[2]);
const mosaic = JSON.parse(readFileSync(file, 'utf8'));
const map = JSON.parse(readFileSync(resolve(here, 'src/campus/data/campus.json'), 'utf8'));
const overrides = JSON.parse(readFileSync(resolve(here, 'src/campus/data/overrides.json'), 'utf8'));
const [W, H] = mosaic.size_px;
const MPP = mosaic.metres_per_pixel;
const [OX, OZ] = mosaic.origin_pixel;
const rgb = execFileSync('ffmpeg', ['-v', 'error', '-i', resolve(dirname(file), mosaic.image), '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: W * H * 3 + 1024 });

const P = Math.round(CELL / MPP); // pixels to a cell
const cols = Math.floor(W / P);
const rows = Math.floor(H / P);
const x0 = -OX * MPP;
const z0 = -OZ * MPP;
const bare = new Float32Array(cols * rows);
const green = new Float32Array(cols * rows);
const crown = new Float32Array(cols * rows);
const known = new Uint8Array(cols * rows);
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const median = (list) => list.sort((a, b) => a - b)[list.length >> 1];
for (let j = 0; j < rows; j++) {
  for (let i = 0; i < cols; i++) {
    const r = [];
    const g = [];
    const b = [];
    for (let y = j * P; y < (j + 1) * P; y++) {
      for (let x = i * P; x < (i + 1) * P; x++) {
        const at = (x + y * W) * 3;
        if (rgb[at] + rgb[at + 1] + rgb[at + 2] < DARK * 3) continue;
        r.push(rgb[at]);
        g.push(rgb[at + 1]);
        b.push(rgb[at + 2]);
      }
    }
    const k = i + j * cols;
    crown[k] = 1 - r.length / (P * P);
    if (r.length < P * P * 0.25) continue;
    const [mr, mg, mb] = [median(r), median(g), median(b)];
    green[k] = clamp01((mg - mr) / GREEN);
    const pale = clamp01(((mr + mg + mb) / 3 - PALE[0]) / (PALE[1] - PALE[0]));
    bare[k] = clamp01((pale * (1 - green[k]) - BARE[0]) / (BARE[1] - BARE[0]));
    known[k] = 1;
  }
}

// roofs, roads and water are not ground
const cellOf = (x, z) => {
  const i = Math.floor((x - x0) / CELL);
  const j = Math.floor((z - z0) / CELL);
  return i < 0 || j < 0 || i >= cols || j >= rows ? -1 : i + j * cols;
};
const inRing = (x, z, ring) => {
  let inside = false;
  for (let i = 0; i < ring.length; i++) {
    const [ax, az] = ring[i];
    const [bx, bz] = ring[(i + 1) % ring.length];
    if (az > z !== bz > z && x < ax + ((z - az) * (bx - ax)) / (bz - az)) inside = !inside;
  }
  return inside;
};
for (const area of [...map.buildings.map((b) => ({ ...b, ...(overrides[b.id] ?? overrides[b.label]) }).footprint), ...(map.water ?? []).map((w) => w.polygon)]) {
  const xs = area.map((p) => p[0]);
  const zs = area.map((p) => p[1]);
  // (a cell is a roof's if any of it is: its corners and its middle are asked, a metre and a half out)
  for (let z = Math.min(...zs) - CELL; z <= Math.max(...zs) + CELL; z += CELL / 2) {
    for (let x = Math.min(...xs) - CELL; x <= Math.max(...xs) + CELL; x += CELL / 2) {
      if (inRing(x, z, area) && cellOf(x, z) >= 0) for (const [dx, dz] of [[0, 0], [1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]]) if (cellOf(x + dx, z + dz) >= 0) known[cellOf(x + dx, z + dz)] = 0;
    }
  }
}
for (const mapped of map.roads) {
  const road = { ...mapped, ...overrides[mapped.id] };
  const half = (Number(road.width_m) || 6) / 2 + 2;
  const pts = road.centre_line;
  for (let n = 1; n < pts.length; n++) {
    const [ax, az] = pts[n - 1];
    const [bx, bz] = pts[n];
    const length = Math.hypot(bx - ax, bz - az);
    for (let t = 0; t <= length; t += 1) {
      for (let s = -half; s <= half; s += 1) {
        const k = cellOf(ax + ((bx - ax) * t - (bz - az) * s) / length, az + ((bz - az) * t + (bx - ax) * s) / length);
        if (k >= 0) known[k] = 0;
      }
    }
  }
}

// what cannot be read is what lies round it
let reached = Uint8Array.from(known);
for (let pass = 0; pass < REACH; pass++) {
  const next = Uint8Array.from(reached);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const k = i + j * cols;
      if (reached[k]) continue;
      let n = 0;
      let sb = 0;
      let sg = 0;
      for (let dj = -1; dj <= 1; dj++) {
        for (let di = -1; di <= 1; di++) {
          const q = k + di + dj * cols;
          if (i + di < 0 || i + di >= cols || j + dj < 0 || j + dj >= rows || !reached[q]) continue;
          n++;
          sb += bare[q];
          sg += green[q];
        }
      }
      if (!n) continue;
      bare[k] = sb / n;
      green[k] = sg / n;
      next[k] = 1;
    }
  }
  reached = next;
}

const out = Buffer.alloc(cols * rows * 3);
for (let k = 0; k < cols * rows; k++) {
  // (deep in a wood, past any neighbour's reach: neither bare nor green is known, and world.js lays its floor)
  // (in sixteen steps: the picture is not surer than that, and the file is a third the size)
  out[k * 3] = Math.round(15 * (reached[k] ? bare[k] : 0.5)) * 17;
  out[k * 3 + 1] = Math.round(15 * (reached[k] ? green[k] : 0.5)) * 17;
  out[k * 3 + 2] = Math.round(15 * crown[k]) * 17;
}
execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${cols}x${rows}`, '-i', '-', resolve(here, 'src/campus/data/cover.png')], { input: out });
writeFileSync(
  resolve(here, 'src/campus/data/cover.json'),
  `${JSON.stringify({ source: `h8-refs/campus-drone/map/earth/${mosaic.image} (imagery of 2025-04-21), by way of tools/campus-import-cover.mjs`, x0, z0, cell: CELL, cols, rows }, null, 2)}\n`,
);
console.log(`${cols} by ${rows} cells of ${CELL} m from (${x0}, ${z0}); ${Math.round((100 * known.reduce((a, b) => a + b, 0)) / known.length)}% read, the rest from their neighbours`);
