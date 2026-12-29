// The paint of a hostel's inside, shared by the hostel's own page (corridor.js) and the campus (campus/buildings/
// hostelx-inside.js): whitewash, terrazzo, brown doors with a ventilator over each, the lobby's wire door, the
// terrace's parapet and rail, and the small things people leave. A page builds its own walls and floors out of these
// parts with block.js's shell, and tells the shader three things in its own words: where a place is (in a room, out
// of doors, how far from a door), how the light gets to it, and what the floor holds in its shine.
import * as THREE from 'three';
import { COMMON } from '../lib/index.js';

export const P = { wall: 0, floor: 1, ceiling: 2, leaf: 3, frame: 4, door: 5, tube: 6, mesh: 7, tfloor: 8, parapet: 9, rail: 10, steel: 11, cloth: 12, plastic: 13, paper: 14, window: 15, wood: 16, line: 17, kota: 18, step: 19, pane: 20 };

export const glsl = (n) => (Number.isInteger(n) ? `${n}.0` : `${n}`);

const vertex = /* glsl */ `
${COMMON}
in float aPart;
in vec2 aAt;
in float aCell;
in vec2 aZone;   // which place of its page a face is part of, and a number of its own: a page that has one place leaves it out
out vec3 vLocal;
out vec3 vWorld;
out vec3 vN;
out vec2 vAt;
out float vPart;
out float vCell;
out vec2 vZone;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vLocal = position;
  vWorld = w.xyz;
  vN = normal;
  vAt = aAt;
  vPart = aPart;
  vCell = aCell;
  vZone = aZone;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

/**
 * The fragment shader, with a page's own words set into it: `head` (its constants and functions), `where` (sets y,
 * inRoom, outside and the rest for this place), `light` (leaves `light` and `sunHere`) and `shine` (adds to `col`).
 */
const fragment = ({ head, where, light, shine }) => /* glsl */ `
${COMMON}
layout(location = 0) out vec4 outC;
in vec3 vLocal;
in vec3 vWorld;
in vec3 vN;
in vec2 vAt;
in float vPart;
in float vCell;
in vec2 vZone;
uniform vec3 uSunLocal;   // towards the sun, in the hostel's own axes
uniform vec3 uCamLocal;
uniform float uTubes;      // the tube lights and the rooms' bulbs: 0 by day, 1 at dusk
uniform float uBulbs;       // how bright the tubes and bulbs are written: 1, or what the eye's exposure asks

const vec3 WOOD = vec3(0.2, 0.082, 0.05);
const vec3 WHITEWASH = vec3(0.78, 0.77, 0.71);
// a door of flat board has no sunk panels
float flush = 0.0;

float inRect(vec2 p, vec2 lo, vec2 hi, float soft) {
  vec2 a = smoothstep(lo - soft, lo + soft, p);
  vec2 b = 1.0 - smoothstep(hi - soft, hi + soft, p);
  return a.x * a.y * b.x * b.y;
}

// How much of an opening's light a point gets: the opening's middle, the way it faces, its area.
float opening(vec3 p, vec3 n, vec3 c, vec3 face, float area) {
  vec3 d = c - p;
  float r2 = dot(d, d);
  vec3 l = d * inversesqrt(max(r2, 1e-4));
  // (a wall that runs towards the opening still takes its light: it comes off the floor and the far wall)
  float a = max(dot(n, l), 0.0) * 0.8 + 0.2 + 0.25 * max(n.y, 0.0);
  float b = max(dot(face, -l), 0.0) * 0.85 + 0.15;
  return area * a * b / (3.1416 * r2 + area);
}

// A door of boards and two sunk panels, as seen square on: x across from its middle, y up from the floor.
vec3 doorLeaf(vec2 u, float hw, float seed, float px) {
  vec3 c = WOOD * (0.86 + 0.3 * texture(tStrokes, u * vec2(1.6, 0.35) + seed * 7.0).r);
  // (no two doors have had the same years)
  c *= 0.82 + 0.36 * fract(seed * 13.3);
  c = mix(c, c * vec3(1.12, 0.92, 0.8), step(0.6, fract(seed * 5.7)));
  float fine = 1.0 - smoothstep(0.012, 0.04, px);
  for (int k = 0; k < 2; k++) {
    vec2 lo = vec2(-hw + 0.12, k == 0 ? 0.24 : 1.12);
    vec2 hi = vec2(hw - 0.12, k == 0 ? 0.96 : 1.92);
    float inside = inRect(u, lo, hi, 0.004);
    float edge = inside - inRect(u, lo + 0.03, hi - 0.03, 0.004);
    c *= 1.0 - 0.14 * inside * (1.0 - flush);
    // (the panel's top edge is in shadow, its bottom one catches the light)
    c *= 1.0 - fine * edge * (u.y > (lo.y + hi.y) * 0.5 ? 0.42 : 0.1) * (1.0 - flush);
  }
  // scuffed and grey at the foot, where it is kicked open
  c = mix(c, vec3(0.2, 0.17, 0.15), (1.0 - smoothstep(0.0, 0.3, u.y + 0.1 * sin(u.x * 23.0 + seed * 40.0))) * 0.55);
  // the hasp and its lock, a number painted over it
  float hasp = inRect(u, vec2(hw - 0.2, 1.02), vec2(hw - 0.05, 1.09), 0.004);
  c = mix(c, vec3(0.07, 0.07, 0.08), hasp);
  float lock = inRect(u, vec2(hw - 0.19, 0.93), vec2(hw - 0.12, 1.02), 0.004) * step(0.45, fract(seed * 3.1));
  c = mix(c, vec3(0.5, 0.38, 0.1), lock);
  float plate = inRect(u, vec2(-0.075, 1.99), vec2(0.075, 2.05), 0.004) * fine;
  c = mix(c, vec3(0.75, 0.75, 0.7), plate);
  return c;
}

${head}

void main() {
  vec3 N = normalize(vN);
  if (!gl_FrontFacing) N = -N;
  vec3 p = vLocal;
  vec3 q = p + N * 0.03;
  float part = floor(vPart + 0.5);
  float px = max(fwidth(vAt.x), fwidth(vAt.y));
  float dabs = texture(tStrokes, vAt / 2.3 + vCell * 3.1).r - 0.5;
  float wash = texture(tNoise, vAt * vec2(0.21, 0.27) + 0.3).r - 0.5;
  float slow = texture(tNoise, vAt * 0.047 + 0.11).g - 0.5;
  // where this is, which the page says: how high above its floor, in a room or out of doors, how far along the wall
  // from a door's middle, how far across the floor from the line people walk and how wide the walk is; of a doorway,
  // a number of its own, whether its ventilator looks into a room (0), at the day (1) or at a dim place (2), whether it
  // is barred (0) or of square panes (1), and whether the room's light is on; what is behind a wire door; how far
  // inside a terrace's rim (negative); whether a wall is tiled to the sill; a room's own wash over the whitewash,
  // and how much darker than the hostel page's a floor is
  float y = p.y;
  float inRoom = 0.0;
  float outside = 0.0;
  float doorOff = 9.0;
  float across = 9.0;
  float halfW = 1.0;
  float doorSeed = 0.0;
  float ventOpen = 0.0;
  float ventGrid = 0.0;
  float roomOn = 0.0;
  float edge = -9.0;
  float dado = 0.0;
  vec3 tint = vec3(1.0);
  vec3 floorTint = vec3(1.0);

  vec3 paint = WHITEWASH;
  vec3 glow = vec3(0.0);     // what gives light of its own
  float gloss = 0.0;
  float alpha = 1.0;

  // the light of the day outside, as the openings pass it on
  vec3 dayOut = uSkyColor * 0.95 + uSunColor * 0.2 + 0.05;
  vec3 dayRoom = uSkyColor * 0.8 + uSunColor * 0.12;
  vec3 bulb = vec3(1.25, 0.92, 0.52);
  vec3 beyond = uSkyColor * 0.42 + bulb * 0.5 * uTubes;
  // (what a pane of glass shows: the day, unless the page says otherwise)
  vec3 paneGlow = dayOut;
  ${where}

  if (part == 0.0) {
    // whitewash: uneven, yellowed by damp from below and round every patch that was mended, grey where
    // shoulders and hands have rubbed it, and here and there down to the cement
    paint *= tint * (1.0 + dabs * 0.09 + wash * 0.1 + slow * 0.12);
    float damp = smoothstep(0.16, 0.42, slow + wash * 0.4 + 0.3 * (1.0 - smoothstep(0.0, 1.3, y)));
    paint = mix(paint, paint * vec3(0.95, 0.86, 0.64), damp * 0.5);
    float rubbed = smoothstep(0.55, 1.0, y) * (1.0 - smoothstep(1.15, 1.6, y));
    paint = mix(paint, paint * vec3(0.86, 0.85, 0.84), rubbed * (0.3 + wash));
    // (only here and there, and mostly low down: a wall that was all patches would be a map, not a wall)
    float flake = texture(tNoise, vAt * vec2(0.37, 0.41) + 0.7).b + 0.1 * smoothstep(1.2, 0.0, y);
    float gone = smoothstep(0.71, 0.73, flake);
    float rim = smoothstep(0.69, 0.71, flake) - gone;
    paint = mix(paint, vec3(0.66, 0.63, 0.54) * (1.0 + dabs * 0.3), gone * 0.55);
    paint *= 1.0 - 0.16 * rim;
    // a newer coat, a shade bluer, rolled on as high as a man reaches and no higher
    float coat = smoothstep(0.16, 0.2, texture(tNoise, vAt * vec2(0.031, 0.02) + 0.52).a - 0.42) * (1.0 - smoothstep(2.05, 2.12, y + wash * 0.12));
    paint = mix(paint, paint * vec3(0.97, 1.0, 1.03) * 1.04, coat * (1.0 - gone));
    // the skirting, a band of grey cement, and the dirt the mop leaves above it
    float skirt = 1.0 - smoothstep(0.115, 0.125, y);
    paint = mix(paint, paint * vec3(0.72, 0.68, 0.58), (1.0 - smoothstep(0.12, 0.62, y + wash * 0.5)) * 0.75);
    // hand marks and old tape round every door: it tells in the tone, not as a shape
    paint *= 1.0 - 0.1 * smoothstep(0.5, 0.2, abs(doorOff - 0.62)) * smoothstep(0.7, 1.1, y) * (1.0 - smoothstep(1.3, 1.7, y)) * (1.0 - inRoom) * (1.0 - outside);
    paint = mix(paint, vec3(0.3, 0.3, 0.29) * (1.0 + dabs * 0.25), skirt * (1.0 - outside));
    // the conduit run along under the beams, with its saddles
    float pipe = (1.0 - smoothstep(0.012, 0.018, abs(y - 2.9))) * (1.0 - inRoom) * (1.0 - outside);
    paint = mix(paint, vec3(0.6, 0.6, 0.57), pipe * (1.0 - smoothstep(0.02, 0.06, px)));
    paint *= 1.0 - 0.2 * (1.0 - smoothstep(0.018, 0.045, abs(y - 2.875))) * (1.0 - inRoom) * (1.0 - outside) * (1.0 - smoothstep(0.02, 0.06, px));
    // (a hall's wall is tiled to the sill: white glazed tiles a hand square, grey in their joints, a dark line over them)
    if (dado > 0.5) {
      vec2 t = vec2(vAt.x, y) / 0.15;
      vec2 tj = abs(fract(t) - 0.5);
      float tiled = step(0.125, y) * (1.0 - step(1.1, y));
      vec3 tile = vec3(0.8, 0.81, 0.78) * (0.93 + 0.1 * hash12(floor(t))) * (1.0 + wash * 0.12);
      tile = mix(tile, tile * vec3(0.72, 0.7, 0.64), (1.0 - smoothstep(0.12, 0.5, y + wash * 0.4)) * 0.6);
      paint = mix(paint, tile * (1.0 - 0.3 * smoothstep(0.43, 0.48, max(tj.x, tj.y)) * (1.0 - smoothstep(0.01, 0.04, px))), tiled);
      paint *= 1.0 - 0.3 * step(1.1, y) * (1.0 - step(1.125, y));
    }
  } else if (part == 1.0) {
    // terrazzo laid in squares, a strip of darker stone between them: grey, chipped with white, worn pale down
    // the middle where everyone walks and black along the walls where no one does
    vec2 g = vAt / 0.61 + vec2(0.5, 0.0);
    vec2 j = 0.5 - abs(fract(g) - 0.5);
    vec2 gw = fwidth(g);
    // (each line is as wide as it is, or as wide as a pixel: a joint running away from you stays a line)
    vec2 jl = (1.0 - smoothstep(vec2(0.014), vec2(0.014) + gw * 1.2, j)) * (1.0 - smoothstep(0.25, 0.6, gw));
    float joint = max(jl.x, jl.y);
    paint = vec3(0.47, 0.47, 0.44) * (0.82 + 0.36 * hash12(floor(g)));
    paint *= 0.74 + 0.55 * texture(tNoise, vAt * 0.53 + 0.2).r;
    // (years of mopping: a grey bloom that lies in drifts)
    paint = mix(paint, vec3(0.36, 0.36, 0.34), smoothstep(0.42, 0.6, texture(tNoise, vAt * 0.21 + 0.75).g) * 0.5);
    float chips = texture(tStrokes, vAt / 0.9).b;
    paint = mix(paint, vec3(0.62, 0.62, 0.58), smoothstep(0.35, 0.7, chips) * 0.35 * (1.0 - smoothstep(0.004, 0.02, px)));
    paint *= 1.0 + dabs * 0.2 + wash * 0.3 + slow * 0.3;
    float track = 1.0 - smoothstep(0.2, 0.75, across + wash * 0.5);
    paint = mix(paint, paint * 1.22, track * (1.0 - inRoom));
    paint = mix(paint, paint * vec3(0.55, 0.54, 0.5), smoothstep(halfW - 0.4, halfW - 0.02, across + wash * 0.25) * (1.0 - inRoom));
    paint = mix(paint, vec3(0.2, 0.2, 0.19), joint * 0.55);
    // old spills, dried
    paint = mix(paint, paint * 0.68, smoothstep(0.2, 0.26, texture(tNoise, vAt * 0.19 + 0.33).a - 0.5));
    paint *= floorTint;
    gloss = 1.0 - 0.5 * smoothstep(0.2, 0.3, texture(tNoise, vAt * 0.13 + 0.6).r - 0.3);
  } else if (part == 2.0) {
    paint = vec3(0.8, 0.8, 0.76) * (1.0 + dabs * 0.06 + slow * 0.16);
    // a brown bloom where the roof lets the monsoon through
    paint = mix(paint, paint * vec3(0.8, 0.68, 0.48), smoothstep(0.2, 0.32, texture(tNoise, vAt * 0.09 + 0.8).b - 0.34) * 0.7);
  } else if (part == 3.0) {
    paint = doorLeaf(vAt, vCell, fract(vCell * 31.7 + p.z * 0.37), px);
    alpha = 0.4;
  } else if (part == 4.0 || part == 16.0) {
    paint = WOOD * (0.72 + 0.4 * texture(tStrokes, vAt * vec2(0.5, 2.2) + vCell).r);
    alpha = 0.4;
  } else if (part == 5.0) {
    // a doorway seen square on: its frame, the door, and over it the ventilator's bars with the room's light
    // behind them
    float hw = vCell;
    float ax = abs(vAt.x);
    float seed = doorSeed;
    float framed = max(step(hw - 0.07, ax), max(step(abs(vAt.y - 2.145), 0.045), step(2.75, vAt.y)));
    vec3 frame = WOOD * (0.62 + 0.3 * texture(tStrokes, vAt.yx * vec2(0.3, 2.0) + seed).r);
    if (vAt.y < 2.1) {
      paint = doorLeaf(vAt, hw - 0.07, seed, px);
      // (the door sits back in its frame: a line of shadow down one side and along the top)
      paint *= 1.0 - 0.45 * (1.0 - smoothstep(0.0, 0.03, hw - 0.07 - ax)) - 0.4 * (1.0 - smoothstep(0.0, 0.04, 2.1 - vAt.y));
    } else {
      // (a ventilator that looks out, not into a room, is ventOpen: 1 to the day, 2 to a dim place)
      float on = ventOpen > 0.5 ? 1.0 : roomOn;
      float bar = max(1.0 - smoothstep(0.2, 0.34, abs(fract(vAt.x / 0.105) - 0.5) * 2.0), ventGrid > 0.5 ? 1.0 - smoothstep(0.2, 0.34, abs(fract(vAt.y / 0.105) - 0.5) * 2.0) : 1.0 - smoothstep(0.012, 0.02, abs(vAt.y - 2.46)));
      bar *= 1.0 - smoothstep(0.02, 0.07, px) * 0.6;
      vec3 through = ventOpen > 0.5 && ventOpen < 1.5 ? dayOut * 1.1 : ventOpen > 1.5 ? uSkyColor * 0.5 : mix(dayRoom * 0.62 * (0.22 + 0.78 * on * (0.55 + 0.45 * seed)), (bulb * 0.55 * on + 0.012) * uBulbs, uTubes) * (0.8 + 0.4 * smoothstep(2.2, 2.75, vAt.y));
      paint = vec3(0.05, 0.035, 0.03);
      glow = through * (1.0 - bar);
    }
    paint = mix(paint, frame, framed);
    glow *= 1.0 - framed;
    alpha = 0.4;
  } else if (part == 6.0) {
    paint = vec3(0.86, 0.88, 0.9);
    glow = vec3(0.85, 1.0, 1.1) * 1.5 * uTubes * uBulbs;
    alpha = 0.4;
  } else if (part == 7.0) {
    // the lobby's double door: a wooden frame to each leaf and wire mesh in it, the lobby's light behind
    float ax = abs(vAt.x);
    float hw = vCell;
    float leaf = ax < 0.02 ? 0.0 : 1.0;
    float lx = ax < hw - 0.07 ? abs(ax - (hw - 0.07) * 0.5) : 9.0;
    float mid = (hw - 0.07) * 0.5;
    float rail = max(step(mid - 0.085, lx), max(step(vAt.y, 0.2), max(step(abs(vAt.y - 1.05), 0.07), step(2.02, vAt.y))));
    rail = max(rail, 1.0 - leaf);
    float framed = max(step(hw - 0.07, ax), max(step(abs(vAt.y - 2.145), 0.045), step(2.75, vAt.y)));
    vec2 wire = abs(fract(vAt / 0.022) - 0.5);
    float meshed = 1.0 - (1.0 - smoothstep(0.3, 0.42, max(wire.x, wire.y))) * (1.0 - smoothstep(0.004, 0.02, px));
    vec3 lobby = beyond;
    paint = vec3(0.2, 0.21, 0.19);
    glow = lobby * mix(0.55, 0.9, meshed);
    if (vAt.y > 2.19) {
      float bar = 1.0 - smoothstep(0.2, 0.34, abs(fract(vAt.x / 0.105) - 0.5) * 2.0);
      glow = lobby * 1.2 * (1.0 - bar);
      paint = vec3(0.05, 0.035, 0.03);
    } else if (rail > 0.5) {
      paint = WOOD * (0.9 + 0.35 * texture(tStrokes, vAt.yx * vec2(0.3, 2.0)).r) * vec3(1.15, 0.95, 0.85);
      glow = vec3(0.0);
    }
    if (framed > 0.5) {
      paint = WOOD * 0.7;
      glow = vec3(0.0);
    }
    alpha = 0.4;
  } else if (part == 8.0) {
    // the terrace floor: cement screed, rain-black round the rim where water stands
    paint = vec3(0.5, 0.49, 0.45) * (1.0 + dabs * 0.2 + wash * 0.3);
    float rim = smoothstep(-0.9, -0.05, edge + wash * 0.5);
    paint = mix(paint, vec3(0.13, 0.14, 0.11), rim * 0.75);
    paint = mix(paint, paint * 0.6, smoothstep(0.1, 0.2, slow));
  } else if (part == 9.0) {
    // the parapet's inner face: whitewash over yellow over cement, green-black at its foot
    paint = WHITEWASH * (1.0 + dabs * 0.14 + wash * 0.14);
    float old = smoothstep(0.02, 0.2, wash + slow + 0.25 * (1.0 - smoothstep(0.15, 0.6, vAt.y)));
    paint = mix(paint, vec3(0.74, 0.62, 0.38) * (1.0 + dabs * 0.3), old * 0.8);
    paint = mix(paint, vec3(0.2, 0.23, 0.15), (1.0 - smoothstep(0.0, 0.3, vAt.y + wash * 0.3)) * 0.85);
    paint *= 1.0 - 0.2 * (1.0 - smoothstep(0.0, 0.03, 0.97 - vAt.y));
  } else if (part == 10.0) {
    // the rail: red oxide, rusting through
    paint = mix(vec3(0.26, 0.075, 0.05), vec3(0.14, 0.07, 0.045), smoothstep(0.4, 0.6, texture(tNoise, vAt * 1.7).r));
    alpha = 0.4;
  } else if (part == 11.0) {
    // the water cooler: brushed steel, a louvred panel low down, two taps over a tray
    paint = vec3(0.6, 0.62, 0.63) * (0.9 + 0.2 * texture(tStrokes, vAt * vec2(0.2, 3.0)).r);
    float louvre = inRect(vAt, vec2(0.08, 0.1), vec2(0.57, 0.5), 0.004);
    paint = mix(paint, vec3(0.1, 0.1, 0.11), louvre * step(0.5, fract(vAt.y / 0.05)));
    float tray = inRect(vAt, vec2(0.06, 0.74), vec2(0.59, 0.8), 0.004);
    paint = mix(paint, vec3(0.2, 0.2, 0.21), tray);
    float taps = max(inRect(vAt, vec2(0.17, 0.86), vec2(0.22, 0.96), 0.004), inRect(vAt, vec2(0.43, 0.86), vec2(0.48, 0.96), 0.004));
    paint = mix(paint, vec3(0.75, 0.6, 0.2), taps);
    gloss = 0.25;
    alpha = 0.4;
  } else if (part == 12.0) {
    // cloth: one of a few colours, striped or plain, hanging in folds
    float h = fract(vCell * 7.31);
    vec3 a = h < 0.2 ? vec3(0.8, 0.8, 0.76) : h < 0.38 ? vec3(0.13, 0.25, 0.5) : h < 0.52 ? vec3(0.58, 0.1, 0.09) : h < 0.66 ? vec3(0.3, 0.33, 0.36) : h < 0.82 ? vec3(0.78, 0.6, 0.16) : vec3(0.16, 0.4, 0.3);
    float stripe = step(0.5, fract(vCell * 3.7)) * step(0.5, fract(vAt.y / 0.09));
    paint = a * (1.0 - 0.3 * stripe) * (0.86 + 0.22 * sin(vAt.x * 26.0 + vCell * 50.0));
    alpha = 0.4;
  } else if (part == 13.0) {
    float h = fract(vCell * 5.13);
    paint = h < 0.3 ? vec3(0.1, 0.42, 0.2) : h < 0.55 ? vec3(0.1, 0.22, 0.55) : h < 0.8 ? vec3(0.6, 0.1, 0.08) : vec3(0.8, 0.8, 0.78);
    alpha = 0.4;
  } else if (part == 14.0) {
    // a notice: a sheet gone cream, a few lines of type, tape at its corners
    paint = vec3(0.84, 0.82, 0.72) * (0.92 + 0.12 * fract(vCell * 9.1));
    float lines = step(0.55, fract(vAt.y / 0.022)) * step(0.03, vAt.x) * step(vAt.x, 0.17 - 0.06 * hash12(vec2(floor(vAt.y / 0.022), vCell * 99.0))) * step(0.03, vAt.y);
    paint = mix(paint, vec3(0.2, 0.2, 0.24), lines * 0.75 * (1.0 - smoothstep(0.004, 0.012, px)));
    alpha = 0.4;
  } else if (part == 15.0) {
    // the room's window: a wooden frame in three lights, a grille of flat bars, the day beyond
    vec2 u = vAt;
    float framed = max(step(u.x, 0.06), max(step(1.24, u.x), max(step(u.y, 0.06), step(1.24, u.y))));
    framed = max(framed, max(step(abs(u.x - 0.45), 0.03), step(abs(u.x - 0.87), 0.03)));
    framed = max(framed, step(abs(u.y - 0.9), 0.03));
    float grille = max(1.0 - smoothstep(0.1, 0.18, abs(fract(u.y / 0.13) - 0.5) * 2.0), 1.0 - smoothstep(0.05, 0.1, abs(fract(u.x / 0.21) - 0.5) * 2.0));
    paint = WOOD * 0.6;
    glow = dayOut * (1.6 - 0.5 * u.y) * (1.0 - framed) * (1.0 - 0.75 * grille);
    alpha = 0.4;
  } else if (part == 17.0) {
    paint = vec3(0.1, 0.1, 0.11);
    alpha = 0.4;
  } else if (part == 18.0) {
    // a hall's floor: stone laid in squares, green-grey, in stretches a pale one to every other, polished by
    // feet and dull along the walls
    vec2 g = vAt / 0.6;
    vec2 j = 0.5 - abs(fract(g) - 0.5);
    vec2 gw = fwidth(g);
    vec2 jl = (1.0 - smoothstep(vec2(0.012), vec2(0.012) + gw * 1.2, j)) * (1.0 - smoothstep(0.25, 0.6, gw));
    float pale = step(0.5, fract((floor(g.x) + floor(g.y)) * 0.5)) * step(0.3, hash12(floor(g) + 3.0)) * smoothstep(0.44, 0.5, texture(tNoise, vAt * 0.035 + 0.3).r);
    paint = mix(vec3(0.19, 0.24, 0.22), vec3(0.5, 0.52, 0.48), pale * 0.75) * (0.84 + 0.3 * hash12(floor(g)));
    paint *= 1.0 + dabs * 0.14 + wash * 0.2 + slow * 0.2;
    paint = mix(paint, paint * 0.68, smoothstep(halfW - 0.5, halfW - 0.02, across + wash * 0.25));
    paint = mix(paint, vec3(0.16, 0.17, 0.16), max(jl.x, jl.y) * 0.5);
    gloss = 1.0;
  } else if (part == 19.0) {
    // a stair's cement: grey, worn pale down the middle of each tread
    paint = vec3(0.45, 0.45, 0.42) * (1.0 + dabs * 0.2 + wash * 0.3);
    paint = mix(paint, paint * 1.25, (1.0 - smoothstep(0.2, 0.7, across + wash * 0.4)) * max(N.y, 0.0));
    paint = mix(paint, paint * 0.6, smoothstep(0.1, 0.2, slow) * 0.6);
  } else if (part == 20.0) {
    // a window or a fanlight of small square panes in a wooden frame, so many centimetres wide and high (vCell is
    // a thousand times the one plus the other): a mullion down a wide one, a rail across a tall one
    float w = floor(vCell / 1000.0) / 100.0;
    float h = (vCell - floor(vCell / 1000.0) * 1000.0) / 100.0;
    float framed = max(max(step(vAt.x, 0.05), step(w - 0.05, vAt.x)), max(step(vAt.y, 0.05), step(h - 0.05, vAt.y)));
    if (w > 0.9) framed = max(framed, step(abs(vAt.x - w * 0.5), 0.03));
    if (h > 1.0) framed = max(framed, step(abs(vAt.y - h + 0.42), 0.03));
    vec2 c = abs(fract((vAt - 0.05) / 0.11) - 0.5) * 2.0;
    float bar = max(smoothstep(0.76, 0.9, c.x), smoothstep(0.76, 0.9, c.y)) * (1.0 - 0.6 * smoothstep(0.02, 0.07, px));
    paint = mix(vec3(0.05, 0.045, 0.045), WOOD * (0.62 + 0.3 * texture(tStrokes, vAt.yx * vec2(0.3, 2.0)).r), framed);
    glow = paneGlow * (1.0 - framed) * (1.0 - 0.72 * bar);
    alpha = 0.4;
  }

  // ---- the light -------------------------------------------------------------------------------------------
  vec3 light;
  float sunHere = 0.0;
  ${light}

  if (part >= 11.0 && part <= 17.0 && part != 15.0) light *= 0.74 + 0.4 * max(dot(N, normalize(vec3(0.25, 0.85, 0.45))), 0.0);
  // The connected hostel corridors and stairs are part of the outdoor
  // mesh. Carry the room palette through their landings as well. Keep
  // the original door numbers, grille, glass and tube lights intact.
  if(uCastInk>0. && part!=6. && part!=7. && part!=14. && part!=15. && part!=20.){
    bool wood=part==3.||part==4.||part==5.||part==16.;
    bool stone=part==1.||part==8.||part==18.||part==19.;
    vec3 mark=pigment(vAt*(wood?vec2(3.84,.741):vec2(1.74,1.611)));
    vec3 tint=wood?vec3(1.17,.996,.862):stone?vec3(.951,.982,1.077):vec3(1.073,1.021,.951);
    paint=mix(paint,gouache(paint*tint,mark,wood?.791:stone?.712:.52),uCastInk);
    float sunBand=smoothstep(.21,.74,sunHere+.142*mark.y);
    vec3 ambient=mix(vec3(.912,.969,1.108),vec3(1.131,1.066,.918),sunBand);
    light*=mix(vec3(1.),mix(ambient,vec3(1.072,1.,.962),uTubes),uCastInk);
  }
  vec3 col = paint * light;

  ${shine}
  col += glow;
  outC = vec4(col, alpha);
}
`;

/**
 * The material, and its switches: uSunLocal (towards the sun, in the page's own axes), uCamLocal (the eye, in the
 * same), uTubes (the tubes and bulbs: 0 off, 1 on) and uBulbs (how bright they are written).
 */
export function createInteriorMaterial(field, page) {
  const uniforms = {
    ...field.uniforms,
    uSunLocal: { value: new THREE.Vector3(0, 1, 0) },
    uCamLocal: { value: new THREE.Vector3() },
    uTubes: { value: 0 },
    uBulbs: { value: 1 },
  };
  return new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vertex, fragmentShader: fragment(page), uniforms, side: THREE.DoubleSide });
}
