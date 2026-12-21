// The plan also supports Girivar (H7) and Indivar (H9), whose mirrored
// wings and staircase are resolved from their own footprints. Their rooms
// and fixtures use the H8 survey as an approximate common layout.
// Harihar Bhawan (H8) from inside: in at the porch, up a stair tower, along the top floor of the spine, through the
// wire door into the north-west wing's corridor, and out through its lobby on to a balcony over the west lawn. One
// route, built in the building's own metres on hostelx.js's surveyed plan, painted with the hostel page's interior
// paint (h8/interior.js) and lit as that page's corridor is: by its openings.
//
// How the inside is arranged, and how each thing is known.
//
// SEEN (the night walk on the top floor, h8-round1/corridor-top-floor.mp4, read a second at a time, and a
// photograph sphere taken by day in the same lobby, web-refs/images/h8-harihar/h8-sphere-*):
//   - A room corridor about 2 m wide: doors in pairs, a fanlight of small square panes over each, deep beams, a tube
//     under every second one, white conduit along the wall top, a terrazzo floor polished down its middle.
//   - The terrace is NOT at the corridor's end. Half way along, the lawn-side wall opens for about 6 m into a lobby
//     some 3 m deep. In the lobby's outer wall stands a double door of maroon board under a full-width fanlight, a
//     window either side of it; meter boards on one side wall, a switch plate and a tube on the other, a dustbin in
//     the corner. Opposite the lobby the corridor's wall is blank between two pairs of doors (0 to 4.8 s, 20 to 27 s
//     of the walk; the sphere shows the corridor running off both ways).
//   - Outside that door: a bowed parapet a metre high with a pipe rail, a water cooler against the side wall with a
//     purifier over it, a wheeled bin, a bucket. Straight ahead, about 20 m off, a balcony face with slotted turrets,
//     a lamp behind one; a big tree close by.
//   - From the lobby the corridor's two ends are about equally far, 16 to 21 m. One ends in a wire-mesh double door
//     under a barred fanlight, a solid leaf folded back beside it (28 to 40 s); the other in a doorway with a pane
//     fanlight and something white beyond.
//   - Beyond the wire door: a long hall with windows down its walls, a parapet and red rail round a long open well
//     that the floors below look into, a floor of polished stone in two colours, tubes on some beams, an extinguisher,
//     a glazed double door into another corridor (42 to 58 s). Then a dog-leg stair with thin steel balusters, a red
//     rail and a square column, going both up and down (60 to 65 s).
// DEDUCED from the plan (hostelx.js) and the two together:
//   - A balcony face 20 m off, square on, can only be the other wing of the pair across their lawn (21 to 23 m
//     between faces): the lobby is on a wing's lawn side, and the "terrace" is one of that face's own bowed
//     balconies. From outside it is a bay like the rest, which is why no terrace shows in the drone's frames.
//   - With both ends about equally far and a wing 42 m long of six bays, a neck at the spine and 6.4 m of end, the
//     lobby is the third bay from the spine: 13 to 16 m to the wire door, about 20 m to the far doorway, which is
//     then the wall of the 4.6 m strip along the wing's end (the round "towers" there carry the tanks: washrooms).
//   - The hall with the well is the spine, the only part long enough, and the wire door is at the wing's root.
//   - Doors in pairs, a pair to a bay, means two rooms to a bay; opposite the lobby the far wall's pairs stand
//     half a bay off, as the blank wall there says.
//   - Storeys are 3.2 m, four of them, as outside.
// GUESSED (nothing shows it; built so the route is whole):
//   - Which wing. The user's two daylight photographs were laid from the north-west wing's lawn face by the
//     outside's builder, and the tree they show stands in the west lawn in the drone's frame: this is that wing.
//   - Which stair. The walk shows a stair off the hall but not where; this one is in the round tower that stands
//     in the corner of the spine and the entrance block. The well's place and size in the spine, the doors painted
//     shut along the hall (the other wings, the other towers, the mess), every lower floor, the entrance hall and
//     its furniture, the gate at the stair's head, the room that stands open and all that is in it.
// DIFFERENT from life because the outside is kept as it stands: its bays are 3.3 m wide between piers of 2.3 m, so
//     the lobby's door has only a narrow window either side and the balcony is 3.3 m by 2 m (the real one looks nearer
//     4.5 by 3); its wing is 10 m deep with 1.15 m of balcony each side, so a room is 2.6 m deep.
//
// What is cut in the outside: the entrance doors, the back wall of that one bay on the top storey, and three walls
// that stand inside the building where it is walked through. hostelx.js makes the cuts this file asks for (`cuts`,
// `bay`), and gets back a mesh, the solids a walker meets (`solids`: boxes and ramps in the building's own
// metres) and how far indoors a place is (`depth`: what the eye's exposure follows).
import * as THREE from 'three';
import { PART as OUT, shell } from '../../h8/block.js';
import { P, createInteriorMaterial, glsl } from '../../h8/interior.js';
import { STOREY, mulberry } from '../../h8/world.js';

const G = 0.25;
const SPINE = 1;
/** A wall's thickness, the ceiling's height over a floor, a slab's depth. */
const THICK = 0.3;
const CEIL = 3.05;
/** The ground floor stands this much above the ground outside. */
const PLINTH = 0.15;
const FLOORS = [PLINTH, STOREY, 2 * STOREY, 3 * STOREY];
const FY = FLOORS[3];
/** The corridor: half its width; a room door's half width and its height with its fanlight; how far a pair's doors stand from its middle. */
const HW = 1.0;
const DOOR_HW = 0.45;
const DOOR_H = 2.82;
const APART = 0.8;
/** The outside's own numbers for a wing (hostelx.js) and a bay (h8/block.js). */
const NECK = 3.2;
const PIER = 2.3;
const PILASTER = 1.6;
const LANDING = 4.2;
const STRIP = 4.6;
const RECESS = 1.15;
const BOW = 0.95;
const BAYS = 6;
/** Which bay the lobby is, counted from the spine. */
const LOBBY_BAY = 2;
const Z = { corridor: 0, lobby: 1, terrace: 2, room: 3, hall: 4, stair: 5, entry: 6 };

/**
 * Where everything inside stands, from the surveyed plan: the wing, the spine's hall, the stair tower and the
 * entrance, and the cuts the outside must make for them.
 */
export function layInside(plan) {
  const mess = plan.blocks[plan.mess];
  const front = plan.blocks[1 - plan.mess];
  // the west wing nearer the mess, whose lawn lies on the entrance's side of it
  const wing = plan.wings.find((w) => w.side < 0 && w.inner === -mess.out) ?? plan.wings[0];
  const long = Math.abs(wing.end - wing.root);
  const face = long - NECK - LANDING;
  const unit = (face - PILASTER) / BAYS;
  const bay = unit - PIER;
  // along the wing from its root (a) and across it from its middle towards the lawn (c)
  const zc = (wing.za + wing.zb) / 2;
  const deep = (wing.zb - wing.za) / 2;
  const W = {
    wing, long, unit, bay, zc, deep,
    X: (a) => wing.root + wing.side * a,
    Z: (c) => zc + wing.inner * c,
    /** the middle of each bay's unit of wall, from the spine */
    mid: (j) => NECK + PIER + j * unit + bay / 2,
    end: long - STRIP - 0.18,
    mesh: 1.2,
    back: deep - RECESS - 0.25,
    recess: deep - RECESS,
  };
  W.lobby = W.mid(LOBBY_BAY);
  // the open room: across the corridor, the outer room of the pair just past the lobby
  W.room = { door: W.lobby + unit / 2 + APART, a0: W.lobby + unit / 2 + 0.12, a1: W.lobby + unit - 0.12, c0: -HW - 0.12, c1: -(deep - RECESS - 0.12) };

  // the spine's hall: its rows of the survey, where it is widest, and the link that runs on to the entrance
  const rows = [];
  for (let j = 0; j < plan.nz; j++) {
    let a = -1;
    let b = -1;
    for (let i = 0; i < plan.nx; i++) {
      if (plan.what[i + j * plan.nx] !== SPINE) continue;
      if (a < 0) a = i;
      b = i + 1;
    }
    if (a >= 0) rows.push({ z: plan.z0 + j * G, x0: plan.x0 + a * G, x1: plan.x0 + b * G });
  }
  const at = rows[Math.floor((zc - rows[0].z) / G)];
  const wide = rows.filter((r) => Math.abs(r.x0 - at.x0) < 0.6 && Math.abs(r.x1 - at.x1) < 0.6);
  const s = front.out;
  const zEnd = s > 0 ? front.z0 : front.z1;
  const jog = s > 0 ? wide[wide.length - 1].z + G : wide[0].z;
  const head = s > 0 ? wide[0].z : wide[wide.length - 1].z + G;
  const link = rows.find((r) => (r.z - jog) * s > 1 && (zEnd - r.z) * s > 1);
  const H = { x0: at.x0 + THICK, x1: at.x1 - THICK, xl0: link.x0 + THICK, xl1: link.x1 - THICK, s, head: head + s * THICK, jog, end: zEnd - s * THICK };
  // (the link's wall that steps in from the wide part's: on which side)
  H.east = Math.abs(link.x1 - at.x1) > Math.abs(link.x0 - at.x0);
  H.walk = H.x0 + 2.2;
  H.well = { x0: H.x0 + 4.4, x1: H.x0 + 8.4, z0: Math.min(H.head + s * 6.6, jog - s * 9), z1: Math.max(H.head + s * 6.6, jog - s * 9) };

  // the stair: the round tower that reaches out from the spine beside the entrance block
  const tower = plan.towers.find((t) => t.zb - t.za < 1.3 * Math.abs(t.xb - t.xa)) ?? plan.towers[0];
  const r = (tower.zb - tower.za) / 2;
  const T = { tower, side: tower.side, xa: tower.xa, cx: tower.xb - tower.side * r, cz: (tower.za + tower.zb) / 2, r: r - 0.25, za: tower.za + 0.25, zb: tower.zb - 0.25 };
  T.land = T.xa + T.side * 1.48;
  T.half = T.land + T.side * 2.52;

  // the entrance: the doors behind the porch, and the hall inside them
  const annex = front.annex;
  const door = { x: (annex.x0 + annex.x1 - s * 4.2) / 2, z: s > 0 ? annex.z0 : annex.z1, hw: 2.2, high: 2.7 };
  const E = { door, x0: door.x - 5.9, x1: door.x + 5.9, front: door.z - s * THICK, back: zEnd + s * THICK, gap: { x0: Math.max(H.xl0, door.x - 5.9) + 0.3, x1: Math.max(H.xl0, door.x - 5.9) + 5.3, high: 2.9 } };

  const cuts = [
    { at: [door.x, door.z], wide: 2 * door.hw, ys: [[0, door.high]] },
    { at: [(E.gap.x0 + E.gap.x1) / 2, zEnd], wide: E.gap.x1 - E.gap.x0, ys: [[0, E.gap.high]] },
    { at: [T.xa, T.cz], wide: 2.4, ys: FLOORS.map((y) => [y === PLINTH ? 0 : y, y + 2.5]) },
    { at: [wing.root, zc], wide: 2 * HW, ys: [[FY, FY + CEIL]] },
  ];
  // the way through it, a place at a time, for whoever walks it by rote (tools/campus-walk-h8.mjs): [name, x, y, z]
  const lx1 = H.east ? H.xl1 : H.x1;
  const lx0 = H.east ? H.x0 : H.xl0;
  const hallSide = T.side > 0 ? lx1 - 1.2 : lx0 + 1.2;
  const gapX = (E.gap.x0 + E.gap.x1) / 2;
  const [up, down] = [T.cz + 1.2, T.cz - 1.2];
  const route = [
    ['porch', door.x, 0, door.z + s * 3.5],
    ['entrance hall', door.x, PLINTH, E.front - s * 2],
    ['hall, by the link', gapX, PLINTH, E.back + s * 1.5],
    ['link', gapX, PLINTH, H.end - s * 2],
    ['stair door', hallSide, PLINTH, T.cz],
    ['stair foot', T.xa + T.side * 0.8, PLINTH, up],
  ];
  for (let f = 0; f < 3; f++) {
    const mid = (FLOORS[f] + FLOORS[f + 1]) / 2;
    route.push([`half landing ${f + 1}`, T.half + T.side * 0.8, mid, up], [`half landing ${f + 1}, turned`, T.half + T.side * 0.8, mid, down], [`floor ${f + 1} landing`, T.land - T.side * 0.7, FLOORS[f + 1], down]);
    if (f < 2) route.push([`floor ${f + 1} landing, across`, T.land - T.side * 0.7, FLOORS[f + 1], up]);
  }
  route.push(
    ['top landing', T.xa + T.side * 0.7, FY, T.cz],
    ['top hall, link', hallSide, FY, T.cz],
    // Girivar and Indivar mirror Harihar's offset link. Clear the wall at
    // the jog before crossing the hall to the walk beside the light well.
    ...(!H.east ? [['top hall, through link', hallSide, FY, H.jog - s * 2]] : []),
    ['top hall, by the well', H.walk, FY, H.jog - s * 2],
    ['top hall, at the wing', H.walk, FY, zc],
    ['wire door', W.X(W.mesh), FY, W.Z(0.45)],
    ['corridor', W.X(W.mesh + 2.5), FY, zc],
    ['corridor, at the lobby', W.X(W.lobby), FY, zc],
    ['lobby', W.X(W.lobby), FY, W.Z(W.back - 0.8)],
    ['balcony', W.X(W.lobby), FY, W.Z(deep + 0.45)],
  );
  return { plan, W, H, T, E, cuts, wing, tower, route, bay: [wing.side < 0 ? BAYS - 1 - LOBBY_BAY : LOBBY_BAY, 3] };
}

/** block.js's shell, with a place and a number of its own to every face (interior.js: aZone). */
function zoned() {
  const m = shell();
  const zone = [];
  let now = [0, 0];
  const quad = m.quad;
  m.quad = (...corners) => {
    quad(...corners);
    for (let i = 0; i < 4; i++) zone.push(now[0], now[1]);
  };
  /** What follows is part of this place; `k` is the number its paint reads (a floor's half width, a door's ventilator and seed, 1 for a tiled wall or a pane seen from outside). */
  m.at = (place, k = 0) => {
    now = [place, k];
    return m;
  };
  m.k = (k) => {
    now = [now[0], k];
    return m;
  };
  m.finish = () => {
    const geometry = m.build();
    geometry.setAttribute('aZone', new THREE.Float32BufferAttribute(zone, 2));
    return geometry;
  };
  return m;
}

/** Everything inside, into `m`; what of it is the outside's plaster into `out` (hostelx.js's own shell); what stops a walker into `solid`. */
function build(m, out, solid, tubes, L) {
  const { W, H, T, E } = L;
  const random = mulberry(8808);
  const box = (x0, y0, z0, x1, y1, z1) => solid.push({ box: [Math.min(x0, x1), y0, Math.min(z0, z1), Math.max(x0, x1), y1, Math.max(z0, z1)] });
  /** A level floor: seen, and stood on. `walk` is the line people walk it by (x or z, and where) and how wide to either side. */
  const floor = (x0, z0, x1, z1, y, part, walk, under = true) => {
    const across = (x, z) => (walk.x !== undefined ? x - walk.x : z - walk.z);
    const along = (x, z) => (walk.x !== undefined ? z : x);
    m.k(walk.half);
    m.quad(...[[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => [x, y, z, across(x, z), along(x, z)]), part);
    m.k(0);
    if (under) m.quad(...[[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => [x, y - 0.15, z, x, z]), P.ceiling);
    box(x0, y - THICK, z0, x1, y, z1);
  };
  const ceiling = (x0, z0, x1, z1, y) => m.quad(...[[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => [x, y, z, x, z]), P.ceiling);
  /**
   * A wall from (ax, az) to (bx, bz) between y0 and y1, with openings in it: each [from, to, foot, head] in metres
   * along it and above y0. Seen from one side only; `behind` (1 or -1) is the side its thickness lies on, to the
   * left or the right of its run. No `behind`, no solid (a wall that only fills in over a door).
   */
  const wall = (ax, az, bx, bz, y0, y1, holes = [], behind = 0, k = 0, part = P.wall) => {
    const length = Math.hypot(bx - ax, bz - az);
    const [ux, uz] = [(bx - ax) / length, (bz - az) / length];
    const piece = (s0, s1, f, h) => {
      if (s1 - s0 < 1e-3 || h - f < 1e-3) return;
      m.k(k);
      m.quad([ax + ux * s0, y0 + f, az + uz * s0, s0, f], [ax + ux * s1, y0 + f, az + uz * s1, s1, f], [ax + ux * s1, y0 + h, az + uz * s1, s1, h], [ax + ux * s0, y0 + h, az + uz * s0, s0, h], part);
      m.k(0);
    };
    const block = (s0, s1) => {
      if (!behind || s1 - s0 < 1e-3) return;
      const [nx, nz] = [-uz * behind * 0.2, ux * behind * 0.2];
      const xs = [ax + ux * s0, ax + ux * s1, ax + ux * s0 + nx, ax + ux * s1 + nx];
      const zs = [az + uz * s0, az + uz * s1, az + uz * s0 + nz, az + uz * s1 + nz];
      box(Math.min(...xs), y0, Math.min(...zs), Math.max(...xs), y1, Math.max(...zs));
    };
    let from = 0;
    for (const [s0, s1, f, h] of [...holes].sort((p, q) => p[0] - q[0])) {
      piece(from, s0, 0, y1 - y0);
      block(from, s0);
      piece(s0, s1, 0, f);
      piece(s0, s1, h, y1 - y0);
      // (a window's sill stops a walker; a doorway does not)
      if (f > 0.4) block(s0, s1);
      from = s1;
    }
    piece(from, length, 0, y1 - y0);
    block(from, length);
  };
  /** A thing painted square on a wall: its middle on the floor line at (x, z), the way it looks (fx, fz), so wide and from y0 to y1. */
  const panel = (x, z, fx, fz, hw, y, y0, y1, part, cell, k = 0, off = 0.02) => {
    const [rx, rz] = [-fz, fx];
    const [px, pz] = [x + fx * off, z + fz * off];
    m.k(k);
    m.quad([px - rx * hw, y + y0, pz - rz * hw, -hw, y0], [px + rx * hw, y + y0, pz + rz * hw, hw, y0], [px + rx * hw, y + y1, pz + rz * hw, hw, y1], [px - rx * hw, y + y1, pz - rz * hw, -hw, y1], part, cell);
    m.k(0);
  };
  /** A room door shut in its frame, fanlight over it; `vent` 0 for a room behind, 2 for a dim place. */
  const door = (x, z, fx, fz, y, hw = DOOR_HW, vent = 0) => panel(x, z, fx, fz, hw, y, 0, DOOR_H, P.door, hw, vent + 0.05 + 0.9 * random());
  /** A window of panes painted on a wall, `wide` by `high`, its sill at y0. */
  const pane = (x, z, fx, fz, wide, y, y0, high, outside = 0) => {
    const [rx, rz] = [-fz, fx];
    const [px, pz] = [x + fx * 0.02, z + fz * 0.02];
    const corner = (u, v) => [px + rx * (u - wide / 2), y + y0 + v, pz + rz * (u - wide / 2), u, v];
    m.k(outside);
    m.quad(corner(0, 0), corner(wide, 0), corner(wide, high), corner(0, high), P.pane, Math.round(wide * 100) * 1000 + Math.round(high * 100));
    m.k(0);
  };
  /** A tube in its fitting, lying along (ux, uz), its middle at (x, y, z). Where each is, is kept: what walks in here is lit by them (`tubes`). */
  const tube = (x, y, z, ux, uz) => {
    tubes.push([x, y, z]);
    const [a, b] = [Math.abs(ux) * 0.6 + Math.abs(uz) * 0.022, Math.abs(uz) * 0.6 + Math.abs(ux) * 0.022];
    m.box(x - a - Math.abs(ux) * 0.06 - Math.abs(uz) * 0.03, y + 0.02, z - b - Math.abs(uz) * 0.06 - Math.abs(ux) * 0.03, x + a + Math.abs(ux) * 0.06 + Math.abs(uz) * 0.03, y + 0.07, z + b + Math.abs(uz) * 0.06 + Math.abs(ux) * 0.03, P.ceiling);
    m.box(x - a, y - 0.02, z - b, x + a, y + 0.02, z + b, P.tube);
  };
  const { X, Z: C } = W;
  const side = W.wing.side;
  const inner = W.wing.inner;

  // ---- the wing's corridor, top floor ----------------------------------------------------------------------------
  m.at(Z.corridor);
  const top = FY + CEIL;
  floor(X(-THICK), C(-HW - 0.09), X(W.end), C(HW + 0.09), FY, P.floor, { z: W.zc, half: HW }, false);
  ceiling(X(-THICK), C(-HW), X(W.end), C(HW), top);
  // a beam over every pier and one between, a tube under every other
  for (let a = NECK + PIER / 2; a < W.end - 0.3; a += W.unit / 2) m.box(X(a - 0.12), top - 0.32, C(-HW), X(a + 0.12), top, C(HW), P.ceiling);
  for (let j = 0; j < BAYS; j++) tube(X(W.mid(j)), top - 0.39, W.zc, 0, 1);
  const lobby = [W.lobby - 3, W.lobby + 3];
  const pairs = {
    [1]: Array.from({ length: BAYS }, (_, j) => W.mid(j)).filter((_, j) => j !== LOBBY_BAY),
    [-1]: Array.from({ length: BAYS - 1 }, (_, j) => W.mid(j) + W.unit / 2),
  };
  for (const across of [1, -1]) {
    const doors = pairs[across].flatMap((a) => [a - APART, a + APART]);
    const holes = doors.map((a) => [a + THICK - DOOR_HW, a + THICK + DOOR_HW, 0, DOOR_H]);
    if (across > 0) holes.push([lobby[0] + THICK, lobby[1] + THICK, 0, CEIL - 0.4]);
    // (the wall is laid from the hall outwards; its thickness lies away from the corridor)
    wall(X(-THICK), C(across * HW), X(W.end), C(across * HW), FY, top, holes, across * side * inner, 0);
    for (const a of doors) {
      const open = across < 0 && Math.abs(a - W.room.door) < 0.01;
      // the reveal, and the doorway seen square on, set back in it
      for (const e of [a - DOOR_HW, a + DOOR_HW]) m.quad([X(e), FY, C(across * HW), 0, 0], [X(e), FY, C(across * (HW + 0.07)), 0.07, 0], [X(e), FY + DOOR_H, C(across * (HW + 0.07)), 0.07, DOOR_H], [X(e), FY + DOOR_H, C(across * HW), 0, DOOR_H], P.frame);
      m.quad([X(a - DOOR_HW), FY + DOOR_H, C(across * HW), 0, 0], [X(a + DOOR_HW), FY + DOOR_H, C(across * HW), 1, 0], [X(a + DOOR_HW), FY + DOOR_H, C(across * (HW + 0.07)), 1, 0.07], [X(a - DOOR_HW), FY + DOOR_H, C(across * (HW + 0.07)), 0, 0.07], P.frame);
      if (open) panel(X(a), C(across * HW), 0, -across * inner, DOOR_HW, FY, 2.1, DOOR_H, P.door, DOOR_HW, 0.4, -0.07);
      else {
        door(X(a), C(across * (HW + 0.07)), 0, -across * inner, FY, DOOR_HW, 0);
        box(X(a - DOOR_HW), FY, C(across * (HW + 0.05)), X(a + DOOR_HW), FY + DOOR_H, C(across * (HW + 0.2)));
      }
      // what people leave at their doors
      if (!open && random() < 0.3) {
        const hue = random();
        const as = a - 0.2 + 0.25 * random();
        const cs = across * (HW - 0.16 - 0.1 * random());
        for (const o of [0, 0.12]) m.box(X(as + o), FY, C(cs), X(as + o + 0.085), FY + 0.022, C(cs - across * 0.24), P.plastic, hue);
      }
      if (!open && random() < 0.12) m.quad([X(a - 0.3), FY + 0.008, C(across * (HW - 0.02)), 0, 0], [X(a - 0.3), FY + 0.008, C(across * (HW - 0.44)), 0.42, 0], [X(a + 0.3), FY + 0.008, C(across * (HW - 0.44)), 0.42, 0.6], [X(a + 0.3), FY + 0.008, C(across * (HW - 0.02)), 0, 0.6], P.cloth, random());
    }
    // a switch box by each pair, a notice taped up by some
    for (const a of pairs[across]) {
      m.box(X(a - 0.09), FY + 1.32, C(across * (HW - 0.012)), X(a + 0.09), FY + 1.5, C(across * HW), P.plastic, 0.17);
      if (random() < 0.6) {
        const an = a + (random() < 0.5 ? -1 : 1) * (1.6 + 0.5 * random());
        const yn = FY + 1.35 + 0.3 * random();
        const c = C(across * (HW - 0.004));
        m.quad([X(an), yn, c, 0, 0], [X(an + 0.21), yn, c, 0.21, 0], [X(an + 0.21), yn + 0.3, c, 0.21, 0.3], [X(an), yn + 0.3, c, 0, 0.3], P.paper, random());
      }
    }
  }
  // a dustbin and a bucket where the sweeper leaves them, the extinguisher on its hook
  m.round(X(W.mid(4) + 2.1), C(-HW + 0.26), 0.17, FY, FY + 0.42, P.plastic, 0.4, 0, Math.PI * 2, 12);
  m.round(X(W.mid(1) - 1.9), C(HW - 0.24), 0.15, FY, FY + 0.3, P.plastic, 0.1, 0, Math.PI * 2, 12);
  m.round(X(W.mid(0) + 2.0), C(-HW + 0.09), 0.075, FY + 0.95, FY + 1.45, P.plastic, 0.7, 0, Math.PI * 2, 10);
  // the far end: the washrooms' doorway, shut (a guess: the walk shows it only from a distance)
  wall(X(W.end), C(-HW), X(W.end), C(HW), FY, top, [], -side * inner);
  door(X(W.end), W.zc, -side, 0, FY, 0.7, 2);
  // the wire door near the hall: a wooden frame to each leaf and mesh in it, a barred fanlight over both. One
  // leaf stands shut; the other is pushed open against the wall, as the walk leaves it
  {
    const x = X(W.mesh);
    const hw = HW - 0.1;
    for (const c of [-1, 1]) wall(x, C(c * HW), x, C(c * hw), FY, top, [], 0);
    wall(x, C(-hw), x, C(hw), FY + DOOR_H, top, [], 0);
    for (const c of [-1, 1]) box(x - 0.06, FY, C(c * HW), x + 0.06, FY + 2.2, C(c * (hw - 0.02)));
    m.quad([x, FY + 2.1, C(-hw), -hw, 2.1], [x, FY + 2.1, C(hw), hw, 2.1], [x, FY + DOOR_H, C(hw), hw, DOOR_H], [x, FY + DOOR_H, C(-hw), -hw, DOOR_H], P.mesh, hw);
    m.quad([x, FY, C(-hw), -hw, 0], [x, FY, C(0), 0, 0], [x, FY + 2.1, C(0), 0, 2.1], [x, FY + 2.1, C(-hw), -hw, 2.1], P.mesh, hw);
    box(x - 0.04, FY, C(-hw), x + 0.04, FY + 2.1, C(0.02));
    const [ex, ec] = [X(W.mesh - 0.86), hw - 0.12];
    m.quad([x, FY + 0.02, C(hw), 0, 0.02], [ex, FY + 0.02, C(ec), hw, 0.02], [ex, FY + 2.08, C(ec), hw, 2.08], [x, FY + 2.08, C(hw), 0, 2.08], P.mesh, hw);
    // (a leaf that stands open is as solid as one that is shut: to a walker, and to the eye behind him)
    box(x, FY, C(ec - 0.03), ex, FY + 2.1, C(HW));
  }

  // ---- the lobby off the corridor's lawn side, and the door to the balcony ----------------------------------------
  m.at(Z.lobby);
  {
    const [a0, a1] = lobby;
    const al = W.lobby;
    const dh = 0.75;
    floor(X(a0 - 0.09), C(HW + 0.09), X(a1 + 0.09), C(W.back), FY, P.floor, { x: X(al), half: 3 }, false);
    floor(X(al - dh), C(W.back), X(al + dh), C(W.recess), FY, P.floor, { x: X(al), half: 3 }, false);
    ceiling(X(a0), C(HW), X(a1), C(W.back), top);
    m.box(X(a0), top - 0.4, C(HW - 0.12), X(a1), top, C(HW + 0.12), P.ceiling);
    wall(X(a0), C(HW), X(a0), C(W.back), FY, top, [], side * inner);
    wall(X(a1), C(HW), X(a1), C(W.back), FY, top, [], -side * inner);
    wall(X(a0), C(W.back), X(a1), C(W.back), FY, top, [[al - dh - a0, al + dh - a0, 0, 2.1]], side * inner);
    // the doorway through the wall's thickness, its fanlight of panes as wide as the bay, a narrow window either side
    for (const e of [-dh, dh]) m.quad([X(al + e), FY, C(W.back), 0, 0], [X(al + e), FY, C(W.recess), 0.25, 0], [X(al + e), FY + 2.1, C(W.recess), 0.25, 2.1], [X(al + e), FY + 2.1, C(W.back), 0, 2.1], P.frame);
    m.quad([X(al - dh), FY + 2.1, C(W.back), 0, 0], [X(al + dh), FY + 2.1, C(W.back), 1.5, 0], [X(al + dh), FY + 2.1, C(W.recess), 1.5, 0.25], [X(al - dh), FY + 2.1, C(W.recess), 0, 0.25], P.frame);
    const lights = [[0, 2.92, 2.2, 0.58], [-1.21, 0.6, 0.95, 1.15], [1.21, 0.6, 0.95, 1.15]];
    for (const [da, wide, y0, high] of lights) pane(X(al + da), C(W.back), 0, -inner, wide, FY, y0, high);
    // the two leaves, hinged at the jambs: one swung in to the wall, one standing half open
    for (const [e, swing] of [[-1, 1.42], [1, 1.2]]) {
      const ha = al + e * (dh - 0.03);
      const ea = ha + e * Math.cos(swing) * 0.72;
      const ec = W.back - 0.02 - Math.sin(swing) * 0.72;
      for (const [o, flip] of [[0, 1], [0.035, -1]]) {
        const [oa, oc] = [-e * o * Math.sin(swing), -o * Math.cos(swing)];
        m.quad([X(ha + oa), FY + 0.02, C(W.back - 0.02 + oc), -0.36 * flip, 0.02], [X(ea + oa), FY + 0.02, C(ec + oc), 0.36 * flip, 0.02], [X(ea + oa), FY + 2.08, C(ec + oc), 0.36 * flip, 2.08], [X(ha + oa), FY + 2.08, C(W.back - 0.02 + oc), -0.36 * flip, 2.08], P.leaf, 0.36);
      }
      box(X(ha), FY, C(W.back - 0.02), X(ea + e * 0.04), FY + 2.1, C(ec));
    }
    // meter boards and a notice on the outer side wall, a switch plate and a tube on the other, a bin in the corner
    for (const [c, k] of [[1.75, 0.17], [2.25, 0.56]]) m.box(X(a1 - 0.05), FY + 1.35, C(c), X(a1), FY + 1.75, C(c + 0.42), P.plastic, k);
    m.quad([X(a1 - 0.006), FY + 1.4, C(2.9), 0, 0], [X(a1 - 0.006), FY + 1.4, C(3.11), 0.21, 0], [X(a1 - 0.006), FY + 1.7, C(3.11), 0.21, 0.3], [X(a1 - 0.006), FY + 1.7, C(2.9), 0, 0.3], P.paper, 0.3);
    m.box(X(a0), FY + 1.3, C(2.2), X(a0 + 0.02), FY + 1.52, C(2.36), P.plastic, 0.17);
    tube(X(a0 + 0.06), FY + 2.5, C(2.3), 0, 1);
    m.round(X(a1 - 0.35), C(W.back - 0.35), 0.2, FY, FY + 0.52, P.plastic, 0.4, 0, Math.PI * 2, 12);
    box(X(a1 - 0.6), FY, C(W.back - 0.6), X(a1 - 0.1), FY + 0.52, C(W.back - 0.1));

    // ---- the balcony: the outside's own slab and bowed lip; here its back wall, a rail, and what stands on it ----
    // the back wall's outer face is the bay's own plaster, round the doorway
    const strip = (b0, b1, y0, y1) => out.quad([X(al + b0), FY + y0, C(W.recess), b0, y0], [X(al + b1), FY + y0, C(W.recess), b1, y0], [X(al + b1), FY + y1, C(W.recess), b1, y1], [X(al + b0), FY + y1, C(W.recess), b0, y1], OUT.cheek, 0.44);
    strip(-W.bay / 2, -dh, 0, STOREY);
    strip(dh, W.bay / 2, 0, STOREY);
    strip(-dh, dh, 2.1, STOREY);
    m.at(Z.terrace);
    box(X(al - W.bay / 2), FY - THICK, C(W.recess), X(al + W.bay / 2), FY, C(W.deep + BOW));
    for (const [da, wide, y0, high] of lights) pane(X(al + da), C(W.recess), 0, inner, wide, FY, y0, high, 1);
    for (const e of [-1, 1]) {
      box(X(al + e * dh), FY, C(W.back), X(al + e * (W.bay / 2 + 0.3)), top, C(W.recess));
      // (the piers either side of the bay)
      box(X(al + e * W.bay / 2), FY - 1, C(W.recess), X(al + e * (W.bay / 2 + 0.3)), top, C(W.deep + BOW));
    }
    const steps = 9;
    const lip = (t) => [al - W.bay / 2 + W.bay * t, W.deep + BOW * Math.sin(Math.PI * t) ** 0.7];
    for (let i = 0; i < steps; i++) {
      const [pa, pc] = lip(i / steps);
      const [qa, qc] = lip((i + 1) / steps);
      // the lip stops a walker, and on it a pipe rail on short posts
      box(X(pa), FY - 1, C(Math.min(pc, qc) - 0.14), X(qa), FY + 1.2, C(Math.max(pc, qc) + 0.1));
      m.quad([X(pa), FY + 1.13, C(pc - 0.065), 0, 0], [X(qa), FY + 1.13, C(qc - 0.065), 0.4, 0], [X(qa), FY + 1.18, C(qc - 0.065), 0.4, 0.05], [X(pa), FY + 1.18, C(pc - 0.065), 0, 0.05], P.rail);
      m.quad([X(pa), FY + 1.18, C(pc - 0.09), 0, 0], [X(qa), FY + 1.18, C(qc - 0.09), 0.4, 0], [X(qa), FY + 1.18, C(qc - 0.04), 0.4, 0.05], [X(pa), FY + 1.18, C(pc - 0.04), 0, 0.05], P.rail);
      if (i % 2 === 1) m.box(X(pa) - 0.02, FY + 0.98, C(pc - 0.065) - 0.02, X(pa) + 0.02, FY + 1.15, C(pc - 0.065) + 0.02, P.rail);
    }
    // the water cooler against the outer cheek, the purifier over it, a mug on its lid; a wheeled bin against the
    // other; a bucket upside down on the lip
    const ca = al + W.bay / 2;
    m.box(X(ca - 0.67), FY, C(W.recess + 0.04), X(ca - 0.02), FY + 1.22, C(W.recess + 0.68), P.steel);
    box(X(ca - 0.67), FY, C(W.recess + 0.04), X(ca - 0.02), FY + 1.22, C(W.recess + 0.68));
    m.box(X(ca - 0.2), FY + 1.5, C(W.recess + 0.16), X(ca), FY + 1.98, C(W.recess + 0.52), P.plastic, 0.17);
    m.round(X(ca - 0.5), C(W.recess + 0.3), 0.045, FY + 1.22, FY + 1.33, P.plastic, 0.4, 0, Math.PI * 2, 8);
    const ba = al - W.bay / 2;
    m.box(X(ba + 0.04), FY, C(W.recess + 0.06), X(ba + 0.52), FY + 0.92, C(W.recess + 0.6), P.plastic, 0.1);
    box(X(ba + 0.04), FY, C(W.recess + 0.06), X(ba + 0.52), FY + 0.92, C(W.recess + 0.6));
    const [ua, uc] = lip(0.22);
    m.round(X(ua), C(uc - 0.07), 0.13, FY + 0.98, FY + 1.24, P.plastic, 0.4, 0, Math.PI * 2, 10);
    m.disc(X(ua), C(uc - 0.07), 0.13, FY + 1.24, P.plastic, 0.4, 0, Math.PI * 2, 10);
  }

  // ---- the room that stands open -----------------------------------------------------------------------------------
  m.at(Z.room);
  {
    const { a0, a1, c0, c1, door: da } = W.room;
    floor(X(a0), C(-HW - 0.09), X(a1), C(c1), FY, P.floor, { z: C((c0 + c1) / 2), half: 1.3 }, false);
    ceiling(X(a0), C(c0), X(a1), C(c1), top);
    wall(X(a0), C(c0), X(a0), C(c1), FY, top, [], side * inner);
    wall(X(a1), C(c0), X(a1), C(c1), FY, top, [], -side * inner);
    wall(X(a0), C(c0), X(a1), C(c0), FY, top, [[da - DOOR_HW - a0, da + DOOR_HW - a0, 0, DOOR_H]], 0);
    wall(X(a0), C(c1), X(a1), C(c1), FY, top, [], -side * inner);
    // its window to the balcony: a wooden frame in three lights, the day beyond
    const wa = (a0 + a1) / 2 - 0.65;
    m.quad([X(wa), FY + 0.95, C(c1 + 0.02), 0, 0], [X(wa + 1.3), FY + 0.95, C(c1 + 0.02), 1.3, 0], [X(wa + 1.3), FY + 2.25, C(c1 + 0.02), 1.3, 1.3], [X(wa), FY + 2.25, C(c1 + 0.02), 0, 1.3], P.window);
    // the door swung in; a bed with a striped sheet and a pillow, a table under the window, a bag, a shirt on a nail
    m.quad([X(da + DOOR_HW - 0.05), FY + 0.02, C(c0), -0.42, 0.02], [X(da + DOOR_HW + 0.2), FY + 0.02, C(c0 - 0.8), 0.42, 0.02], [X(da + DOOR_HW + 0.2), FY + 2.08, C(c0 - 0.8), 0.42, 2.08], [X(da + DOOR_HW - 0.05), FY + 2.08, C(c0), -0.42, 2.08], P.leaf, 0.42);
    box(X(da + DOOR_HW - 0.08), FY, C(c0), X(da + DOOR_HW + 0.23), FY + 2.1, C(c0 - 0.8));
    m.box(X(a0 + 0.05), FY, C(c1 + 0.08), X(a0 + 0.95), FY + 0.42, C(c1 + 2.0), P.wood, 0.3);
    m.box(X(a0 + 0.07), FY + 0.42, C(c1 + 0.1), X(a0 + 0.93), FY + 0.54, C(c1 + 1.98), P.cloth, 0.63);
    m.box(X(a0 + 0.15), FY + 0.54, C(c1 + 0.14), X(a0 + 0.85), FY + 0.64, C(c1 + 0.6), P.cloth, 0.05);
    box(X(a0), FY, C(c1), X(a0 + 0.95), FY + 0.6, C(c1 + 2.0));
    m.box(X(a1 - 1.25), FY + 0.72, C(c1 + 0.06), X(a1 - 0.1), FY + 0.76, C(c1 + 0.66), P.wood, 0.7);
    for (const [u, v] of [[1.23, 0.08], [0.14, 0.08], [1.23, 0.6], [0.14, 0.6]]) m.box(X(a1 - u), FY, C(c1 + v), X(a1 - u + 0.04), FY + 0.72, C(c1 + v + 0.04), P.wood, 0.7);
    box(X(a1 - 1.25), FY, C(c1), X(a1 - 0.1), FY + 0.76, C(c1 + 0.66));
    m.box(X(a1 - 0.9), FY + 0.76, C(c1 + 0.2), X(a1 - 0.5), FY + 0.8, C(c1 + 0.5), P.paper, 0.4);
    m.box(X(a1 - 0.45), FY, C(c0 - 0.6), X(a1 - 0.08), FY + 0.5, C(c0 - 0.14), P.cloth, 0.3);
    const sc = C((c0 + c1) / 2);
    m.quad([X(a1 - 0.012), FY + 1.1, sc - 0.25, 0, 0], [X(a1 - 0.012), FY + 1.1, sc + 0.25, 0.5, 0], [X(a1 - 0.012), FY + 1.85, sc + 0.25, 0.5, 0.75], [X(a1 - 0.012), FY + 1.85, sc - 0.25, 0, 0.75], P.cloth, 0.25);
  }

  // ---- the spine's hall, on every floor: a walk either side of a long well, windows down both walls ---------------
  m.at(Z.hall);
  const s = H.s;
  const zs = (a, b) => [Math.min(a, b), Math.max(a, b)];
  const [hz0, hz1] = zs(H.head, H.jog - s * THICK);
  const [lz0, lz1] = zs(H.jog - s * THICK, H.end);
  // (the link's other wall is the wide part's, or steps in from it)
  const lx0 = H.east ? H.x0 : H.xl0;
  const lx1 = H.east ? H.xl1 : H.x1;
  const mouth = [W.zc - HW, W.zc + HW];
  // what is painted shut along the hall: the other wings' wire doors (their corridors lit behind them), the
  // other towers' doors, the mess's. Each [x, z, fx, fz, kind]
  const shut = [];
  for (const w of L.plan.wings) {
    if (w === W.wing) continue;
    const z = Math.min(Math.max((w.za + w.zb) / 2, Math.min(H.head, H.end) + 1.4), Math.max(H.head, H.end) - 1.4);
    const far = (z - H.jog) * s > 0;
    shut.push([w.side < 0 ? (far ? lx0 : H.x0) : far ? lx1 : H.x1, z, -w.side, 0, 'mesh']);
  }
  for (const t of L.plan.towers) if (t !== T.tower) shut.push([t.side < 0 ? H.x0 : H.x1, (t.za + t.zb) / 2, -t.side, 0, 'door']);
  shut.push([(H.x0 + H.x1) / 2, H.head, 0, s, 'door']);
  FLOORS.forEach((y, f) => {
    const up = y + CEIL;
    const walk = { x: H.walk, half: 2.2 };
    const well = f > 0 ? H.well : null;
    // the floor, round the well
    if (well) {
      floor(H.x0, hz0, well.x0, hz1, y, P.kota, walk);
      floor(well.x1, hz0, H.x1, hz1, y, P.kota, { x: (well.x1 + H.x1) / 2, half: (H.x1 - well.x1) / 2 });
      floor(well.x0, hz0, well.x1, well.z0, y, P.kota, walk);
      floor(well.x0, well.z1, well.x1, hz1, y, P.kota, walk);
      // its parapet, the slab's edge under it, and a rail on short posts
      for (const [x0, z0, x1, z1] of [[well.x0 - 0.2, well.z0 - 0.2, well.x0, well.z1 + 0.2], [well.x1, well.z0 - 0.2, well.x1 + 0.2, well.z1 + 0.2], [well.x0, well.z0 - 0.2, well.x1, well.z0], [well.x0, well.z1, well.x1, well.z1 + 0.2]]) {
        m.box(x0, y - THICK, z0, x1, y + 0.95, z1, P.wall, 0.3);
        box(x0, y, z0, x1, y + 1.15, z1);
        const lying = x1 - x0 > z1 - z0;
        const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
        m.box(lying ? x0 : cx - 0.03, y + 1.06, lying ? cz - 0.03 : z0, lying ? x1 : cx + 0.03, y + 1.12, lying ? cz + 0.03 : z1, P.rail);
        const long = lying ? x1 - x0 : z1 - z0;
        for (let d = 0.3; d < long; d += 1.6) m.box(lying ? x0 + d - 0.02 : cx - 0.02, y + 0.95, lying ? cz - 0.02 : z0 + d - 0.02, lying ? x0 + d + 0.02 : cx + 0.02, y + 1.06, lying ? cz + 0.02 : z0 + d + 0.02, P.rail);
      }
    } else floor(H.x0, hz0, H.x1, hz1, y, P.kota, walk);
    floor(lx0, lz0, lx1, lz1, y, P.kota, { x: (lx0 + lx1) / 2, half: (lx1 - lx0) / 2 });
    if (f === 3) {
      ceiling(H.x0, hz0, H.x1, hz1, up);
      ceiling(lx0, lz0, lx1, lz1, up);
    }
    // beams across, and a tube under every third over the walk
    for (let z = H.head + s * 3.6, n = 0; (H.end - z) * s > 1; z += s * 3.4, n++) {
      const inLink = (z - H.jog) * s > -THICK;
      const [x0, x1] = inLink ? [lx0, lx1] : [H.x0, H.x1];
      const under = f === 3 ? up : FLOORS[f + 1] - 0.15;
      if (f === 3 || inLink || !H.well || z < H.well.z0 - 0.3 || z > H.well.z1 + 0.3) m.box(x0, under - 0.3, z - 0.12, x1, under, z + 0.12, P.ceiling);
      else {
        m.box(x0, under - 0.3, z - 0.12, H.well.x0 - 0.2, under, z + 0.12, P.ceiling);
        m.box(H.well.x1 + 0.2, under - 0.3, z - 0.12, x1, under, z + 0.12, P.ceiling);
      }
      if (n % 3 === 0) tube(H.walk + 0.5, under - 0.37, z, 1, 0);
    }
    // the walls. The two long ones, each in two runs where the link steps in; windows where nothing else is
    const runs = [
      [H.x0, hz0, H.x0, hz1, 1],
      [H.x1, hz0, H.x1, hz1, -1],
      [lx0, lz0, lx0, lz1, 1],
      [lx1, lz0, lx1, lz1, -1],
    ];
    for (const [x, za, , zb, fx] of runs) {
      const holes = [];
      // the wing's corridor comes in through this wall on the top floor, the stair through that one on every floor
      if (f === 3 && Math.abs(x - (side < 0 ? H.x0 : H.x1)) < 0.01 && mouth[0] > za && mouth[1] < zb) holes.push([mouth[0] - za, mouth[1] - za, 0, CEIL]);
      if (Math.abs(x - (T.side > 0 ? lx1 : lx0)) < 0.01 && T.cz > za && T.cz < zb) holes.push([T.cz - 1.2 - za, T.cz + 1.2 - za, 0, 2.5]);
      wall(x, za, x, zb, y, up, holes, fx, 1);
      const taken = [...holes.map(([a, b]) => [za + a, za + b]), ...shut.filter((d) => Math.abs(d[0] - x) < 0.01).map((d) => [d[1] - 1.1, d[1] + 1.1])];
      if (f < 3 && Math.abs(x - (side < 0 ? H.x0 : H.x1)) < 0.01 && mouth[0] > za && mouth[1] < zb) {
        taken.push([mouth[0] - 0.2, mouth[1] + 0.2]);
        panel(x, W.zc, fx, 0, HW - 0.1, y, 0, DOOR_H, P.mesh, HW - 0.1, 1);
      }
      for (let z = za + 1.7; z < zb - 0.8; z += 3.4) if (!taken.some(([a, b]) => z + 0.7 > a && z - 0.7 < b)) pane(x, z, fx, 0, 1.1, y, 0.95, 1.4);
    }
    // the step between the wide part and the link, and the two ends
    if (Math.abs(lx1 - H.x1) > 0.1) wall(lx1, H.jog - s * THICK, H.x1, H.jog - s * THICK, y, up, [], s, 1);
    if (Math.abs(lx0 - H.x0) > 0.1) wall(H.x0, H.jog - s * THICK, lx0, H.jog - s * THICK, y, up, [], s, 1);
    wall(H.x0, H.head, H.x1, H.head, y, up, [], -s, 1);
    for (const dx of [-3.4, 3.4]) pane((H.x0 + H.x1) / 2 + dx, H.head, 0, s, 1.1, y, 0.95, 1.4);
    wall(lx0, H.end, lx1, H.end, y, up, f === 0 ? [[E.gap.x0 - lx0, E.gap.x1 - lx0, 0, E.gap.high - y]] : [], s, 1);
    if (f > 0) for (const x of [lx0 + 1.6, lx1 - 1.6]) pane(x, H.end, 0, -s, 1.1, y, 0.95, 1.4);
    for (const [x, z, fx, fz, kind] of shut) {
      if (kind === 'mesh') panel(x, z, fx, fz, HW - 0.1, y, 0, DOOR_H, P.mesh, HW - 0.1, 1);
      else door(x, z, fx, fz, y, 0.5, 2);
    }
    // an extinguisher by the wing's door
    m.round((side < 0 ? H.x0 + 0.09 : H.x1 - 0.09), mouth[1] + 0.8, 0.075, y + 0.95, y + 1.45, P.plastic, 0.7, 0, Math.PI * 2, 10);
    // the corridor's mouth through the wall's thickness is the corridor's own; the stair's doorway is here
    const sx = T.side > 0 ? lx1 : lx0;
    for (const z of [T.cz - 1.2, T.cz + 1.2]) m.quad([sx, y, z, 0, 0], [T.xa + T.side * 0.02, y, z, THICK, 0], [T.xa + T.side * 0.02, y + 2.5, z, THICK, 2.5], [sx, y + 2.5, z, 0, 2.5], P.frame);
    m.quad([sx, y + 2.5, T.cz - 1.2, 0, 0], [T.xa + T.side * 0.02, y + 2.5, T.cz - 1.2, THICK, 0], [T.xa + T.side * 0.02, y + 2.5, T.cz + 1.2, THICK, 2.4], [sx, y + 2.5, T.cz + 1.2, 0, 2.4], P.frame);
  });

  // ---- the stair tower: a landing to each floor, two flights and a half landing in the round between ---------------
  m.at(Z.stair);
  {
    const ts = T.side;
    const sx = ts > 0 ? lx1 : lx0;
    const high = FY + CEIL;
    const half = Math.sqrt(T.r ** 2 - (T.half - T.cx) ** 2);
    // its walls: two straight sides, the round, and the wall its doorways are in
    wall(T.xa, T.za, T.cx, T.za, 0, high, [], -ts);
    wall(T.xa, T.zb, T.cx, T.zb, 0, high, [], ts);
    const [a0, a1] = ts > 0 ? [-Math.PI / 2, Math.PI / 2] : [Math.PI / 2, (3 * Math.PI) / 2];
    m.round(T.cx, T.cz, T.r, 0, high, P.wall, 0.4, a0, a1, 16, true);
    for (let i = 0; i < 16; i++) {
      const [ta, tb] = [a0 + ((a1 - a0) * i) / 16, a0 + ((a1 - a0) * (i + 1)) / 16];
      const [px, pz, qx, qz] = [T.cx + Math.cos(ta) * (T.r + 0.1), T.cz + Math.sin(ta) * (T.r + 0.1), T.cx + Math.cos(tb) * (T.r + 0.1), T.cz + Math.sin(tb) * (T.r + 0.1)];
      box(Math.min(px, qx) - 0.1, 0, Math.min(pz, qz) - 0.1, Math.max(px, qx) + 0.1, high, Math.max(pz, qz) + 0.1);
    }
    FLOORS.forEach((y, f) => {
      const foot = f ? y : 0;
      wall(T.xa + ts * 0.02, T.za, T.xa + ts * 0.02, T.zb, foot, f < 3 ? FLOORS[f + 1] : high, [[T.cz - 1.2 - T.za, T.cz + 1.2 - T.za, y - foot, y - foot + 2.5]], 0);
    });
    ceiling(T.xa, T.za, T.cx, T.zb, high);
    m.disc(T.cx, T.cz, T.r, high, P.ceiling, 0, a0, a1, 16, true);
    // the square column where the two flights part, and the wall of air between them that no one walks through
    m.box(T.land - 0.15, 0, T.cz - 0.15, T.land + 0.15, high, T.cz + 0.15, P.wall, 0.2);
    box(Math.min(T.land, T.half) - 0.15, 0, T.cz - 0.2, Math.max(T.land, T.half), high, T.cz + 0.2);
    const flights = { up: [T.cz + 0.25, T.cz + 2.2], down: [T.cz - 2.2, T.cz - 0.25] };
    FLOORS.forEach((y, f) => {
      // the landing (the ground's is the whole floor of the tower), a tube over the doorway, a window in the round
      if (f === 0) {
        floor(sx, T.za, T.cx, T.zb, y, P.floor, { z: T.cz, half: 2.3 }, false);
        m.k(2.3);
        m.disc(T.cx, T.cz, T.r, y, P.floor, 0, a0, a1, 16);
        m.k(0);
        box(T.cx, y - THICK, T.cz - 1.6, T.cx + ts * T.r, y, T.cz + 1.6);
      }
      else floor(sx, T.za, T.land, T.zb, y, P.floor, { z: T.cz, half: 2.3 });
      tube(T.xa + ts * 0.1, y + 2.62, T.cz, 0, 1);
      pane(T.cx + ts * (T.r - 0.05), T.cz, -ts, 0, 0.72, y === PLINTH ? 0 : y, 1.04, 1.44);
      if (f === 3) {
        // the flight that goes on to the roof is behind a locked gate (a guess: the walk shows it going up, not where to)
        wall(T.land, flights.up[0], T.land, T.zb, y, high, [], -ts);
        panel(T.land, (flights.up[0] + T.zb) / 2, -ts, 0, 0.85, y, 0, 2.3, P.mesh, 0.85, 0);
        return;
      }
      const next = FLOORS[f + 1];
      const mid = (y + next) / 2;
      // the half landing, in the round
      const n = 8;
      for (let i = 0; i < n; i++) {
        const [za, zb] = [T.cz - half + (2 * half * i) / n, T.cz - half + (2 * half * (i + 1)) / n];
        const reach = (z) => T.cx + ts * Math.sqrt(Math.max(0, T.r ** 2 - (z - T.cz) ** 2));
        m.k(2.2);
        m.quad([T.half, mid, za, za - T.cz, T.half], [reach(za), mid, za, za - T.cz, reach(za)], [reach(zb), mid, zb, zb - T.cz, reach(zb)], [T.half, mid, zb, zb - T.cz, T.half], P.floor);
        m.k(0);
        m.quad([T.half, mid - 0.15, za, T.half, za], [reach(za), mid - 0.15, za, reach(za), za], [reach(zb), mid - 0.15, zb, reach(zb), zb], [T.half, mid - 0.15, zb, T.half, zb], P.ceiling);
      }
      box(T.half, mid - 0.2, T.cz - half, T.cx + ts * T.r, mid, T.cz + half);
      // the two flights: ten risers each, the first going out from the landing, the second coming back above it
      for (const [which, from, to, x0, x1] of [['up', y, mid, T.land, T.half], ['down', mid, next, T.half, T.land]]) {
        const [z0, z1] = flights[which];
        const rise = (to - from) / 10;
        const run = (x1 - x0) / 9;
        m.k(0.97);
        for (let i = 0; i < 10; i++) {
          const x = x0 + run * i;
          m.quad([x, from + rise * i, z0, z0 - (z0 + z1) / 2, 0], [x, from + rise * i, z1, z1 - (z0 + z1) / 2, 0], [x, from + rise * (i + 1), z1, z1 - (z0 + z1) / 2, rise], [x, from + rise * (i + 1), z0, z0 - (z0 + z1) / 2, rise], P.step);
          if (i < 9) m.quad([x, from + rise * (i + 1), z0, z0 - (z0 + z1) / 2, x], [x + run, from + rise * (i + 1), z0, z0 - (z0 + z1) / 2, x + run], [x + run, from + rise * (i + 1), z1, z1 - (z0 + z1) / 2, x + run], [x, from + rise * (i + 1), z1, z1 - (z0 + z1) / 2, x], P.step);
        }
        m.k(0);
        // what is under it, its string on the open side, a rail on thin balusters
        m.quad([x0, from - 0.16, z0, x0, z0], [x1, to - 0.16, z0, x1, z0], [x1, to - 0.16, z1, x1, z1], [x0, from - 0.16, z1, x0, z1], P.ceiling);
        const zi = which === 'up' ? z0 : z1;
        m.quad([x0, from - 0.16, zi, 0, 0], [x1, to - 0.16, zi, 2.5, 0], [x1, to + 0.02, zi, 2.5, 0.2], [x0, from + 0.02, zi, 0, 0.2], P.wall, 0.6);
        m.quad([x0, from + 0.92, zi, 0, 0], [x1, to + 0.92, zi, 2.5, 0], [x1, to + 0.98, zi, 2.5, 0.06], [x0, from + 0.98, zi, 0, 0.06], P.rail);
        for (let i = 0; i < 9; i++) {
          const x = x0 + run * (i + 0.5);
          const yb = from + rise * (i + 1);
          m.quad([x - 0.012, yb, zi, 0, 0], [x + 0.012, yb, zi, 0.024, 0], [x + 0.012, yb + 0.86, zi, 0.024, 0.86], [x - 0.012, yb + 0.86, zi, 0, 0.86], P.line);
        }
        solid.push({ ramp: [x0, from, x1, to, z0, z1] });
      }
    });
  }

  // ---- the entrance hall, behind the porch ---------------------------------------------------------------------------
  m.at(Z.entry);
  {
    const y = PLINTH;
    const up = y + CEIL;
    const { door: d, gap } = E;
    const [z0, z1] = zs(E.front, E.back);
    floor(E.x0, z0, E.x1, z1, y, P.kota, { x: d.x, half: 3 }, false);
    ceiling(E.x0, z0, E.x1, z1, up);
    for (let x = E.x0 + 2.95; x < E.x1 - 1; x += 2.95) m.box(x - 0.12, up - 0.3, z0, x + 0.12, up, z1, P.ceiling);
    for (const dx of [-2.95, 2.95]) tube(d.x + dx, up - 0.37, (z0 + z1) / 2, 0, 1);
    wall(E.x0, z0, E.x0, z1, y, up, [], 1, 1);
    wall(E.x1, z0, E.x1, z1, y, up, [], -1, 1);
    wall(E.x0, E.front, E.x1, E.front, y, up, [[d.x - d.hw - E.x0, d.x + d.hw - E.x0, 0, d.high - y]], s, 1);
    wall(E.x0, E.back, E.x1, E.back, y, up, [[gap.x0 - E.x0, gap.x1 - E.x0, 0, gap.high - y]], -s, 1);
    // the two doorways through their walls: floor, jambs and soffit; a step up from the porch
    for (const [x0, x1, za, zb, high] of [[d.x - d.hw, d.x + d.hw, E.front, d.z, d.high], [gap.x0, gap.x1, E.back, H.end, gap.high]]) {
      const [a, b] = zs(za, zb);
      floor(x0, a, x1, b, y, P.kota, { x: (x0 + x1) / 2, half: (x1 - x0) / 2 }, false);
      for (const x of [x0, x1]) m.quad([x, y, a, 0, 0], [x, y, b, b - a, 0], [x, high, b, b - a, high - y], [x, high, a, 0, high - y], P.frame);
      m.quad([x0, high, a, 0, 0], [x1, high, a, x1 - x0, 0], [x1, high, b, x1 - x0, b - a], [x0, high, b, 0, b - a], P.frame);
    }
    m.quad([d.x - d.hw, 0, d.z, 0, 0], [d.x + d.hw, 0, d.z, 2 * d.hw, 0], [d.x + d.hw, y, d.z, 2 * d.hw, y], [d.x - d.hw, y, d.z, 0, y], P.step);
    // the doors: a fixed glazed light either side, and the two leaves between them standing open into the hall
    // (each light is two panes back to back, one to be seen from the hall and one from the porch: `pane` sets each
    // 2 cm out the way it faces, and must be left to. Both in the one plane, they flickered one through the other)
    for (const e of [-1, 1]) {
      for (const [fz, outside] of [[-s, 0], [s, 1]]) pane(d.x + e * 1.65, d.z - s * 0.15, 0, fz, 1.1, y, 0, d.high - y, outside);
      box(d.x + e * 1.1, 0, d.z - s * 0.2, d.x + e * d.hw, d.high, d.z - s * 0.1);
      const hx = d.x + e * 1.08;
      m.quad([hx, y + 0.02, E.front, -0.5, 0.02], [hx + e * 0.12, y + 0.02, E.front - s * 1.0, 0.5, 0.02], [hx + e * 0.12, d.high - 0.04, E.front - s * 1.0, 0.5, 2.5], [hx, d.high - 0.04, E.front, -0.5, 2.5], P.leaf, 0.5);
      box(hx - e * 0.03, y, E.front, hx + e * 0.15, d.high, E.front - s * 1.0);
    }
    // the guard's table and bench, a notice board with its sheets, two office doors, a dustbin
    const tz = E.front - s * 2.2;
    m.box(E.x1 - 2.6, y + 0.72, Math.min(tz, tz - s * 0.7), E.x1 - 1.3, y + 0.76, Math.max(tz, tz - s * 0.7), P.wood, 0.7);
    for (const [dx, dz] of [[2.58, 0.02], [1.34, 0.02], [2.58, 0.66], [1.34, 0.66]]) m.box(E.x1 - dx, y, tz - s * dz - 0.02, E.x1 - dx + 0.04, y + 0.72, tz - s * dz + 0.02, P.wood, 0.7);
    box(E.x1 - 2.6, y, Math.min(tz, tz - s * 0.7), E.x1 - 1.3, y + 0.76, Math.max(tz, tz - s * 0.7));
    m.box(E.x1 - 0.5, y + 0.4, tz - 1.0, E.x1 - 0.1, y + 0.45, tz + 1.0, P.wood, 0.3);
    box(E.x1 - 0.5, y, tz - 1.0, E.x1 - 0.1, y + 0.45, tz + 1.0);
    const bz = (z0 + z1) / 2;
    m.box(E.x0, y + 1.1, bz - 1.0, E.x0 + 0.03, y + 2.0, bz + 1.0, P.wood, 0.5);
    for (let i = 0; i < 5; i++) {
      const [pz, py] = [bz - 0.85 + i * 0.36 + 0.06 * random(), y + 1.3 + 0.25 * random()];
      m.quad([E.x0 + 0.036, py, pz, 0, 0], [E.x0 + 0.036, py, pz + 0.21, 0.21, 0], [E.x0 + 0.036, py + 0.3, pz + 0.21, 0.21, 0.3], [E.x0 + 0.036, py + 0.3, pz, 0, 0.3], P.paper, random());
    }
    for (const dz of [-3.2, 3.2]) door(E.x1, bz + dz, -1, 0, y, 0.5, 2);
    door(E.x0, bz + s * 3.8, 1, 0, y, 0.5, 2);
    m.round(E.x0 + 0.35, E.front - s * 0.5, 0.2, y, y + 0.52, P.plastic, 0.4, 0, Math.PI * 2, 12);
  }
}

/** The page's words for the interior shader (h8/interior.js): where a place is, its light, its floor's shine. */
function words(L) {
  const { W, H, T, E } = L;
  const f = (n) => glsl(Math.round(n * 1000) / 1000);
  const head = /* glsl */ `
const float ST = ${f(STOREY)};
const float FY = ${f(FY)};
const float ROOT = ${f(W.wing.root)};
const float SIDE = ${f(W.wing.side)};
const float ZC = ${f(W.zc)};
const float INNER = ${f(W.wing.inner)};
const float UNIT = ${f(W.unit)};
const float C0 = ${f(W.mid(0))};
const float AL = ${f(W.lobby)};
const float BAYW = ${f(W.bay)};
const float CR = ${f(W.recess)};
const float CF = ${f(W.deep)};
const vec3 TUBE = vec3(0.78, 0.95, 1.05);

// Along the wing from its root, up, and across it from its middle towards the lawn.
vec3 inWing(vec3 p) {
  return vec3((p.x - ROOT) * SIDE, p.y, (p.z - ZC) * INNER);
}
// The middle of the nearest room door along the corridor's wall on the side of c.
float doorAt(float a, float c) {
  float o = c > 0.0 ? C0 : C0 + UNIT * 0.5;
  float pair = clamp(floor((a - o) / UNIT + 0.5), 0.0, c > 0.0 ? 5.0 : 4.0) * UNIT + o;
  return pair + sign(a - pair + 1e-4) * ${f(APART)};
}
float panes(vec2 u) {
  vec2 c = abs(fract(u / 0.11) - 0.5) * 2.0;
  return 1.0 - max(smoothstep(0.76, 0.9, c.x), smoothstep(0.76, 0.9, c.y));
}
// Does the sun reach w (in the wing) through the lobby's door, its fanlight or its windows? It must first have come
// in between the bay's cheeks, over the balcony's lip and under the shade above. t is how far off the bay's mouth is.
float sunByBalcony(vec3 w, vec3 s, out float t) {
  t = 0.0;
  if (s.z < 0.03 || s.y < 0.0) return 0.0;
  float t1 = (CR - w.z) / s.z;
  if (t1 < 0.0) return 0.0;
  vec3 h = w + s * t1;
  float soft = 0.006 + 0.004 * t1;
  float open = inRect(h.xy, vec2(AL - 0.75, FY), vec2(AL + 0.75, FY + 2.1), soft);
  float glass = inRect(h.xy, vec2(AL - 1.41, FY + 2.25), vec2(AL + 1.41, FY + 2.73), soft);
  glass += inRect(h.xy, vec2(AL - 1.46, FY + 1.0), vec2(AL - 0.96, FY + 2.05), soft) + inRect(h.xy, vec2(AL + 0.96, FY + 1.0), vec2(AL + 1.46, FY + 2.05), soft);
  t = (CF - w.z) / s.z;
  vec3 m = w + s * t;
  float mouth = inRect(m.xy, vec2(AL - BAYW * 0.5, FY + 0.98), vec2(AL + BAYW * 0.5, FY + ST - 0.34), 0.02 + 0.006 * t);
  return max(open, glass * 0.75 * panes(h.xy)) * mouth;
}
// Through the stair's window in the round, one to a storey; through the entrance doors.
float sunByStair(vec3 p, out float t) {
  vec3 s = uSunLocal;
  t = 0.0;
  if (s.x * ${f(T.side)} < 0.03 || s.y < 0.0) return 0.0;
  t = (${f(T.cx + T.side * T.r)} - p.x) / s.x;
  if (t < 0.0) return 0.0;
  vec3 h = p + s * t;
  return inRect(vec2(h.z, mod(h.y, ST)), vec2(${f(T.cz - 0.36)}, 1.04), vec2(${f(T.cz + 0.36)}, 2.48), 0.01 + 0.004 * t);
}
float sunByEntrance(vec3 p, out float t) {
  vec3 s = uSunLocal;
  t = 0.0;
  if (s.z * ${f(H.s)} < 0.03 || s.y < 0.0) return 0.0;
  t = (${f(E.door.z)} - p.z) / s.z;
  if (t < 0.0) return 0.0;
  vec3 h = p + s * t;
  return inRect(h.xy, vec2(${f(E.door.x - 1.1)}, 0.0), vec2(${f(E.door.x + 1.1)}, ${f(E.door.high)}), 0.01 + 0.004 * t);
}
// A tube's light on a place: nearer and squarer on, brighter.
float tubeOn(vec3 q, vec3 n, vec3 at) {
  vec3 d = at - q;
  return (max(dot(n, normalize(d)), 0.0) * 0.8 + 0.2) / (1.0 + dot(d, d) * 0.5);
}
`;
  const where = /* glsl */ `
  float zone = floor(vZone.x + 0.5);
  float zk = vZone.y;
  float storey = floor((p.y + 0.1) / ST);
  y = p.y - max(storey * ST, ${f(PLINTH)} * step(storey, 0.5));
  vec3 w = inWing(p);
  inRoom = float(zone == 3.0);
  outside = float(zone == 2.0);
  across = abs(vAt.x);
  if (part == 1.0 || part == 18.0 || part == 19.0) halfW = max(zk, 0.5);
  if (zone == 0.0) doorOff = abs(w.x - doorAt(w.x, w.z));
  // (a stair's wall has no floor to be dirty along)
  if (zone == 5.0 && part == 0.0) y = 1.5;
  // (here the doors are of flat board, and a fanlight is of square panes)
  flush = 1.0;
  ventGrid = 1.0;
  if (part == 5.0) {
    ventOpen = floor(zk + 0.001);
    doorSeed = fract(zk);
    roomOn = step(0.42, fract(doorSeed * 7.31));
  }
  // a wire door shut on a corridor shows it lit; one that stands open, or a locked gate, only the dark behind
  if (part == 7.0) beyond = zk > 0.5 ? uSkyColor * 0.3 + TUBE * 0.5 * uTubes * uBulbs : uSkyColor * 0.16 + TUBE * 0.06 * uTubes * uBulbs;
  // a pane seen from the balcony shows the lobby: dark by day, its tube after dusk
  // (and from inside, after dusk, only the night)
  if (part == 20.0) paneGlow *= mix(1.0, 0.6, uTubes);
  if (part == 20.0 && zk > 0.5) paneGlow = uSkyColor * 0.12 + TUBE * 0.16 * uTubes * uBulbs;
  dado = float(part == 0.0 && zk > 0.5);
  if (zone == 3.0) tint = vec3(1.0, 0.87, 0.85);
  // (years of feet: the floors here are darker than the walls by a long way)
  floorTint = vec3(0.7, 0.7, 0.68);
`;
  const light = /* glsl */ `
  if (outside > 0.5) {
    // on the balcony: the sun or the sky's shade, as on the wall it is part of, and after dusk the lobby's tube
    sunHere = smoothstep(0.02, 0.14, dot(N, uSunLocal)) * smoothstep(0.4, 0.8, sunAt(vWorld));
    vec3 sky = mix(uSkyColor, vec3(dot(uSkyColor, vec3(0.333))), 0.55) * vec3(0.84, 0.9, 0.96) + 0.12;
    light = mix(sky * 0.72, uSunColor * 0.42 + uSkyColor * 0.3, sunHere);
    light += TUBE * uTubes * uBulbs * 0.5 * tubeOn(q, N, vec3(ROOT + SIDE * AL, FY + 1.9, ZC + INNER * (CR - 0.6)));
  } else {
    float e = 0.1;       // how much of the day gets here
    float lamp = 0.0;    // and of the tubes
    float deep = 0.5;    // how far it is the sky's light alone that is left
    float t = 0.0;
    if (zone <= 1.0) {
      float far = abs(w.x - AL);
      float doorway = opening(q, N, vec3(ROOT + SIDE * AL, FY + 1.45, ZC + INNER * CR), vec3(0.0, 0.0, -INNER), 4.6) * 3.4;
      float handed = 0.34 * exp(-far / 7.0) + 0.2;
      float ends = opening(q, N, vec3(ROOT + SIDE * ${f(W.mesh)}, FY + 1.3, ZC), vec3(SIDE, 0.0, 0.0), 3.6) * 0.5 + opening(q, N, vec3(ROOT + SIDE * ${f(W.end)}, FY + 2.4, ZC), vec3(-SIDE, 0.0, 0.0), 1.0) * 0.4;
      float room = opening(q, N, vec3(ROOT + SIDE * ${f(W.room.door)}, FY + 1.05, ZC - INNER * ${f(HW)}), vec3(0.0, 0.0, INNER), 2.0) * 1.3;
      e = doorway + handed + ends + room;
      deep = clamp(far / 11.0, 0.0, 1.0);
      float ta = clamp(floor((w.x - C0) / UNIT + 0.5), 0.0, 5.0) * UNIT + C0;
      lamp = tubeOn(q, N, vec3(ROOT + SIDE * ta, FY + 2.66, ZC)) + 0.8 * tubeOn(q, N, vec3(ROOT + SIDE * (AL - 2.9), FY + 2.5, ZC + INNER * 2.3));
      vec3 s = vec3(uSunLocal.x * SIDE, uSunLocal.y, uSunLocal.z * INNER);
      sunHere = sunByBalcony(inWing(q), s, t);
    } else if (zone == 3.0) {
      e = opening(q, N, vec3(ROOT + SIDE * ${f((W.room.a0 + W.room.a1) / 2)}, FY + 1.6, ZC + INNER * ${f(W.room.c1)}), vec3(0.0, 0.0, INNER), 1.7) * 5.0 + 0.1;
      deep = 0.0;
      lamp = 0.9 * tubeOn(q, N, vec3(ROOT + SIDE * ${f((W.room.a0 + W.room.a1) / 2)}, FY + 2.6, ZC + INNER * ${f((W.room.c0 + W.room.c1) / 2)}));
    } else if (zone == 4.0) {
      // the hall: a window every few metres down both walls, a tube under every third beam
      float zs = floor((p.z - ${f(H.head + H.s * 1.7)}) / 3.4 + 0.5) * 3.4 + ${f(H.head + H.s * 1.7)};
      float yw = max(storey, 0.0) * ST + 1.6;
      float x1 = (p.z - ${f(H.jog)}) * ${f(H.s)} > 0.0 ? ${f(H.east ? H.xl1 : H.x1)} : ${f(H.x1)};
      e = (opening(q, N, vec3(${f(H.x0)}, yw, zs), vec3(1.0, 0.0, 0.0), 1.6) + opening(q, N, vec3(x1, yw, zs), vec3(-1.0, 0.0, 0.0), 1.6)) * 4.2 + 0.34;
      deep = 0.35;
      float tz = clamp(floor((p.z - ${f(H.head + H.s * 3.6)}) / 10.2 * ${f(H.s)} + 0.5), 0.0, 5.0) * 10.2 * ${f(H.s)} + ${f(H.head + H.s * 3.6)};
      lamp = 1.5 * tubeOn(q, N, vec3(${f(H.walk + 0.5)}, max(storey, 0.0) * ST + 2.7, tz));
    } else if (zone == 5.0) {
      float sy = floor(p.y / ST);
      e = opening(q, N, vec3(${f(T.cx + T.side * T.r)}, (sy + 0.55) * ST, ${f(T.cz)}), vec3(${f(-T.side)}, 0.0, 0.0), 1.0) * 3.0;
      e += opening(q, N, vec3(${f(T.xa)}, max(storey, 0.0) * ST + 1.3, ${f(T.cz)}), vec3(${f(T.side)}, 0.0, 0.0), 6.0) * 0.5 + 0.2;
      deep = 0.5;
      lamp = tubeOn(q, N, vec3(${f(T.xa + T.side * 0.1)}, floor((p.y + 1.2) / ST) * ST + 2.6, ${f(T.cz)}));
      sunHere = sunByStair(q, t);
    } else {
      // the entrance hall: its doors, and what comes down the link behind
      float far = abs(p.z - ${f(E.door.z)});
      e = opening(q, N, vec3(${f(E.door.x)}, 1.4, ${f(E.door.z)}), vec3(0.0, 0.0, ${f(-H.s)}), 9.0) * 3.6 + 0.4 * exp(-far / 6.0) + 0.2;
      deep = clamp(far / 12.0, 0.0, 0.8);
      lamp = tubeOn(q, N, vec3(${f(E.door.x - 2.95)}, ${f(PLINTH + CEIL - 0.4)}, ${f((E.front + E.back) / 2)})) + tubeOn(q, N, vec3(${f(E.door.x + 2.95)}, ${f(PLINTH + CEIL - 0.4)}, ${f((E.front + E.back) / 2)}));
      sunHere = sunByEntrance(q, t);
    }
    // (the sun that comes in is the scene's own: whatever shades the opening shades the patch)
    if (sunHere > 0.0) sunHere *= smoothstep(0.0, 0.06, dot(N, uSunLocal)) * smoothstep(0.4, 0.8, sunAt(vWorld + uSunDir * t));
    // laid in as a few flat tones with soft, uneven edges between, the way a wash dries
    float tones = log2(max(e, 1e-3)) * 2.0 + wash * 0.16 + slow * 0.14;
    float lower = floor(tones);
    e = exp2((lower + smoothstep(0.25, 0.75, tones - lower)) / 2.0);
    vec3 deepTint = uSkyColor * 1.05 + uSunColor * 0.035 + 0.02;
    deepTint = mix(deepTint, vec3(dot(deepTint, vec3(0.333))), 0.28);
    // the tubes' light is laid in tones too
    float lt = log2(max(lamp, 1e-3)) * 2.0 + wash * 0.2;
    lamp = exp2((floor(lt) + smoothstep(0.2, 0.8, lt - floor(lt))) / 2.0);
    // (a floor under a tube is not the brightest thing in a corridor: the walls are; and once the tubes are on, what
    // the night sky sends in at a window is nothing beside them)
    if (N.y > 0.5) lamp *= 0.6;
    light = mix(dayOut, deepTint, deep) * e * 0.5 * mix(1.0, 0.3, uTubes) + TUBE * lamp * 0.95 * uTubes * uBulbs;
    light += (uSunColor * 0.42 + uSkyColor * 0.1) * sunHere * 0.62;
  }
`;
  const shine = /* glsl */ `
  // the floors shine: they hold the bright doorways and the tubes
  if (gloss > 0.0 && outside < 0.5 && inRoom < 0.5) {
    vec3 V = normalize(p - uCamLocal);
    vec3 R = reflect(V, vec3(0.0, 1.0, 0.0));
    float fres = 0.05 + 0.75 * pow(1.0 - max(dot(-V, vec3(0.0, 1.0, 0.0)), 0.0), 3.0);
    vec3 held = vec3(0.0);
    if (zone <= 1.0) {
      vec3 r = vec3(R.x * SIDE, R.y, R.z * INNER);
      if (r.z > 0.02) {
        float t = (CR - w.z) / r.z;
        vec3 h = w + r * t;
        float sx = 0.04 + 0.022 * t;
        float sy = 0.1 + 0.07 * t;
        float doorway = smoothstep(AL - 0.75 - sx, AL - 0.75 + sx, h.x) * (1.0 - smoothstep(AL + 0.75 - sx, AL + 0.75 + sx, h.x)) * (1.0 - smoothstep(FY + 2.1 - sy, FY + 2.1 + sy, h.y));
        float fan = smoothstep(AL - 1.4 - sx, AL - 1.4 + sx, h.x) * (1.0 - smoothstep(AL + 1.4 - sx, AL + 1.4 + sx, h.x)) * smoothstep(FY + 2.25 - sy, FY + 2.25 + sy, h.y) * (1.0 - smoothstep(FY + 2.73 - sy, FY + 2.73 + sy, h.y));
        // (below the lip's top it is the lip you see in the floor, not the sky)
        float sky = smoothstep(FY + 0.9 - sy, FY + 1.0 + sy, h.y + r.y * 2.0 / r.z);
        held += dayOut * 0.75 * (doorway * mix(0.22, 1.0, sky) + fan * 0.5);
      }
      if (uTubes > 0.0 && R.y > 0.02) {
        float t = (FY + 2.68 - p.y) / R.y;
        vec3 h = inWing(p + R * t);
        float ta = clamp(floor((h.x - C0) / UNIT + 0.5), 0.0, 5.0) * UNIT + C0;
        float sx = 0.03 + 0.03 * t;
        held += vec3(0.85, 1.0, 1.1) * 0.8 * uTubes * uBulbs * (1.0 - smoothstep(0.6 - sx, 0.6 + sx * 2.0, abs(h.z))) * (1.0 - smoothstep(0.03, 0.05 + sx * 5.0, abs(h.x - ta)));
      }
    } else if (zone == 4.0) {
      if (uTubes > 0.0 && R.y > 0.02) {
        float t = (max(storey, 0.0) * ST + 2.7 - p.y) / R.y;
        vec3 h = p + R * t;
        float tz = clamp(floor((h.z - ${f(H.head + H.s * 3.6)}) / 10.2 * ${f(H.s)} + 0.5), 0.0, 5.0) * 10.2 * ${f(H.s)} + ${f(H.head + H.s * 3.6)};
        float sx = 0.03 + 0.03 * t;
        held += vec3(0.85, 1.0, 1.1) * 0.8 * uTubes * uBulbs * (1.0 - smoothstep(0.6 - sx, 0.6 + sx * 2.0, abs(h.x - ${f(H.walk + 0.5)}))) * (1.0 - smoothstep(0.03, 0.05 + sx * 5.0, abs(h.z - tz)));
      }
      // the windows down the wall, as one pale band
      if (abs(R.x) > 0.05) {
        float t = ((R.x < 0.0 ? ${f(H.x0)} : ${f(H.x1)}) - p.x) / R.x;
        float hy = p.y + R.y * t - max(storey, 0.0) * ST;
        held += dayOut * 0.3 * smoothstep(0.8, 1.2, hy) * (1.0 - smoothstep(2.2, 2.7, hy));
      }
    } else if (zone == 6.0 && R.z * ${f(H.s)} > 0.02) {
      float t = (${f(E.door.z)} - p.z) / R.z;
      vec3 h = p + R * t;
      float sx = 0.04 + 0.022 * t;
      held += dayOut * 0.75 * smoothstep(${f(E.door.x - 1.1)} - sx, ${f(E.door.x - 1.1)} + sx, h.x) * (1.0 - smoothstep(${f(E.door.x + 1.1)} - sx, ${f(E.door.x + 1.1)} + sx, h.x)) * (1.0 - smoothstep(${f(E.door.high - 0.2)}, ${f(E.door.high + 0.2)}, h.y));
    }
    col += held * fres * gloss;
  }
`;
  return { head, where, light, shine };
}

/**
 * Builds the inside laid by layInside. `out` is hostelx.js's shell, for what of it is the outside's plaster.
 * @returns its mesh in the building's own metres; `uniforms` (h8/interior.js); `solids`, each { box: [x0, y0, z0,
 *   x1, y1, z1] } or { ramp: [x0, y0, x1, y1, z0, z1] } (a slope along x from y0 to y1); `tubes`, where each tube
 *   light hangs, [x, y, z]; and `depth(x, y, z)`: 0 out of doors, 1 deep indoors, between by a door
 */
export function createInside(field, L, out) {
  const m = zoned();
  const solids = [];
  const tubes = [];
  build(m, out, solids, tubes, L);
  const material = createInteriorMaterial(field, words(L));
  const mesh = new THREE.Mesh(m.finish(), material);
  mesh.frustumCulled = true;
  const { W, H, T, E } = L;
  const within = (v, a, b) => v > Math.min(a, b) && v < Math.max(a, b);
  const fade = (d, over) => Math.min(1, Math.max(0, d / over));
  function depth(x, y, z) {
    const a = (x - W.wing.root) * W.wing.side;
    const c = (z - W.zc) * W.wing.inner;
    if (y > FY - 1 && y < FY + STOREY && within(a, -THICK, W.end)) {
      // the balcony is out of doors, the lobby a step in, the corridor deeper the further from the lobby
      if (Math.abs(a - W.lobby) < 3 && c > HW) return 0.6 * fade(W.recess - 0.3 - c, 3);
      if (Math.abs(c) <= HW + 0.2) return 0.55 + 0.45 * fade(Math.abs(a - W.lobby), 9);
      if (within(a, W.room.a0, W.room.a1) && c < 0) return 0.5;
    }
    if (y < STOREY - 0.5 && within(x, E.x0 - 1, E.x1 + 1) && within(z, E.door.z + H.s * 2, E.back)) return fade((E.door.z - z) * H.s + 1.5, 8);
    if (y > FY + STOREY) return 0;
    const far = (z - H.jog) * H.s > 0;
    if (within(z, H.head, H.end) && within(x, H.x0 - THICK, (far && H.east ? H.xl1 : H.x1) + THICK) && (!far || H.east || x > H.xl0 - THICK)) return 1;
    if (within(z, T.za, T.zb) && within(x, T.xa, T.cx + T.side * (T.r + 0.2))) return 1;
    return 0;
  }
  return { mesh, uniforms: material.uniforms, solids, tubes, depth };
}
