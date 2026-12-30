// The sky and the light that goes with it, from one number: the hour. The dome is a painted gradient, deep blue
// overhead and pale at the horizon, with the clouds laid over it from their cube map and the far mountains over
// those; the same colours light the grass, the far land, the clouds and the mountains. Colours are in linear light
// and meant to be seen as written: the frame's tone curve leaves everything below white alone.
//
// The valley knows the hours from noon to sunset (12 to SUNSET), and those are as they always were. A place that
// wants the whole day gives any hour, 0 to 24: the sun comes up at 5.6 opposite where it sets, the morning has its
// own colours, and after sunset the light is the moon's, the stars come out and the eye opens to the dark (the
// night's colours are written bright and its exposure low, so that what shines by itself can be written to be seen
// as mixed: see uEye in lib/glsl.js).
import * as THREE from 'three';
import { COMMON } from '../lib/index.js';
import { createBackdrop } from './backdrop.js';
import { createClouds } from './clouds.js';
import { cloudRelief, reliefWidth, PAINTED_SKY } from './painted-sky.js';
import { requestPixels } from '../lib/pixel-job.js';
import { createAtmosphere, ATMOSPHERE } from '../nature/atmosphere.js';
import { EVENING_SKY } from '../nature/evening-sky.js';
import { HERO } from './world.js';

// The moonlit night, which the evening ends in and the morning begins from.
const NIGHT = {
  e: -13,
  // (the light is the moon's now)
  sun: [1.1, 1.35, 2.0],
  amb: [0.04, 0.2, 1.0],
  bounce: [0.02, 0.03, 0.06],
  zenith: [0.04, 0.075, 0.25],
  mid: [0.075, 0.14, 0.38],
  horizon: [0.22, 0.25, 0.44],
  glow: [0, 0, 0],
  fog: [0.19, 0.25, 0.47],
  fogSun: [0.3, 0.4, 0.7],
  haze: 0.00022,
  cloudLit: [0.62, 0.75, 1.2],
  cloudMid: [0.3, 0.38, 0.7],
  cloudShade: [0.12, 0.17, 0.4],
  cloudUnder: [0.08, 0.11, 0.28],
  exposure: 0.18,
};

// e: degrees the sun is above the horizon
const KEYS = [
  NIGHT,
  {
    // blue hour: no sun and no moon yet to speak of, the sky lights everything alike and nothing has a shadow
    e: -7.5,
    sun: [0.77, 0.85, 1.05],
    amb: [0.14, 0.3, 0.8],
    bounce: [0.04, 0.05, 0.08],
    zenith: [0.024, 0.06, 0.22],
    mid: [0.07, 0.12, 0.34],
    horizon: [0.32, 0.26, 0.42],
    glow: [0.5, 0.22, 0.2],
    fog: [0.2, 0.25, 0.42],
    fogSun: [0.4, 0.28, 0.36],
    haze: 0.0002,
    cloudLit: [0.34, 0.32, 0.5],
    cloudMid: [0.2, 0.22, 0.4],
    cloudShade: [0.1, 0.13, 0.3],
    cloudUnder: [0.07, 0.09, 0.22],
    exposure: 0.5,
  },
  {
    // dusk: the sun is down, a band of rose along the west, the clouds dark shapes edged by the last of it
    e: -3,
    sun: [1.0, 0.78, 0.78],
    amb: [0.2, 0.25, 0.52],
    bounce: [0.06, 0.05, 0.05],
    zenith: [0.03, 0.075, 0.3],
    mid: [0.2, 0.22, 0.46],
    horizon: [0.95, 0.45, 0.3],
    glow: [1.4, 0.5, 0.25],
    fog: [0.42, 0.34, 0.44],
    fogSun: [1.0, 0.5, 0.35],
    haze: 0.00018,
    cloudLit: [1.1, 0.5, 0.4],
    cloudMid: [0.3, 0.22, 0.36],
    cloudShade: [0.14, 0.14, 0.3],
    cloudUnder: [0.1, 0.1, 0.24],
    exposure: 0.95,
  },
  {
    // sunset
    e: 2,
    sun: [2.5, 0.95, 0.34],
    amb: [0.2, 0.24, 0.5],
    bounce: [0.08, 0.06, 0.04],
    zenith: [0.028, 0.085, 0.36],
    mid: [0.34, 0.33, 0.56],
    horizon: [1.12, 0.56, 0.24],
    glow: [2.2, 0.9, 0.3],
    fog: [0.6, 0.42, 0.42],
    fogSun: [1.8, 0.8, 0.3],
    haze: 0.00017,
    cloudLit: [1.6, 0.74, 0.4],
    cloudMid: [0.82, 0.4, 0.42],
    cloudShade: [0.27, 0.22, 0.45],
    cloudUnder: [0.16, 0.14, 0.34],
    exposure: 1.12,
  },
  {
    // golden hour
    e: 11,
    sun: [3.0, 1.9, 0.9],
    amb: [0.3, 0.36, 0.62],
    bounce: [0.12, 0.11, 0.05],
    zenith: [0.03, 0.14, 0.46],
    mid: [0.2, 0.4, 0.66],
    horizon: [1.0, 0.76, 0.44],
    glow: [1.6, 0.9, 0.35],
    fog: [0.66, 0.6, 0.58],
    fogSun: [1.5, 0.95, 0.5],
    haze: 0.0002,
    cloudLit: [1.5, 1.1, 0.7],
    cloudMid: [0.84, 0.64, 0.56],
    cloudShade: [0.34, 0.34, 0.52],
    cloudUnder: [0.22, 0.22, 0.42],
    exposure: 1,
  },
  {
    e: 27,
    sun: [2.75, 2.4, 1.8],
    amb: [0.3, 0.45, 0.78],
    bounce: [0.1, 0.15, 0.05],
    zenith: [0.04, 0.26, 0.62],
    mid: [0.095, 0.4, 0.72],
    horizon: [0.46, 0.7, 0.82],
    glow: [0.7, 0.62, 0.42],
    fog: [0.42, 0.68, 0.84],
    fogSun: [0.85, 0.84, 0.78],
    haze: 0.00017,
    cloudLit: [1.26, 1.2, 1.08],
    cloudMid: [0.62, 0.74, 0.86],
    cloudShade: [0.37, 0.51, 0.7],
    cloudUnder: [0.3, 0.44, 0.64],
    exposure: 1,
  },
  {
    e: 50,
    sun: [2.7, 2.55, 2.2],
    amb: [0.3, 0.47, 0.82],
    bounce: [0.1, 0.16, 0.05],
    zenith: [0.035, 0.25, 0.62],
    mid: [0.08, 0.39, 0.72],
    horizon: [0.38, 0.7, 0.84],
    glow: [0.5, 0.5, 0.45],
    fog: [0.4, 0.67, 0.85],
    fogSun: [0.66, 0.78, 0.9],
    haze: 0.00017,
    cloudLit: [1.24, 1.22, 1.16],
    cloudMid: [0.62, 0.74, 0.86],
    cloudShade: [0.37, 0.51, 0.7],
    cloudUnder: [0.3, 0.44, 0.64],
    exposure: 1,
  },
];

// The morning's: the same sun at the same heights, in the air of a summer morning on the plain, which is thick and
// pale. Matched to the drone's early clips of NIT Kurukshetra: flat grey light before the
// sun, an orange sun in a tan haze as it rises, warm low light through mist an hour on.
const MORNING = [
  NIGHT,
  {
    // first light: grey-blue, the east paling
    e: -7.5,
    sun: [0.8, 0.86, 1.0],
    amb: [0.18, 0.3, 0.7],
    bounce: [0.04, 0.05, 0.08],
    zenith: [0.035, 0.07, 0.2],
    mid: [0.1, 0.14, 0.3],
    horizon: [0.42, 0.34, 0.36],
    glow: [0.45, 0.3, 0.22],
    fog: [0.26, 0.28, 0.4],
    fogSun: [0.5, 0.4, 0.38],
    haze: 0.0003,
    cloudLit: [0.38, 0.36, 0.46],
    cloudMid: [0.24, 0.25, 0.38],
    cloudShade: [0.13, 0.15, 0.28],
    cloudUnder: [0.09, 0.1, 0.2],
    exposure: 0.5,
  },
  {
    // dawn: day without a sun. A pale grey-blue sky, everything in one soft light, the far end of a road gone to mist
    e: -1,
    sun: [0.7, 0.68, 0.64],
    amb: [0.3, 0.36, 0.45],
    bounce: [0.1, 0.1, 0.07],
    zenith: [0.52, 0.6, 0.7],
    mid: [0.64, 0.69, 0.75],
    horizon: [0.76, 0.75, 0.72],
    glow: [0.5, 0.35, 0.2],
    fog: [0.64, 0.67, 0.7],
    fogSun: [0.8, 0.72, 0.62],
    haze: 0.0005,
    cloudLit: [0.82, 0.82, 0.8],
    cloudMid: [0.68, 0.7, 0.73],
    cloudShade: [0.54, 0.58, 0.64],
    cloudUnder: [0.48, 0.52, 0.59],
    exposure: 1,
  },
  {
    // sunrise: an orange sun in a tan haze, the land still dim under it
    e: 4,
    sun: [1.5, 0.85, 0.42],
    amb: [0.24, 0.27, 0.36],
    bounce: [0.1, 0.08, 0.05],
    zenith: [0.36, 0.35, 0.38],
    mid: [0.62, 0.5, 0.4],
    horizon: [1.0, 0.66, 0.38],
    glow: [2.2, 1.0, 0.35],
    fog: [0.7, 0.58, 0.46],
    fogSun: [1.6, 0.9, 0.42],
    haze: 0.00045,
    cloudLit: [1.3, 0.86, 0.56],
    cloudMid: [0.6, 0.5, 0.46],
    cloudShade: [0.42, 0.37, 0.4],
    cloudUnder: [0.36, 0.31, 0.34],
    exposure: 1,
  },
  {
    // early morning: warm low sun through the mist
    e: 13,
    sun: [2.2, 1.9, 1.5],
    amb: [0.28, 0.36, 0.54],
    bounce: [0.11, 0.11, 0.06],
    zenith: [0.14, 0.3, 0.58],
    mid: [0.36, 0.5, 0.68],
    horizon: [0.86, 0.78, 0.62],
    glow: [1.2, 0.85, 0.45],
    fog: [0.7, 0.68, 0.62],
    fogSun: [1.3, 1.0, 0.66],
    haze: 0.00038,
    cloudLit: [1.4, 1.2, 0.95],
    cloudMid: [0.78, 0.74, 0.74],
    cloudShade: [0.44, 0.5, 0.64],
    cloudUnder: [0.34, 0.4, 0.56],
    exposure: 1,
  },
  {
    // morning: the day's own blue, a little paler
    e: 30,
    sun: [2.7, 2.35, 1.85],
    amb: [0.3, 0.44, 0.76],
    bounce: [0.1, 0.15, 0.05],
    zenith: [0.05, 0.26, 0.62],
    mid: [0.14, 0.42, 0.72],
    horizon: [0.56, 0.72, 0.8],
    glow: [0.7, 0.62, 0.45],
    fog: [0.5, 0.68, 0.8],
    fogSun: [0.9, 0.86, 0.76],
    haze: 0.00024,
    cloudLit: [1.26, 1.2, 1.1],
    cloudMid: [0.64, 0.74, 0.84],
    cloudShade: [0.38, 0.51, 0.69],
    cloudUnder: [0.3, 0.44, 0.63],
    exposure: 1,
  },
  KEYS[KEYS.length - 1],
];

function blend(e, KEYS) {
  let a = KEYS[0];
  let b = KEYS[KEYS.length - 1];
  for (let i = 0; i < KEYS.length - 1; i++) {
    if (e >= KEYS[i].e && e <= KEYS[i + 1].e) {
      a = KEYS[i];
      b = KEYS[i + 1];
      break;
    }
  }
  if (e <= KEYS[0].e) b = a;
  if (e >= b.e) a = b;
  const t = a === b ? 0 : (e - a.e) / (b.e - a.e);
  const out = {};
  for (const k of Object.keys(a)) out[k] = Array.isArray(a[k]) ? a[k].map((v, i) => v + (b[k][i] - v) * t) : a[k] + (b[k] - a[k]) * t;
  return out;
}

/** The valley's last hour: sunset. */
export const SUNSET = 20.4;

/**
 * The sun at an hour: sets `out` to its direction and returns its degrees above the horizon. From noon it comes
 * down on the left of the way the valley runs and swings round towards it, so by evening it stands low over the
 * mountains; it is on the horizon at 20.5 and goes on down. The morning is the afternoon turned about and shorter:
 * the sun comes up at 5.6 opposite where it sets.
 */
function sunAt(hour, out, way = HERO) {
  const [dx, dz] = way;
  const t = hour < 12 ? (12 - hour) / 6.4 : (hour - 12) / 8.5;
  const e = Math.max(64 - 62 * t ** 1.25, -40);
  const left = THREE.MathUtils.degToRad(hour < 12 ? 88 + 116 * Math.min(t, 1.2) : 88 - 64 * t);
  const el = THREE.MathUtils.degToRad(e);
  const hx = Math.cos(left) * dx + Math.sin(left) * dz;
  const hz = Math.cos(left) * dz - Math.sin(left) * dx;
  out.set(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
  return e;
}

/**
 * The moon, which here is always full: it rises at 19.5 where the sun came up, stands fifty degrees high in the
 * small hours and sets at 6.5 where the sun went down. Sets `out`, returns its degrees above the horizon.
 */
function moonAt(hour, out, way = HERO) {
  const [dx, dz] = way;
  const u = ((((hour - 19.5) % 24) + 24) % 24) / 11;
  const e = u <= 1 ? 50 * Math.sin(Math.PI * u) : -50 * Math.sin((Math.PI * (u - 1)) / 1.2);
  const left = THREE.MathUtils.degToRad(204 - 180 * u);
  const el = THREE.MathUtils.degToRad(e);
  const hx = Math.cos(left) * dx + Math.sin(left) * dz;
  const hz = Math.cos(left) * dz - Math.sin(left) * dx;
  out.set(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
  return e;
}

const ramp = (x, from, to) => THREE.MathUtils.smoothstep((x - from) / (to - from), 0, 1);

/** `v` turned up or down to stand `degrees` above the horizon, the way it points along the ground kept. */
function raise(v, degrees) {
  const el = THREE.MathUtils.degToRad(degrees);
  const flat = Math.hypot(v.x, v.z) || 1;
  return v.set((v.x / flat) * Math.cos(el), Math.sin(el), (v.z / flat) * Math.cos(el));
}

/**
 * All that an hour is: fills `o` with the sun's place (`sun`) and height (`e`), the moon's (`moon`, `moonUp`), the
 * colours (`k`), the dark (`night`, 0 by day to 1 at full night), how many are still up (`awake`) and where the
 * light comes from (`light`). On campus the visible discs set the light direction. Between sunset and moonrise
 * there is diffuse sky light, without directional shadows. The undated valley has its own stylised light path.
 */
function read(hour, way, o, positions=null) {
  if (positions) {
    const {sun,moon}=positions;
    o.sun.set(sun.x,sun.y,sun.z);
    o.moon.set(moon.x,moon.y,moon.z);
    o.e=sun.alt;
    o.moonUp=moon.alt;
  } else {
    o.e = sunAt(hour, o.sun, way);
    o.moonUp = moonAt(hour, o.moon, way);
  }
  o.k = blend(o.e, (positions ? o.sun.x>0 : hour<12) ? MORNING : KEYS);
  o.night = ramp(o.e, 1, -10);
  // lights go off through the late evening, and a few come on again before dawn
  o.awake = hour < 12 ? Math.max(1 - 0.88 * ramp(hour + 24, 22.4, 25), 0.12 + 0.3 * ramp(hour, 4.4, 5.6)) : 1 - 0.88 * ramp(hour, 22.4, 25);
  o.direct=1;
  if(positions){
    // At twilight the direct light fades before the source changes.
    // A low moon must not cast a shadow as if it were 16 degrees up.
    // Keep a finite direction below both horizons, with zero irradiance.
    const lunar=o.e<-.32&&o.moonUp>0;
    o.light.copy(lunar?o.moon:o.sun);
    if(o.light.y<=0)raise(o.light,0);
    const visible=lunar?ramp(-o.e,.32,8)*ramp(o.moonUp,0,5)*Math.pow(positions.fraction,.82)
      :ramp(o.e,-.29,.61);
    o.direct=visible;
    // Twilight is diffuse. Preserve a little horizon fill on surfaces
    // while taking the directional beam off the buildings.
    const fill=.091*(1.-visible)*ramp(o.e,-11,-2.2);
    o.k.amb=o.k.amb.map((v,i)=>v+o.k.sun[i]*fill);
    o.k.sun=(lunar?NIGHT.sun:o.k.sun).map(v=>v*visible);
    return o;
  }
  o.light.copy(o.sun);
  if (o.e < 2) raise(o.light, 2);
  if (o.e < -4) {
    const t = ramp(o.e, -4, -9);
    const high = Math.max(o.moonUp, 16);
    if (t < 0.5) raise(o.light, 2 + 88 * (t * 2));
    else raise(o.light.copy(o.moon), 90 - (90 - high) * (t * 2 - 1));
  }
  return o;
}

const vertex = /* glsl */ `
out vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
  gl_Position = p.xyww;
}
`;

const skyFragment = (campus) => /* glsl */ `
${COMMON}
precision highp samplerCube;
layout(location = 0) out vec4 outC;
in vec3 vDir;
uniform vec3 uZenith, uMid, uHorizon, uGlow;
uniform vec2 uViewBearing;
${campus ? '' : 'uniform samplerCube tClouds;'}
uniform sampler2D tBack0, tBack1, tBack2;
uniform vec3 uBankLit, uBankShade;
uniform vec2 uBackdropEl;
uniform vec3 uSunAt;     // towards the sun itself: after dark the light (uSunDir) is the moon's
uniform vec3 uSunDisc;   // the sun's own colour
uniform vec3 uMoonAt;    // towards the moon
uniform vec2 uSidereal;
uniform vec4 uMoon;      // its colour; how far the stars are out, 0 for none
uniform vec4 uDiscs;     // apparent sun and moon radii, lunar fraction and distance ratio
uniform vec4 uTown;      // the glow a town throws up along the horizon; how much of it is all round
uniform vec2 uTownAt;    // the way the town lies (x, z)

// Use angular distance to avoid the precision loss of thresholds close
// to dot=1. Both skies and the reflected camera see the same discs.
float sunFace=0.;
float dayWindow=1.;
${campus ? ATMOSPHERE + PAINTED_SKY + EVENING_SKY : ''}
// Stars: one to a cell of a cube's faces round the eye, in one cell of seven, most of them faint. Each is a pixel
// or two across however wide the view.
float starsAt(vec3 d) {
  vec3 a = abs(d);
  vec2 uv;
  float face;
  if (a.y >= a.x && a.y >= a.z) { uv = d.xz / a.y; face = 0.0; }
  else if (a.x >= a.z) { uv = d.zy / a.x; face = 1.0 + step(0.0, d.x); }
  else { uv = d.xy / a.z; face = 3.0 + step(0.0, d.z); }
  vec2 g = uv * 44.0;
  vec4 r = hash42(floor(g) * 1.37 + face * 131.7 + 0.37);
  float px = max(length(dFdx(g)), length(dFdy(g)));
  float size = px * mix(0.8, 1.7, r.w * r.w);
  float star = 1.0 - smoothstep(size * 0.45, size, length(fract(g) - 0.2 - 0.6 * r.xy));
  ${campus ? 'if (uCastInk > 0.) star = mix(star, inkStar(d, g, r), uCastInk);' : ''}
  // (they tremble, each in its own time)
  return star * step(0.86, r.z) * mix(0.25, 1.0, r.w * r.w * r.w) * (0.82 + 0.18 * sin(uTime * (1.5 + 4.0 * r.x) + r.y * 40.0));
}

void main() {
  vec3 d = normalize(vDir);
  d.xz=mat2(uViewBearing.x,uViewBearing.y,-uViewBearing.y,uViewBearing.x)*d.xz;
  float h = max(d.y, 0.0);
  vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.3, pow(h, 0.8)));
  col = mix(col, uZenith, smoothstep(0.18, 0.85, h));
  float sd = max(dot(d, uSunAt), 0.0);
  float aa=max(.000006,.57*length(dFdy(d)));
  float distanceSun=length(d-uSunAt);
  sunFace=1.-smoothstep(uDiscs.x-aa,uDiscs.x+aa,distanceSun);
  col += uGlow * (pow(sd, 6.0) * 0.05 + pow(sd, 90.0) * 0.3 + pow(sd, 1400.0) * 1.4) + uSunDisc * sunFace * 8.0;
  vec4 c = ${campus ? 'eveningDome(d, sd, col)' : 'texture(tClouds, d)'};
  // towards the sun a cloud's edge is lit through
  c.rgb += uGlow * pow(sd, 40.0) * 0.5 * c.a * (1.0 - c.a) * 4.0;
  float starry = 0.0;
  float md = max(dot(d, uMoonAt), 0.0);
  if (uMoon.a > 0.0) {
    // after dark: the stars, fewer towards the horizon and none where the town lights the air; the moon, a disc
    // with its seas on it and a ring of lit air round it; and low down, the town
    float town = exp(-h * 9.0) * (uTown.a + (1.0 - uTown.a) * pow(max(dot(normalize(d.xz + 1e-5), uTownAt), 0.0), 2.0));
    col += uTown.rgb * town;
    // Spin about the north celestial pole at the latitude of NIT.
    vec3 stars=vec3(d.x,d.y*.49921-d.z*.86648,d.y*.86648+d.z*.49921);
    stars.xz=mat2(uSidereal.x,-uSidereal.y,uSidereal.y,uSidereal.x)*stars.xz;
    starry = starsAt(stars) * uMoon.a * smoothstep(0.02, 0.3, h) * (1.0 - town) * (1.0 - c.a) * step(md, 1.-.5*uDiscs.y*uDiscs.y);
    col += vec3(0.8, 0.9, 1.0) / uEye * starry;
    col += uMoon.rgb * uDiscs.z * (pow(md, 2700.0) * 0.056 + pow(md, 80.0) * 0.011);
    c.rgb += uMoon.rgb * uDiscs.z * pow(md, 80.0) * 0.16 * c.a * (1. - .8 * uCastInk);
  }
  col = col * (1.0 - c.a) + c.rgb;
  if (uMoon.r>0. && md>.9998 && d.y>0.) {
    vec3 mx = normalize(cross(uMoonAt, vec3(0.0, 1.0, 0.0))+vec3(1.e-7,0.,0.));
    vec3 my = cross(mx,uMoonAt);
    float ink = ${campus ? 'uCastInk' : '0.'};
    float radius=uDiscs.y;
    vec2 mp=vec2(dot(d,mx),dot(d,my))/radius;
    float seas = smoothstep(0.42, 0.52, textureLod(tNoise, mp * 0.07 + 0.31,0.).r * 0.6 + textureLod(tNoise, mp * 0.19 + 0.7,0.).g * 0.4);
    float rr=dot(mp,mp);
    vec3 lunarNormal=mx*mp.x+my*mp.y-uMoonAt*sqrt(max(0.0,1.0-rr));
    float mu=dot(lunarNormal,normalize(uSunAt-uDiscs.w*uMoonAt));
    float filterWidth=clamp(aa/radius,.015,1.);
    float lit=smoothstep(-filterWidth,filterWidth,mu)*(.73+.27*max(0.,mu));
    float mask=1.-smoothstep(1.-filterWidth,1.+filterWidth,sqrt(rr));
    float evening=1.-smoothstep(-.15,.02,uSunAt.y);
    // The natural sky photograph carries the daylight background as
    // well as the cloud colour. Its alpha alone would hide a daytime moon.
    float opening=mix(dayWindow,1.-c.a,max(evening,ink));
    float phase=smoothstep(.003,.125,uDiscs.z);
    float visibility=opening*phase*(1.-smoothstep(.56,.96,uCloudiness));
    vec3 face=uMoon.rgb*(.012*evening+lit)*(1.-.245*seas*(1.-filterWidth))*(1.+.37*ink);
    col=mix(col,col*(1.-evening)+face,mask*visibility);
  }
  // the far country stands in front of the clouds, mixed from its paint with this hour's light
  float v = (asin(clamp(d.y, -1.0, 1.0)) - uBackdropEl.x) / (uBackdropEl.y - uBackdropEl.x);
  float done = 0.0;
  if (v < 1.0) {
    vec2 uv = vec2(atan(d.z, d.x) / TAU + 0.5, max(v, 0.0));
    vec4 b0 = textureLod(tBack0, uv, 0.0);
    if (b0.a > 0.002) {
      vec4 b1 = textureLod(tBack1, uv, 0.0);
      vec4 b2 = textureLod(tBack2, uv, 0.0);
      float inv = 1.0 / b0.a;
      // how much of what is here is the bank of cloud, and how much the land behind it
      float bank = clamp(b2.b * inv, 0.0, 1.0);
      float w = inv / max(1.0 - bank, 1e-3);
      vec3 ambient = uSkyColor * 0.6 + dot(uSkyColor, vec3(0.38));
      vec3 inLight = b0.rgb * w;
      vec3 inShade = b1.rgb * w;
      vec3 land = mix(inShade * inShade * ambient, inLight * inLight * (uSunColor * 0.42 + uSkyColor * 0.35), clamp(b1.a * w, 0.0, 1.0));
      // (towards a low sun the far country warms, but it is not set alight)
      vec3 air = mix(uFogColor, uFogSunColor, pow(sd, 6.0) * 0.45);
      land = mix(land, air, 1.0 - pow(1.0 - clamp(b2.r * w, 0.0, 0.996), uFogDensity / 0.00015));
      land = mix(land, vec3(0.86, 0.92, 1.0) * (uSkyColor * 0.5 + uSunColor * 0.26), clamp(b2.g * w, 0.0, 1.0));
      vec3 cloud = mix(uBankShade, uBankLit, clamp(b2.a * inv / max(bank, 1e-3), 0.0, 1.0) * (0.2 + 0.8 * smoothstep(0.04, 0.4, uSunDir.y)));
      land = mix(land, mix(cloud, air, 0.18), bank);
      col = mix(col, land, b0.a);
      done = b0.a * (1.0 - bank);
    }
  }
  // (alpha marks what is painted already and wants no more of the brush: the far country, and a star)
  outC = vec4(col, 1.0 - 0.75 * max(done, step(0.05, starry)));
}
`;

/**
 * @param options.cloudSize, options.cloudSteps, options.liveClouds see clouds.js; options.backdropWidth backdrop.js
 * @param options.way the line the sun's path is measured from, a unit (x, z): the valley's own run unless another
 * place gives its own. The sun stands 88 degrees to its left at noon and 24 at sunset.
 */
const colour = () => new THREE.Color();

/**
 * The sky's two pictures, the clouds and the far mountains, which need nothing from the land: make them first and
 * the graphics card can be painting them while the land is worked out. `light(hour)` paints the clouds for an hour.
 */
export function createSkyParts(renderer, { cloudSize = 1024, cloudSteps = 110, liveClouds = true, backdropWidth = 8192, way = HERO, parallel = false } = {}) {
  let campus = null, reliefReady;
  if (way !== HERO) {
    const small = cloudSize <= 512 || renderer.capabilities.maxTextureSize < 3584;
    campus = createAtmosphere(small);
    const relief = campus.clouds.uniforms.tCloudRelief = { value: null };
    if (parallel && typeof Worker !== 'undefined') {
      // Program preparation only reads the shader source. The atlas is
      // needed at the first draw, after the rest of the world is built.
      reliefReady = requestPixels(
        () => new Worker(new URL('./relief-worker.js', import.meta.url), {type:'module'}),
        small, reliefWidth(small) ** 2 * 2
      ).then(bytes => { relief.value = cloudRelief(small, bytes ?? undefined); });
    } else relief.value = cloudRelief(small);
  }
  const clouds = campus?.clouds ?? createClouds(renderer, way, { size: cloudSize, steps: cloudSteps, live: liveClouds });
  const afternoon = new THREE.Vector3();
  sunAt(16, afternoon, way);
  const backdrop = campus?.backdrop ?? createBackdrop(renderer, way, [afternoon.x, afternoon.z], { width: backdropWidth, ground: backdropWidth > 4096 ? 4096 : 2048 });
  const now = { sun: new THREE.Vector3(), moon: new THREE.Vector3(), light: new THREE.Vector3() };
  const c = { fog: colour(), lit: colour(), mid: colour(), shade: colour(), under: colour() };
  const parts = {
    reliefReady,
    campus,
    clouds,
    backdrop,
    way,
    /** The hour the clouds were last painted whole for, so the same hour isn't painted twice. */
    drawn: Number.NaN,
    light(hour) {
      const { k, light: sunDir } = read(hour, way, now);
      clouds.setLight({ sunDir, lit: c.lit.setRGB(...k.cloudLit), mid: c.mid.setRGB(...k.cloudMid), shade: c.shade.setRGB(...k.cloudShade), under: c.under.setRGB(...k.cloudUnder), haze: c.fog.setRGB(...k.fog) });
      clouds.drawAll();
      parts.drawn = hour;
    },
  };
  return parts;
}

/** @param options.parts what createSkyParts made, if the sky's pictures were begun early */
export function createSky(renderer, field, { parts = null, ...options } = {}) {
  parts ??= createSkyParts(renderer, options);
  const { clouds, backdrop } = parts;
  const uniforms = {
    ...field.uniforms,
    ...(parts.campus ? clouds.uniforms : {}),
    uZenith: { value: new THREE.Color() },
    uMid: { value: new THREE.Color() },
    uHorizon: { value: new THREE.Color() },
    uGlow: { value: new THREE.Color() },
    tClouds: { value: clouds.texture },
    tBack0: { value: backdrop.textures[0] },
    tBack1: { value: backdrop.textures[1] },
    tBack2: { value: backdrop.textures[2] },
    uBackdropEl: { value: new THREE.Vector2(backdrop.el[0], backdrop.el[1]) },
    uBankLit: { value: new THREE.Color() },
    uBankShade: { value: new THREE.Color() },
    uSunAt: { value: new THREE.Vector3(0, 1, 0) },
    uSunDisc: { value: new THREE.Color() },
    uMoonAt: { value: new THREE.Vector3(0, 1, 0) },
    uDiscs: { value: new THREE.Vector4(.00465,.00452,1,0) },
    uMoon: { value: new THREE.Vector4() },
    uSidereal: { value: new THREE.Vector2(1,0) },
    uTown: { value: new THREE.Vector4() },
    uTownAt: { value: new THREE.Vector2(1, 0) },
    uViewBearing:{value:new THREE.Vector2(1,0)},
  };
  const material = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vertex, fragmentShader: skyFragment(parts.campus), uniforms, side: THREE.BackSide, depthWrite: false, depthTest: true });
  const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 4), material);
  mesh.frustumCulled = false;
  // The sky sits at the far plane. Draw it last among opaque objects so
  // rooflines and foliage can reject its cloud shader in the depth test.
  mesh.renderOrder = 100;

  const sunDir = new THREE.Vector3();
  const now = { sun: new THREE.Vector3(), moon: new THREE.Vector3(), light: sunDir };
  const c = { sun: colour(), amb: colour(), bounce: colour(), fog: colour(), fogSun: colour(), lit: colour(), mid: colour(), shade: colour(), under: colour() };
  const sky = {
    mesh,
    uniforms,
    clouds,
    backdrop,
    hour: 15.5,
    exposure: 1,
    /** Where the light comes from: the sun by day, the moon by night. */
    sunDir,
    elevation: 0,
    /** The dark, 0 by day to 1 at full night. */
    night: 0,
    /** How much of a town's glow lies along the night's horizon (none), and which way the town is: uTownAt. */
    town: 0,
    /**
     * hour: 12 to sunset in the valley, any hour of the day where the whole day is wanted. `soft` for a small
     * step, as time passing makes: the clouds then take the new light a strip at a time as they billow, and nothing
     * is drawn again at once.
     */
    setHour(hour, soft = false, positions = null) {
      sky.hour = hour;
      const { e, k, night } = read(hour, parts.way, now, positions);
      if (positions) {
        uniforms.uDiscs.value.set(positions.sun.radius,positions.moon.radius,positions.fraction,
          positions.moon.distance/positions.sun.distance);
        uniforms.uSidereal.value.set(Math.cos(positions.sidereal),Math.sin(positions.sidereal));
      }
      sky.elevation = e;
      sky.night = night;
      uniforms.uSunAt.value.copy(now.sun).normalize();
      // A sunlit lunar crescent can be visible long before the stars.
      uniforms.uSunDisc.value.setRGB(...k.sun).multiplyScalar(Math.min(1, ramp(e, -1.5, 2)));
      uniforms.uMoonAt.value.copy(now.moon);
      const daylightMoon=positions ? .27+.21*positions.fraction : 0;
      const moon=((daylightMoon+(1-daylightMoon)*ramp(e,7,-8))*ramp(now.moonUp,-.29,1.7))/k.exposure;
      uniforms.uMoon.value.set(0.74 * moon, 0.77 * moon, 0.84 * moon, ramp(e, -3.5, -11));
      const town = (sky.town * ramp(e, -4, -11)) / k.exposure;
      uniforms.uTown.value.set(0.11 * town, 0.075 * town, 0.06 * town, 0.4);
      field.setLight({
        night,
        keyVisibility:now.direct,
        awake: now.awake,
        sunDir,
        sunColor: c.sun.setRGB(...k.sun),
        skyColor: c.amb.setRGB(...k.amb),
        bounceColor: c.bounce.setRGB(...k.bounce),
        fogColor: c.fog.setRGB(...k.fog),
        fogSunColor: c.fogSun.setRGB(...k.fogSun),
        fogDensity: k.haze,
        cloudShade: 0.15,
      });
      uniforms.uZenith.value.setRGB(...k.zenith);
      uniforms.uMid.value.setRGB(...k.mid);
      uniforms.uHorizon.value.setRGB(...k.horizon);
      uniforms.uGlow.value.setRGB(...k.glow);
      uniforms.uBankLit.value.setRGB(...k.cloudLit);
      uniforms.uBankShade.value.setRGB(...k.cloudMid.map((m, i) => m * 0.35 + k.cloudShade[i] * 0.65));
      clouds.setLight({ sunDir, lit: c.lit.setRGB(...k.cloudLit), mid: c.mid.setRGB(...k.cloudMid), shade: c.shade.setRGB(...k.cloudShade), under: c.under.setRGB(...k.cloudUnder), haze: c.fog });
      if (soft) parts.drawn = Number.NaN;
      else if (parts.drawn !== hour) {
        clouds.drawAll();
        parts.drawn = hour;
      }
      sky.exposure = k.exposure;
    },
    update(dt, camera) {
      mesh.position.copy(camera.position);
      mesh.scale.setScalar(camera.far * 0.5);
      clouds.update(dt);
    },
  };
  return sky;
}
