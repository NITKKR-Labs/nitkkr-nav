// Brings a campus map into the scene: `node tools/campus-import-map.mjs <campus-merged.json>` writes
// src/campus/data/campus.json. The map files are made outside this repo (OpenStreetMap plus outlines traced from
// imagery) and are a little looser than the scene's loader: this evens them out, and changes nothing else.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = resolve(fileURLToPath(import.meta.url), '..', '..');
const map = JSON.parse(readFileSync(process.argv[2], 'utf8'));

/** A line with a width, as the ring round it: the running track is traced as its middle line. */
function ringRound(line, width) {
  const n = line.length;
  const closed = Math.hypot(line[0][0] - line[n - 1][0], line[0][1] - line[n - 1][1]) < width;
  const side = (s) =>
    line.map((p, i) => {
      const a = line[closed ? (i - 1 + n) % n : Math.max(0, i - 1)];
      const b = line[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [p[0] - ((b[1] - a[1]) / l) * s, p[1] + ((b[0] - a[0]) / l) * s];
    });
  // (a closed line is the whole oval, grass inside and all: it is one ground)
  return closed ? side(width / 2) : [...side(width / 2), ...side(-width / 2).reverse()];
}

let fixed = 0;
for (const b of map.buildings) b.holes ??= [];
for (const key of ['sports', 'water', 'green', 'other_areas', 'parking', 'paved_yards']) {
  map[key] = (map[key] ?? []).filter((e) => {
    if (e.polygon) return true;
    if (e.centre_line?.length > 2) {
      e.polygon = ringRound(e.centre_line, e.width_m ?? 7);
      fixed++;
      return true;
    }
    console.log(`left out ${e.id}: no outline`);
    return false;
  });
}
writeFileSync(resolve(here, 'src/campus/data/campus.json'), `${JSON.stringify(map)}\n`);
console.log(`${map.buildings.length} buildings, ${map.roads.length} roads, ${map.sports.length} sports; ${fixed} lines turned into outlines`);
