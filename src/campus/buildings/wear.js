import { facadeDetail } from '../architecture/facade.js';
// What weather and years do to a wall, said once for every kind of building: the campus's walls are not clean, and
// a clean one reads as a toy. A kind includes WEAR after COMMON and calls what it needs with the wall's own metres
// (`at`: along the face and up it) and how big a pixel is on the wall there (`px`, metres). Each mark is drawn at
// the size it really is, and drops out as a pixel grows past it, so a wall holds at arm's length, across a lawn and
// from the air: the broad things (damp at the foot, the long runs, a patch of new paint) are there at any distance,
// the fine ones (a brick's joint, a hairline crack, the thin runs between the broad) only close to.
//
// The paints the walls are done in were measured from the drone's frames (data/palette.json, the wall_ colours)
// and are given here as WALL, as a shader mixes them.
import palette from '../data/palette.json';

export const WALL = Object.fromEntries(
  Object.entries(palette.colours)
    .filter(([name]) => name.startsWith('wall_'))
    .map(([name, c]) => [name.slice(5), c.linear]),
);
/** A colour written out for a shader. */
export const glsl = (rgb) => `vec3(${rgb.map((v) => v.toFixed(3)).join(', ')})`;

export const WEAR = /* glsl */ `
const vec3 WEAR_SOOT = vec3(0.5, 0.46, 0.44);     // what years of rain's dirt leave of a paint
const vec3 WEAR_BLACK = vec3(0.1, 0.095, 0.09);   // and where it has run longest
const vec3 WEAR_GREEN = vec3(0.12, 0.14, 0.065);  // what grows where a wall stays wet
const vec3 WEAR_EARTH = ${glsl(palette.colours.earth.linear.map((v) => v * 0.62))};   // the ground's own colour, thrown up by rain
const vec3 WEAR_RUST = vec3(0.36, 0.17, 0.08);

// How much is left of a mark size metres across (or a pattern that repeats every size) when a pixel is px:
// all of it while it is seven pixels wide, none of it under two and a half.
float wearSeen(float size, float px) {
  return 1.0 - smoothstep(size * 0.15, size * 0.4, px);
}

// A line wide metres across, d metres from its middle: never drawn thinner than a pixel, and fainter as it is
// stretched to one, so it neither breaks up nor thickens with distance.
float wearLine(float d, float wide, float px) {
  float w = max(wide, px * 1.3);
  return (1.0 - smoothstep(w * 0.3, w * 0.5, abs(d))) * wide / w;
}

// The rain's two patterns down a wall, read once for a place and handed to wearFall for each edge above it: broad
// runs a forearm wide, and the comb of thin ones between them.
vec2 wearRain(vec2 at, float cell) {
  return vec2(texture(tNoise, vec2(at.x * 0.43 + cell * 9.0, at.y * 0.04)).g, texture(tNoise, vec2(at.x * 2.9 + cell * 5.0, at.y * 0.06 + 0.31)).a);
}

// Rain off one edge (a coping, a sill, a ledge, a balcony's lip): how dark it has left the wall d metres below
// that edge, where the longest runs reach reach metres. Nothing above the edge. Right under it the dirt is one
// dark line; below, each run ends at its own length, the broad ones longest.
float wearFall(vec2 rain, float d, float reach, float px) {
  if (d < 0.0 || d > reach) return 0.0;
  float far = d / reach;
  float thin = mix(0.12, smoothstep(0.5, 0.66, rain.y) * 0.5, wearSeen(0.07, px));
  float streak = smoothstep(0.42, 0.58, rain.x) * 0.75 * (1.0 - smoothstep(0.3 + 0.7 * rain.x, 0.45 + 0.75 * rain.x, far)) + thin * (1.0 - smoothstep(0.1, 0.5 + 0.5 * rain.y, far));
  float lip = (1.0 - smoothstep(0.0, 0.09, d)) * 0.6 * wearSeen(0.2, px);
  return clamp(streak + lip, 0.0, 1.0);
}

// The foot of a wall standing in earth, y metres up from it: damp risen into it to a ragged tide line with salts
// along the line, the earth's colour splashed up the first hand's breadth, and green-black where it never dries
// (wet: 0 for a wall the sun reaches, 1 for a north one).
vec3 wearFoot(vec3 paint, vec2 at, float y, float cell, float px, float wet) {
  float slow = texture(tNoise, vec2(at.x * 0.13 + cell * 4.0, 0.21)).r;
  float rag = texture(tNoise, vec2(at.x * 1.1 + cell * 2.0, 0.63)).b - 0.5;
  float rise = 0.3 + (0.9 + 0.7 * wet) * slow + 0.3 * rag;
  paint = mix(paint, paint * vec3(0.64, 0.61, 0.58), (1.0 - smoothstep(rise - 0.1, rise, y)) * 0.62);
  paint = mix(paint, paint * 1.22 + 0.035, (1.0 - smoothstep(0.0, 0.06, abs(y - rise))) * 0.22 * wearSeen(0.25, px));
  float grown = (1.0 - smoothstep(0.0, 0.2 + 0.7 * slow, y + rag * 0.2)) * smoothstep(0.36, 0.6, slow + wet * 0.3);
  paint = mix(paint, WEAR_GREEN, grown * 0.72);
  paint = mix(paint, WEAR_EARTH, (1.0 - smoothstep(0.03, 0.26 + 0.2 * rag, y)) * 0.6);
  return paint;
}

// Old paint: here and there a square-edged patch done later in a tin that did not match, flakes of it gone to show
// what is under (under: a plaster's grey, a brick's brown), the mottle of a hand-finished wall and a hairline
// crack or two for a near eye. age 0 to 1: how long since it was last done.
vec3 wearPaint(vec3 paint, vec3 under, vec2 at, float cell, float px, float age) {
  vec2 g = at / vec2(2.7, 1.9) + cell * 13.0;
  vec4 r = hash42(floor(g));
  vec2 f = fract(g);
  float mend = step(1.0 - 0.24 * age, r.x) * step(0.08 + 0.3 * r.y, f.x) * step(f.x, 0.55 + 0.4 * r.z) * step(0.08 + 0.3 * r.w, f.y) * step(f.y, 0.5 + 0.45 * r.y);
  paint *= 1.0 + mend * (r.z - 0.42) * 0.34;
  float flake = texture(tNoise, at * 0.19 + cell * 7.0).b * 0.62 + texture(tNoise, at * 1.7 + 0.2).g * 0.38;
  float gone = smoothstep(0.66 - 0.035 * age, 0.675 - 0.035 * age, flake);
  paint = mix(paint, under, gone * age * mix(0.3, 0.82, wearSeen(0.5, px)));
  // (the lower lip of a flake throws a hair of shadow)
  float lip = smoothstep(0.64 - 0.035 * age, 0.66 - 0.035 * age, flake) - gone;
  paint *= 1.0 - 0.3 * lip * age * wearSeen(0.06, px);
  float close = wearSeen(0.05, px);
  paint *= 1.0 + close * 0.24 * (texture(tNoise, at * 3.7 + cell * 3.0).a - 0.5);
  float n = texture(tNoise, at * 0.27 + cell * 2.0).r;
  float crack = (1.0 - smoothstep(0.7, 1.7, abs(n - 0.47) / max(fwidth(n), 1e-5))) * step(0.56, texture(tNoise, at * 0.07 + 0.5).g);
  paint *= 1.0 - 0.42 * crack * age * wearSeen(0.07, px);
  return paint;
}

// Brick in its courses under a coat of paint: close to, each brick a touch its own tone, its joints a shadow, and
// here and there one that has shed its paint; across a lawn, fine level lines; from further, the one colour.
${facadeDetail}
vec3 wearBrick(vec3 paint, vec2 at, float cell, float px, vec3 N) {
  return laidBrick(paint,at,N,floor(cell*997.+.5),px,false);
}

// Plaster scored into panels size metres: each joint a dark line cut in it, the plaster greyer towards the joint,
// each panel a touch its own tone as patched plaster is.
vec3 wearJoints(vec3 paint, vec2 at, vec2 size, float cell, float px) {
  vec2 g = at / size;
  vec2 j = (0.5 - abs(fract(g) - 0.5)) * size;
  paint *= 0.95 + 0.1 * hash12(floor(g) + floor(cell * 997.0 + 0.5));
  paint *= 1.0 - 0.4 * max(wearLine(j.x, 0.014, px), wearLine(j.y, 0.014, px)) * wearSeen(min(size.x, size.y) * 0.4, px);
  paint *= 1.0 - 0.07 * (1.0 - smoothstep(0.0, 0.12, min(j.x, j.y))) * wearSeen(0.4, px);
  return paint;
}

// A rain pipe down the wall, x metres from its middle, from the ground to top: lighter down one side as a
// round thing is, its shadow on the wall beside it, a clamp every metre and a half, and the wall gone dark either
// side of it where its joints have leaked for years.
vec3 wearPipe(vec3 paint, float x, float y, float top, vec3 pipe, float cell, float px) {
  // (the noise is read wherever the pipe is asked for, in reach of it or not: a texture read under an if has no slope to choose its size by)
  float leak = texture(tNoise, vec2(cell * 7.0 + 0.3, y * 0.19)).g;
  if (abs(x) > 0.6 || y > top) return paint;
  paint = mix(paint, paint * WEAR_SOOT, (1.0 - smoothstep(0.05, 0.25 + 0.3 * leak, abs(x))) * smoothstep(0.34, 0.56, leak) * 0.75);
  paint = mix(paint, WEAR_BLACK, (1.0 - smoothstep(0.05, 0.16, abs(x))) * smoothstep(0.55, 0.7, leak) * 0.5);
  paint *= 1.0 - 0.42 * wearLine(x - 0.085, 0.07, px);
  vec3 c = pipe * (0.72 + 0.42 * smoothstep(-0.05, 0.03, x));
  c *= 1.0 - 0.45 * wearLine(mod(y, 1.5) - 0.75, 0.05, px) * wearSeen(0.2, px);
  c = mix(c, WEAR_RUST, smoothstep(0.5, 0.7, leak) * 0.5);
  return mix(paint, c, wearLine(x, 0.11, px));
}

// The black a vent leaves on the wall above it: p is metres from the top middle of the vent, which is wide.
float wearSoot(vec2 p, float wide, vec2 at) {
  float lick = texture(tNoise, vec2(at.x * 1.3, at.y * 0.4 + 0.2)).r;
  if (p.y < -0.1 || p.y > 2.6) return 0.0;
  float spread = wide * 0.5 + p.y * 0.34;
  return (1.0 - smoothstep(spread * 0.4, spread, abs(p.x))) * (1.0 - smoothstep(0.2, 1.3 + 1.3 * lick, p.y)) * 0.85;
}
`;
