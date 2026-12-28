// A hostel block as it stands at NIT Kurukshetra: rough salmon plaster scored into panels, flat piers that rise
// past the roof as slotted turrets, and between them a bay to every room, each with a bowed balcony whose lip the
// rain has streaked black. Painted as a background painter would: every face in the light or in sky-blue shade,
// the joints and stains drawn from the wall's own metres, washing and tarpaulins as dabs.
import * as THREE from 'three';
import { COMMON } from '../lib/index.js';
import { materialResponse } from '../experience/materials.js';
import { FLOORS, STOREY, mulberry } from './world.js';

export const PIER = 1.35;
export const BAY = 3.25;
export const HEIGHT = FLOORS * STOREY;
const RECESS = 1.15;
const BOW = 0.95;

// what a face is: the shader paints each its own way
export const PART = { wall: 0, lip: 1, recess: 2, slab: 3, turret: 4, end: 5, drum: 6, dark: 7, steel: 8, tarp: 9, bird: 10, cheek: 11, jaali: 12, hall: 13, roof: 14, solar: 15, spine: 16, paving: 17, court: 18, sheet: 19, white: 20, hollow: 21 };

const vertex = /* glsl */ `
${COMMON}
in float aPart;
in vec2 aAt;      // metres along the face and up it
in float aCell;   // a number of the bay's own, 0 to 1
out vec3 vWorld;
out vec3 vNormal;
out vec2 vAt;
out float vPart;
out float vCell;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
  vAt = aAt;
  vPart = aPart;
  vCell = aCell;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const fragment = /* glsl */ `
${COMMON}
${materialResponse}
layout(location = 0) out vec4 outC;
in vec3 vWorld;
in vec3 vNormal;
in vec2 vAt;
in float vPart;
in float vCell;
uniform float uStorey;

// the paints a hostel is done in: its walls, its balcony lips, the back of a bay, its doors and window frames
uniform vec3 uPlaster;
uniform vec3 uLip;
uniform vec3 uBack;
uniform vec3 uWood;
// how weathered it is painted: 0 as the hostel scene has it, 1 with deeper joints and the plaster's grit seen close
uniform float uAge;
// 1 where the parapets of its halls and spine carry a band of the bay-back's paint
uniform float uBand;

// one of a few colours washing comes in
vec3 cloth(float h) {
  return h < 0.22 ? vec3(0.82, 0.82, 0.78) : h < 0.4 ? vec3(0.16, 0.3, 0.55) : h < 0.55 ? vec3(0.6, 0.12, 0.1) : h < 0.7 ? vec3(0.35, 0.37, 0.4) : h < 0.85 ? vec3(0.75, 0.6, 0.2) : vec3(0.2, 0.42, 0.34);
}

void main() {
  vec3 N = normalize(vNormal);
  if (!gl_FrontFacing) N = -N;
  float part = floor(vPart + 0.5);
  float px = max(fwidth(vAt.x), fwidth(vAt.y));
  float dabs = texture(tStrokes, vAt / 6.0 + vCell * 3.7).r - 0.5;
  float wash = texture(tNoise, vAt * vec2(0.09, 0.13) + vCell * 5.0).r - 0.5;
  // rain: dark runs down from whatever edge is above, thick in some places and none in others (on an aged wall
  // broader, and no two alike along it)
  float runs = texture(tNoise, vec2(vAt.x * mix(1.9, 0.37, uAge) + vCell * 9.0, vAt.y * 0.05)).g;
  float patches = texture(tNoise, vAt * vec2(0.06, 0.05) + vCell * 2.0 + 0.4).b;
  float turned = dot(N, uSunDir);
  // (where buildings throw shade, the campus, a wall asks at its own height: see sunAt. The hostel's own page has
  // nothing that casts, and asks at the wall's foot)
  #ifdef BUILT_SHADE
  float lit = smoothstep(0.02, 0.14, turned) * smoothstep(0.4, 0.8, sunAt(vWorld));
  #else
  float lit = smoothstep(0.02, 0.14, turned) * smoothstep(0.4, 0.8, cloudAt(vWorld.xz));
  #endif
  // (a round thing turns from the light in three tones, not two)
  if (floor(vPart + 0.5) == 6.0 || floor(vPart + 0.5) == 1.0) lit *= 0.62 + 0.38 * smoothstep(0.42, 0.56, turned);
  vec3 paint = uPlaster;
  vec3 response=PBR_CAST_PLASTER;
  float deep = 0.0;   // how far out of the sky's light as well as the sun's
  vec4 shine = vec4(0.0);   // what shines by itself after dark, and how much of the place it takes

  if (part == 0.0 || part == 5.0 || part == 6.0 || part == 4.0 || (part >= 11.0 && part <= 13.0) || part == 16.0) {
    paint *= 1.0 + dabs * 0.16 + wash * 0.2;
    // scored into panels: a fine dark joint, lost at a distance (an aged stair drum's are bigger, two to a storey)
    vec2 g = part == 6.0 && uAge > 0.5 ? vec2(vAt.x / 1.9, vAt.y / (uStorey * 0.5)) : vec2(vAt.x / 1.62, vAt.y / 1.07);
    vec2 j = abs(fract(g) - 0.5);
    float joint = 1.-max(smoothstep(0.484, 0.494, j.x), smoothstep(0.476, 0.49, j.y));
    // (joint is 0 on a joint and 1 between: the hostel scene's panels are a third darker than its paint, its joints left light)
    if (uAge < 0.5) paint *= 1.0 - 0.32 * joint * (1.0 - smoothstep(0.05, 0.22, px));
    else {
      // an aged wall: the same depth of tone, near or far, and each joint a dark line cut in it
      float cut = max(smoothstep(0.482, 0.494, j.x), smoothstep(0.474, 0.49, j.y));
      paint *= 0.68 * (1.0 - 0.42 * cut * (1.0 - smoothstep(0.03, 0.14, px)));
      // seen close, old plaster is rough: grey in patches the size of a hand, and darker towards each joint
      float close = 1.0 - smoothstep(0.004, 0.022, px);
      paint = mix(paint, paint * vec3(0.72, 0.7, 0.69), close * smoothstep(0.5, 0.7, texture(tNoise, vAt * 3.3 + vCell * 7.0).g) * 0.5);
      paint *= 1.0 - 0.1 * smoothstep(0.3, 0.5, max(j.x, j.y)) * texture(tNoise, vAt * 0.41).a * (1.0 - smoothstep(0.02, 0.1, px));
    }
    // each panel a touch its own tone, as patched plaster is
    paint *= 0.94 + 0.12 * hash12(floor(g) + vCell * 17.0);
    // weather: grey-black down from the top, green-black up from the ground
    float top = part == 4.0 ? 1.0 : smoothstep(uStorey * 4.0 - 2.4, uStorey * 4.0 + 0.6, vAt.y);
    paint = mix(paint, paint * vec3(0.5, 0.46, 0.44), smoothstep(0.42, 0.7, runs) * (0.14 + 0.34 * top) * smoothstep(0.35, 0.6, patches + top * 0.2) * (0.5 + texture(tNoise, vAt * vec2(0.3, 0.21)).a));
    paint = mix(paint, vec3(0.22, 0.21, 0.15), (1.0 - smoothstep(0.0, 1.1, vAt.y + wash * 1.4)) * 0.6);
    if (part == 4.0) {
      // a turret: five tall slots near its top
      float sx = vAt.x / 0.24;
      float slot = step(abs(fract(sx) - 0.5), 0.2) * step(abs(sx), 2.5) * step(0.72, vAt.y) * step(vAt.y, 1.28);
      paint = mix(paint, vec3(0.07, 0.06, 0.07), slot * (1.0 - smoothstep(0.05, 0.14, px)));
      paint *= 1.0 - 0.3 * (1.0 - smoothstep(0.0, 0.07, 1.62 - vAt.y));
    }
    if (part == 5.0 || part == 6.0) {
      // an end wall or a stair drum: one narrow barred window to a storey
      float span = part == 6.0 ? 5.2 : 3.4;
      float bay = floor(vAt.x / span + 0.5);
      float bx = vAt.x - bay * span;
      float sy = vAt.y / uStorey;
      float wy = (fract(sy) - 0.55) * uStorey;
      float has = step(abs(bx), 0.36) * step(abs(wy), 0.72) * step(sy, 4.0);
      float sill = step(abs(bx), 0.46) * step(-0.84, wy) * step(wy, -0.72) * step(sy, 4.0);
      paint = mix(paint, mix(vec3(0.06, 0.07, 0.1), vec3(0.2, 0.28, 0.36), smoothstep(-0.2, 0.7, wy) * 0.6), has);
      paint = mix(paint, uWood * 1.2, has * max(step(0.3, abs(bx)), step(0.66, abs(wy))));
      paint = mix(paint, uWood * 0.8, has * step(abs(fract(wy / 0.2) - 0.5), 0.06) * (1.0 - smoothstep(0.02, 0.06, px)));
      paint *= 1.0 - 0.45 * sill;
      // and the stain that runs from each sill
      paint *= 1.0 - 0.3 * step(abs(bx), 0.5) * smoothstep(-2.2, -0.8, wy) * step(wy, -0.84) * smoothstep(0.3, 0.6, runs) * step(sy, 4.0);
      // (after dark the stairs' tubes burn all night behind these, the bars dark against them)
      shine = vec4(vec3(0.78, 0.93, 1.0) * 0.8 / uEye * (1.0 - 0.7 * step(abs(fract(wy / 0.2) - 0.5), 0.06) * (1.0 - smoothstep(0.02, 0.06, px))), lampsOn() * has * step(abs(bx), 0.3) * step(abs(wy), 0.66));
    }
    if (part == 16.0) {
      // a spine's wall: a pair of wooden casements to each bay of each storey
      float bx = abs(vAt.x - floor(vAt.x / 3.4 + 0.5) * 3.4) - 0.62;
      float sy = vAt.y / uStorey;
      float wy = (fract(sy) - 0.56) * uStorey;
      float has = step(abs(bx), 0.44) * step(abs(wy), 0.68) * step(sy, 4.0);
      paint = mix(paint, mix(vec3(0.06, 0.07, 0.1), vec3(0.2, 0.28, 0.36), smoothstep(-0.2, 0.7, wy) * 0.6), has);
      paint = mix(paint, uWood * 1.2, has * max(max(step(0.36, abs(bx)), step(0.6, abs(wy))), step(abs(bx), 0.035)));
      paint *= 1.0 - 0.45 * step(abs(bx), 0.54) * step(-0.8, wy) * step(wy, -0.68) * step(sy, 4.0);
      paint *= 1.0 - 0.3 * step(abs(bx), 0.5) * smoothstep(-2.2, -0.8, wy) * step(wy, -0.8) * smoothstep(0.3, 0.6, runs) * step(sy, 4.0);
      // (the spine is corridor: after dark its tubes are on behind two bays in three, and stay on)
      vec4 room = roomLight(vec2(floor(vAt.x / 3.4 + 0.5) + vCell * 91.0, floor(sy)), 0.66, 0.6);
      shine = vec4(room.rgb, room.a * has * step(abs(bx), 0.36) * step(abs(wy), 0.6) * step(0.035, abs(bx)));
    }
    if (part == 11.0) deep = 0.55;
    if (part == 12.0) {
      // a stair landing's curved front: a solid parapet to each storey, and over it a screen of pierced blocks,
      // limewashed once
      float y = fract(vAt.y / uStorey) * uStorey;
      float screen = step(1.0, y) * step(y, uStorey - 0.28);
      vec2 q = vec2(vAt.x + y, vAt.x - y) / 0.3;
      float hole = step(abs(fract(q.x) - 0.5), 0.3) * step(abs(fract(q.y) - 0.5), 0.3);
      paint = mix(paint, vec3(0.74, 0.72, 0.68) * (0.9 + dabs * 0.2), screen * 0.7);
      paint = mix(paint, vec3(0.09, 0.08, 0.08), screen * mix(hole, 0.36, smoothstep(0.04, 0.16, px)) * 0.9);
      // the slab's edge over each screen, and the black the rain leaves under it
      paint *= 1.0 - 0.3 * step(uStorey - 0.28, y);
      paint = mix(paint, vec3(0.1, 0.095, 0.09), (1.0 - screen) * smoothstep(0.3, 0.6, runs) * smoothstep(1.0, 0.2, y) * 0.6);
    }
    if (part == 13.0) {
      // a hall's wall: a wide window to each bay of each storey, set in a sunk panel of the bay-back's paint
      float bx = vAt.x - floor(vAt.x / 3.4 + 0.5) * 3.4;
      float sy = vAt.y / uStorey;
      float wy = (fract(sy) - 0.56) * uStorey;
      float panel = step(abs(bx), 1.1) * step(abs(wy), 1.05);
      float glass = step(abs(bx), 0.6) * step(abs(wy + 0.06), 0.7);
      paint = mix(paint, uBack * (0.86 + dabs * 0.14), panel);
      paint = mix(paint, uWood * 1.2, step(abs(bx), 0.68) * step(abs(wy + 0.06), 0.78));
      paint = mix(paint, mix(vec3(0.05, 0.06, 0.09), vec3(0.17, 0.23, 0.31), smoothstep(-0.5, 0.6, wy) * 0.7), glass);
      paint = mix(paint, uWood, glass * max(step(abs(bx), 0.035), step(abs(wy - 0.2), 0.03)) * (1.0 - smoothstep(0.03, 0.1, px)));
      paint *= 1.0 - 0.3 * step(abs(bx), 1.1) * step(1.05, wy) * step(wy, 1.17);
      paint *= 1.0 - 0.3 * step(abs(bx), 1.0) * smoothstep(-2.2, -1.05, wy) * step(wy, -1.05) * smoothstep(0.3, 0.6, runs);
      // (a mess hall is lit from end to end until it shuts)
      vec4 room = roomLight(vec2(floor(vAt.x / 3.4 + 0.5) + vCell * 91.0, floor(sy)), 1.0, 0.02);
      shine = vec4(room.rgb * (1.0 - 0.75 * max(step(abs(bx), 0.035), step(abs(wy - 0.2), 0.03)) * (1.0 - smoothstep(0.03, 0.1, px))), room.a * glass);
    }
    // a band of the bay-back's paint along the top of a hall's parapet and the spine's
    if (uBand > 0.5 && (part == 13.0 || part == 16.0)) {
      float brim = uStorey * (part == 13.0 ? 2.0 : 4.0) + 0.6;
      paint = mix(paint, uBack * (0.9 + dabs * 0.14), step(brim - 0.3, vAt.y) * step(vAt.y, brim + 0.01));
    }
  } else if (part == 1.0) {
    // a balcony's bowed lip: paler and yellower than the wall, and the worst weathered thing on it
    paint = uLip * (1.0 + dabs * 0.2 + wash * 0.24);
    float up = vAt.y;   // 0 at its foot, about 1.1 at the top
    paint = mix(paint, vec3(0.1, 0.095, 0.09), smoothstep(0.24, 0.55, runs) * smoothstep(0.05, 1.0, up) * mix(0.85, 0.6, uAge));
    paint = mix(paint, vec3(0.1, 0.1, 0.08), (1.0 - smoothstep(0.0, 0.16, up + wash * 0.2)) * 0.8);
    paint *= 1.0 - 0.35 * (1.0 - smoothstep(0.0, 0.035, 1.1 - up));
    paint = mix(paint, vec3(0.2, 0.24, 0.13), smoothstep(0.62, 0.8, patches) * 0.5);
  } else if (part == 2.0) {
    // the back of a bay, under the balcony above: a door and a window to each storey, and the room's washing
    paint = uBack * (0.72 + dabs * 0.14);
    float sy = vAt.y / uStorey;
    float storey = floor(sy);
    float y = fract(sy) * uStorey;
    float who = hash12(vec2(vCell * 91.0, storey));
    float door = step(abs(vAt.x - 0.82), 0.44) * step(y, 2.2);
    float win = step(abs(vAt.x - 2.25), 0.62) * step(0.95, y) * step(y, 2.2);
    float frame = max(step(abs(vAt.x - 0.82), 0.52) * step(y, 2.28) - door, step(abs(vAt.x - 2.25), 0.7) * step(0.87, y) * step(y, 2.28) - win);
    paint = mix(paint, uWood * 1.25, frame);
    paint = mix(paint, uWood * (0.8 + 0.25 * step(0.5, fract(vAt.x * 4.0))), door);
    // (some rooms have the light on)
    vec3 glass = mix(vec3(0.05, 0.06, 0.09), vec3(0.16, 0.22, 0.3), smoothstep(1.0, 2.2, y) * 0.7);
    paint = mix(paint, glass, win);
    paint = mix(paint, uWood, win * max(step(abs(fract(vAt.x * 2.4) - 0.5), 0.05), step(abs(y - 1.55), 0.03)) * (1.0 - smoothstep(0.03, 0.09, px)));
    // washing on a line across the bay, a towel on the rail
    float cx = vAt.x / 0.46 + who * 7.0;
    float each = hash12(vec2(floor(cx), storey + vCell * 31.0));
    float hangs = step(0.42, each) * step(0.3, who) * step(abs(fract(cx) - 0.5), 0.34 + 0.1 * each) * step(1.42 - 0.5 * fract(each * 7.3), y) * step(y, 2.02);
    paint = mix(paint, cloth(fract(each * 13.7)) * (0.85 + 0.3 * step(0.5, fract(vAt.x * 9.0))), hangs);
    // a cooler in some windows
    float cooler = step(0.78, who) * step(abs(vAt.x - 2.25), 0.4) * step(0.95, y) * step(y, 1.75);
    paint = mix(paint, vec3(0.72, 0.74, 0.74) * (0.75 + 0.25 * step(0.5, fract(y * 9.0))), cooler);
    // After dark most rooms have a light on, and some keep it on all night (roomLight, lib/glsl.js): the pane is
    // the room's light, brightest up by the tube, its bars dark against it; the washing and the cooler stand
    // dark in front of it, and a little of it falls on the back of the bay.
    vec4 room = roomLight(vec2(vCell * 91.0, storey), 0.8, 0.22);
    // (a hostel room's light is a tube, white going blue; one room in five has a warm bulb instead)
    room.rgb = mix(vec3(0.78, 0.93, 1.0) * 0.8 / uEye, room.rgb, step(hash12(vec2(vCell * 57.0, storey + 3.0)), 0.2));
    float bars = max(step(abs(fract(vAt.x * 2.4) - 0.5), 0.05), step(abs(y - 1.55), 0.03)) * (1.0 - smoothstep(0.03, 0.09, px));
    response=mix(response,PBR_GLASS,win*(1.-bars)*(1.-hangs)*(1.-cooler));
    shine = vec4(room.rgb * (1.0 - 0.75 * bars) * (0.72 + 0.28 * smoothstep(0.95, 2.2, y)), room.a * win * (1.0 - hangs) * (1.0 - cooler));
    shine = mix(vec4(paint * room.rgb * 0.06, room.a), shine, step(0.001, shine.a));
    deep = 0.72;
    lit = 0.0;
  } else if (part == 3.0) {
    paint = vec3(0.5, 0.48, 0.44) * (1.0 + dabs * 0.25 + wash * 0.3);
    paint = mix(paint, vec3(0.16, 0.16, 0.13), smoothstep(0.5, 0.75, patches) * 0.6);
  } else if (part == 7.0) {
    response=vec3(.55,0.,.18);
    // a black water tank, ribbed, or iron
    paint = vec3(0.045, 0.047, 0.055) * (0.8 + 0.5 * step(0.5, fract(vAt.y * 3.3))) + vec3(0.05, 0.06, 0.08) * max(N.y, 0.0);
  } else if (part == 8.0) {
    response=PBR_STEEL;
    paint = vec3(0.62, 0.64, 0.66) * (0.85 + 0.25 * step(0.5, fract(vAt.x * 5.0)));
  } else if (part == 9.0) {
    response=vec3(0.);
    // a tarpaulin or a green net hung across a balcony against the sun, sagging in folds
    float net = step(0.5, vCell);
    vec3 sheet = mix(vec3(0.72, 0.5, 0.16), vec3(0.17, 0.33, 0.2), net);
    float fold = sin(vAt.x * 7.0 + sin(vAt.y * 2.0 + vCell * 20.0) * 1.6);
    paint = sheet * (0.8 + 0.24 * fold + dabs * 0.3);
    // (what is behind shows darkly through it)
    paint = mix(paint, paint * 0.45, smoothstep(0.1, 0.5, wash + 0.2 * fold));
    lit = max(lit, 0.35);
  } else if (part == 10.0) {
    response=vec3(0.);
    paint = vec3(0.16, 0.17, 0.21);
  } else if (part == 14.0) {
    // a whole roof as the air sees it: old grey screed in a fine mottle, black where water stood on it and pale
    // where it is worn, and the stubs left standing in rows for a storey that was never built
    paint = vec3(0.27, 0.275, 0.28) * (1.0 + dabs * 0.22 + wash * 0.2);
    paint = mix(paint, vec3(0.11, 0.11, 0.108), smoothstep(0.5, 0.62, texture(tNoise, vAt * 0.37 + vCell * 3.0).b) * 0.5);
    paint = mix(paint, vec3(0.12, 0.12, 0.118), smoothstep(0.54, 0.68, texture(tNoise, vAt * 0.11 + 0.71).g) * 0.4);
    paint = mix(paint, vec3(0.47, 0.47, 0.455), smoothstep(0.57, 0.7, texture(tNoise, vAt * 0.71 + 0.37).r) * 0.45);
    vec2 stub = (fract(vAt / vec2(3.43, 2.9)) - 0.5) * vec2(3.43, 2.9);
    float far = 1.0 - smoothstep(0.12, 0.4, px);
    paint = mix(paint, vec3(0.07, 0.07, 0.075), step(abs(stub.x + 0.2), 0.3) * step(abs(stub.y + 0.12), 0.24) * 0.7 * far);
    paint = mix(paint, vec3(0.62, 0.61, 0.58), step(abs(stub.x), 0.19) * step(abs(stub.y), 0.19) * far);
    // (it stands above the trees, whose shade the field knows only as it lies on the ground)
    lit = smoothstep(0.02, 0.14, turned);
  } else if (part == 15.0) {
    // a solar heater's collectors: dark glass in blue frames, a metre to each
    float frame = max(step(0.44, abs(fract(vAt.x) - 0.5)), step(abs(vAt.y - 0.75), 0.05) + step(1.42, vAt.y) + step(vAt.y, 0.08));
    response=mix(PBR_GLASS,PBR_ENAMEL,min(1.,frame));
    paint = mix(vec3(0.05, 0.08, 0.16) + vec3(0.1, 0.14, 0.2) * max(N.y, 0.0), vec3(0.2, 0.42, 0.72), min(1.0, frame));
    lit = smoothstep(0.02, 0.14, turned);
  } else if (part == 17.0) {
    // concrete laid on the ground in big slabs: tar in the joints, the middle of each worn pale, leaves in drifts
    vec2 slab = abs(fract(vAt / 4.2) - 0.5);
    paint = vec3(0.56, 0.555, 0.53) * (1.0 + dabs * 0.2 + wash * 0.24);
    paint = mix(paint, vec3(0.33, 0.32, 0.3), smoothstep(0.52, 0.7, patches) * 0.5);
    float joint=smoothstep(.478,.495,max(slab.x,slab.y))*(1.-smoothstep(.1,.5,px));
    paint *= 1.-.5*joint;
    response=mix(PBR_CUT_STONE,PBR_CAST_PLASTER,joint);
    paint = mix(paint, vec3(0.36, 0.25, 0.14), smoothstep(0.7, 0.8, texture(tNoise, vAt * 0.21 + 0.5).a) * 0.45);
  } else if (part == 18.0) {
    // a badminton court painted on the concrete: green gone thin in the middle, and its white lines (metres from
    // the middle of the court, the net along x)
    vec2 c = abs(vAt);
    float dist=min(min(abs(c.x-3.03),abs(c.x-2.57)),
      min(abs(c.y-6.68),min(abs(c.y-5.92),abs(c.y-1.98))));
    if(c.y>1.98)dist=min(dist,c.x);
    // A four-centimetre stripe covers a fraction of a distant pixel.
    // Let it fade with the wear, without growing wider from a rooftop.
    float footprint=max(.002,px);
    float line=clamp((min(.021,dist+.5*footprint)-max(-.021,dist-.5*footprint))/footprint,0.,1.);
    line *= step(c.x,3.065)*step(c.y,6.712);
    float traffic=1.-smoothstep(.48,3.05,length(vAt*vec2(1.2,.65))+.91*wash+.36*dabs);
    float loss=.19*smoothstep(.45,.7,patches)+.62*traffic*smoothstep(.19,.7,patches+wash*.31);
    paint=vec3(.057,.351,.24)*(1.+dabs*.29+wash*.39);
    paint=mix(paint,vec3(.385,.419,.365),loss);
    paint=mix(paint,vec3(.82,.84,.8),line*(.837-.43*loss));
  } else if (part == 19.0) {
    response=PBR_ENAMEL;
    // a shed's sheet roof under trees: grey ribs, and the brown of years of fallen leaves over most of it
    paint = vec3(0.5, 0.5, 0.49) * (0.86 + 0.2 * step(0.5, fract(vAt.x * 2.5)) * (1.0 - smoothstep(0.1, 0.3, px)));
    paint = mix(paint, vec3(0.33, 0.19, 0.12) * (1.0 + dabs * 0.5 + wash * 0.5), 0.92 * smoothstep(0.22, 0.34, texture(tNoise, vAt * 0.23 + 0.2).r + dabs * 0.3));
  } else if (part == 21.0) {
    // the inside of an open stair landing, seen from the light: plaster, far out of it
    paint = mix(uPlaster, vec3(dot(uPlaster, vec3(0.333))), 0.6) * (0.1 + dabs * 0.04);
    deep = 1.0;
    lit = 0.0;
  } else if (part == 20.0) {
    // limewash, on a kerb or a lamp: white, dirty towards the ground
    paint = vec3(0.84, 0.84, 0.8) * (1.0 + dabs * 0.14);
    paint = mix(paint, vec3(0.4, 0.38, 0.33), smoothstep(0.45, 0.75, patches) * 0.5);
  }

  // sunlight a little warm, shade the sky's grey-blue, and under a balcony the shade is deeper and warmer:
  // what light is there has come up off the wall
  vec3 sun = uSunColor * 0.42 + uSkyColor * 0.3;
  vec3 sky = mix(uSkyColor, vec3(dot(uSkyColor, vec3(0.333))), 0.55) * vec3(0.84, 0.9, 0.96) + 0.12;
  // (a pale wall over a yard of bare earth is warmed in its shade by what comes up off the ground)
  sky *= mix(vec3(1.0), vec3(1.3, 1.08, 0.93), uAge);
  vec3 under = sky * vec3(0.62, 0.5, 0.46) * (1.0 - 0.45 * deep) + uSunColor * vec3(0.05, 0.035, 0.025) * deep;
  sky = mix(sky, under, deep);
  // a slab casts on the wall just beneath it
  // (lamplight is read a step out from the face: the map's texel under a wall is the wall's)
  vec3 col = paint * (mix(sky, sun, lit) + lampsAt(vWorld.xz + N.xz * 0.6, vWorld.y));
  float coverage=.4;
  #ifdef BUILT_SHADE
  col=pbrFinish(col,paint,N,vWorld,vAt,response,lit);
  if(part==17. && uWet>.025 && N.y>.98)
    coverage=pbrPaving(col,vWorld,.5+wash+.33*dabs,px,response.x);
  #endif
  col = mix(col, shine.rgb, shine.a);
  outC = vec4(applyFog(col, vWorld),coverage);
}
`;

// A facade consists of tens of thousands of flat quads. Keep the four
// authored corners in shared, reusable scratch pages and let both triangles
// index them. A finished mesh never borrows the scratch data.
const shellPages=[];
const pageSize=4096;
const layout=[['position',3],['normal',3],['aPart',1],['aAt',2],['aCell',1]];
function takePage(){
  return shellPages.pop()||Object.fromEntries(layout.map(([k,n])=>[k,new Float32Array(pageSize*n)]));
}
export function shell() {
  const pages=[];
  let count=0,page=null;
  function vertex(v,i,p,k){
    const a=i*3,b=i*2;
    const {position:pos,normal:nor,aPart:part,aAt:at,aCell:cell}=page;
    pos[a]=v[0];pos[a+1]=v[1];pos[a+2]=v[2];
    nor[a]=n.x;nor[a+1]=n.y;nor[a+2]=n.z;
    at[b]=v[3];at[b+1]=v[4];
    part[i]=p;cell[i]=k;
  }
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  const n = new THREE.Vector3();
  const m = {
    /** Four corners, counter-clockwise seen from outside, each [x, y, z, along, up]. */
    quad(a, b, c, d, p, k = 0) {
      ab.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      ac.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
      n.crossVectors(ab, ac).normalize();
      const offset=count%pageSize;
      if(!offset)pages.push(page=takePage());
      vertex(a,offset,p,k);vertex(b,offset+1,p,k);
      vertex(c,offset+2,p,k);vertex(d,offset+3,p,k);
      count+=4;
    },
    /** A box by its corners; `tops` adds the top face (as a slab), `sides` gives the part of its walls. */
    box(x0, y0, z0, x1, y1, z1, p, k = 0, top = p) {
      m.quad([x0, y0, z1, 0, 0], [x1, y0, z1, x1 - x0, 0], [x1, y1, z1, x1 - x0, y1 - y0], [x0, y1, z1, 0, y1 - y0], p, k);
      m.quad([x1, y0, z0, 0, 0], [x0, y0, z0, x1 - x0, 0], [x0, y1, z0, x1 - x0, y1 - y0], [x1, y1, z0, 0, y1 - y0], p, k);
      m.quad([x1, y0, z1, 0, 0], [x1, y0, z0, z1 - z0, 0], [x1, y1, z0, z1 - z0, y1 - y0], [x1, y1, z1, 0, y1 - y0], p, k);
      m.quad([x0, y0, z0, 0, 0], [x0, y0, z1, z1 - z0, 0], [x0, y1, z1, z1 - z0, y1 - y0], [x0, y1, z0, 0, y1 - y0], p, k);
      m.quad([x0, y1, z1, 0, 0], [x1, y1, z1, x1 - x0, 0], [x1, y1, z0, x1 - x0, z1 - z0], [x0, y1, z0, 0, z1 - z0], top, k);
      m.quad([x0, y0, z0, 0, 0], [x1, y0, z0, x1 - x0, 0], [x1, y0, z1, x1 - x0, z1 - z0], [x0, y0, z1, 0, z1 - z0], top, k);
    },
    /** An upright round thing: centre, radius, from y0 to y1, over the angles a0 to a1 (0 is +x, turning to +z). */
    round(cx, cz, r, y0, y1, p, k = 0, a0 = 0, a1 = Math.PI * 2, steps = 24, inside = false) {
      for (let i = 0; i < steps; i++) {
        const ta = a0 + ((a1 - a0) * i) / steps;
        const tb = a0 + ((a1 - a0) * (i + 1)) / steps;
        const A = [cx + Math.cos(ta) * r, cz + Math.sin(ta) * r, ta * r];
        const B = [cx + Math.cos(tb) * r, cz + Math.sin(tb) * r, tb * r];
        if (inside) m.quad([A[0], y0, A[1], A[2], 0], [B[0], y0, B[1], B[2], 0], [B[0], y1, B[1], B[2], y1 - y0], [A[0], y1, A[1], A[2], y1 - y0], p, k);
        else m.quad([B[0], y0, B[1], B[2], 0], [A[0], y0, A[1], A[2], 0], [A[0], y1, A[1], A[2], y1 - y0], [B[0], y1, B[1], B[2], y1 - y0], p, k);
      }
    },
    /** A flat round lid or floor at y, facing up (or down). */
    disc(cx, cz, r, y, p, k = 0, a0 = 0, a1 = Math.PI * 2, steps = 24, down = false) {
      for (let i = 0; i < steps; i++) {
        const ta = a0 + ((a1 - a0) * i) / steps;
        const tb = a0 + ((a1 - a0) * (i + 1)) / steps;
        const A = [cx + Math.cos(ta) * r, y, cz + Math.sin(ta) * r, Math.cos(ta) * r, Math.sin(ta) * r];
        const B = [cx + Math.cos(tb) * r, y, cz + Math.sin(tb) * r, Math.cos(tb) * r, Math.sin(tb) * r];
        const O = [cx, y, cz, 0, 0];
        if (down) m.quad(O, A, B, O, p, k);
        else m.quad(O, B, A, O, p, k);
      }
    },
    build() {
      const g = new THREE.BufferGeometry();
      for(const [key,n] of layout){
        const data=new Float32Array(count*n);
        let start=0;
        for(const src of pages){
          data.set(src[key].subarray(0,data.length-start),start);
          start+=n*pageSize;
        }
        g.setAttribute(key,new THREE.BufferAttribute(data,n));
      }
      const indices=count<=65535?new Uint16Array(count*1.5):new Uint32Array(count*1.5);
      for(let i=0,j=0;i<count;i+=4,j+=6){
        indices[j]=i;indices[j+1]=i+1;indices[j+2]=i+2;
        indices[j+3]=i;indices[j+4]=i+2;indices[j+5]=i+3;
      }
      g.setIndex(new THREE.BufferAttribute(indices,1));
      for(const src of pages)if(shellPages.length<10)shellPages.push(src);
      page=null;pages.length=count=0;
      return g;
    },
  };
  return m;
}

/**
 * One long face of a block, standing at z = z0 and looking along +z (or -z with `flip`), from x0 for `length`:
 * piers and bays by turns, a bowed balcony to every bay above the ground, turrets over the piers. A pier is PIER
 * wide and there are as many bays as fit, unless `pier` and `bays` say otherwise; `first` and `last` give the two
 * end piers a width of their own; `open` lists bays whose back wall is left out on one storey, [bay, storey], for
 * whoever builds a wall of their own there. Returns where each pier stands: [x, width].
 */
export function face(m, x0, length, z0, flip, random, { top = true, pier: each = PIER, bays: count, first = each, last = each, open = [] } = {}) {
  const s = flip ? -1 : 1;
  // (a face that looks along -z is the same face seen in a mirror: its corners are wound the other way)
  const Q = (a, b, c, d, p, k) => (flip ? m.quad(b, a, d, c, p, k) : m.quad(a, b, c, d, p, k));
  const bays = count ?? Math.max(1, Math.floor((length - each) / (each + BAY)));
  const unit = (length - first - last + each) / bays;
  const bay = unit - each;
  const H = HEIGHT;
  const piers = [];
  for (let i = 0; i <= bays; i++) {
    const pier = i === 0 ? first : i === bays ? last : each;
    const px = i ? x0 + i * unit + (first - each) : x0;
    piers.push([px, pier]);
    const k = random();
    // the pier, and its turret
    Q([px, 0, z0, px, 0], [px + pier, 0, z0, px + pier, 0], [px + pier, H + 0.85, z0, px + pier, H + 0.85], [px, H + 0.85, z0, px, H + 0.85], PART.wall, k);
    if (top) {
      const zt = z0 - s * 0.9;
      const za = Math.min(z0, zt);
      const zb = Math.max(z0, zt);
      const y0 = H;
      const y1 = H + 1.62;
      // (its front carries the slots: metres across from its middle)
      Q([px, y0, z0, -pier / 2, 0], [px + pier, y0, z0, pier / 2, 0], [px + pier, y1, z0, pier / 2, 1.62], [px, y1, z0, -pier / 2, 1.62], PART.turret, k);
      m.quad([px + pier, y0, zb, 0, 0], [px + pier, y0, za, 0.9, 0], [px + pier, y1, za, 0.9, 1.62], [px + pier, y1, zb, 0, 1.62], PART.wall, k);
      m.quad([px, y0, za, 0, 0], [px, y0, zb, 0.9, 0], [px, y1, zb, 0.9, 1.62], [px, y1, za, 0, 1.62], PART.wall, k);
      Q([px + pier, y0, zt, 0, 0], [px, y0, zt, pier, 0], [px, y1, zt, pier, 1.62], [px + pier, y1, zt, 0, 1.62], PART.wall, k);
      m.quad([px, y1, zb, 0, 0], [px + pier, y1, zb, pier, 0], [px + pier, y1, za, pier, 0.9], [px, y1, za, 0, 0.9], PART.slab, k);
      // pigeons, on some
      if (random() < 0.5) {
        const n = 1 + Math.floor(random() * 3);
        for (let b = 0; b < n; b++) {
          const bx = px + 0.15 + random() * (pier - 0.4);
          const bz = (za + zb) / 2 + (random() - 0.5) * 0.5;
          m.box(bx, y1, bz - 0.05, bx + 0.22, y1 + 0.13, bz + 0.06, PART.bird);
          m.box(bx + 0.14, y1 + 0.1, bz - 0.03, bx + 0.24, y1 + 0.21, bz + 0.04, PART.bird);
        }
      }
    }
    if (i === bays) break;
    const bx0 = px + pier;
    const bx1 = bx0 + bay;
    const kb = random();
    const zr = z0 - s * RECESS;
    // the bay's back wall, its cheeks, and the parapet over it
    const gone = open.filter(([b]) => b === i).map(([, f]) => f);
    for (let f = 0, from = 0; f <= FLOORS; f++) {
      if (f < FLOORS && !gone.includes(f)) continue;
      if (f > from) Q([bx0, from * STOREY, zr, 0, from * STOREY], [bx1, from * STOREY, zr, bay, from * STOREY], [bx1, f * STOREY, zr, bay, f * STOREY], [bx0, f * STOREY, zr, 0, f * STOREY], PART.recess, kb);
      from = f + 1;
    }
    Q([bx0, 0, z0, 0, 0], [bx0, 0, zr, RECESS, 0], [bx0, H, zr, RECESS, H], [bx0, H, z0, 0, H], PART.cheek, kb);
    Q([bx1, 0, zr, 0, 0], [bx1, 0, z0, RECESS, 0], [bx1, H, z0, RECESS, H], [bx1, H, zr, 0, H], PART.cheek, kb);
    Q([bx0, H, z0, bx0, H], [bx1, H, z0, bx1, H], [bx1, H + 0.85, z0, bx1, H + 0.85], [bx0, H + 0.85, z0, bx0, H + 0.85], PART.wall, kb);
    // a bowed balcony to each storey above the ground, and a bowed shade over the top one
    const steps = 9;
    const bow = (t) => z0 + s * BOW * Math.sin(Math.PI * t) ** 0.7;
    for (let f = 1; f <= FLOORS; f++) {
      const y = f * STOREY;
      const shade = f === FLOORS;
      const y0 = shade ? y - 0.34 : y - 0.16;
      const y1 = shade ? y + 0.02 : y + 0.98;
      for (let j = 0; j < steps; j++) {
        const ta = j / steps;
        const tb = (j + 1) / steps;
        const xa = bx0 + bay * ta;
        const xb = bx0 + bay * tb;
        const za = bow(ta);
        const zb = bow(tb);
        // the lip outside and in, its top, the floor and what is under it
        Q([xa, y0, za, xa, 0], [xb, y0, zb, xb, 0], [xb, y1, zb, xb, y1 - y0], [xa, y1, za, xa, y1 - y0], PART.lip, kb + f * 0.071);
        if (!shade) {
          const ia = za - s * 0.13;
          const ib = zb - s * 0.13;
          Q([xb, y, ib, xb, 0.16], [xa, y, ia, xa, 0.16], [xa, y1, ia, xa, y1 - y0], [xb, y1, ib, xb, y1 - y0], PART.lip, kb + f * 0.071);
          Q([xa, y1, za, xa, 0], [xb, y1, zb, xb, 0], [xb, y1, ib, xb, 0.13], [xa, y1, ia, xa, 0.13], PART.slab, kb);
        }
        Q([xa, shade ? y1 : y, zr, xa, 0], [xb, shade ? y1 : y, zr, xb, 0], [xb, shade ? y1 : y, zb, xb, RECESS], [xa, shade ? y1 : y, za, xa, RECESS], PART.slab, kb);
        Q([xa, y0, za, xa, 0], [xb, y0, zb, xb, 0], [xb, y0, zr, xb, RECESS], [xa, y0, zr, xa, RECESS], PART.cheek, kb);
      }
      // a tarpaulin or a net across some of them, hung from the slab above
      if (!shade && random() < 0.2) {
        const kt = random();
        const drop = 0.2 + 0.5 * random();
        for (let j = 1; j < steps - 1; j++) {
          const ta = j / steps;
          const tb = (j + 1) / steps;
          Q([bx0 + bay * ta, y + 0.98, bow(ta) - s * 0.06, bay * ta, 0], [bx0 + bay * tb, y + 0.98, bow(tb) - s * 0.06, bay * tb, 0], [bx0 + bay * tb, y + STOREY - 0.2 - drop * 0.2, bow(tb) - s * 0.06, bay * tb, 2], [bx0 + bay * ta, y + STOREY - 0.2 - drop * 0.2, bow(ta) - s * 0.06, bay * ta, 2], PART.tarp, kt);
        }
      }
    }
  }
  return piers;
}

/** A black tank on its iron stand, a solar heater, an aerial: what stands on every roof here. */
export function roofThings(m, x0, x1, z, y, random) {
  for (let x = x0 + 4; x < x1 - 3; x += 7 + 6 * random()) {
    const what = random();
    const zz = z + (random() - 0.5) * 3;
    if (what < 0.34) {
      // tank on a stand
      for (const [dx, dz] of [[-0.75, -0.75], [0.75, -0.75], [-0.75, 0.75], [0.75, 0.75]]) m.box(x + dx - 0.05, y, zz + dz - 0.05, x + dx + 0.05, y + 1.9, zz + dz + 0.05, PART.dark);
      for (const yy of [0.7, 1.82]) {
        m.box(x - 0.8, y + yy, zz - 0.8, x + 0.8, y + yy + 0.07, zz - 0.72, PART.dark);
        m.box(x - 0.8, y + yy, zz + 0.72, x + 0.8, y + yy + 0.07, zz + 0.8, PART.dark);
        m.box(x - 0.8, y + yy, zz - 0.8, x - 0.72, y + yy + 0.07, zz + 0.8, PART.dark);
        m.box(x + 0.72, y + yy, zz - 0.8, x + 0.8, y + yy + 0.07, zz + 0.8, PART.dark);
      }
      m.round(x, zz, 0.72, y + 1.9, y + 3.25, PART.dark, 0, 0, Math.PI * 2, 14);
      m.disc(x, zz, 0.72, y + 3.25, PART.dark, 0, 0, Math.PI * 2, 14);
      m.round(x, zz, 0.3, y + 3.25, y + 3.4, PART.dark, 0, 0, Math.PI * 2, 8);
    } else if (what < 0.7) {
      // solar heater: a drum lying on a frame, its panel sloping down in front
      m.box(x - 0.85, y + 1.0, zz - 0.3, x + 0.85, y + 1.6, zz + 0.3, PART.steel);
      m.quad([x - 0.8, y + 0.2, zz + 1.5, 0, 0], [x + 0.8, y + 0.2, zz + 1.5, 1.6, 0], [x + 0.8, y + 1.0, zz + 0.3, 1.6, 1.4], [x - 0.8, y + 1.0, zz + 0.3, 0, 1.4], PART.dark);
      for (const dx of [-0.8, 0.75]) m.box(x + dx, y, zz - 0.3, x + dx + 0.05, y + 1.0, zz - 0.25, PART.dark);
    }
    // an aerial, leaning a little
    if (random() < 0.7) {
      const ax = x + 1.5 + random();
      const az = zz + (random() - 0.5) * 2;
      const h = 2.2 + 2.2 * random();
      const lean = (random() - 0.5) * 0.25;
      m.quad([ax - 0.025, y, az, 0, 0], [ax + 0.025, y, az, 0.05, 0], [ax + 0.025 + lean, y + h, az, 0.05, h], [ax - 0.025 + lean, y + h, az, 0, h], PART.dark);
      m.quad([ax, y, az + 0.025, 0, 0], [ax, y, az - 0.025, 0.05, 0], [ax + lean, y + h, az - 0.025, 0.05, h], [ax + lean, y + h, az + 0.025, 0, h], PART.dark);
    }
  }
}

/** A whole block of `length` by `depth`, standing on y = 0 about its own middle, its long faces along x. */
/** `openEnd` (-1 or 1) leaves that end without its wall, for whoever builds one of their own there. */
export function blockGeometry({ length, depth, tower = 0, seed = 1, openEnd = 0 }) {
  const m = shell();
  const random = mulberry(seed * 977 + 5);
  const x0 = -length / 2;
  const z = depth / 2;
  const H = HEIGHT;
  face(m, x0, length, z, false, random);
  face(m, x0, length, -z, true, random);
  // its ends, and the roof with its low wall behind the turrets
  for (const sx of [-1, 1]) {
    if (sx === openEnd) continue;
    const x = sx * (length / 2);
    const a = [x, 0, sx * z, -z, 0];
    const b = [x, 0, -sx * z, z, 0];
    m.quad(a, b, [x, H + 0.85, -sx * z, z, H + 0.85], [x, H + 0.85, sx * z, -z, H + 0.85], PART.end, 0.31 + 0.2 * sx);
  }
  m.quad([x0, H, z, 0, 0], [-x0, H, z, length, 0], [-x0, H, -z, length, depth], [x0, H, -z, 0, depth], PART.slab);
  roofThings(m, x0, -x0, 0, H, random);
  if (tower) {
    // the stair drum at one end, a storey's worth of blank wall above the roof and a tank on top
    const cx = tower * (length / 2 + 2.6);
    m.round(cx, 0, 4.3, 0, H + 1.5, PART.drum, 0.63, 0, Math.PI * 2, 32);
    m.disc(cx, 0, 4.3, H + 1.5, PART.slab, 0, 0, Math.PI * 2, 32);
    roofThings(m, cx - 5.5, cx + 4, 0, H + 1.5, mulberry(seed + 1));
  }
  return m.build();
}

/**
 * `paint` gives the hostel's colours where they are not this scene's: plaster, lip, back, wood, each [r, g, b];
 * `age` (0 to 1) how weathered its walls are painted; `band` (1) a band of the back's paint on its halls' parapets;
 * `built` where it stands among things that throw shade (the campus), and asks for the sun as sunAt.
 */
export function createBlockMaterial(field, paint = {}) {
  const colour = (rgb) => ({ value: new THREE.Vector3(...rgb) });
  const plaster = paint.plaster ?? [0.8, 0.5, 0.37];
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: vertex,
    fragmentShader: fragment,
    uniforms: {
      ...field.uniforms,
      uStorey: { value: STOREY },
      uPlaster: colour(plaster),
      uLip: colour(paint.lip ?? [0.83, 0.62, 0.4]),
      uBack: colour(paint.back ?? plaster),
      uWood: colour(paint.wood ?? [0.3, 0.13, 0.07]),
      uAge: { value: paint.age ?? 0 },
      uBand: { value: paint.band ?? 0 },
    },
    defines: paint.built ? { BUILT_SHADE: 1 } : {},
    side: THREE.DoubleSide,
  });
}
