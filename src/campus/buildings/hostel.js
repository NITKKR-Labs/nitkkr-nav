// A hostel, until each one is modelled for itself: one block of Harihar Bhawan's make (src/h8/block.js) laid
// along the footprint's longest wall, as long as that wall and as deep as a hostel block is, inside the outline.
// A footprint with wings shows only the one along its longest side.
import * as THREE from 'three';
import { blockGeometry, createBlockMaterial } from '../../h8/block.js';
import { turning } from '../map.js';

const DEPTH = 10.5;
let material = null;

export function hostel(field, entry) {
  const ring = entry.footprint;
  let best = 0;
  let length = 0;
  for (let i = 0; i < ring.length; i++) {
    const [bx, bz] = ring[(i + 1) % ring.length];
    const d = Math.hypot(bx - ring[i][0], bz - ring[i][1]);
    if (d > length) [best, length] = [i, d];
  }
  const [ax, az] = ring[best];
  const [bx, bz] = ring[(best + 1) % ring.length];
  const dx = (bx - ax) / length;
  const dz = (bz - az) / length;
  // (which side of the wall the building is on: the side its outline turns towards)
  const side = turning(ring) > 0 ? 1 : -1;
  const nx = -dz * side;
  const nz = dx * side;
  let across = 0;
  for (const [x, z] of ring) across = Math.max(across, (x - ax) * nx + (z - az) * nz);
  const depth = Math.min(DEPTH, across);
  material ??= createBlockMaterial(field);
  const mesh = new THREE.Mesh(blockGeometry({ length, depth, seed: 1 + (Math.abs(Math.round(ax * 7 + az * 13)) % 97) }), material);
  mesh.position.set((ax + bx) / 2 + (nx * depth) / 2, 0, (az + bz) / 2 + (nz * depth) / 2);
  // (the block's long faces lie along its own x)
  mesh.rotation.y = Math.atan2(-dz, dx);
  return mesh;
}
