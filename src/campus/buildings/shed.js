// A shed to park under: a roof of sheet on two rows of steel posts, nothing between them. The outline's long way
// is the shed's; its roof is a row of half barrels of sheet, one to a bay (the default: the car sheds east of the
// main building's court, the drone's clip 0012 at 24 s), or one slope of it falling to the back (`roof: 'slope'`:
// the green shed inside the gate, clip 0001 at 120 s).
// `colour` is the sheet's paint. What stands under it is the things' (things/yard.js).
import * as THREE from 'three';
import { turning } from '../map.js';
import { PART, raise } from './plain.js';

const POSTS = [0.2, 0.2, 0.21];
const EAVES = 2.4;

export function shed(field, entry) {
  const b = raise(field, { colour: [0.62, 0.66, 0.64], ...entry }, true);
  // the outline's longest side and the side across from it carry the posts
  const ring = turning(entry.footprint) > 0 ? entry.footprint : [...entry.footprint].reverse();
  let first = 0;
  let length = 0;
  ring.forEach(([ax, az], i) => {
    const [bx, bz] = ring[(i + 1) % ring.length];
    if (Math.hypot(bx - ax, bz - az) > length) [length, first] = [Math.hypot(bx - ax, bz - az), i];
  });
  const [ax, az] = ring[first];
  const [bx, bz] = ring[(first + 1) % ring.length];
  const along = [(bx - ax) / length, (bz - az) / length];
  // (into the shed from that side)
  const across = [-along[1], along[0]];
  const deep = Math.max(...ring.map(([x, z]) => (x - ax) * across[0] + (z - az) * across[1]));
  const at = (s, y, t) => [ax + along[0] * s + across[0] * t, y, az + along[1] * s + across[1] * t];
  const slope = b.settings.roof === 'slope';
  const bays = Math.max(1, Math.round(length / (slope ? 4 : 2.9)));
  const bay = length / bays;
  const high = (t) => (slope ? EAVES + 0.7 * (1 - t / deep) : EAVES);
  if (slope) {
    const n = [across[0] * 0.7, deep, across[1] * 0.7];
    const l = Math.hypot(...n);
    b.quad(at(0, high(0), 0), at(length, high(0), 0), at(length, high(deep), deep), at(0, high(deep), deep), n.map((v) => v / l), [[0, 0], [length, 0], [length, deep], [0, deep]], length, deep, PART.sheet);
  } else {
    // a half barrel of sheet over each bay, its ribs running over the arch
    const arc = 5;
    const curve = (k) => 0.85 * Math.sin((Math.PI * k) / arc);
    for (let i = 0; i < bays; i++) {
      for (let k = 0; k < arc; k++) {
        const [s0, s1] = [(i + k / arc) * bay, (i + (k + 1) / arc) * bay];
        const [y0, y1] = [EAVES + curve(k), EAVES + curve(k + 1)];
        const n = [along[0] * (y0 - y1), s1 - s0, along[1] * (y0 - y1)];
        const l = Math.hypot(...n);
        b.quad(at(s0, y0, deep), at(s0, y0, 0), at(s1, y1, 0), at(s1, y1, deep), n.map((v) => v / l), [[0, s0], [deep, s0], [deep, s1], [0, s1]], length, deep, PART.sheet);
      }
    }
  }
  // a post at each bay's edge down each long side, and a rail joining their heads
  for (const t of [0.1, deep - 0.1]) {
    for (let k = 0; k <= bays; k++) {
      const s = Math.min(length - 0.08, Math.max(0.08, k * bay));
      b.against([ax, az], along, across, s - 0.04, s + 0.04, 0, high(t), t - 0.04, t + 0.04, POSTS, true);
    }
    b.against([ax, az], along, across, 0, length, high(t) - 0.1, high(t) - 0.03, t - 0.03, t + 0.03, POSTS);
  }
  const mesh = b.build();
  // (its posts are all of it that stops anybody: the walls the walker meets are laid from the outline, which here is open)
  mesh.userData.open = [entry.footprint];
  return mesh;
}

/** An outline already covered by its parent building, such as the portico at Vivekananda Bhawan. */
export function roofed(field, entry) {
  const nothing = new THREE.Group();
  nothing.userData.open = [entry.footprint];
  return nothing;
}
