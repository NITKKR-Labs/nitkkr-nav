// A plain building, for every footprint nobody has modelled: the outline raised to its storeys, a flat roof behind
// a low parapet, courtyards left open, a concrete apron round its foot, a step and a door where the way in is.
// Painted in the hostel's manner (src/h8/block.js): each face in the light or in the sky's shade, what is on the wall
// drawn from the wall's own metres, and the weather on it as wear.js has it.
//
// The campus has a few families of such buildings, and a building is told which it is (`family`, below) and
// anything of its own, in its entry (data/overrides.json). All of it optional:
//
//   family   one of FAMILY: the settings a staff house, a mess, a row of shops... comes with
//   look     what is on its walls: 'room' a window to each bay of each storey (the default), 'house' the same
//            smaller and barred, a door to every third bay of its front; 'hall' wide steel lights; 'shop' a row of
//            shop fronts under their boards, rooms over them; 'shed' a blank wall, a steel door here and a vent
//            there; 'gallery' a gallery or a balcony to each bay of each storey behind a parapet (`rail`: behind a
//            railing; `broad`: only every other half bay of it open, the rest wall); 'slab' a room's door and window
//            in one opening every six metres and a slit beside it (slab.js stands its balconies in front)
//   wall     'plaster' colour-washed (the default), 'white' limewash, which weathers worst, 'brick' painted brick
//   colour   the wall's paint, '#rrggbb' or [r, g, b] as a shader mixes it (wear.js has the measured ones)
//   trim     the paint of its sunshades, sills, bands and parapets
//   bands    true for a band of the trim at every floor
//   panel    true where some walls are left as a panel of dark brick (the staff houses)
//   soot     true where a kitchen's or a generator's vents have blacked the wall over them
//   levels   storeys                              storey   metres to a storey (3.3)
//   roof     'flat' (the default) or 'solar': rows of panels on it
//   tanks    true for black water tanks on the roof, a few to its size
//   door     false for none
import * as THREE from 'three';
import { COMMON } from '../../lib/index.js';
import { materialResponse } from '../../experience/materials.js';
import { turning } from '../map.js';
import { lifeOf } from './night.js';
import { WALL, WEAR, glsl } from './wear.js';

const STOREY = 3.3;
export const PLINTH = 0.45;
const PARAPET = 0.7;
const THICK = 0.24;
const APRON = 0.9;
// washes a campus building comes in, when nothing says: cream, the salmon of the hostels, a weathered white
const WASHES = [[0.8, 0.71, 0.56], [0.78, 0.53, 0.42], [0.74, 0.72, 0.67]];
const SALMON = 1;
const LOOK = { room: 0, gallery: 1, shop: 2, hall: 3, shed: 4, house: 5, slab: 6 };
const STUFF = { plaster: 0, white: 1, brick: 2 };
/** How wide a bay is, for each look (`broad` galleries are 6.4). The shader has the same numbers. */
const BAY = [3.3, 3.3, 4.0, 3.6, 4.2, 3.9, 6.1];
// what a face is: the shader paints each its own way
export const PART = { wall: 0, roof: 1, coping: 2, apron: 3, concrete: 4, tank: 5, sheet: 6 };

/**
 * The campus's families of plain building, each with where it was seen (h8-refs/campus-drone: the drone's clip and
 * second, the institute's photograph in All-Hostels-f.pdf, or the satellite's picture alone).
 */
export const FAMILY = {
  // staff houses: limewashed boxes gone grey in runs, a wall here and there a panel of dark brick, a flat roof
  // behind a low parapet (clip 0002 at 100 s, the houses north of the main road)
  house: { look: 'house', wall: 'white', colour: WALL.white, trim: WALL.white_old, panel: true, storey: 3.0, levels: 1, tanks: true },
  // rows of staff quarters in dark brick, a white band at every floor (clip 0021 at 20 s, the south-west rows)
  row: { look: 'house', wall: 'brick', colour: WALL.brick_dark, trim: WALL.white, bands: true, storey: 3.0, levels: 2, tanks: true },
  // a hostel's mess: one tall storey of red painted brick, its kitchen's vents blacked (clip 0019 at 48 s)
  mess: { look: 'hall', wall: 'brick', colour: WALL.red, trim: WALL.cream, storey: 4.0, levels: 1, soot: true, tanks: true },
  // the shopping complex: a maroon upper floor over a white arcade of shop fronts under coloured boards (clip 0003
  // at 26 s; web-refs/images/market)
  shops: { look: 'shop', wall: 'brick', colour: WALL.maroon, trim: WALL.white_old, storey: 3.4, levels: 2 },
  // the sports complex: red painted brick, a white-framed barred window to a bay (clip 0008 at 80 s)
  sports: { look: 'room', wall: 'brick', colour: WALL.red_bright, trim: WALL.white, storey: 3.6, levels: 2 },
  // an institute's block nobody has seen from the ground: colour-washed plaster, wide windows
  hall: { look: 'hall', wall: 'plaster', trim: WALL.fascia },
  // a pump house, a store, a substation: a blank plastered box with a steel door
  utility: { look: 'shed', wall: 'plaster', colour: WALL.fascia, trim: WALL.concrete, storey: 3.6, levels: 1, soot: true },
  // Visvesvaraya Bhawan (H10): white, five storeys, a railed balcony to every room, panels on every roof (clip
  // 0019 at 172 s, and the institute's photograph)
  h10: { look: 'gallery', wall: 'white', colour: WALL.h10, trim: WALL.h10, rail: true, storey: 3.1, levels: 5, roof: 'solar', tanks: true },
  // Vivekananda Bhawan (H11): putty beige, a gallery behind a solid parapet to every storey (clip 0019 at 76 s)
  h11: { look: 'gallery', wall: 'plaster', colour: WALL.h11, trim: WALL.white, storey: 3.1, levels: 6, roof: 'solar', tanks: true },
  // the red hostels with a cream band at every floor and a railed balcony to every other half bay (clip 0002 at 64 s)
  banded: { look: 'gallery', wall: 'brick', colour: WALL.red, trim: WALL.cream, rail: true, broad: true, storey: 3.1, levels: 3, roof: 'solar', tanks: true },
  // the red hostels with a white box of balconies to each room (clip 0019 at 48 s; slab.js stands the boxes)
  boxed: { look: 'slab', wall: 'brick', colour: WALL.red_orange, trim: WALL.white, storey: 3.1, levels: 3, roof: 'solar', tanks: true },
};

/** A building nobody has told its family is taken for what the map guessed it to be from above (its `group`). */
const BY_GROUP = [
  [/^staff (housing|quarters)/, 'house'],
  [/^utility/, 'utility'],
];
const familyOf = (entry) => FAMILY[entry.family ?? BY_GROUP.find(([group]) => group.test(entry.group ?? ''))?.[1]];

const vertex = /* glsl */ `
${COMMON}
in vec2 aAt;     // metres along the wall and up it
in vec3 aRun;    // the wall's whole length, the roof's height, and what the face is (PART)
in vec4 aStyle;  // a wall's storey, look, what it is made of and its flags; a roof's kind in y
in vec3 aPaint;
in vec3 aTrim;
in vec3 aDoor;   // where along the wall the way in is, how far to the next one (0: only one; below 0: none), and a number of the wall's own
in float aCell;  // a number of the building's own, 0 to 1
in vec2 aLife;   // how many of its rooms have a light on in the evening, and in the small hours (night.js)
out vec3 vWorld;
out vec3 vNormal;
out vec2 vAt;
out vec3 vRun;
out vec4 vStyle;
out vec3 vPaint;
out vec3 vTrim;
out vec3 vDoor;
out float vCell;
out vec2 vLife;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  vNormal = normal;
  vAt = aAt;
  vRun = aRun;
  vStyle = aStyle;
  vPaint = aPaint;
  vTrim = aTrim;
  vDoor = aDoor;
  vCell = aCell;
  vLife = aLife;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const fragment = /* glsl */ `
${COMMON}
${WEAR}
${materialResponse}
layout(location = 0) out vec4 outC;
in vec3 vWorld;
in vec3 vNormal;
in vec2 vAt;
in vec3 vRun;
in vec4 vStyle;
in vec3 vPaint;
in vec3 vTrim;
in vec3 vDoor;
in float vCell;
in vec2 vLife;
const float PLINTH = ${PLINTH.toFixed(2)};
const float PARAPET = ${PARAPET.toFixed(2)};
const vec3 BRICK_DARK = ${glsl(WALL.brick_dark)};
const vec3 CONCRETE = ${glsl(WALL.concrete)};
const vec3 STEEL = vec3(0.1, 0.1, 0.11);

// a pane by day: dark, the sky's grey in the top of it
vec3 glassOf(float up) {
  return mix(vec3(0.05, 0.06, 0.09), vec3(0.17, 0.23, 0.31), up * 0.7);
}
// one of a few colours washing comes in
vec3 cloth(float h) {
  return h < 0.22 ? vec3(0.82, 0.82, 0.78) : h < 0.4 ? vec3(0.16, 0.3, 0.55) : h < 0.55 ? vec3(0.6, 0.12, 0.1) : h < 0.7 ? vec3(0.35, 0.37, 0.4) : h < 0.85 ? vec3(0.75, 0.6, 0.2) : vec3(0.2, 0.42, 0.34);
}
// the paint of a building's doors and shutters: teal, a brown, a grey-blue, by the building
vec3 woodOf(float cell) {
  float k = fract(cell * 7.31);
  return k < 0.4 ? vec3(0.06, 0.13, 0.12) : k < 0.75 ? vec3(0.27, 0.12, 0.065) : vec3(0.16, 0.22, 0.27);
}

void main() {
  vec3 N = normalize(vNormal);
  // (a thin thing is seen from both sides: its face is whichever looks at the eye)
  N *= 1.0 - 2.0 * step(0.0, dot(N, vWorld - uCamPos));
  float part = floor(vRun.z + 0.5);
  // (the building's number as a whole one: carried across a face it comes back a hair off itself, which a hash turns
  // into another answer altogether)
  float cellId = floor(vCell * 997.0 + 0.5);
  float px = max(fwidth(vAt.x), fwidth(vAt.y));
  float dabs = texture(tStrokes, vAt / 6.0 + vCell * 3.7).r - 0.5;
  float wash = texture(tNoise, vAt * vec2(0.09, 0.13) + vCell * 5.0).r - 0.5;
  float patches = texture(tNoise, vAt * vec2(0.06, 0.05) + vCell * 2.0 + 0.4).b;
  // (the sun as it reaches this place: under cloud, in a tree's shade or a building's it does not: ../shade.js)
  float lit = smoothstep(0.02, 0.14, dot(N, uSunDir)) * sunAt(vWorld);
  vec3 paint = vPaint;
  vec3 response=PBR_CAST_PLASTER;
  float deep = 0.0;   // how far out of the sky's light as well as the sun's
  // what shines by itself after dark, and how much of the place it takes
  vec4 shine = vec4(0.0);

  if (part == 0.0) {
    float len = vRun.x;
    float top = vRun.y;
    float S = vStyle.x;
    int look = int(vStyle.y + 0.5);
    int stuff = int(vStyle.z + 0.5);
    // (a number carried across a face comes back a hair off itself: rounded before it is taken apart)
    int flags = int(vStyle.w + 0.5);
    bool banded = (flags & 1) != 0;
    bool railed = (flags & 2) != 0;
    bool sooty = (flags & 4) != 0;
    bool panelled = (flags & 8) != 0;
    bool broad = (flags & 16) != 0;
    float y = vAt.y;
    vec2 rain = wearRain(vAt, vCell);
    // what the wall is made of, and its paint as years have left it
    bool brick = stuff == 2 || (panelled && vDoor.z > 0.6);
    if(brick) response=PBR_FIRED_BRICK;
    vec3 body = (brick && stuff != 2 ? BRICK_DARK : vPaint) * (1.0 + dabs * 0.14 + wash * 0.26);
    if (brick) body = wearBrick(body, vAt, vCell, px, N);
    body = wearPaint(body, brick ? vec3(0.42, 0.24, 0.17) : vec3(0.5, 0.48, 0.45), vAt, vCell, px, brick ? 0.3 : stuff == 1 ? 0.55 : 0.7);
    vec3 trim = vTrim * (1.0 + dabs * 0.12 + wash * 0.2);
    vec3 wood = woodOf(cellId / 997.0) * (1.0 + dabs * 0.3);
    paint = body;

    float B = look == 1 ? (broad ? 6.4 : ${BAY[1].toFixed(1)}) : look == 2 ? ${BAY[2].toFixed(1)} : look == 3 ? ${BAY[3].toFixed(1)} : look == 4 ? ${BAY[4].toFixed(1)} : look == 5 ? ${BAY[5].toFixed(1)} : look == 6 ? ${BAY[6].toFixed(1)} : ${BAY[0].toFixed(1)};
    float bays = max(1.0, floor(len / B + 0.5));
    float bay = len / bays;
    float bi = floor(vAt.x / bay);
    float bx = (fract(vAt.x / bay) - 0.5) * bay;
    float sy = (y - PLINTH) / S;
    float storey = floor(sy);
    float h = fract(sy) * S;   // metres above this storey's floor
    float walled = step(0.0, sy) * step(y, top - 0.02) * step(2.6, len);
    float who = hash12(vec2(bi + cellId + 91.0, storey));
    float far = smoothstep(0.5, 1.4, px);
    float seen = walled * (1.0 - far);
    // the way in, and the bay of the ground floor it takes
    float dx = vDoor.y > 0.0 ? mod(vAt.x - vDoor.x + vDoor.y * 0.5, vDoor.y) - vDoor.y * 0.5 : vAt.x - vDoor.x;
    float doored = step(abs(dx), bay * 0.5) * step(sy, 1.0) * step(-0.5, vDoor.y);
    // how far below the nearest ledge that sheds water this place is (9: under none), how far that ledge's runs
    // reach, and how much of the place is something rain leaves no mark on (glass, the dark of an opening)
    float edge = 9.0;
    float reach = 1.6;
    float clean = 0.0;

    if (look == 0 || look == 5 || (look == 2 && storey >= 1.0)) {
      // a window to each bay of each storey, in the middle of its bay: a concrete sunshade over it, a sill under,
      // bars across it (a house's are a grille of upright rods)
      float ww = look == 5 ? 0.55 : 0.68;
      float c = h - S * 0.52;
      float open = (1.0 - doored) * seen;
      float glass = step(abs(bx), ww) * step(abs(c), 0.62);
      float frame = step(abs(bx), ww + 0.08) * step(abs(c), 0.7);
      vec3 pane = glassOf(smoothstep(-0.5, 0.6, c));
      // (a curtain drawn in some)
      pane = mix(pane, vec3(0.5, 0.42, 0.34), step(0.7, who) * step(bx, 0.1) * 0.7);
      float bars = max(wearLine(bx, 0.05, px), wearLine(c - 0.1, 0.05, px));
      if (look == 5) bars = max(bars, wearLine((0.5 - abs(fract(bx / 0.15) - 0.5)) * 0.15, 0.016, px) * wearSeen(0.15, px));
      if(glass>.5) pane=oldGlass(pane,vec2(bx,c),vec2(ww*2.,1.24),N,normalize(uCamPos-vWorld),px,1.);
      response=mix(response,PBR_GLASS,glass*open*(1.-bars));
      pane = mix(pane, wood * 1.3 + 0.06, bars);
      paint = mix(paint, wood * 1.3 + 0.06, frame * open);
      paint = mix(paint, pane, glass * open);
      // after dark, the rooms with a light on: the pane is the room's light, brightest up by the tube, the bars dark
      // against it. Too far off to tell a pane, a lit room is still a point of light: what its window comes to.
      vec4 room = roomLight(vec2(bi + cellId, storey), vLife.x, vLife.y);
      shine = vec4(room.rgb * (1.0 - 0.75 * bars) * (0.72 + 0.28 * smoothstep(-0.6, 0.6, c)), room.a * walled * (1.0 - doored) * mix(glass, 0.16, far) * (1.0 - smoothstep(3.0, 5.0, px)));
      float shade = step(abs(bx), ww + 0.32) * step(0.74, c) * step(c, 0.86);
      paint = mix(paint, trim, shade * open);
      paint *= 1.0 - 0.36 * step(abs(bx), ww + 0.32) * step(0.56, c) * step(c, 0.74) * open * (1.0 - glass);
      float sill = step(abs(bx), ww + 0.14) * step(-0.8, c) * step(c, -0.7);
      paint = mix(paint, trim * 0.8, sill * open);
      clean = glass * open;
      if (abs(bx) < ww + 0.14 && doored < 0.5 && c < -0.8) {
        edge = -0.8 - c;
        reach = 1.7;
      }
      // a cooler in some windows: a grey box of slats on a stand of angle iron, and the rust it has dripped
      // down the wall for years; under others the box of an air conditioner, and its drip
      float cooler = step(look == 5 ? 0.62 : 0.86, who) * (1.0 - doored);
      float boxed = cooler * step(abs(bx + 0.08), 0.42) * step(-0.72, c) * step(c, 0.16);
      vec3 box = vec3(0.5, 0.53, 0.55) * (0.72 + 0.3 * step(0.5, fract(c / 0.09)) * wearSeen(0.09, px)) * (1.0 - 0.3 * step(c, -0.6));
      paint = mix(paint, box, boxed * seen);
      shine.a *= 1.0 - boxed;
      float drip = cooler * step(abs(bx + 0.08), 0.3 + 0.1 * rain.y) * step(c, -0.8) * (1.0 - smoothstep(0.3, 1.5 + rain.x, -0.8 - c));
      paint = mix(paint, paint * vec3(0.62, 0.45, 0.34), drip * smoothstep(0.3, 0.6, rain.y + 0.2) * 0.75 * seen);
      float unit = step(who, look == 5 ? 0.1 : 0.2) * (1.0 - doored) * step(1.0, sy);
      float cased = unit * step(abs(bx - ww - 0.55), 0.4) * step(-0.95, c) * step(c, -0.4);
      float fan = 1.0 - smoothstep(0.17, 0.2, length(vec2(bx - ww - 0.62, c + 0.67)));
      paint = mix(paint, mix(vec3(0.7, 0.71, 0.7), vec3(0.2, 0.21, 0.22), fan * wearSeen(0.4, px)) * (1.0 - 0.25 * step(c, -0.88)), cased * seen);
      paint = mix(paint, paint * WEAR_SOOT, unit * step(abs(bx - ww - 0.5), 0.09) * step(c, -0.95) * (1.0 - smoothstep(0.4, 2.2, -0.95 - c)) * 0.8 * seen);
    } else if (look == 1) {
      // a gallery to every bay of every storey: a parapet or a railing, the dark of the gallery over it, a door
      // and a window in its back wall, the room's washing, and the edge of the slab above
      // (Visvesvaraya Bhawan's balconies are a room's each, with wall between them; Vivekananda Bhawan's run on)
      float pier = broad ? bay * 0.25 : railed ? bay * 0.2 : 0.24;
      float gx = broad ? bx + bay * 0.25 : bx;
      float between = step(abs(gx), bay * 0.5 - (broad ? bay * 0.25 : 0.0) - (broad ? 0.0 : pier));
      float slab = step(S - 0.3, h);
      float low = step(h, 1.0);
      float gap = between * (1.0 - slab) * (1.0 - low);
      vec3 back = trim * 0.8;
      float door = step(abs(gx + 0.62), 0.42) * step(h, 2.15);
      float win = step(abs(gx - 0.62), 0.5) * step(1.05, h) * step(h, 2.15);
      float bars = max(wearLine(gx - 0.62, 0.04, px), wearLine(h - 1.6, 0.04, px));
      back = mix(back, wood * (0.8 + 0.25 * step(0.5, fract((gx + 0.62) * 2.4))), door);
      back = mix(back, mix(glassOf(smoothstep(1.05, 2.15, h)), wood * 1.2, bars), win);
      float cx = vAt.x / 0.46 + who * 7.0;
      float each = hash12(vec2(floor(cx), storey + cellId + 31.0));
      float hangs = step(0.45, each) * step(0.3, who) * step(abs(fract(cx) - 0.5), 0.36) * step(1.3 - 0.45 * fract(each * 7.3), h) * step(h, 1.95);
      back = mix(back, cloth(fract(each * 13.7)) * (0.7 + 0.25 * step(0.5, fract(vAt.x * 9.0))), hangs);
      // (a cooler on the gallery of some)
      float cooler = step(0.84, who) * step(abs(gx - 0.62), 0.38) * step(1.0, h) * step(h, 1.7);
      back = mix(back, vec3(0.5, 0.53, 0.55) * (0.6 + 0.25 * step(0.5, fract(h / 0.09)) * wearSeen(0.09, px)), cooler);
      vec3 rail = trim;
      if (railed) {
        float fine = wearSeen(0.06, px);
        float rods = max(mix(0.24, wearLine((0.5 - abs(fract(gx / 0.12) - 0.5)) * 0.12, 0.018, px), fine), max(wearLine(h - 0.97, 0.05, px), wearLine(h - 0.1, 0.05, px)));
        rail = mix(mix(back, trim * 0.5, step(h, 0.06)), STEEL, rods);
        // (a towel over the rail of some)
        rail = mix(rail, cloth(fract(each * 5.1)) * 0.9, step(0.8, each) * step(abs(fract(cx) - 0.5), 0.4) * step(0.45, h));
      }
      vec3 made = mix(paint, mix(back, rail, low), between * (1.0 - slab));
      made = mix(made, trim, between * slab);
      // far off a storey is a stroke of what it comes to: half wall, half the dark of its galleries
      made = mix(made, mix(body, back, 0.5 * between), far);
      paint = mix(paint, made, walled);
      // After dark most rooms have a light on, and the gallery's own tube burns in one bay in three all night:
      // the pane is the room's light, and a little of the tube's falls on the back wall.
      vec4 room = roomLight(vec2(bi + cellId, storey), vLife.x, vLife.y);
      float tube = step(0.66, hash12(vec2(bi * 3.0 + cellId + 57.0, storey))) * lampsOn();
      shine = vec4(room.rgb * (1.0 - 0.75 * bars), room.a * gap * win * (1.0 - hangs) * (1.0 - cooler) * walled * (1.0 - far));
      response=mix(response,PBR_GLASS,gap*win*(1.-bars)*(1.-hangs)*(1.-cooler)*seen);
      shine = mix(vec4(back * vec3(0.78, 0.93, 1.0) * 0.3 / uEye, tube * gap * walled * 0.85), shine, step(0.001, shine.a));
      deep = 0.72 * gap * walled * (1.0 - far);
      lit *= 1.0 - gap * walled * (1.0 - far);
      clean = gap * walled;
      if (railed) clean = max(clean, between * low * walled);
      if (between > 0.5 && !railed && h < 1.0) {
        edge = 1.0 - h;
        reach = 1.0;
      }
      if (between < 0.5 && h < S - 0.3) {
        edge = S - 0.3 - h;
        reach = 2.0;
      }
      if (broad && between < 0.5) {
        // the wall between two balconies: a small window to the room behind it, in a frame of the trim
        float c = h - S * 0.55;
        float wx = bx - bay * 0.25;
        float pane = step(abs(wx), 0.45) * step(abs(c), 0.5) * walled * (1.0 - far);
        paint = mix(paint, trim, step(abs(wx), 0.55) * step(abs(c), 0.6) * walled * (1.0 - far));
        paint = mix(paint, mix(glassOf(smoothstep(-0.5, 0.5, c)), wood * 1.2, max(wearLine(wx, 0.04, px), wearLine(c, 0.04, px))), pane);
        vec4 other = roomLight(vec2(bi + 0.5 + cellId, storey), vLife.x, vLife.y);
        shine = mix(shine, vec4(other.rgb, other.a), pane);
        clean = max(clean, pane);
        if (abs(wx) < 0.55 && c < -0.6) {
          edge = -0.6 - c;
          reach = 1.4;
        }
      }
    } else if (look == 2) {
      // the ground floor of a row of shops: each front open on its dark or shut by a ribbed steel shutter, some
      // half down; a board over each in the shop's own colour, its words too far to read
      // (the ground floor is an arcade in the trim's white)
      paint = trim * (1.0 - 0.12 * smoothstep(0.4, 0.7, patches));
      float front = step(abs(bx), bay * 0.5 - 0.3) * step(h, 2.5);
      float down = who < 0.34 ? 0.0 : who < 0.6 ? 1.0 : 0.3;
      float shutter = step(2.5 * (1.0 - down), h);
      vec3 steel = vec3(0.4, 0.42, 0.44) * (0.82 + 0.22 * step(0.5, fract(h / 0.09)) * wearSeen(0.09, px)) * (1.0 - 0.25 * smoothstep(0.5, 0.75, rain.x));
      // (a counter across the mouth of some, the dark of the shop over it)
      vec3 inside = mix(vec3(0.06, 0.055, 0.06), vec3(0.2, 0.16, 0.12) * (1.0 + dabs * 0.4), step(h, 0.95) * step(0.5, hash12(vec2(bi, cellId + 7.0))) * step(bx, bay * 0.12));
      paint = mix(paint, mix(inside, steel, shutter), front * seen);
      float fascia = step(abs(bx), bay * 0.5 - 0.12) * step(2.6, h) * step(h, 3.2);
      float kind = hash12(vec2(bi + 3.0, cellId + 41.0));
      vec3 board = kind < 0.3 ? vec3(0.05, 0.16, 0.42) : kind < 0.5 ? vec3(0.72, 0.27, 0.05) : kind < 0.68 ? vec3(0.05, 0.05, 0.06) : kind < 0.85 ? vec3(0.72, 0.72, 0.68) : vec3(0.5, 0.07, 0.07);
      float word = step(0.3, hash12(vec2(floor(bx / 0.2), bi + 7.0))) * step(abs(h - 2.9), 0.13) * step(abs(bx), bay * 0.5 - 0.6) * wearSeen(0.4, px);
      board = mix(board, kind > 0.68 && kind < 0.85 ? vec3(0.1, 0.12, 0.3) : vec3(0.85, 0.85, 0.8), word * 0.85);
      paint = mix(paint, board * (1.0 + dabs * 0.2), fascia * seen);
      // (an open shop is lit from inside until it shuts, and its board by a tube)
      vec4 room = roomLight(vec2(bi + cellId, 0.0), vLife.x, vLife.y);
      shine = vec4(mix(inside * 6.0 + 0.25, board * 1.6, fascia) * vec3(1.0, 0.93, 0.8) * 0.75 / uEye, room.a * max(front * (1.0 - shutter), fascia * 0.8) * seen);
      deep = 0.6 * front * (1.0 - shutter) * seen;
      clean = max(front * (1.0 - shutter), fascia) * seen;
      if (h < 2.6) {
        edge = 2.6 - h;
        reach = 0.5;
      }
    } else if (look == 3) {
      // a wide light of small panes in white steel to each bay, a concrete shade right along the wall over each row
      float ww = bay * 0.5 - 0.55;
      float c = h - S * 0.54;
      float tall = min(0.85, S * 0.23);
      float open = (1.0 - doored) * seen;
      float glass = step(abs(bx), ww) * step(abs(c), tall);
      float each = hash12(vec2(floor(bx / 0.45) + bi * 7.0, floor(c / 0.5) + storey * 5.0 + cellId + 37.0));
      vec3 pane = glassOf(smoothstep(-tall, tall, c));
      // (a pane here and there papered over, or broken and dark)
      pane = mix(pane, each > 0.97 ? vec3(0.03, 0.035, 0.05) : vec3(0.5, 0.52, 0.5), step(0.92, each) * 0.7);
      float bars = max(wearLine((0.5 - abs(fract(bx / 0.45) - 0.5)) * 0.45, 0.03, px), wearLine((0.5 - abs(fract(c / 0.5) - 0.5)) * 0.5, 0.03, px)) * wearSeen(0.45, px);
      pane = mix(pane, vec3(0.62, 0.63, 0.6), bars);
      response=mix(response,PBR_GLASS,glass*open*(1.-bars));
      paint = mix(paint, vec3(0.62, 0.63, 0.6), step(abs(bx), ww + 0.07) * step(abs(c), tall + 0.07) * open);
      paint = mix(paint, pane, glass * open);
      vec4 room = roomLight(vec2(bi + cellId, storey), vLife.x, vLife.y);
      shine = vec4(room.rgb * (1.0 - 0.7 * bars), room.a * walled * (1.0 - doored) * mix(glass, 0.3, far) * (1.0 - smoothstep(3.0, 5.0, px)));
      float shade = step(tall + 0.2, c) * step(c, tall + 0.34);
      paint = mix(paint, trim, shade * walled);
      paint *= 1.0 - 0.34 * step(tall, c) * step(c, tall + 0.2) * walled * (1.0 - glass);
      float sill = step(abs(bx), ww + 0.12) * step(-tall - 0.12, c) * step(c, -tall);
      paint = mix(paint, trim * 0.85, sill * open);
      clean = glass * open;
      if (c < -tall - 0.12 && abs(bx) < ww + 0.12 && doored < 0.5) {
        edge = -tall - 0.12 - c;
        reach = 1.6;
      }
      if (sooty) {
        // a kitchen's exhaust in the wall over some windows, and the black it has left above itself
        float vented = step(0.72, hash12(vec2(bi + 5.0, cellId + 23.0))) * step(sy, 1.0);
        vec2 p = vec2(bx - 0.6, h - (S * 0.54 + tall + 0.95));
        paint = mix(paint, WEAR_BLACK, vented * wearSoot(p, 0.5, vAt) * walled);
        paint = mix(paint, vec3(0.05, 0.05, 0.055), vented * step(abs(p.x), 0.25) * step(-0.5, p.y) * step(p.y, 0.0) * walled);
      }
    } else if (look == 4) {
      // a store, a pump house: a blank wall, a pair of steel doors in one bay in four, a vent of slats high in the
      // others, and over a generator's vent its soot
      float gated = step(0.74, hash12(vec2(bi + 2.0, cellId + 19.0))) * step(sy, 1.0) * step(4.0, len);
      float leaf = gated * step(abs(bx), 1.05) * step(h, 2.4);
      vec3 steel = mix(vec3(0.2, 0.3, 0.3), vec3(0.3, 0.32, 0.34), step(0.5, fract(cellId * 0.37))) * (1.0 + dabs * 0.3);
      steel = mix(steel, WEAR_RUST, smoothstep(0.5, 0.72, rain.y + 0.35 * (1.0 - h / 2.4)) * 0.75);
      steel *= 1.0 - 0.5 * max(wearLine(bx, 0.03, px), wearLine(abs(bx) - 0.52, 0.02, px) * wearSeen(0.3, px));
      paint = mix(paint, vec3(0.3, 0.3, 0.3), gated * step(abs(bx), 1.13) * step(h, 2.48) * seen);
      paint = mix(paint, steel, leaf * seen);
      float vent = (1.0 - gated) * step(abs(bx), 0.45) * step(S - 1.15, h) * step(h, S - 0.7) * step(0.3, who);
      paint = mix(paint, vec3(0.07, 0.07, 0.075) + 0.2 * step(0.5, fract(h / 0.075)) * wearSeen(0.075, px), vent * seen);
      if (sooty) paint = mix(paint, WEAR_BLACK, (1.0 - gated) * step(0.74, who) * wearSoot(vec2(bx, h - (S - 0.7)), 0.9, vAt) * walled);
      // (a bulb over a door here and there, left on)
      shine = vec4(vec3(1.0, 0.8, 0.5) * 0.9 / uEye, lampsOn() * gated * step(0.5, who) * step(length(vec2(bx, h - 2.75)), 0.09));
      clean = leaf * seen;
      if (vent > 0.5 || (abs(bx) < 0.45 && h < S - 1.15 && gated < 0.5 && who > 0.3)) {
        edge = S - 1.15 - h;
        reach = 1.3;
      }
    } else if (look == 6) {
      // a slab hostel's wall behind its balconies: every six metres a room's door and its window in one opening,
      // a band of the trim for a lintel, shutters in the building's paint; beside it a tall slit, dark
      float open = step(abs(bx), 1.2) * step(h, 2.25);
      float door = step(abs(bx + 0.72), 0.44) * step(h, 2.1);
      float win = step(abs(bx - 0.5), 0.6) * step(0.95, h) * step(h, 2.1);
      float bars = max(wearLine(bx - 0.5, 0.045, px), wearLine(h - 1.55, 0.045, px));
      response=mix(response,PBR_GLASS,win*(1.-bars)*seen);
      vec3 hole = body * 0.5;
      hole = mix(hole, wood * (0.85 + 0.25 * step(0.5, fract((bx + 0.72) * 2.3))), door);
      hole = mix(hole, mix(glassOf(smoothstep(0.95, 2.1, h)), wood * 1.3 + 0.05, bars), win);
      float lintel = step(abs(bx), 1.36) * step(2.25, h) * step(h, 2.45);
      float slit = step(abs(bx - 2.0), 0.16) * step(0.35, h) * step(h, 2.45);
      paint = mix(paint, hole, open * seen);
      paint = mix(paint, trim, lintel * seen);
      paint = mix(paint, vec3(0.045, 0.04, 0.045), slit * seen);
      vec4 room = roomLight(vec2(bi + cellId, storey), vLife.x, vLife.y);
      shine = vec4(room.rgb * (1.0 - 0.75 * bars), room.a * walled * mix(win, 0.1, far) * (1.0 - smoothstep(3.0, 5.0, px)));
      clean = max(open, slit) * seen;
      if (abs(bx - 2.0) < 0.2 && h < 0.35) {
        edge = 0.35 - h;
        reach = 1.2;
      }
    }

    if (vDoor.y > -0.5 && look != 1 && look != 4 && look != 6) {
      // the door: two leaves in a frame under a light of glass, the paint gone where hands and feet go; a meter
      // box and its conduit on the wall beside it
      float dw = look == 5 ? 0.5 : 0.85;
      float dy = y - PLINTH;
      float leaf = step(abs(dx), dw) * step(0.0, dy) * step(dy, 2.1);
      float fanlight = step(abs(dx), dw) * step(2.16, dy) * step(dy, 2.5);
      vec3 doorPaint = wood * (0.9 + 0.2 * step(abs(abs(dx) - dw * 0.5), dw * 0.3) * step(abs(fract(dy / 1.05) - 0.5), 0.36));
      doorPaint *= 1.0 - 0.55 * wearLine(dx, 0.025, px);
      doorPaint = mix(doorPaint, vec3(0.4, 0.37, 0.32), smoothstep(0.42, 0.66, rain.y + 0.3 * (1.0 - smoothstep(0.0, 1.2, dy))) * 0.6);
      float near = 1.0 - smoothstep(0.6, 1.6, px);
      paint = mix(paint, wood * 1.5 + 0.08, step(abs(dx), dw + 0.09) * step(0.0, dy) * step(dy, 2.58) * near);
      paint = mix(paint, doorPaint, leaf * near);
      paint = mix(paint, mix(glassOf(0.4), wood * 1.4, wearLine((0.5 - abs(fract(dx / 0.42) - 0.5)) * 0.42, 0.03, px)), fanlight * near);
      // (after dark a bulb burns over it)
      shine = mix(shine, vec4(vec3(1.0, 0.8, 0.5) * 0.95 / uEye, lampsOn()), step(length(vec2(dx, dy - 2.78)), 0.08) * near);
      float box = step(abs(dx - dw - 0.75), 0.2) * step(abs(dy - 1.55), 0.27);
      paint = mix(paint, vec3(0.42, 0.44, 0.46) * (1.0 - 0.3 * step(abs(dx - dw - 0.75), 0.03)), box * wearSeen(0.8, px));
      paint = mix(paint, vec3(0.6, 0.6, 0.58), wearLine(dx - dw - 0.75, 0.025, px) * step(1.82, dy) * step(dy, top - PLINTH - 0.4) * wearSeen(0.12, px) * 0.8);
      clean = max(clean, leaf * near);
      doored = step(abs(dx), dw + 1.1);
    }

    // a band of the trim round the building at every floor, and the wall under it out of the rain for a hand's breadth
    if (banded && look != 1) {
      float band = step(S - 0.28, h) * walled * step(1.0, sy + 1.0);
      paint = mix(paint, trim, band * (1.0 - far * 0.5));
      if (band < 0.5 && S - 0.28 - h < edge) {
        edge = S - 0.28 - h;
        reach = 1.5;
      }
    }
    // each bay of each storey a touch its own tone, as walls painted a stretch at a time are
    paint *= 0.95 + 0.1 * who;
    // the floor slabs show as a line round the building
    paint *= 1.0 - 0.16 * wearLine(fract(sy + 0.5) * S - 0.5 * S, 0.05, px) * walled * step(0.5, sy) * wearSeen(0.5, px) * (1.0 - clean);
    // the parapet above the roof line a touch lighter, its coping's shadow on the wall just under it
    paint *= 1.0 + 0.07 * step(top, y);
    paint *= 1.0 - 0.3 * step(top - 0.32, y) * step(y, top);
    // a dark line down each corner
    paint *= 1.0 - 0.25 * (1.0 - smoothstep(0.04, 0.1, min(vAt.x, len - vAt.x))) * (1.0 - smoothstep(0.05, 0.25, px));
    // a rain pipe down the wall at one bay's edge in four, and what it has done to the wall
    float nb = floor(vAt.x / bay + 0.5);
    vec3 piped = wearPipe(paint, vAt.x - nb * bay, y, top + 0.2, look == 1 && !broad ? vec3(0.4, 0.2, 0.16) : vec3(0.3, 0.3, 0.31), vCell, px);
    if (nb > 0.5 && nb < bays - 0.5 && hash12(vec2(nb + cellId + 53.0, 7.0)) > 0.7 && doored < 0.5) paint = piped;
    // weather. Rain off the coping, and off whatever ledge is nearest above: grey where it has run a few years,
    // black where it has run for many. Limewash shows it worst, paint on brick least.
    float took = stuff == 1 ? 0.7 : stuff == 2 ? 0.6 : 0.8;
    float fall = max(wearFall(rain, top + PARAPET - y, 2.4, px) * (0.75 + 0.5 * patches), wearFall(rain, edge, reach, px));
    fall *= took * (1.0 - clean);
    paint = mix(paint, paint * WEAR_SOOT, fall);
    paint = mix(paint, WEAR_BLACK, fall * fall * 0.5);
    // a north wall never dries: green-black down from its coping in blots, and thick at its foot
    float north = max(-N.z, 0.0);
    float high = smoothstep(top - 2.6, top + 0.6, y);
    paint = mix(paint, WEAR_GREEN * (1.0 + dabs * 0.4), north * smoothstep(0.5, 0.68, patches + high * 0.22 + rain.x * 0.12) * 0.5 * took * (1.0 - clean));
    // the plinth, a course of cement standing a little out of the wall, and the foot of it all
    paint = mix(paint, CONCRETE * (0.9 + dabs * 0.2) * (1.0 - 0.25 * smoothstep(0.4, 0.66, rain.x)), step(y, PLINTH) * (1.0 - step(abs(dx), 0.9) * step(-0.5, vDoor.y)));
    paint *= 1.0 - 0.4 * wearLine(y - PLINTH - 0.015, 0.03, px) * wearSeen(0.3, px);
    paint = wearFoot(paint, vAt, y, vCell, px, north);
  } else if (part == 1.0) {
    // the roof: grey screed, patched and stained where water stands
    paint = vec3(0.5, 0.48, 0.44) * (1.0 + dabs * 0.25 + wash * 0.3);
    paint = mix(paint, vec3(0.16, 0.16, 0.13), smoothstep(0.5, 0.75, patches) * 0.45);
    paint = mix(paint, vec3(0.72, 0.71, 0.68), smoothstep(0.62, 0.7, texture(tNoise, vAt * 0.047 + vCell).a) * 0.4);
    if (vStyle.y > 0.5) {
      // rows of solar panels along it: blue-black glass in silver frames, on about half of each row
      vec2 g = vec2(vAt.x / 1.02, vAt.y / 5.6);
      float row = step(abs(fract(g.y) - 0.5), 0.3) * step(0.42, hash12(vec2(floor(vAt.x / 9.0), floor(g.y) + cellId + 31.0)));
      vec2 panel=vec2(g.x,(fract(g.y)-.2)*(2./.6));
      vec2 j = abs(fract(panel)-.5);
      float frame=max(smoothstep(.455,.49,j.x),smoothstep(.46,.49,j.y))*wearSeen(1.,px);
      vec3 glass = (vec3(0.035, 0.055, 0.12) + uSkyColor * 0.07) * (1.0 + dabs * 0.2);
      glass = mix(solarCells(glass,panel,px),vec3(.5,.52,.55),frame);
      paint = mix(paint, glass, row);
      response=mix(response,mix(PBR_GLASS,PBR_STEEL,frame),row);
    }
  } else if (part == 2.0) {
    // the parapet's coping: the wall's wash gone pale, blackened in places
    paint = mix(vPaint, vec3(0.72, 0.7, 0.66), 0.55) * (1.0 + dabs * 0.2 + wash * 0.2);
    paint = mix(paint, vec3(0.2, 0.2, 0.17), smoothstep(0.44, 0.7, patches + (texture(tNoise, vAt * 0.7 + vCell).g - 0.5) * 0.4) * 0.62);
  } else if (part == 3.0) {
    // the concrete round the building's foot: poured in bays, cracked, dark against the wall where the rain
    // comes down it, earth washed over its outer edge (vAt.y: metres out from the wall)
    paint = CONCRETE * (1.0 + dabs * 0.2 + wash * 0.26);
    float bayAt = (0.5 - abs(fract(vAt.x / 2.4) - 0.5)) * 2.4;
    paint *= 1.0 - 0.4 * wearLine(bayAt, 0.02, px) * wearSeen(0.6, px);
    float n = texture(tNoise, vAt * 0.31 + vCell * 2.0).r;
    paint *= 1.0 - 0.4 * (1.0 - smoothstep(0.7, 1.7, abs(n - 0.5) / max(fwidth(n), 1e-5))) * wearSeen(0.07, px);
    paint = mix(paint, paint * vec3(0.5, 0.5, 0.47), (1.0 - smoothstep(0.0, 0.35 + 0.4 * patches, vAt.y)) * 0.7);
    paint = mix(paint, WEAR_GREEN, (1.0 - smoothstep(0.0, 0.2, vAt.y)) * smoothstep(0.45, 0.65, patches) * 0.5);
    paint = mix(paint, WEAR_EARTH * 1.5, smoothstep(${(APRON * 0.45).toFixed(2)}, ${APRON.toFixed(2)}, vAt.y + (n - 0.5) * 0.7) * 0.75);
  } else if (part == 4.0) {
    // painted concrete standing clear of the wall: a step, a shade over a door, a balcony's frame, a tank's stand.
    // Streaked from its top, its paint off in places, and where it lies flat, blackened
    paint = vPaint * (1.0 + dabs * 0.14 + wash * 0.2);
    vec2 rain = wearRain(vAt, vCell);
    paint = mix(paint, vec3(0.5, 0.48, 0.45) * (1.0 + dabs * 0.2), smoothstep(0.56, 0.68, patches + (rain.y - 0.5) * 0.3) * 0.6);
    float fall = wearFall(rain, vRun.y - vAt.y, 1.4, px);
    paint = mix(paint, paint * WEAR_SOOT, fall);
    paint = mix(paint, WEAR_BLACK, fall * fall * 0.6);
    paint = mix(paint, vec3(0.2, 0.2, 0.17), step(0.5, abs(N.y)) * smoothstep(0.4, 0.7, patches) * 0.6);
    vec3 footed = wearFoot(paint, vAt, vAt.y, vCell, px, 0.0);
    if (vStyle.y > 0.5) paint = footed;
    deep = 0.6 * step(N.y, -0.5);
  } else if (part == 6.0) {
    response=PBR_ENAMEL;
    // a shed's roof of ribbed sheet: each sheet a touch its own tone, rust where its paint has gone, the brown of
    // fallen leaves lying in drifts on it; from under, its dark back
    float sheet = hash12(vec2(floor(vAt.x / 1.05), cellId + 71.0));
    paint = vPaint * (0.9 + 0.16 * sheet) * (1.0 + dabs * 0.1 + wash * 0.16);
    paint *= 0.9 + 0.16 * step(0.25, abs(fract(vAt.x / 0.26) - 0.5)) * wearSeen(0.26, px);
    paint = mix(paint, WEAR_RUST, smoothstep(0.52, 0.7, patches + (texture(tNoise, vAt * 0.9 + vCell).g - 0.5) * 0.5) * 0.55);
    paint = mix(paint, vec3(0.3, 0.2, 0.12) * (1.0 + dabs * 0.5), smoothstep(0.6, 0.7, texture(tNoise, vAt * 0.23 + 0.2).r + dabs * 0.3) * 0.7 * step(0.0, N.y));
    paint *= mix(0.5, 1.0, step(0.0, N.y));
    deep = 0.5 * step(N.y, 0.0);
  } else if (part == 5.0) {
    response=vec3(.55,0.,.18);
    // a black plastic water tank, ribbed, the dust of a few summers on its shoulders
    paint = vec3(0.045, 0.047, 0.055) * (0.8 + 0.5 * step(0.5, fract(vAt.y * 4.0)) * wearSeen(0.25, px)) + vec3(0.09, 0.085, 0.08) * max(N.y, 0.0);
  }

  // sunlight a little warm, shade the sky's grey-blue, and in under a slab deeper and warmer: what light is there
  // has come up off the ground
  vec3 sun = uSunColor * 0.42 + uSkyColor * 0.3;
  vec3 sky = mix(uSkyColor, vec3(dot(uSkyColor, vec3(0.333))), 0.55) * vec3(0.84, 0.9, 0.96) + 0.12;
  sky = mix(sky, sky * vec3(0.62, 0.5, 0.46) * (1.0 - 0.45 * deep) + uSunColor * vec3(0.05, 0.035, 0.025) * deep, deep);
  // (lamplight is read a step out from the wall: the map's texel under a wall is the wall's)
  vec3 col = paint * (facadeLight(vWorld,N,lit,sky,sun) + lampsAt(vWorld.xz + N.xz * 0.6, vWorld.y));
  col=pbrFinish(col,paint,N,vWorld,vAt,response,lit);
  outC = vec4(applyFog(mix(col, shine.rgb, shine.a), vWorld), 0.4);
}
`;

let material = null;

/** How many storeys: what the entry says, the map's count where it has one, or a guess from the ground it covers. */
function storeys(entry) {
  const told = Number(entry.levels ?? entry.tags?.['building:levels']);
  if (told > 0) return told;
  const area = entry.area_m2 ?? Math.abs(turning(entry.footprint)) / 2;
  return area > 1500 ? 3 : area > 250 ? 2 : 1;
}

/** A ring moved `by` metres into the building it bounds. */
export function inset(ring, by) {
  const n = ring.length;
  return ring.map(([x, z], i) => {
    const [px, pz] = ring[(i + n - 1) % n];
    const [qx, qz] = ring[(i + 1) % n];
    const a = Math.hypot(x - px, z - pz) || 1;
    const b = Math.hypot(qx - x, qz - z) || 1;
    // (the two walls' inward sides, and the line between them)
    const ax = -(z - pz) / a;
    const az = (x - px) / a;
    const bx = -(qz - z) / b;
    const bz = (qx - x) / b;
    const mx = ax + bx;
    const mz = az + bz;
    const m = Math.hypot(mx, mz) || 1;
    const reach = by / Math.max(0.4, (mx * ax + mz * az) / m);
    return [x + (mx / m) * reach, z + (mz / m) * reach];
  });
}

const inRing = (x, z, ring) => {
  let inside = false;
  for (let i = 0; i < ring.length; i++) {
    const [ax, az] = ring[i];
    const [bx, bz] = ring[(i + 1) % ring.length];
    if (az > z !== bz > z && x < ax + ((z - az) * (bx - ax)) / (bz - az)) inside = !inside;
  }
  return inside;
};

/** A colour as a shader mixes it: [r, g, b] as it is, '#rrggbb' brought to linear light. */
const colourOf = (c) => (Array.isArray(c) ? c : new THREE.Color(c).toArray());

/**
 * Raises an entry's outline as a plain building and hands back what was laid, to be added to before it is built
 * (slab.js stands balconies on it): `settings` (the entry over its family), `H` the roof's height, `S` a storey,
 * `rings` its outline and courtyards with the building on each wall's left, `bayOf(length)` the width of a bay of a
 * wall so long, and `quad`, `box`, `against`, `round` to lay more in the same paint. `bare` raises nothing: only the
 * means to lay (shed.js).
 */
export function raise(field, entry, bare = false) {
  // (what the entry says of itself is over what its family comes with; what the map leaves empty says nothing)
  const settings = { ...familyOf(entry), ...Object.fromEntries(Object.entries(entry).filter(([, value]) => value != null)) };
  const pos = [], indices=[];
  const nor = [];
  const at = [];
  const run = [];
  const style = [];
  const paint = [];
  const door = [];
  const S = settings.storey ?? STOREY;
  const look = LOOK[settings.look] ?? LOOK.room;
  const flags = (settings.bands ? 1 : 0) + (settings.rail ? 2 : 0) + (settings.soot ? 4 : 0) + (settings.panel ? 8 : 0) + (settings.broad ? 16 : 0);
  const label = String(entry.label ?? entry.id ?? '');
  let seed = 7;
  for (let i = 0; i < label.length; i++) seed = (seed * 31 + label.charCodeAt(i)) % 9973;
  // (what the map calls a dormitory is a hostel, and the hostels here are salmon)
  const wash = WASHES[entry.type === 'dormitory' ? SALMON : seed % WASHES.length];
  const tone = 0.94 + 0.12 * ((seed % 7) / 6);
  const colour = settings.colour ? colourOf(settings.colour).map((c) => c * (0.97 + 0.06 * ((seed % 5) / 4))) : wash.map((c) => c * tone);
  const trim = settings.trim ? colourOf(settings.trim) : colour.map((c) => c * 0.55 + 0.3);
  let wallStyle = [S, look, STUFF[settings.wall] ?? STUFF.plaster, flags];
  let inked = colour;
  let doorAt = [0, -1, 0];
  const b = {
    settings,
    S,
    seed,
    colour,
    trim,
    lights: [],
    /** Four corners in order round the face, its normal, each corner's metres on the face, the face's length, its top and its part. */
    quad(a, c, d, e, n, uv, length, top, part) {
      const start=pos.length/3;
      indices.push(start,start+1,start+2,start,start+2,start+3);
      for(let i=0;i<4;i++){
        const v=i===0?a:i===1?c:i===2?d:e;
        pos.push(v[0],v[1],v[2]);
        nor.push(n[0],n[1],n[2]);
        at.push(uv[i][0],uv[i][1]);
        run.push(length,top,part);
        style.push(wallStyle[0],wallStyle[1],wallStyle[2],wallStyle[3]);
        paint.push(inked[0],inked[1],inked[2]);
        door.push(doorAt[0],doorAt[1],doorAt[2]);
      }
    },
    /** A box of painted concrete by its corners, in the trim unless `ink` says; `standing` for one whose foot is in the earth. */
    box(x0, y0, z0, x1, y1, z1, ink = trim, standing = false, part = PART.concrete) {
      const was = [wallStyle, inked];
      wallStyle = [S, standing ? 1 : 0, 0, 0];
      inked = ink;
      const [w, t, d] = [x1 - x0, y1 - y0, z1 - z0];
      b.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], [[0, 0], [w, 0], [w, t], [0, t]], w, t, part);
      b.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], [[0, 0], [w, 0], [w, t], [0, t]], w, t, part);
      b.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], [[0, 0], [d, 0], [d, t], [0, t]], d, t, part);
      b.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], [[0, 0], [d, 0], [d, t], [0, t]], d, t, part);
      b.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], [[0, 0], [w, 0], [w, d], [0, d]], w, d, part);
      b.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], [[0, 0], [w, 0], [w, d], [0, d]], w, d, part);
      [wallStyle, inked] = was;
    },
    /** A box standing against a wall: `o` a point on the wall, `u` along it, `n` out of it; from u0 to u1 along, y0 to y1 up, n0 to n1 out. */
    against(o, u, n, u0, u1, y0, y1, n0, n1, ink = trim, standing = false) {
      const was = [wallStyle, inked];
      wallStyle = [S, standing ? 1 : 0, 0, 0];
      inked = ink;
      const p = (s, y, t) => [o[0] + u[0] * s + n[0] * t, y, o[1] + u[1] * s + n[1] * t];
      const [w, t, d] = [u1 - u0, y1 - y0, n1 - n0];
      const N = [n[0], 0, n[1]];
      const U = [u[0], 0, u[1]];
      const part = PART.concrete;
      b.quad(p(u0, y0, n1), p(u1, y0, n1), p(u1, y1, n1), p(u0, y1, n1), N, [[0, 0], [w, 0], [w, t], [0, t]], w, t, part);
      b.quad(p(u1, y0, n0), p(u0, y0, n0), p(u0, y1, n0), p(u1, y1, n0), N.map((v) => -v), [[0, 0], [w, 0], [w, t], [0, t]], w, t, part);
      b.quad(p(u1, y0, n1), p(u1, y0, n0), p(u1, y1, n0), p(u1, y1, n1), U, [[0, 0], [d, 0], [d, t], [0, t]], d, t, part);
      b.quad(p(u0, y0, n0), p(u0, y0, n1), p(u0, y1, n1), p(u0, y1, n0), U.map((v) => -v), [[0, 0], [d, 0], [d, t], [0, t]], d, t, part);
      b.quad(p(u0, y1, n1), p(u1, y1, n1), p(u1, y1, n0), p(u0, y1, n0), [0, 1, 0], [[0, 0], [w, 0], [w, d], [0, d]], w, d, part);
      b.quad(p(u0, y0, n0), p(u1, y0, n0), p(u1, y0, n1), p(u0, y0, n1), [0, -1, 0], [[0, 0], [w, 0], [w, d], [0, d]], w, d, part);
      [wallStyle, inked] = was;
    },
    /** An upright round tank: its middle, its radius, from y0 to y1. */
    round(cx, cz, r, y0, y1, part = PART.tank, sides = 10) {
      for (let i = 0; i < sides; i++) {
        const [ta, tb] = [(i / sides) * Math.PI * 2, ((i + 1) / sides) * Math.PI * 2];
        const A = [cx + Math.cos(ta) * r, cz + Math.sin(ta) * r];
        const B = [cx + Math.cos(tb) * r, cz + Math.sin(tb) * r];
        const n = [Math.cos((ta + tb) / 2), 0, Math.sin((ta + tb) / 2)];
        b.quad([B[0], y0, B[1]], [A[0], y0, A[1]], [A[0], y1, A[1]], [B[0], y1, B[1]], n, [[tb * r, 0], [ta * r, 0], [ta * r, y1 - y0], [tb * r, y1 - y0]], r, y1 - y0, part);
        b.quad([cx, y1, cz], [B[0], y1, B[1]], [A[0], y1, A[1]], [cx, y1, cz], [0, 1, 0], [[0, 0], [r, 0], [r, r], [0, 0]], r, y1 - y0, part);
      }
    },
    bayOf(length) {
      const wide = look === LOOK.gallery && settings.broad ? 6.4 : BAY[look];
      return length / Math.max(1, Math.floor(length / wide + 0.5));
    },
  };
  const H = PLINTH + storeys(settings) * S;
  const T = H + PARAPET;
  b.H = H;
  // the outline turning one way and the courtyards the other, so the building is always on a wall's left
  const rings = [entry.footprint, ...(entry.holes ?? [])].map((ring, i) => ((turning(ring) > 0) === (i === 0) ? ring : [...ring].reverse()));
  b.rings = rings;
  b.build = () => {
    const count = pos.length / 3;
    const geometry = new THREE.BufferGeometry();
    geometry.setIndex(indices);
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geometry.setAttribute('aAt', new THREE.Float32BufferAttribute(at, 2));
    geometry.setAttribute('aRun', new THREE.Float32BufferAttribute(run, 3));
    geometry.setAttribute('aStyle', new THREE.Float32BufferAttribute(style, 4));
    geometry.setAttribute('aPaint', new THREE.Float32BufferAttribute(paint, 3));
    geometry.setAttribute('aTrim', new THREE.Float32BufferAttribute(new Float32Array(count * 3).map((_, i) => trim[i % 3]), 3));
    geometry.setAttribute('aDoor', new THREE.Float32BufferAttribute(door, 3));
    geometry.setAttribute('aCell', new THREE.Float32BufferAttribute(new Float32Array(count).fill((seed % 997) / 997), 1));
    const life = lifeOf(settings);
    geometry.setAttribute('aLife', new THREE.Float32BufferAttribute(new Float32Array(count * 2).map((_, i) => life[i % 2]), 2));
    material ??= new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vertex, fragmentShader: fragment, uniforms: field.uniforms, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.userData.lights = b.lights;
    return mesh;
  };
  if (bare) return b;
  // the way in is the middle bay of the longest outside wall; a house has a door to every third bay of it
  let front = -1;
  let longest = 0;
  rings[0].forEach(([ax, az], i) => {
    const [bx, bz] = rings[0][(i + 1) % rings[0].length];
    if (Math.hypot(bx - ax, bz - az) > longest) [longest, front] = [Math.hypot(bx - ax, bz - az), i];
  });
  const ways = settings.door !== false && [LOOK.room, LOOK.shop, LOOK.hall, LOOK.house].includes(look) && longest > 5;
  rings.forEach((ring, r) => {
    const inner = inset(ring, THICK);
    const outer = inset(ring, -APRON);
    for (let i = 0; i < ring.length; i++) {
      const j = (i + 1) % ring.length;
      const [ax, az] = ring[i];
      const [bx, bz] = ring[j];
      const length = Math.hypot(bx - ax, bz - az);
      if (length < 1e-3) continue;
      const out = [(bz - az) / length, 0, -(bx - ax) / length];
      const along = [(bx - ax) / length, (bz - az) / length];
      // (a number of this wall's own, the same wherever on it: which of a house's walls are brick)
      const own = ((seed * 7 + r * 131 + i * 37) % 101) / 101;
      doorAt = [0, -1, own];
      const doors = [];
      if (ways && r === 0 && i === front && look !== LOOK.shop) {
        const bay = b.bayOf(length);
        const bays = Math.round(length / bay);
        if (look === LOOK.house && bays >= 2) {
          doorAt = [1.5 * bay, 3 * bay, own];
          for (let k = 1; k < bays; k += 3) doors.push((k + 0.5) * bay);
        } else {
          doorAt = [(Math.floor(bays / 2) + 0.5) * bay, 0, own];
          doors.push(doorAt[0]);
        }
      }
      // the wall, right up to the parapet's top; the parapet's top; its inner face down to the roof
      // A through passage needs a matching hole on the street and court
      // sides. Keep the complete wall's UV span so the storeys and bays
      // still line up across its lintel.
      const cut = settings.passage?.(ax, az, bx, bz, length);
      if (cut) {
        const point = (u,y) => [ax+along[0]*u, y, az+along[1]*u];
        for (const [lo,hi,y] of [[0,cut.lo,0],[cut.lo,cut.hi,cut.top],[cut.hi,length,0]]) {
          if (hi-lo<.005) continue;
          b.quad(point(lo,y),point(hi,y),point(hi,T),point(lo,T),out,[[lo,y],[hi,y],[hi,T],[lo,T]],length,H,PART.wall);
        }
      } else b.quad([ax, 0, az], [bx, 0, bz], [bx, T, bz], [ax, T, az], out, [[0, 0], [length, 0], [length, T], [0, T]], length, H, PART.wall);
      doorAt = [0, -1, 0];
      b.quad([ax, T, az], [bx, T, bz], [inner[j][0], T, inner[j][1]], [inner[i][0], T, inner[i][1]], [0, 1, 0], [[0, 0], [length, 0], [length, THICK], [0, THICK]], length, H, PART.coping);
      b.quad([inner[i][0], H, inner[i][1]], [inner[j][0], H, inner[j][1]], [inner[j][0], T, inner[j][1]], [inner[i][0], T, inner[i][1]], [-out[0], 0, -out[2]], [[0, 0], [length, 0], [length, PARAPET], [0, PARAPET]], length, H, PART.coping);
      // the concrete round its foot, a hair above the ground
      b.quad([ax, 0.06, az], [outer[i][0], 0.04, outer[i][1]], [outer[j][0], 0.04, outer[j][1]], [bx, 0.06, bz], [0, 1, 0], [[0, 0], [0, APRON], [length, APRON], [length, 0]], length, H, PART.apron);
      // at each door two steps up to it and a slab of shade over it, and a bulb for the night
      for (const s of doors) {
        const wide = look === LOOK.house ? 0.75 : 1.2;
        b.against([ax, az], along, [out[0], out[2]], s - wide - 0.3, s + wide + 0.3, 0, PLINTH / 2, 0, 0.95, colourOf(WALL.concrete), true);
        b.against([ax, az], along, [out[0], out[2]], s - wide, s + wide, PLINTH / 2, PLINTH, 0, 0.6, colourOf(WALL.concrete));
        b.against([ax, az], along, [out[0], out[2]], s - wide - 0.25, s + wide + 0.25, PLINTH + 2.62, PLINTH + 2.74, 0, 0.85);
        b.lights.push({ at: [ax + along[0] * s + out[0] * 0.9, PLINTH + 2.5, az + along[1] * s + out[2] * 0.9], colour: [1.0, 0.8, 0.52], reach: 7, power: 0.45, bare: false });
      }
    }
  });
  // the roof, with the courtyards cut out of it. (Its panels run along the building's longest wall.)
  const [fx, fz] = rings[0][Math.max(front, 0)];
  const [gx, gz] = rings[0][(Math.max(front, 0) + 1) % rings[0].length];
  const axis = [(gx - fx) / (longest || 1), (gz - fz) / (longest || 1)];
  const flat = rings.map((ring) => ring.map(([x, z]) => new THREE.Vector2(x, z)));
  const corners = flat.flat();
  wallStyle = [S, settings.roof === 'solar' ? 1 : 0, 0, 0];
  for (const face of THREE.ShapeUtils.triangulateShape(flat[0], flat.slice(1))) {
    for (const k of face) {
      indices.push(pos.length/3);
      pos.push(corners[k].x, H, corners[k].y);
      nor.push(0, 1, 0);
      at.push(corners[k].x * axis[0] + corners[k].y * axis[1], corners[k].y * axis[0] - corners[k].x * axis[1]);
      run.push(0, H, PART.roof);
      style.push(...wallStyle);
      paint.push(...inked);
      door.push(0, -1, 0);
    }
  }
  if (settings.tanks) {
    // black water tanks on the roof, each on its low stand: one to a house, a few to a hostel
    let n = seed;
    const random = () => (n = (n * 16807) % 2147483647) / 2147483647;
    const xs = rings[0].map((p) => p[0]);
    const zs = rings[0].map((p) => p[1]);
    const want = Math.min(6, Math.max(1, Math.round(Math.abs(turning(rings[0])) / 2 / 450)));
    for (let made = 0, tries = 0; made < want && tries < 200; tries++) {
      const x = Math.min(...xs) + random() * (Math.max(...xs) - Math.min(...xs));
      const z = Math.min(...zs) + random() * (Math.max(...zs) - Math.min(...zs));
      const stands = [[0, 0], [1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6]].every(([dx, dz]) => inRing(x + dx, z + dz, rings[0]) && !rings.slice(1).some((hole) => inRing(x + dx, z + dz, hole)));
      if (!stands) continue;
      made++;
      b.box(x - 0.65, H, z - 0.65, x + 0.65, H + 0.45, z + 0.65);
      b.round(x, z, 0.56, H + 0.45, H + 1.6);
      b.round(x, z, 0.22, H + 1.6, H + 1.72);
    }
  }
  return b;
}

export function plain(field, entry) {
  return raise(field, entry).build();
}
