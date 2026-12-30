// Three drawings in one atlas. The lowest quarter is a relief of the cumulus,
// wrapped right round the horizon: slope, height in the cloud and distance from
// the silhouette. The next quarter holds the long broken strata of morning and
// evening: density, underside, brush fibre and fleece. The upper half is the
// underside of a storm, a tile seen square on from below: slope, thickness lobe
// by lobe and thickness broadly. The sun, or a stroke of lightning, can then
// move across all three without rebaking them or marching rays on a phone.
// Angles below are degrees east -> south -> west -> north.
import * as THREE from 'three';
import { mulberry } from '../lib/noise.js';

export const reliefWidth = small => small ? 1024 : 1536;

export function drawRelief(small) {
  const width = reliefWidth(small);
  const rows = width / 8; // Each quarter. Cumulus to 30 degrees, strata to 45.
  const height = rows * 4;
  const across = width / 360;
  const up = rows / 30;
  const data = new Uint8ClampedArray(width * height * 4);
  const depth = new Uint16Array(width * rows);
  const rand = mulberry(1497);

  // Smooth lattice noise with a whole number of cells round the horizon.
  const lattice = new Float32Array(4096);
  for (let i = 0; i < lattice.length; i++) lattice[i] = rand();
  function grain(x, y, around) {
    const i = Math.floor(x);
    const j = Math.floor(y);
    let u = x - i;
    let v = y - j;
    u *= u * (3 - 2 * u);
    v *= v * (3 - 2 * v);
    const a = ((i % around) + around) % around;
    const b = a + 1 === around ? 0 : a + 1;
    const r = j * 97;
    const p = lattice[(a * 57 + r) & 4095];
    const q = lattice[(b * 57 + r) & 4095];
    const m = lattice[(a * 57 + r + 97) & 4095];
    const n = lattice[(b * 57 + r + 97) & 4095];
    return p + (q - p) * u + (m - p + (p - q - m + n) * u) * v;
  }

  // Every billow leans partly towards the slope of the whole bank it is in.
  // Light then falls on one big form first and on its lobes second. Lit each
  // on its own, they read as a heap of cotton balls.
  function puff(x, y, rx, ry, z, form) {
    const pad = .5;
    const slope = .5 * Math.min(rx, ry);
    const left = Math.floor((x - rx - pad) * across);
    const right = Math.ceil((x + rx + pad) * across);
    const bottom = Math.max(0, Math.floor((Math.max(form.floor, y - ry) - pad) * up));
    const top = Math.min(rows, Math.ceil((y + ry + pad) * up));
    for (let j = bottom; j < top; j++) {
      const h = (j + .5) / up;
      const v = (h - y) / ry;
      const above = h - form.floor;
      const tall = Math.max(0, Math.min(1, above / form.rise));
      for (let i = left; i < right; i++) {
        const lon = (i + .5) / across;
        const u = (lon - x) / rx;
        const q = 1 - u * u - v * v;
        const dist = Math.min(above, q * slope);
        if (dist < -pad) continue;
        const k = j * width + (i < 0 ? i + width : i >= width ? i - width : i);
        const a = k * 4;
        // Only the silhouette needs sub-texel precision. Let the light on
        // either side of a seam come from whichever billow is in front.
        data[a + 3] = Math.max(data[a + 3], 127.5 + dist * 255);
        const front = 1024 * (dist > 0 ? 2 + z + rx * .85 * Math.sqrt(q) : 1 + dist);
        if (front <= depth[k]) continue;
        depth[k] = front;
        const lean = Math.max(-1, Math.min(1, (lon - form.at) / form.half));
        data[a] = 127.5 * (1 + .64 * u + .36 * lean);
        data[a + 1] = 127.5 * (1 + .62 * v + .38 * (2 * tall - 1));
        data[a + 2] = 255 * tall;
      }
    }
  }

  function turret(x, w, h, z, form) {
    const y = form.floor + h * .44;
    puff(x, y, w, h * .56, z, form);
    const count = Math.round(6 + 5 * Math.min(1, h / 9));
    for (let i = 0; i < count; i++) {
      const t = Math.PI * (.05 + .9 * (i + rand()) / count);
      // Mostly small lobes, and now and then a large one.
      const r = (.15 + .29 * rand() ** 1.8) * Math.min(w, h * .8);
      const px = x + (w - r * .55) * Math.cos(t);
      const py = y + (h * .56 - r * .6) * Math.sin(t);
      puff(px, py, r * (1.08 + .34 * rand()), r * (.76 + .2 * rand()), z + rand() * w * .5, form);
      if (r < .7) continue;
      for (let j = 0; j < 3; j++) {
        const a = t + (rand() - .5) * 1.8;
        const s = r * (.19 + .26 * rand());
        puff(px + Math.cos(a) * r, py + Math.sin(a) * r * .74, s * 1.2, s * .86, z + w * .3, form);
      }
    }
  }

  // A bank is a range of hills: one summit off its middle, shoulders falling
  // away on both sides, a common flat base and a tail of torn scraps.
  function bank(at, floor, width, rise, lean) {
    const form = { at, floor, half: width * .5, rise };
    turret(at + lean * form.half, width * .1 + rise * .13, rise, 0, form);
    const count = Math.round(4 + width / 11);
    for (let i = 0; i < count; i++) {
      const t = 2 * (i + .5 + (rand() - .5) * .62) / count - 1;
      const off = t < lean ? (lean - t) / (1 + lean) : (t - lean) / (1 - lean);
      const tall = .16 + .8 * Math.max(0, 1 - off) ** 1.3;
      turret(at + t * form.half, width / count * (.5 + .3 * rand()) * (.82 + .4 * tall),
        rise * tall * (.72 + .3 * rand()), rise * (.3 * rand() + .3 * (1 - tall)), form);
    }
    for (let i = 0; i < 9; i++) {
      puff(at + (2 * rand() - 1) * form.half, floor + rise * .03, width * (.05 + .06 * rand()), rise * (.06 + .05 * rand()), rise * .5, form);
    }
    const tail = lean < 0 ? 1 : -1;
    for (let i = 0; i < 9; i++) {
      const y = floor + rise * (.02 + .14 * rand());
      puff(at + tail * form.half * (.85 + .7 * rand()), y, 1 + 2.5 * rand(), .22 + .32 * rand(), 0, { at, floor: y - .2, half: form.half, rise });
    }
  }

  // Fair-weather heaps, far off and nearly on the horizon.
  function heap(at, floor, width, rise) {
    const form = { at, floor, half: width * .5, rise };
    for (let i = 0; i < 7; i++) {
      const t = 2 * (i + .5 + (rand() - .5) * .5) / 7 - 1;
      const crown = 1 - .66 * t * t;
      puff(at + t * width * .4, floor + rise * (.24 + .2 * rand()) * crown, width * (.11 + .07 * rand()), rise * (.3 + .32 * rand()) * crown, rand(), form);
    }
  }

  for (let i = 0; i < 28; i++) {
    const floor = 1.4 + 5.2 * rand() ** 2;
    const size = .6 + .17 * floor;
    heap((i * 137.508 + rand() * 9) % 360, floor, size * (3.6 + 5 * rand()), size * (.9 + 1.2 * rand()));
  }
  // The sun rises within 27 degrees of 0 and sets within 27 of 180. Keep both
  // of those stages low and open, with the tall banks standing in the wings.
  for (const group of [
    [3, 2.4, 28, 6.4, .24], [50, 4.2, 54, 16.5, -.32], [104, 3.8, 42, 17.5, .22],
    [139, 3.2, 21, 5.6, .12], [170, 3.4, 46, 15.8, .23], [244, 4.2, 51, 18.6, -.19],
    [280, 3.8, 45, 16.5, -.24], [319, 3.3, 33, 10.4, .24],
  ]) bank(...group);

  // A running mean over a square window. `spot` finds a texel that may lie past
  // an edge of the drawing.
  const round = (i) => ((i % width) + width) % width;
  function soften(from, high, radius, spot) {
    const span = 2 * radius + 1;
    const level = new Float32Array(width * high);
    for (let j = 0; j < high; j++) {
      let sum = 0;
      for (let i = -radius; i <= radius; i++) sum += from[spot(i, j)];
      for (let i = 0; i < width; i++) {
        level[j * width + i] = sum / span;
        sum += from[spot(i + radius + 1, j)] - from[spot(i - radius, j)];
      }
    }
    const out = new Float32Array(width * high);
    for (let i = 0; i < width; i++) {
      let sum = 0;
      for (let j = -radius; j <= radius; j++) sum += level[spot(i, j)];
      for (let j = 0; j < high; j++) {
        out[j * width + i] = sum / span;
        sum += level[spot(i, j + radius + 1)] - level[spot(i, j - radius)];
      }
    }
    return out;
  }

  // Where one billow stands in front of another, the one behind goes dark along
  // the join. The empty sky counts as far away, so no silhouette is darkened.
  const nearby = soften(depth, rows, Math.round(1.1 * across),
    (i, j) => Math.max(0, Math.min(rows - 1, j)) * width + round(i));
  for (let k = 0; k < width * rows; k++) {
    if (depth[k] < 2048) continue;
    data[k * 4 + 2] *= 1 - .5 * Math.max(0, Math.min(1, (nearby[k] - depth[k]) / 2600));
  }

  // Rows of the strata go as the square root of elevation. Bars drawn there
  // get thinner and closer together towards the horizon, as a level sheet does.
  const bars = new Float32Array(width * rows);
  const fleece = new Float32Array(width * rows);

  function stroke(az, el, length, thin, weight) {
    const at = Math.sqrt(el / 45);
    const belly = Math.max(at * thin * .79, 1.36 / rows);
    const onward = Math.sin((38 - az) * Math.PI / 180) > 0;
    const tilt = (rand() - .5) * .019;
    const seed = Math.floor(rand() * 997);
    const last = Math.ceil((az + length / 2) * across);
    for (let i = Math.floor((az - length / 2) * across); i < last; i++) {
      const s = ((i + .5) / across - az) / length + .5;
      if (s <= 0 || s >= 1) continue;
      const lon = ((i % width) + width) % width;
      const x = lon / width;
      // A blunt head into the wind and a long needle of a tail.
      const t = onward ? s : 1 - s;
      const taper = Math.min(1, t * 5) * (1 - t) ** .62;
      const r = Math.max(.9 / rows, belly * taper * (.66 + .88 * grain(x * 96, seed, 96)));
      const middle = at + tilt * (s - .5) + (grain(x * 52, seed + 7, 52) - .5) * belly * .62;
      const bottom = Math.max(0, Math.floor((middle - r * .7) * rows));
      const top = Math.min(rows, Math.ceil((middle + r * 1.5) * rows));
      for (let j = bottom; j < top; j++) {
        // Flat underneath, combed out above.
        const y = ((j + .5) / rows - middle) / r;
        const q = 1 - y * y / (y < 0 ? .42 : 2.1);
        if (q <= 0) continue;
        const value = weight * Math.min(1, taper * 2.2) * q * (.45 + .76 * grain(x * 126 + y * .26, seed + y * 1.93, 126));
        const k = j * width + lon;
        if (value > bars[k]) bars[k] = value;
      }
    }
  }

  // Two full fans behind the sunrise and the sunset, wide enough to hold the
  // sun in any month. The north and south have only a few quiet lines.
  for (const [centre, spread, count] of [[190, 67, 52], [351, 69, 46], [94, 42, 11], [270, 42, 12]]) {
    for (let i = 0; i < count; i++) {
      const t = (i + rand()) / count;
      const el = 2.2 + 23 * t ** 1.47;
      const az = centre + (rand() + rand() - 1) * spread;
      const length = (12 + 39 * rand() ** 2) * (1 + .29 * t);
      stroke(az, el, length, .014 + .045 * rand() ** 2, .76 + .38 * rand());
      for (let j = 0; j < 2; j++) {
        stroke(az + (rand() - .5) * length * .8, el * (.8 + .32 * rand()), length * (.25 + .4 * rand()), .012, .66 + .26 * rand());
      }
    }
  }

  // Small patches of broken fleece above the bars, in slanting ranks.
  for (const [az, el, wide, tall] of [
    [164, 20, 40, 12], [219, 27, 46, 12], [12, 21, 44, 12],
    [338, 29, 32, 9], [122, 30, 26, 7], [288, 27, 30, 8],
  ]) {
    const last = Math.ceil((az + wide / 2) * across);
    const top = Math.min(rows, Math.ceil(Math.sqrt((el + tall / 2) / 45) * rows));
    for (let j = Math.floor(Math.sqrt((el - tall / 2) / 45) * rows); j < top; j++) {
      const v = (j + .5) / rows;
      const y = (45 * v * v - el) / (tall / 2);
      for (let i = Math.floor((az - wide / 2) * across); i < last; i++) {
        const x = ((i + .5) / across - az) / (wide / 2);
        const inside = 1 - x * x - y * y;
        if (inside <= 0) continue;
        const lon = ((i % width) + width) % width;
        const cell = .64 * grain(lon / width * 113 + v * 23, v * 106, 113) + .36 * grain(lon / width * 274 + v * 44, v * 172, 274);
        fleece[j * width + lon] = Math.min(1, inside * 1.8) * Math.max(0, .99 * cell - .054);
      }
    }
  }

  const density = (j, i) => Math.max(bars[j * width + i], .92 * fleece[j * width + i]);
  for (let j = 0; j < rows; j++) {
    const v = (j + .5) / rows;
    const over = Math.min(rows - 1, j + 1);
    const under = Math.max(0, j - 1);
    for (let i = 0; i < width; i++) {
      const k = j * width + i;
      const a = (k + width * rows) * 4;
      const x = i / width;
      data[a] = 255 * bars[k];
      // Above half on a lower lip, below half on an upper one.
      data[a + 1] = 127.5 + 300 * (density(over, i) - density(under, i));
      data[a + 2] = 255 * (.6 * grain(x * 150, v * 44, 150) + .4 * grain(x * 400 + v * 16, v * 72, 400));
      data[a + 3] = 255 * fleece[k];
    }
  }

  // The storm's underside. One period up the tile is 1 here and one along it is
  // width / reach. Each period up is also shifted 7/16 of the way along, like
  // courses of brick, so the nearest repeat is two periods off on a slant and
  // the sky never shows a grid. A few rows at each end repeat the other end.
  const gutter = rows / 32;
  const reach = 2 * rows - 2 * gutter;
  const skip = width * 7 / 16;
  const hang = new Float32Array(width * reach);
  const lean = new Uint8ClampedArray(2 * width * reach).fill(128);
  const dice = mulberry(2281);
  const hanging = (i, j) => {
    const turns = Math.floor(j / reach);
    return (j - turns * reach) * width + round(i - turns * skip);
  };

  // Whatever hangs lowest is in front. A cubic term pulls each lobe out of
  // round; joined lobes meet in a crease, which is thin and lets light through.
  function lobe(x, y, rx, ry, z, swell, mass) {
    const bend = (dice() - .5) * .44;
    const left = Math.floor((x - rx * 1.25) * reach);
    const right = Math.ceil((x + rx * 1.25) * reach);
    const top = Math.ceil((y + ry * 1.25) * reach);
    for (let j = Math.floor((y - ry * 1.25) * reach); j < top; j++) {
      const py = (j + .5) / reach;
      const v = (py - y) / ry;
      const ly = Math.max(-1, Math.min(1, (py - mass.y) / mass.wide));
      for (let i = left; i < right; i++) {
        const px = (i + .5) / reach;
        const u = (px - x) / rx;
        const q = 1 - u * u - v * v - bend * u * (u * u - 3 * v * v);
        if (q <= 0) continue;
        const front = z + swell * Math.sqrt(q);
        const k = hanging(i, j);
        if (front <= hang[k]) continue;
        hang[k] = front;
        const lx = Math.max(-1, Math.min(1, (px - mass.x) / mass.long));
        lean[k * 2] = 127.5 * (1 + .62 * (u + 1.5 * bend * (u * u - v * v)) + .34 * lx);
        lean[k * 2 + 1] = 127.5 * (1 + .62 * (v - 3 * bend * u * v) + .34 * ly);
      }
    }
  }

  // One mass of the deck: heavy lobes at the heart, small ones at the hem.
  function overhang(x, y, long, wide, slant) {
    const mass = { x, y, long, wide };
    const count = Math.round(12 + 90 * long * wide);
    for (let i = 0; i < count; i++) {
      const t = 2 * (i + dice()) / count - 1;
      const s = (dice() + dice() - 1) * Math.sqrt(1 - .9 * t * t);
      const r = wide * (.26 + .34 * dice()) * (1 - .55 * Math.min(1, Math.hypot(t, s)));
      const rx = r * (1.2 + .6 * dice());
      const ry = r * (.8 + .25 * dice());
      const px = x + t * long;
      const py = y + s * wide + t * slant;
      const z = .2 * Math.max(0, 1 - t * t - s * s);
      lobe(px, py, rx, ry, z, .9 * ry, mass);
      for (let j = 0; j < 3; j++) {
        const a = 2 * Math.PI * dice();
        const c = r * (.28 + .24 * dice());
        lobe(px + Math.cos(a) * rx * .9, py + Math.sin(a) * ry * .9, c * 1.3, c, z * .8, .9 * c, mass);
      }
    }
  }

  // Thin ripples everywhere, then the masses, with crooked lanes left between.
  for (let i = 0; i < 96; i++) {
    const x = dice() * width / reach;
    const y = dice();
    const r = .03 + .06 * dice();
    lobe(x, y, r * 1.8, r, 0, .5 * r, { x, y, long: 1, wide: 1 });
  }
  for (const group of [
    [.55, .30, .62, .24, .05], [1.75, .72, .74, .27, -.06], [2.95, .25, .58, .22, .04],
    [3.70, .80, .50, .20, -.04], [1.25, .16, .34, .13, .03], [2.45, .58, .30, .12, -.02],
    [.42, .80, .36, .13, .03],
  ]) overhang(...group);

  const wash = Math.round(.045 * reach);
  const broadly = soften(soften(hang, reach, wash, hanging), reach, wash, hanging);
  const foot = (2 * rows + gutter) * width;
  for (let j = -gutter; j < reach + gutter; j++) {
    for (let i = 0; i < width; i++) {
      const k = hanging(i, j);
      const a = (foot + j * width + i) * 4;
      data[a] = lean[k * 2];
      data[a + 1] = lean[k * 2 + 1];
      data[a + 2] = 750 * hang[k];
      data[a + 3] = 750 * broadly[k];
    }
  }

  return new Uint8Array(data.buffer);
}

export function cloudRelief(small, pixels=drawRelief(small)) {
  const width=reliefWidth(small);
  const map = new THREE.DataTexture(pixels, width, width / 2);
  map.wrapS = THREE.RepeatWrapping;
  map.minFilter = map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

export const PAINTED_SKY = /* glsl */ `
uniform sampler2D tCloudRelief;

// The catalogue and its rotation stay the same. Size each star from the
// ray's angular footprint so it stays a pinprick across cube-face seams.
float inkStar(vec3 d, vec2 cell, vec4 r) {
  vec3 a = abs(d);
  float px = 44. * max(length(dFdx(d)), length(dFdy(d))) / max(a.x, max(a.y, a.z));
  vec2 delta = abs(fract(cell) - .2 - .6 * r.xy) / max(.001,px);
  float dist = length(delta);
  float core = 1. - smoothstep(.1, .96 + .46 * r.w, dist);
  float crossLight = (1. - smoothstep(.09,.63,min(delta.x, delta.y))) * (1. - smoothstep(.36,3.1,dist));
  return core + smoothstep(.77,.99,r.w) * (.57 * crossLight + .51 * exp(-dist));
}

// Four paints from the horizon to the zenith.
vec3 skyLadder(vec3 t, vec3 horizon, vec3 lower, vec3 upper, vec3 zenith) {
  return mix(mix(mix(horizon, lower, t.x), upper, t.y), zenith, t.z);
}

// One tone of the clouds at any hour. k: sunward, day, dusk, night.
vec3 skyPaint(vec4 k, vec3 noon, vec3 away, vec3 sunward, vec3 afterglow, vec3 moon) {
  return mix(mix(mix(mix(away, sunward, k.x), noon, k.y), afterglow, k.z), moon, k.w);
}

// How far weather has closed the sky, how much of that is cloud, and fog. Made
// of uniforms alone, so a branch on it goes the same way for every pixel.
vec3 skyVeil() {
  float overcast = smoothstep(.42, .93, clamp(uCloudiness, 0., 1.));
  float mist = smoothstep(.004, .008, uFogDensity) * (1. - uRain);
  float falling = max(.84 * uSnowFall, .86 * smoothstep(0., .45, uRain));
  return vec3(smoothstep(0., .92, max(max(mist, overcast), falling)), overcast, mist);
}

// The storm along one ray. Both looks finish the same forms in their own way.
struct Tempest {
  vec2 over;    // where the ray meets the deck: 1 is as far off as it is high
  vec2 slope;   // the way a lobe faces, in the same axes
  vec2 fray;    // small noise for torn edges
  float body;   // thickness lobe by lobe
  float mass;   // thickness broadly
  float shelf;  // 1 in the deck, 0 in the gap of light below it
  vec2 rain;    // curtains, far and near
};

const vec2 DECK_X = vec2(.829, .559);
const vec2 DECK_Y = vec2(-.559, .829);

Tempest readTempest(vec3 d) {
  Tempest s;
  float h = max(0., d.y);
  // The deck is a level ceiling. Its masses pass overhead at their full size
  // and crowd into thin ranks far off: that is where the distance comes from.
  s.over = d.xz / (.25 + h);
  vec2 drift = uWindScroll * .0007;
  // The broad field rides a little slower, so the masses change as they come.
  vec4 broad = textureLod(tNoiseHi, (s.over - drift * .8) * .16, 0.) - .5;
  vec2 p = (s.over - drift) * .73 + broad.rg * .53;
  vec4 fray = textureLod(tNoise, p * 2.7 + broad.ba, 0.) - .5;
  p += fray.rg * .068;
  vec2 q = vec2(dot(p, DECK_X), dot(p, DECK_Y));
  float course = floor(q.y);
  vec4 deck = textureLod(tCloudRelief, vec2(q.x * .2421875 - course * .4375,
    .5078125 + .484375 * (q.y - course)), 0.);
  // A broken lower bank crosses the main layer. Mix by thickness so the
  // creases of the high deck don't print through all the nearer puffs.
  vec2 lower = vec2(p.y, -p.x) * 1.54 - vec2(.34,.74) - .263 * drift;
  float sector = floor(lower.y);
  vec4 under = textureLod(tCloudRelief, vec2(lower.x * .2421875 - sector * .4375,
    .5078125 + .484375 * (lower.y - sector)), 0.);
  vec2 n = deck.rg * 2. - 1.;
  float crossing = smoothstep(.28, .63, .31*under.a+.69*under.b+.34*fray.z+.16*broad.b);
  vec2 normal2 = vec2(.5-under.g,under.r-.5)*2.;
  // Use linear mixing near seams to avoid a bright thread in the night sky.
  n = mix(n,normal2,.73*crossing);
  deck.ba=mix(deck.ba,under.ba,.15+.49*crossing);
  deck.ba *= (.913+.24*fray.ba);
  // Close to the horizon a lobe is thinner than a pixel. Keep only its mass.
  float fine = smoothstep(.03, .16, h);
  s.slope = (n.x * DECK_X + n.y * DECK_Y) * fine;
  s.fray = fray.rg;
  s.mass = clamp(deck.a + .48 * broad.b + .124 * fray.a + .053, 0., 1.);
  s.body = mix(s.mass, clamp(deck.b + .16 * fray.b, 0., 1.), fine);
  // The lower edge is the outline of the lobes themselves, hanging lowest
  // where the deck is thick. The gap must clear a line of trees to be seen.
  s.shelf = smoothstep(.13, .27, h + .17 * (s.mass - .36) + .10 * (s.body - s.mass) + .14 * broad.a);

  // One field of showers over the country, cut by two rings round the viewer.
  // Blown across both, it slides past quickly near by and slowly far away.
  s.rain = vec2(0.);
  float fall = max(uRain, .5 * uSnowFall);
  if (fall > 0.) {
    vec2 way = d.xz / max(.001, length(d.xz));
    vec2 along = vec2(-way.y, way.x);
    way += along * (dot(along, uWind.xy) * h * mix(.22, .42, uRain));
    vec2 blown = uWindScroll * .00028 - .31;
    float distant = textureLod(tNoiseHi, way * .95 - blown, 0.).g;
    float close = textureLod(tNoiseHi, way * .34 - blown, 0.).g;
    vec4 fibre = textureLod(tNoise, (way * .34 - blown) * 9. + vec2(0., h * .3), 0.) - .5;
    float more = .05 * uRain;
    s.rain.x = smoothstep(.49 - more, .63 - more, distant + .10 * fibre.b) * (1. - smoothstep(.10, .23, h));
    s.rain.y = smoothstep(.49 - more, .67 - more, close + .20 * fibre.r) * (1. - smoothstep(.20, .40, h))
             * (.72 + .28 * smoothstep(-.14, .14, fibre.g));
    s.rain *= fall * smoothstep(0., .045, h);
  }
  return s;
}

// Light on the deck, about 0 to 1. Thin cloud and creases let the day through.
// Lobes are lit on the side we see as their top and on the side of the sun: with
// the sun behind them the two cancel, and they flatten to silhouettes.
float tempestLight(Tempest s, vec3 d) {
  vec2 way = d.xz / max(.2, length(d.xz));
  return .50 + .36 * dot(s.slope, uSunDir.xz * .55 - way * .62)
       + .62 * (.34 - s.mass) + .42 * (s.mass - s.body);
}

// Lightning is a light inside the storm. The bolt is drawn elsewhere.
// GAIN is the heart of a full stroke as it is seen; a larger FALLOFF keeps the
// light closer in. Every term is in proportion to uFlash, so it never flickers
// more than the event does.
const float FLASH_GAIN = .66;
const float FLASH_FALLOFF = 5.;

vec3 flashInk(float pool) {
  return mix(vec3(.25,.32,.86), vec3(.92,.95,1.10), pool)
       * (FLASH_GAIN * clamp(uFlash, 0., 1.) / clamp(uEye, .30, 1.2));
}

// Distance is measured along the deck, so the pool of light lies flat on it and
// foreshortens with it. cel: 0 for soft modelling, 1 for a drawn edge.
vec3 flashDeck(Tempest s, vec3 d, float cel) {
  vec2 to = uFlashDir.xz / (.25 + max(.05, uFlashDir.y)) - s.over;
  float r2 = dot(to, to);
  float pool = 1. / (1. + FLASH_FALLOFF * r2);
  // Creases and lanes burn, thick lobes stay dark but for the side towards it.
  float seam = exp(-3.1 * s.body);
  float face = dot(s.slope, to) / (sqrt(r2) + .14);
  float rim = mix(max(0., face), smoothstep(.26, .46, face), .7 * cel);
  float glow = pool * (.10 + .86 * seam + .52 * rim * (1. - seam)) + .22 * pool * pool * pool + .018;
  // Under the deck it is a sheet of light, caught mostly by the falling rain.
  float bearing = max(0., dot(uFlashDir.xz / max(.05, length(uFlashDir.xz)), d.xz / max(.05, length(d.xz))));
  float sheet = pow(bearing, 22.) * exp(-5. * max(0., d.y)) * (.20 + .34 * max(s.rain.x, s.rain.y));
  return mix(flashInk(.35) * sheet, flashInk(pool) * glow, s.shelf);
}

// The same stroke on a standing bank. n: across, up. edge: its silhouette.
vec3 flashBank(vec3 d, vec2 n, float edge) {
  vec3 to = uFlashDir - d;
  float r2 = dot(to, to);
  float pool = 1. / (1. + 26. * r2);
  vec2 from = vec2(dot(to.xz, vec2(-d.z, d.x)), to.y) / (sqrt(r2) + .05);
  float rim = smoothstep(.12, .62, dot(n, from));
  return flashInk(pool) * pool * (.20 + .34 * (1. - edge) + .62 * rim);
}

// A lower, more distant bank moves a little faster across the skyline
// than the high heads above. At a low sun it picks up a separate rim of
// light. Both palettes and the mirror use this same silhouette.
vec4 sunlitHeads(float turn,float height,float dusk){
  vec4 heads=textureLod(tCloudRelief,vec2(turn,.25*clamp(height*12./TAU,.01,.99)),0.);
  float edge=dusk*(1.-smoothstep(.278,.36,height));
  if(edge<.008)return heads;
  float offset=.041+.0019*sin(uWindScroll.x*.0014);
  vec4 tail=textureLod(tCloudRelief,vec2(turn+offset,.25*clamp(height*19./TAU,.01,.99)),0.);
  // Overlap matters only at the boundary, where the nearer head
  // obscures the brighter lip behind it.
  return mix(heads,tail,edge*(1.-smoothstep(.37,.54,heads.a)));
}

// The sky is behind the disc of the moon and the stars. The clouds lie in
// front of them, so keep this layer separate and premultiplied.
vec4 paintDome(vec3 d, float sd, Tempest s, vec3 veils, out vec3 air) {
  float h = max(0., d.y);
  float y = uSunAt.y;
  float day = smoothstep(.095, .42, y);
  float blue = smoothstep(.008, .126, -y);
  float night = smoothstep(.122, .218, -y);
  float lowSun = (1. - day) * (1. - night);
  float morning = smoothstep(.08, .64, uSunAt.x);
  float sun = smoothstep(-.085, .07, y);
  float cover = clamp(uCloudiness, 0., 1.);
  float veil = veils.x;
  float overcast = veils.y;
  float mist = veils.z;

  // Colour follows the bearing of the sun. Warmth lies along its side of the
  // horizon; the far side has the earth's blue shadow under a belt of rose.
  float warm = smoothstep(-.76, .9, dot(d.xz, uSunAt.xz));
  warm *= warm;
  // A low sun's fire keeps to the horizon, with cool air down to meet it.
  vec3 t = smoothstep(vec3(-.03,.055,.25), vec3(.135,.37,.86), vec3(h * (1. + .30 * lowSun)));
  air = skyLadder(t, vec3(.71,.95,.98), vec3(.193,.573,.891), vec3(.026,.263,.759), vec3(.009,.103,.47));
  if (day < 1.) {
    vec3 honey = skyLadder(t,
      mix(vec3(.57,.65,.75), vec3(1.43,.755,.215), warm),
      mix(vec3(.41,.54,.72), vec3(1.18,.46,.154), warm),
      mix(vec3(.14,.32,.63), vec3(.225,.365,.58), warm), vec3(.04,.15,.46));
    vec3 ember = skyLadder(t,
      mix(vec3(.33,.36,.54), vec3(1.64,.48,.089), warm),
      mix(vec3(.53,.34,.47), vec3(1.15,.292,.151), warm),
      mix(vec3(.165,.20,.45), vec3(.196,.186,.43), warm), vec3(.05,.078,.295));
    vec3 dusk = skyLadder(t,
      mix(vec3(.15,.19,.46), vec3(1.30,.44,.26), warm),
      mix(vec3(.20,.17,.45), vec3(.693,.186,.347), warm),
      mix(vec3(.07,.09,.36), vec3(.105,.095,.37), warm), vec3(.026,.041,.235));
    vec3 low = mix(mix(ember, honey, smoothstep(.035, .21, y)), dusk, blue);
    // Morning air is clean: apricot and shell pink in place of copper.
    low = mix(low, low * vec3(.95,1.16,1.11) + vec3(.008,.022,.04), morning);
    // Night is written bright for an eye that is open wider: see uEye.
    vec3 dark = skyLadder(t, vec3(.15,.36,.72), vec3(.085,.25,.60), vec3(.05,.125,.40), vec3(.035,.06,.26));
    air = mix(mix(low, air, day), dark, night);
  }
  // The foot of the sky takes the haze that the far trees dissolve into.
  vec3 haze = mix(uFogColor, uFogSunColor, .55 * warm * lowSun);
  air = mix(air, haze, .34 * exp(-h * 21.));
  // At dusk leave an open column above the sun. The higher sky turns
  // cobalt before the cloud undersides lose the last apricot light.
  float afterglow=lowSun*(1.-blue)*(.92-.4*morning);
  air*=mix(vec3(1.),vec3(.268,.68,.964),afterglow*smoothstep(.05,.51,h));
  air+=vec3(.016,.06,.12)*afterglow*smoothstep(.17,.52,h);
  // Lay the glow over the paint. Added to it, the sunset bleaches to cream.
  float halo = pow(sd, 8.) * .087 + pow(sd, 57.) * .221 + pow(sd, 738.) * .459;
  air = mix(air, mix(vec3(2.42,.992,.176), vec3(1.42,1.45,1.28), day), min(.94, halo * sun));

  // One box of four cloud paints, shared by the cumulus, bars and feathers.
  vec4 k = vec4(warm, day, blue, night);
  vec3 shade = skyPaint(k, vec3(.28,.47,.80), vec3(.24,.265,.47), vec3(.30,.155,.345),
    mix(vec3(.075,.085,.28), vec3(.17,.075,.27), warm), vec3(.06,.085,.25));
  vec3 middle = skyPaint(k, vec3(.64,.82,1.08), vec3(.52,.42,.60), vec3(1.02,.35,.28),
    mix(vec3(.15,.15,.41), vec3(.56,.17,.38), warm), vec3(.125,.185,.47));
  vec3 lit = skyPaint(k, vec3(1.02,1.16,1.27), vec3(.86,.60,.66), vec3(1.42,.66,.36),
    mix(vec3(.26,.24,.54), vec3(.98,.33,.42), warm), vec3(.22,.33,.72));
  vec3 gilt = skyPaint(k, vec3(1.34,1.34,1.24), vec3(1.08,.80,.72), vec3(1.90,1.02,.36),
    mix(vec3(.36,.30,.62), vec3(1.50,.55,.40), warm), vec3(.42,.58,1.12));

  vec2 wind = sin(uWindScroll * .0008);
  vec3 ray = normalize(d - vec3(wind.x,0.,wind.y) * (.34 * h));
  float turn = atan(ray.z, ray.x + 1.e-7) / TAU;
  float el = asin(clamp(ray.y,0.,1.));
  // Degrees to a pixel, taken here where derivatives are defined.
  float foot = 57.3 * max(length(dFdx(d)), length(dFdy(d)));

  // Feathers comb across a separate, nearly flat plane. Their fibres run along
  // themselves while the patches drift, so they form and thin as they go. They
  // gather in a few places and leave clean air between.
  if (veil < 1.) {
    vec2 high = ray.xz / (.25 + h) + .25 * wind;
    vec4 stratus = texture(tNoise, high * .42);
    vec2 comb = vec2(.84 * high.x - .54 * high.y, .54 * high.x + .84 * high.y);
    comb.y += (stratus.g - .5) * .24;
    vec4 trail = texture(tNoise, comb * vec2(.41, 3.3) + stratus.rg * .54 - vec2(dot(uWindScroll, vec2(.00011,.00007)), 0.));
    float wisp = smoothstep(.54 - .15 * cover, .86, trail.r * .56 + stratus.b * .44)
               * (.12 + .50 * trail.g) * smoothstep(.10,.34,h) * (.25 + .75 * smoothstep(.38, .60, stratus.a));
    vec3 plume = mix(lit, middle, .55 * lowSun * smoothstep(.2, .7, h));
    air = mix(air, plume, wisp * mix(.62, 1., day) * (1. - .62 * night));
  }
  // At grazing sun angles a thin warm layer hugs the horizon. The
  // cyan/violet sky above and in the opposite direction keeps its depth.
  float low = warm * lowSun * (1.-veil) * (1.-blue);
  float horizon = (1.-smoothstep(.015,.256,h)) * (1.-.9*morning);
  air += vec3(.53,.114,.006) * low * horizon * (.45+.49*pow(sd,66.));
  air *= 1.-.265*afterglow*warm*(1.-smoothstep(.032,.35,h));
  vec3 wash = air;
  air += uSunDisc * sunFace * mix(vec3(3.2,6.1,10.1),vec3(5.),day);

  vec4 bank = vec4(0.);
  // Nothing below reaches the upper sky or shows through a closed deck.
  if (el < .77 && veil < 1.) {
    // Integral periods in longitude join the brushwork up behind the viewer.
    vec2 p = vec2(turn * 6., el);
    vec4 curl = textureLod(tNoise, p * 4. + .27 + uWindScroll * .00004, 0.) - .5;
    vec4 tuft = textureLod(tNoise, p * 17. + curl.rg * .3, 0.) - .5;
    float shape = 0.;
    vec3 cloud = vec3(0.);
    if (el < .515) {
      vec2 push = curl.rg * .034 + tuft.rg * .010;
      push.y *= .3 + .7 * smoothstep(.04,.2,el);
      vec4 relief=sunlitHeads(turn+push.x/TAU,el+push.y,afterglow);
      float edge = relief.a + .085 * tuft.b + .045 * curl.a + .13 * (cover - .35);
      // Crisp at the crown, lost and found down the flanks.
      float aa = clamp(.7 * foot, .03, .21) + .11 * (1. - relief.b) * smoothstep(-.1, .25, curl.b);
      shape = smoothstep(.5 - aa, .5 + aa, edge) * smoothstep(.012, .06, h);

      // Light in the cloud's own frame: across it, down on it, and from behind
      // us or behind it. Banks by the sun go dark with a burning edge, and the
      // ones opposite stand fully lit against the blue.
      vec2 n = relief.rg * 2. - 1.;
      float body = sqrt(max(0., 1. - dot(n, n)));
      float side = dot(vec2(-ray.z, ray.x), uSunDir.xz);
      float behind = dot(ray.xz, uSunDir.xz);
      float face = n.x * side + n.y * (.17 + .8 * uSunDir.y) - .72 * body * behind;
      // relief.b is height, darkened in the folds between billows.
      float light = .42 + .44 * face + .36 * (relief.b - .46) + .16 * curl.b + .08 * tuft.a;
      float rim = (1. - smoothstep(.54, .78, edge)) * smoothstep(-.35, .5, n.x * side + n.y * .6)
                * (.25 + .75 * smoothstep(.2, 1., behind));
      cloud = mix(shade, middle, smoothstep(.15, .43, light));
      cloud = mix(cloud, lit, smoothstep(.49, .57, light));
      cloud = mix(cloud, gilt, max(.85 * rim, smoothstep(.72, .80, light)));
      cloud += uGlow * (pow(sd, 28.) * (.10 + .42 * rim)+.35*afterglow*rim);
      cloud = mix(cloud, wash, .64 * exp(-h * 10.));
      if (uFlash > 0.) cloud += flashBank(ray, n, relief.a);
      shape *= (.98 - .12 * blue) * (1. - .8 * pow(sd, 700.) * sun);
      // Keep an opening beside the low sun. The gap follows its azimuth
      // on the dome, so the reflected sky has exactly the same outline.
      shape *= 1. - smoothstep(.085,.74,low)*smoothstep(.051,.254,side)*smoothstep(.023,.166,el);
    }

    // The threshold moves with the hour and the weather, so bars grow out of
    // their own cores and shrink back into them. They are never switched.
    vec4 strata = textureLod(tCloudRelief, vec2(turn + curl.r * .0027 + wind.x * .008,
      .25 + .25 * clamp(sqrt(el * 8. / TAU) + curl.g * .0038 + tuft.g * .002, .01, .99)), 0.);
    float dense = max(strata.r, .768 * strata.a) + .143 * (strata.b - .5) + .074 * tuft.b;
    float limit = mix(mix(.478, .523, day), .48, blue) + .09 * night - .15 * (cover - .3);
    float thick = smoothstep(limit + .02, limit + .30, dense);
    float bar = smoothstep(limit - .094, limit + .144 + .59 * min(foot, .18), dense) * (.465 + .535 * thick)
              * smoothstep(.015, .07, h) * (1. - smoothstep(.55, .69, ray.y));
    // A low sun shines up at the lower lip. At noon, or by the moon, it is
    // the upper one that catches the light.
    float lip = smoothstep(.04, .55, (strata.g * 2. - 1.) * mix(1., -1., max(day, night)));
    vec3 streak = mix(lit, middle, smoothstep(.0, .57, thick));
    // The higher a bar the nearer it is: at a low sun those have the dark bellies
    // and the ones along the horizon stay thin and bright behind them.
    streak = mix(streak, shade, smoothstep(.26, .96, thick) * (.635 - .41 * day) * (1. + .35 * lowSun * smoothstep(.10, .34, h)));
    streak = mix(streak, gilt, lip * (.172 + .39 * warm + .20 * lowSun * pow(sd, 10.)) * (1.-.49*strata.a));
    streak += uGlow * pow(sd, 48.) * .35 * (1. - thick);
    streak = mix(streak, wash, .5 * exp(-h * 13.));
    // Bars pass behind the crowns, and across the feet, of the cumulus.
    float over = bar * mix(.653, .559, day) * (1. - .28 * night) * (1. - shape * smoothstep(.09, .2, h));
    over*=(1.-.82*afterglow*smoothstep(.78,.989,sd))*(1.-.51*afterglow);
    bank = vec4(mix(cloud * shape, streak, over), 1. - (1. - shape) * (1. - over));
    bank.rgb *= mix(vec3(1.), vec3(.96,1.12,1.10), morning * lowSun);
  }
  if (veil <= 0.) return bank;

  // Weather closes in as a lobed deck with a band of light left under it. From
  // the back: the gap, thunderheads standing in it, far rain, the deck, near
  // rain. Each is a step darker and crisper than the last. Snow has a pearl
  // ceiling and paler veils, lit from the white ground.
  vec3 hourly = mix(vec3(mix(.70, 1., day) * (1. - .28 * blue)), vec3(.48,.60,.82), night);
  vec3 deep = mix(mix(vec3(.135,.185,.285), vec3(.058,.085,.148), uRain), vec3(.36,.42,.55), uSnowFall) * hourly;
  vec3 mid = mix(mix(vec3(.27,.35,.47), vec3(.135,.185,.265), uRain), vec3(.48,.55,.67), uSnowFall) * hourly;
  vec3 pale = mix(mix(vec3(.50,.59,.69), vec3(.29,.37,.455), uRain), vec3(.63,.69,.78), uSnowFall) * hourly;
  vec3 gleam = mix(mix(vec3(.76,.83,.90), vec3(.42,.51,.585), uRain), vec3(.80,.85,.90), uSnowFall) * hourly;
  // The last warmth stays in the gap and on the faces that look into it. Laid
  // over the whole deck it turned slate to mauve.
  float ember = 1.17 * warm * lowSun * (1. - .4 * uRain);
  vec3 gap = haze * mix(vec3(1.), vec3(1.08,1.15,1.17), smoothstep(0., .10, h)) * (1. - .15 * uRain + .06 * uSnowFall);
  gap = mix(gap, pale, .5 * smoothstep(.05, .26, h));
  gap += vec3(.46,.165,.04) * ember * exp(-h * 9.);

  vec4 tower = textureLod(tCloudRelief, vec2(turn + .18 + wind.x * .01 + s.fray.x * .006,
    .25 * clamp((el * 1.22 + s.fray.y * .02) * 12. / TAU, .01, .99)), 0.);
  vec2 facing = tower.rg * 2. - 1.;
  float crown = smoothstep(.45, .59, tower.a) * smoothstep(.02, .06, h);
  float relit = .45 + .36 * (facing.x * dot(vec2(-ray.z, ray.x), uSunDir.xz) + .55 * facing.y) + .30 * (tower.b - .46);
  vec3 thunder = mix(mid, pale, smoothstep(.36, .60, relit));
  thunder = mix(thunder, gap, .42 + .30 * exp(-h * 12.));
  thunder += gilt * (.30 * ember * (1. - smoothstep(.55, .95, tower.a)));
  if (uFlash > 0.) thunder += flashBank(ray, facing, tower.a);
  vec3 storm = mix(gap, thunder, .9 * crown);
  storm = mix(storm, mix(gap, mid, .5 - .35 * uSnowFall), .62 * s.rain.x);

  float light = mix(tempestLight(s, d), .55, .36 * uSnowFall);
  vec3 deck = mix(deep, mid, smoothstep(.14, .38, light));
  deck = mix(deck, pale, smoothstep(.46, .58, light));
  deck = mix(deck, gleam, .75 * smoothstep(.66, .82, light));
  float brow = smoothstep(.3, .95, s.shelf) * (1. - smoothstep(.22, .44, h));
  deck = mix(deck, mix(deep, mid, .25), (.26 + .26 * uRain) * brow * (1. - uSnowFall));
  deck += (middle * .30 * smoothstep(.40, .64, light) + gilt * .16 * smoothstep(.60, .80, light)) * ember * exp(-h * 2.4);
  deck = mix(deck, gap, .72 * exp(-h * 8.5));
  // Deep rain clouds still retain the warm horizon behind them.
  float bodyShade = clamp(.9 * s.mass + .27 * s.fray.x - .18 * s.fray.y, 0., 1.);
  deck *= mix(1.035, .785, bodyShade) * (1. - .075 * uRain);
  deck += s.fray.y * .055 * gap;
  storm = mix(storm, deck, s.shelf);
  storm = mix(storm, mix(mix(mid * .86, gap, .18), gap, .8 * uSnowFall), .66 * s.rain.y);
  storm = mix(storm, uFogColor, mist * .86);
  // The white disc of a winter morning, seen through fog or falling snow.
  float disc = .10 * pow(sd, 10.) + .32 * pow(sd, 90.) + .8 * smoothstep(.99962, .99984, sd);
  disc *= mix(1., 1.25 - s.mass, s.shelf * (1. - mist));
  storm += uFogSunColor * disc * sun * (1. - .85 * uRain) * (1. - .6 * overcast * (1. - mist));
  if (uFlash > 0.) storm += flashDeck(s, d, 1.) * (1. - mist);
  return mix(bank, vec4(storm,1.), veil);
}

// The photographed sky under the same deck: a continuous grade with no drawn
// edge anywhere. Clear and foggy skies come through untouched.
vec4 naturalStorm(vec4 c, Tempest s, vec3 d, vec3 veils) {
  float heavy = smoothstep(.42, .96, clamp(uCloudiness, 0., 1.)) * (1. - veils.z);
  if (heavy <= 0.) return c;
  float light = smoothstep(0., .90, tempestLight(s, d));
  c.rgb *= mix(1., .64 + .74 * light, .85 * heavy * s.shelf * (1. - .45 * uSnowFall));
  vec2 dim = s.rain * (heavy * mix(1., -.35, uSnowFall));
  c.rgb *= (1. - .17 * dim.x) * (1. - .31 * dim.y);
  if (uFlash > 0.) c.rgb += flashDeck(s, d, 0.) * (heavy * c.a);
  return c;
}

// Read the same low cloud bank as the painted sky. In Natural, the
// relief only sculpts the late sun and its reflection. The photograph
// still supplies all the fine structure in the open air above it.
vec4 lowCloudLight(vec4 sky,vec3 d,float sd,float veil){
  float warm=smoothstep(-.102,.014,uSunAt.y)*(1.-smoothstep(.105,.412,uSunAt.y));
  warm*=(1.-veil)*smoothstep(.018,.096,d.y)*(1.-smoothstep(.43,.53,d.y));
  if(warm<.002)return sky;
  vec2 wind=sin(uWindScroll*.0008);
  vec2 direction=normalize(d.xz-wind*(.34*d.y));
  float turn=atan(direction.y,direction.x+1.e-7)/TAU;
  float altitude=asin(d.y);
  vec2 uv=vec2(turn*6.,altitude);
  vec4 folds=textureLod(tNoise,uv*5.+wind*.16,0.)-.5;
  vec4 wisps=textureLod(tNoise,uv*21.+folds.rg*.42,0.)-.5;
  vec2 distortion=folds.rg*.034+wisps.rg*.014;
  vec4 relief=sunlitHeads(turn+distortion.x/TAU,altitude+distortion.y,warm);
  vec2 n=relief.rg*2.-1.;
  float edge=relief.a+.19*wisps.b+.131*folds.a;
  float density=smoothstep(.38,.68,edge)*(1.-smoothstep(.951,1.,sd));
  float side=dot(vec2(-direction.y,direction.x),uSunAt.xz);
  float viewLight=smoothstep(.15,.94,dot(direction,uSunAt.xz));
  density*=1.-smoothstep(.084,.74,viewLight)*smoothstep(.065,.248,side)*smoothstep(.035,.158,d.y);
  float facing=dot(n,vec2(side,.32+uSunAt.y));
  float lit=smoothstep(-.44,.76,facing+.67*(relief.b-.48)+.37*folds.r+.27*wisps.b);
  float rim=(1.-smoothstep(.497,.778,edge))*smoothstep(-.34,.345,facing);
  vec3 shadow=mix(vec3(.147,.175,.319),vec3(.238,.117,.213),viewLight);
  vec3 cream=mix(vec3(.62,.405,.393),vec3(1.036,.42,.195),viewLight);
  vec3 mass=mix(shadow,cream,lit*.57+.168*wisps.g);
  mass+=vec3(1.981,1.128,.512)*rim*viewLight;
  mass=mix(mass,sky.rgb,.13+.43*exp(-d.y*6.));
  sky.rgb=mix(sky.rgb,mass,warm*density*sky.a);
  return sky;
}

vec4 campusDome(vec3 d, float sd, inout vec3 air) {
  vec3 veils = skyVeil();
  Tempest s = Tempest(vec2(0.), vec2(0.), vec2(0.), 0., 0., 0., vec2(0.));
  if (veils.x > 0.) s = readTempest(d);
  if (uCastInk <= 0.) return naturalStorm(lowCloudLight(campusClouds(d,sd,air),d,sd,veils.x),s,d,veils);
  vec3 wash;
  vec4 painted = paintDome(d, sd, s, veils, wash);
  if (uCastInk >= 1.) {
    air = wash;
    return painted;
  }
  vec4 base = naturalStorm(lowCloudLight(campusClouds(d,sd,air),d,sd,veils.x),s,d,veils);
  vec4 clouds = mix(base, painted, uCastInk);
  air = mix(air * (1. - base.a), wash * (1. - painted.a), uCastInk) / max(.0001, 1. - clouds.a);
  return clouds;
}
`;
