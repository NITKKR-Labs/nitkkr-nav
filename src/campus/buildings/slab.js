// The red slab hostels east of the academic blocks (H1 to H6): three storeys of red painted brick a room deep
// either side of a corridor. Two sorts, both raised as plain.js raises a building:
//
//   boxed    Bhishma Bhawan and its like: every six metres a white concrete frame stands clear of the wall on two
//            posts, a balcony in it to the first floor room and the second, the ground under it open (the drone's
//            clip 0019 at 48 s, where its board was read; Chakradhar Bhawan the same from the ground, web-refs)
//   banded   the ones south of the main road: a cream band at every floor, a railed balcony to every other half
//            bay (clip 0002 at 64 s). `family: 'banded'` in the entry.
//
// The map draws these hostels with their balconies as teeth along both long sides. The slab is raised without them.
import { abhimanyuWing } from './abhimanyu.js';
import { turning } from '../map.js';
import { PLINTH, raise } from './plain.js';
import { WALL } from './wear.js';

/** How far a balcony's frame stands out of the wall, and half its width. */
const OUT = 1.5;
const HALF = 1.25;
const POST = 0.22;

/**
 * An outline without its teeth: wherever it runs out, along and back in again (out no more than 3.6 m, along no
 * more than 10.5), those three sides are dropped for the line they stood on. `ring` has the building on its left.
 */
export function untoothed(ring) {
  const pts = ring.map((p) => [...p]);
  for (let again = true; again; ) {
    again = false;
    for (let i = 0; i < pts.length && pts.length > 4; i++) {
      const [p0, p1, p2, p3] = [0, 1, 2, 3].map((k) => pts[(i + k) % pts.length]);
      const e1 = [p1[0] - p0[0], p1[1] - p0[1]];
      const e3 = [p3[0] - p2[0], p3[1] - p2[1]];
      const base = [p3[0] - p0[0], p3[1] - p0[1]];
      const [l1, l2, l3, lb] = [Math.hypot(...e1), Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), Math.hypot(...e3), Math.hypot(...base)];
      if (l1 > 3.6 || l3 > 3.6 || l2 > 10.5 || l1 < 0.3 || lb < 0.3) continue;
      // (out and back: the two short sides run opposite ways, and the first of them away from the building)
      if ((e1[0] * e3[0] + e1[1] * e3[1]) / (l1 * l3) > -0.9) continue;
      if (e1[0] * base[1] - e1[1] * base[0] <= 0) continue;
      const [a, b] = [(i + 1) % pts.length, (i + 2) % pts.length];
      pts.splice(Math.max(a, b), 1);
      pts.splice(Math.min(a, b), 1);
      again = true;
      break;
    }
  }
  // what is left of a long wall is its stretches between the teeth, end to end: made one wall again
  for (let again = true; again; ) {
    again = false;
    for (let i = 0; i < pts.length && pts.length > 4; i++) {
      const [p0, p1, p2] = [0, 1, 2].map((k) => pts[(i + k) % pts.length]);
      const base = [p2[0] - p0[0], p2[1] - p0[1]];
      const off = Math.abs((p1[0] - p0[0]) * base[1] - (p1[1] - p0[1]) * base[0]) / (Math.hypot(...base) || 1);
      const ahead = (p1[0] - p0[0]) * base[0] + (p1[1] - p0[1]) * base[1];
      if (off > 0.7 || ahead <= 0 || ahead >= base[0] * base[0] + base[1] * base[1]) continue;
      pts.splice((i + 1) % pts.length, 1);
      again = true;
      break;
    }
  }
  return pts;
}

export function slab(field, entry) {
  const ring = turning(entry.footprint) > 0 ? entry.footprint : [...entry.footprint].reverse();
  const b = raise(field, { family: 'boxed', ...entry, footprint: untoothed(ring) });
  if (entry.label==='B26') return abhimanyuWing(field,b);
  if (b.settings.look !== 'slab') return b.build();
  // (the frames read white in the drone's low sun and cream-yellow from the ground: between the two)
  const white = WALL.white.map((c, k) => (c + WALL.cream[k]) / 2);
  const outline = b.rings[0];
  outline.forEach(([ax, az], i) => {
    const [bx, bz] = outline[(i + 1) % outline.length];
    const length = Math.hypot(bx - ax, bz - az);
    if (length < 12) return;
    const along = [(bx - ax) / length, (bz - az) / length];
    const out = [along[1], -along[0]];
    const bay = b.bayOf(length);
    for (let k = 0; k + 0.5 < length / bay; k++) {
      const x = (k + 0.5) * bay;
      const top = PLINTH + 2 * b.S + 1.0;
      // its two posts, from the ground to the top of the upper balcony's front
      for (const s of [-1, 1]) b.against([ax, az], along, out, x + s * HALF - POST / 2, x + s * HALF + POST / 2, 0, top, OUT - POST, OUT, white, true);
      for (const floor of [1, 2]) {
        const y = PLINTH + floor * b.S;
        // the balcony's floor, its solid front and its two cheeks
        b.against([ax, az], along, out, x - HALF, x + HALF, y - 0.14, y, 0, OUT, white);
        b.against([ax, az], along, out, x - HALF, x + HALF, y, y + 1.0, OUT - 0.1, OUT, white);
        for (const s of [-1, 1]) b.against([ax, az], along, out, x + s * HALF - 0.05, x + s * HALF + 0.05, y, y + 1.0, 0, OUT - 0.1, white);
      }
    }
  });
  return b.build();
}
