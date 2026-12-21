// The guide: once he has chosen a place to walk to, the way there along the campus's own roads (map.js), kept as a
// line that shortens as he walks it and is found again if he leaves it. In the world it is an arrowhead that
// lies level in the air a few steps ahead of him and points along the way, and a thin shaft of light over the place itself. The
// map and the chart in the corner draw the same line (atlas.js).
import * as THREE from 'three';
import { COMMON } from '../lib/index.js';
import { BUILDINGS, MAP, ROADS, inCampus } from './map.js';
import { MAIN_AVENUE, promenade } from './avenue-plan.js';
import { createPassages, Frontier } from './passages.js';

const STRAY = 25; // metres off the way at which another is found
const REACHED = 9; // metres from the place at which he is there
const AHEAD = 12; // metres along the way to the point the arrowhead turns to
// The arrowhead lies level, shin high, ahead of him on the way and a step to the side the eye stands on: straight
// ahead of him it would be behind his own back, seen from where the eye is. (Nearer when the way is back toward the
// eye, or it would lie under the eye's chin.)
const FORWARD = [2.2, 4.0];
const ASIDE = 1.3;
const HIGH = 0.4;

const span = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** The roads as places where they meet and the stretches between them. A road beyond the campus is the long way. */
function layWays() {
  const nodes = new Map();
  const pieces = [];
  const node = ([x, z]) => {
    const key = `${Math.round(x * 10)},${Math.round(z * 10)}`;
    if (!nodes.has(key)) nodes.set(key, { x, z, to: [], far: 0, from: null, done: false });
    return nodes.get(key);
  };
  const join=(a,b,cost=span(a,b),walk=false)=>{
    if(a===b)return;
    a.to.push([b,cost]);b.to.push([a,cost]);
    pieces.push([a,b,walk||inCampus((a.x+b.x)/2,(a.z+b.z)/2),walk]);
  };
  for (const road of ROADS) {
    for (let i = 1; i < road.pts.length; i++) {
      const a = node(road.pts[i - 1]);
      const b = node(road.pts[i]);
      const metres = span(a, b);
      if (a === b) continue;
      const cost = metres * (inCampus((a.x + b.x) / 2, (a.z + b.z) / 2) ? 1 : 4);
      // Keep the carriageway available for short crossings. For longer
      // journeys prefer the north footpath and the pedestrian portal.
      if(road.id!==MAIN_AVENUE)join(a,b,cost);
      else if(i<road.pts.length-2)join(a,b,cost*1.48);
    }
  }
  const walk=promenade.map(node);
  for(let i=1;i<walk.length;i++)join(walk[i-1],walk[i],undefined,true);
  const axis=ROADS.find(r=>r.id===MAIN_AVENUE);
  for(const [i,p] of axis.pts.entries()){
    if(i===axis.pts.length-2)continue;
    const a=node(p);
    const b=i===axis.pts.length-1?walk.at(-1):walk.reduce((u,v)=>span(a,u)<span(a,v)?u:v);
    join(a,b);
  }
  return { nodes: [...nodes.values()], pieces };
}

const vertex = /* glsl */ `
${COMMON}
out vec3 vWorld;
out vec2 vAt;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  vAt = uv;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

// one arrowhead, still: flat colour with an inked edge, as he himself is drawn. Its shape is cut from the plane in
// the plane's own metres (WIDE across, LONG along, the point at the far end, a notch in the tail).
const WIDE = 1.8;
const LONG = 2.8;
const arrowFragment = /* glsl */ `
${COMMON}
layout(location = 0) out vec4 outC;
in vec3 vWorld;
in vec2 vAt;
void main() {
  float x = abs(vAt.x - 0.5) * ${WIDE.toFixed(2)};
  float y = vAt.y * ${LONG.toFixed(2)};
  // how far inside the two edges this is: the slant from the point to a wing, and the notch from the tail to it
  const float HALF = ${(WIDE * 0.47).toFixed(3)};
  const float NOTCH = ${(LONG * 0.3).toFixed(3)};
  float slant = (HALF - x - y * HALF / ${LONG.toFixed(2)}) / length(vec2(1.0, HALF / ${LONG.toFixed(2)}));
  float notch = (y + x * NOTCH / HALF - NOTCH) / length(vec2(1.0, NOTCH / HALF));
  float edge = min(slant, notch);
  if (edge < 0.0) discard;
  vec3 col = mix(vec3(0.05, 0.1, 0.2), vec3(1.0, 0.78, 0.24), step(0.075, edge)) * mix(1.0, 0.72, uNight);
  outC = vec4(applyFog(col, vWorld), 0.4);
}
`;

const shaftFragment = /* glsl */ `
${COMMON}
layout(location = 0) out vec4 outC;
in vec3 vWorld;
in vec2 vAt;
void main() {
  float across = 1.0 - abs(vAt.x * 2.0 - 1.0);
  float up = 1.0 - vAt.y;
  outC = vec4(vec3(1.0, 0.8, 0.3) * across * across * up * up * mix(0.5, 0.3, uNight), 0.0);
}
`;

/**
 * @param deps.player where the walker is: x, y, z
 * @param deps.camera the eye: the arrowhead is laid where it can be seen from there
 * @returns `to(place)` sets him on his way and `clear()` ends it; `update(dt)` once a frame; `line` is the way still
 * to go as [x, z] points from where he is, `left` its metres, `target` the place; `way(x, z, place)` is the way
 * from anywhere, for showing before he has chosen.
 */
export function createGuide({ field, player, camera, ...grounds }) {
  const { nodes, pieces } = layWays();
  let passages;
  const paths = () => passages ??= createPassages({ ...grounds, buildings: BUILDINGS, water: MAP.water });

  /** The point of the roads nearest a place on the ground, and the stretch it is on. */
  function onRoad(x, z) {
    let best = null;
    const inside = inCampus(x,z);
    const gate = promenade.at(-1);
    const atGate = !inside && Math.hypot(gate[0]-x,gate[1]-z) < 24;
    for (const [a, b, campus, walk] of pieces) {
      // The bypass is often the nearest road to a pitch or residence,
      // but is on the other side of the continuous campus boundary wall.
      if ((inside && !campus) || (atGate && !walk)) continue;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const k = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
      const at = { x: a.x + dx * k, z: a.z + dz * k, a, b };
      at.off = Math.hypot(at.x - x, at.z - z);
      if (!best || at.off < best.off) best = at;
    }
    return best;
  }

  /** The way by road from one place on the ground to another: its points, and its metres. */
  function wayBetween(x0, z0, x1, z1) {
    const start = onRoad(x0, z0);
    const end = onRoad(x1, z1);
    const line = [[x0, z0], [start.x, start.z]];
    if (start.a !== end.a || start.b !== end.b) {
      for (const n of nodes) Object.assign(n, { far: Infinity, from: null, done: false });
      start.a.far = span(start, start.a);
      start.b.far = span(start, start.b);
      const queue = new Frontier();
      queue.push(start.a, start.a.far);
      queue.push(start.b, start.b.far);
      for (let next; (next = queue.pop()) !== null;) {
        if (next.done) continue;
        next.done = true;
        if (end.a.done && end.b.done) break;
        for (const [other, cost] of next.to) {
          if (next.far + cost < other.far) {
            Object.assign(other, { far: next.far + cost, from: next });
            queue.push(other, other.far);
          }
        }
      }
      const through = [];
      for (let n = end.a.far + span(end, end.a) < end.b.far + span(end, end.b) ? end.a : end.b; n; n = n.from) through.push([n.x, n.z]);
      line.push(...through.reverse());
    }
    line.push([end.x, end.z], [x1, z1]);
    // A short walk between two neighbouring grounds should not involve a
    // tour of the road network. Keep longer trips on the paved approach.
    const road = line.filter((p, i) => !i || Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]) > 0.001);
    const length = points => points.reduce((d, p, i) => i ? d + Math.hypot(p[0]-points[i-1][0],p[1]-points[i-1][1]) : 0, 0);
    const direct = Math.hypot(x1-x0,z1-z0);
    let clean;
    if (direct < 300 && (direct < 24 || length(road) > direct * 1.42 + 7)) {
      const local = paths().follow([[x0,z0],[x1,z1]]);
      if (local.length > 1 && length(local) < length(road)) clean = local;
    }
    clean ??= paths().follow(road);
    return { line: clean, metres: length(clean) };
  }
  const spot = (place) => place.arrive ?? place;
  // The atlas, detail panel and start button ask for the same route.
  // Give each its own list so navigation can trim it while the map is open.
  let last;
  function way(x, z, place) {
    const {x:u,z:v} = spot(place);
    if (!last || last.x!==x || last.z!==z || last.u!==u || last.v!==v)
      last = { x,z,u,v,...wayBetween(x,z,u,v) };
    return {line:last.line.slice(), metres:last.metres};
  }

  // ---- what is seen of it in the world ----
  const material = (fragmentShader, more) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vertex, fragmentShader, uniforms: field.uniforms, side: THREE.DoubleSide, ...more });
  // (a plane's own up is the way its arrowhead points: laid flat, that is away down its own -z)
  const arrow = new THREE.Mesh(new THREE.PlaneGeometry(WIDE, LONG).rotateX(-Math.PI / 2), material(arrowFragment));
  const right = new THREE.Vector3();
  const light = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
  const shaft = new THREE.Group();
  for (const turn of [0, Math.PI / 2]) shaft.add(new THREE.Mesh(new THREE.PlaneGeometry(1.6, 48).translate(0, 24, 0).rotateY(turn), material(shaftFragment, light)));
  const group = new THREE.Group();
  group.add(arrow, shaft);
  group.visible = false;
  arrow.frustumCulled = false;

  let target = null;
  let line = [];
  let left = 0;
  let reached = null; // the place he has just come to, for a few seconds
  let reachedFor = 0;
  let asked = 0;
  let bearing = 0;

  function find() {
    ({ line, metres: left } = way(player.x, player.z, target));
    asked = 0;
  }
  function to(place) {
    target = place;
    reached = null;
    find();
    const [x, z] = line[Math.min(1, line.length - 1)];
    bearing = Math.atan2(x - player.x, z - player.z);
    shaft.position.set(spot(place).x, field.heightAt(spot(place).x, spot(place).z), spot(place).z);
    group.visible = true;
  }
  function clear() {
    target = null;
    line = [];
    left = 0;
    group.visible = false;
  }

  function update(dt) {
    if (reached && (reachedFor -= dt) <= 0) reached = null;
    if (!target) return;
    const goal = spot(target);
    const remaining = Math.hypot(goal.x-player.x, goal.z-player.z);
    if (remaining < REACHED && (remaining < 1 || paths().free(player.x,player.z,goal.x,goal.z))) {
      reached = target;
      reachedFor = 4;
      return clear();
    }
    // where on the way he is: what is behind that is done with
    let best = { off: Infinity, i: 1, x: 0, z: 0 };
    for (let i = 1; i < line.length; i++) {
      const [ax, az] = line[i - 1];
      const dx = line[i][0] - ax;
      const dz = line[i][1] - az;
      const k = Math.min(1, Math.max(0, ((player.x - ax) * dx + (player.z - az) * dz) / (dx * dx + dz * dz || 1)));
      const off = Math.hypot(ax + dx * k - player.x, az + dz * k - player.z);
      if (off < best.off) best = { off, i, x: ax + dx * k, z: az + dz * k };
    }
    asked += dt;
    if (line.length < 2) return clear();
    if (asked > 1 && (best.off > STRAY || (best.off > 2 && !paths().free(player.x, player.z, best.x, best.z)))) return find();
    line.splice(0, best.i, [best.x, best.z]);
    left = best.off;
    for (let i = 1; i < line.length; i++) left += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
    // the point a little way on, which the arrowhead turns to
    // Never aim through a fence just because a later part of the way is
    // within twelve metres. Turn to the visible corner before looking ahead.
    let on = line[1];
    for (let i = 1, gone = 0; i < line.length; i++) {
      const step = Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
      const k = Math.min(1,(AHEAD - gone) / (step || 1));
      const x = line[i-1][0] + (line[i][0] - line[i-1][0])*k;
      const z = line[i-1][1] + (line[i][1] - line[i-1][1])*k;
      if (i > 1 && !paths().free(player.x,player.z,x,z)) break;
      on = [x,z];
      gone += step;
      if (gone >= AHEAD) break;
    }
    const want = Math.atan2(on[0] - player.x, on[1] - player.z);
    bearing += Math.atan2(Math.sin(want - bearing), Math.cos(want - bearing)) * Math.min(1, dt * 6);
    right.setFromMatrixColumn(camera.matrixWorld, 0).setY(0).normalize();
    const wx = Math.sin(bearing);
    const wz = Math.cos(bearing);
    // (the eye looks along its right hand turned a quarter: how much the way is the eye's own way, 0 to 1)
    const with_ = 0.5 + 0.5 * (wx * right.z - wz * right.x);
    const forward = FORWARD[0] + (FORWARD[1] - FORWARD[0]) * with_;
    arrow.position.set(player.x + wx * forward + right.x * ASIDE, player.y + HIGH, player.z + wz * forward + right.z * ASIDE);
    arrow.rotation.y = bearing + Math.PI;
    // (and smaller there too: that near the eye it would fill the foot of the picture)
    arrow.scale.setScalar(0.5 + 0.5 * with_);
  }

  return {
    group,
    clearAt: (x,z) => paths().free(x,z),
    to,
    clear,
    way,
    update,
    get target() {
      return target;
    },
    get heading() {
      return Math.PI-bearing; // clockwise from geographic north
    },
    get line() {
      return line;
    },
    get left() {
      return left;
    },
    get reached() {
      return reached;
    },
  };
}
