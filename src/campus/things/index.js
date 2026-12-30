// The campus's things: what stands on it that is neither a building nor a tree. The gate, the tank, the post at the
// west junction, the street's furniture, and what stands at the buildings' feet (yard.js), each where
// data/things.json says it is. (That file also holds what is no thing to build here: the trees someone saw, kind
// "tree", the hedges, kind "hedge", and where trunks are limewashed, kind "limewash". ../world.js reads those.)
//
// The contract of a kind, as the buildings have theirs (buildings/index.js):
//
//   export function mykind(field, entry) { ...; return object; }
//
//   entry   the thing's own entry of data/things.json. A thing at a point has `x`, `z` (the campus's metres, x east,
//           z south) and `turn` (degrees clockwise from north: the way its front looks); the kind then builds it at
//           its own origin with its front towards +z, and it is stood in its place here. A thing along a line has
//           `line` or `ring`, [x, z] points in the campus's metres, and is built where it stands. Every entry says
//           where it was seen (`source`) and whether it was (`seen`) or is placed by a measured rule (`guess`).
//   object  a THREE.Object3D, made with the maker of paint.js or any other way. What is solid in it is listed in
//           object.userData.solids, in the object's own metres: { box: [x, z, wide, deep, high, turn] } (turn in
//           radians, three's way) or { post: [x, z, radius, high] }. The lights that hang on it are listed in
//           object.userData.lights, the same way (the maker's `light`; ../lights.js says what a light is).
//
// Merge by material within each neighbourhood. The mesh bounds still cover every part of long wall runs.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import data from '../data/things.json';
import { shivTemple } from '../architecture/shiv-temple.js';
import { kukGate } from '../architecture/kuk.js';
import { foodPoint, sharmaFoodSpot } from '../architecture/stalls.js';
import { hostelGate } from '../architecture/hostel-gates.js';
import { createParks } from '../architecture/parks.js';
import { createSports } from '../architecture/sports.js';
import { gate } from './gate.js';
import { hedgeletters, manhole, net, paving, plinth, pots, topiary, zebra } from './ground.js';
import { barricade, bench, bin, board, bollard, desertcooler, floodlight, lamp, nitpost, pole, postlamp, slatbench, wheelie } from './street.js';
import { plaque, tank } from './tank.js';
import { bargate, fence, railwall, spearwall, wall } from './walls.js';
import { cage, car, clothesline, cooler, cycles, nameboard, porch, scooter } from './yard.js';

export const KINDS = { shivTemple, kukGate, hostelGate, foodPoint, sharmaFoodSpot, bargate, barricade, bench, bin, board, bollard, cage, car, clothesline, cooler, cycles, desertcooler, fence, floodlight, gate, hedgeletters, lamp, manhole, nameboard, net, nitpost, paving, plaque, plinth, pole, porch, postlamp, pots, railwall, scooter, slatbench, spearwall, tank, topiary, wall, wheelie, zebra };

export const THINGS = data.things;

/** Ground where nothing is to grow or be planted: every thing's `clear` outline, and every paved piece's own. */
export const CLEARINGS = THINGS.flatMap((thing) => [thing.clear, thing.kind === 'paving' ? thing.ring : null].filter(Boolean));

export function inRing(x, z, ring) {
  let inside = false;
  for (let i = 0; i < ring.length; i++) {
    const [ax, az] = ring[i];
    const [bx, bz] = ring[(i + 1) % ring.length];
    if (az > z !== bz > z && x < ax + ((z - az) * (bx - ax)) / (bz - az)) inside = !inside;
  }
  return inside;
}
/** Is (x, z) on ground kept clear for a thing? */
const pavedWells = THINGS.filter(t => t.kind === 'tree' && t.pavedWell);
// Only test islands that overlap this cell. The precise polygon test
// stays unchanged for the hedge breaks and the tree wells in paved courts.
const bins = new Map(), cells=(x,z)=>Math.floor(x/32)+Math.floor(z/32)*256;
for(const ring of CLEARINGS){
  let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity;
  for(const [x,z] of ring){
    x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z);
  }
  const item={ring,x0,x1,z0,z1};
  for(let j=Math.floor(z0/32);j<=Math.floor(z1/32);j++){
    for(let i=Math.floor(x0/32);i<=Math.floor(x1/32);i++){
      const k=i+j*256;
      if(!bins.has(k))bins.set(k,[]);
      bins.get(k).push(item);
    }
  }
}
export function cleared(x,z){
  const candidates=bins.get(cells(x,z));
  if(!candidates)return false;
  for(const c of candidates){
    if(x>=c.x0&&x<=c.x1&&z>=c.z0&&z<=c.z1&&inRing(x,z,c.ring))
      return !pavedWells.some(t=>t.x===x&&t.z===z);
  }
  return false;
}

/** Hedge runs ([ax, az, bx, bz] each) with the parts on cleared ground cut out of them. */
export function clearRuns(runs) {
  const kept = [];
  for (const [ax, az, bx, bz] of runs) {
    const length = Math.hypot(bx - ax, bz - az);
    const at = (t) => [ax + ((bx - ax) * t) / length, az + ((bz - az) * t) / length];
    let from = -1;
    for (let t = 0; t <= length + 0.5; t += 0.5) {
      const stands = t <= length && !cleared(...at(t));
      if (stands && from < 0) from = t;
      if (!stands && from >= 0) {
        if (t - 0.5 - from > 1.5) kept.push([...at(from), ...at(t - 0.5)]);
        from = -1;
      }
    }
  }
  return kept;
}

/**
 * Builds every thing. Returns the group to draw and `solids`, what a walker cannot pass, in the campus's metres:
 * { x, z, wide, deep, high, turn } boxes (turn in radians about the upright) and { x, z, radius, high } posts;
 * and `lights`, every light that hangs on a thing, each where it is in the campus's metres.
 */
export function createThings(field, entries = THINGS) {
  const regions = new Map();
  // Use the same grid as the vehicles. Small props like lamp posts and
  // clotheslines can share their draw call with the nearest parked bikes.
  const solids = [];
  const lights = [], seats = [], plantRoots=[];
  for (const entry of entries) {
    const kind = KINDS[entry.kind];
    if (!kind) continue;
    const [x,z]=entry.x===undefined?(entry.line?.[0]??entry.ring?.[0]??[0,0]):[entry.x,entry.z];
    const key = entry.kind==='hostelGate'?'residence '+entry.number :
      'street '+Math.floor(x/172)+','+Math.floor(z/172);
    if (!regions.has(key)) regions.set(key,new Map());
    const byMaterial = regions.get(key);
    const object = kind(field, entry);
    const by = entry.x === undefined ? 0 : Math.PI - ((entry.turn ?? 0) * Math.PI) / 180;
    object.position.set(entry.x ?? 0, 0, entry.z ?? 0);
    object.rotation.y = by;
    object.updateMatrixWorld(true);
    object.traverse((part) => {
      if (!part.isMesh) return;
      part.geometry.applyMatrix4(part.matrixWorld);
      if (!byMaterial.has(part.material)) byMaterial.set(part.material, []);
      byMaterial.get(part.material).push(part.geometry);
    });
    const [c, s] = [Math.cos(by), Math.sin(by)];
    const stand = (x, z) => [(entry.x ?? 0) + x * c + z * s, (entry.z ?? 0) - x * s + z * c];
    // The geometry is merged below, so keep each planted footprint in
    // the same world transform as its visible leaves and the seats.
    for(const [u,y,v,ca,sa,...plant] of object.userData.plantRoots??[]){
      const [x,z]=stand(u,v);
      plantRoots.push([x,y,z,c*ca-s*sa,c*sa+s*ca,...plant]);
    }
    const localSeats = object.userData.seats || [];
    if(entry.kind==='bench'||entry.kind==='slatbench'){
      for(const x of [-.533,0,.533])localSeats.push({x,z:.037,y:entry.kind==='bench'?.5:.45,yaw:-Math.PI});
    }
    for(const seat of localSeats){
      const [x,z]=stand(seat.x,seat.z);
      seats.push({...seat,x,z,yaw:seat.yaw+by});
    }
    for (const solid of object.userData.solids ?? []) {
      if (solid.box) {
        const [x, z, wide, deep, high, turn] = solid.box;
        const [wx, wz] = stand(x, z);
        solids.push({ x: wx, z: wz, wide, deep, high, turn: turn + by });
      } else {
        const [x, z, radius, high] = solid.post;
        const [wx, wz] = stand(x, z);
        solids.push({ x: wx, z: wz, radius, high });
      }
    }
    for (const light of object.userData.lights ?? []) {
      const [wx, wz] = stand(light.at[0], light.at[2]);
      lights.push({ ...light, at: [wx, light.at[1], wz] });
    }
  }
  const group = new THREE.Group();
  for (const [key,byMaterial] of regions) for (const [material, geometries] of byMaterial) {
    const mesh = new THREE.Mesh(mergeGeometries(geometries), material);
    let offset=0;
    const sprigs=[];
    for(const g of geometries){
      if(g.userData.sprigs)for(const i of g.userData.sprigs)sprigs.push(i+offset);
      offset+=g.attributes.position.count;
    }
    if(sprigs.length)mesh.geometry.userData.sprigs=new Uint32Array(sprigs);
    mesh.name = key;
    group.add(mesh);
  }
  if (entries === THINGS) {
    for (const site of [createSports(field),createParks(field)]) {
      group.add(site);
      solids.push(...site.userData.solids);
      lights.push(...site.userData.lights);
      seats.push(...site.userData.seats||[]);
    }
  }
  if(plantRoots.length)group.userData.plantRoots=plantRoots;
  return { group, solids, lights, seats };
}

/** Is a walker's foot at (x, z) inside something solid? (The wanderer has the same things as colliders; this is for the walk in your own eyes.) */
export function solidAt(solids, x, z, reach = 0.4) {
  for (const s of solids) {
    // (a low slab is a step, not a wall)
    if (s.high < 0.5) continue;
    const dx = x - s.x;
    const dz = z - s.z;
    if (s.radius !== undefined) {
      if (Math.hypot(dx, dz) < s.radius + reach) return true;
      continue;
    }
    if (Math.abs(dx) + Math.abs(dz) > s.wide + s.deep + 2) continue;
    const [c, n] = [Math.cos(s.turn), Math.sin(s.turn)];
    // (into the box's own metres: the turn undone)
    if (Math.abs(dx * c - dz * n) < s.wide / 2 + reach && Math.abs(dx * n + dz * c) < s.deep / 2 + reach) return true;
  }
  return false;
}
