// A relief drawing, wrapped right round the horizon. Each billow carries its
// own light-facing slope, height in the cloud and distance from the silhouette.
// This lets the sun move across the painting without rebaking it or marching
// rays on a phone. Angles below are degrees east -> south -> west -> north.
import * as THREE from 'three';
import { mulberry } from '../lib/noise.js';

export function cloudRelief(small) {
  const width = small ? 1024 : 1536;
  const height = width / 8; // No cumulus above 45 degrees.
  const scale = width / 360;
  const data = new Uint8ClampedArray(width * height * 4);
  const depth = new Uint16Array(width * height);
  const rand = mulberry(1497);

  function puff(x, y, rx, ry, z, floor, rise) {
    const pad = .42;
    const slope = .5 * Math.min(rx, ry);
    const left = Math.floor((x - rx - pad) * scale);
    const right = Math.ceil((x + rx + pad) * scale);
    const bottom = Math.max(0, Math.floor((Math.max(floor, y - ry) - pad) * scale));
    const top = Math.min(height, Math.ceil((y + ry + pad) * scale));
    for (let j = bottom; j < top; j++) {
      const h = (j + .5) / scale;
      const v = (h - y) / ry;
      const above = h - floor;
      for (let i = left; i < right; i++) {
        const u = ((i + .5) / scale - x) / rx;
        const q = 1 - u * u - v * v;
        const dist = Math.min(above, q * slope);
        if (dist < -pad) continue;
        const k = j * width + (i < 0 ? i + width : i >= width ? i - width : i);
        const a = k * 4;
        // Only the silhouette needs sub-texel precision. Let the light on
        // either side of a seam come from whichever billow is in front.
        data[a + 3] = Math.max(data[a + 3], 127.5 + dist * 306);
        const front = 1024 * (dist > 0 ? 2 + z + rx * .85 * Math.sqrt(q) : 1 + dist);
        if (front <= depth[k]) continue;
        depth[k] = front;
        data[a] = 127.5 * (1 + u);
        data[a + 1] = 127.5 * (1 + v);
        data[a + 2] = 255 * above / rise;
      }
    }
  }

  // Give a tower a tall windward crown and a broken staircase of smaller
  // heads. Keep their shared bottom in the same thin condensation layer.
  function bank(az, floor, width, rise, lean) {
    const head = (x, y, rx, ry, z) => {
      puff(x, y, rx, ry, z, floor, rise);
      const count = ry > 4 ? 9 : 5;
      for (let i = 0; i < count; i++) {
        const t = (i + rand()) * 3.4 / count - .13;
        const r = Math.min(rx, ry) * (.23 + rand() * .31);
        const px = x + (rx - r * .64) * Math.cos(t);
        const py = y + (ry - r * .61) * Math.sin(t);
        puff(px, py, r, r * (.83 + .32 * rand()), z + rand() * rx * .74, floor, rise);
        if (r <= 1) continue;
        for (let j = 0; j < 3; j++) {
          const a = t + (rand() - .5) * 2;
          const s = r * (.18 + .25 * rand());
          puff(px + Math.cos(a) * r * .86, py + Math.sin(a) * r * .8, s, s * .88, z, floor, rise);
        }
      }
    };
    const peak = az + width * lean;
    head(peak, floor + rise * .58, Math.min(.22 * width, .46 * rise), rise * .39, 0);
    head(peak - lean * width * .42, floor + rise * .3, width * .27, rise * .34, rise * .13);
    // Stagger the closer turrets in front of the high, backlit one.
    for (let i = 0; i < 6; i++) {
      const x = (i + .28 + rand() * .44) / 6 - .5;
      const h = rise * (.6 + .54 * rand()) * (.57 - .75 * Math.abs(x - lean * .43));
      head(az + x * width, floor + h * .32, width * (.09 + rand() * .065), h * .7, rise * (.23 + rand() * .3));
    }
    // Little low flanks leading away into streaks.
    for (let i = 0; i < 14; i++) {
      const x = rand() - .5;
      const size = rise * (.016 + rand() * .052);
      const y = floor + (rand() - .45) * rise * .07;
      puff(az + x * width * 1.31, y, size * (1.1 + rand() * 2.6), size * .52, rise * .66, y - size, rise * .69);
    }
  }

  function drift(az, floor, width, rise) {
    for (let i = 0; i < 18; i++) {
      const x = (i + rand()) / 18 - .5;
      const size = (.38 + rand() * .67) * (1 - 1.85 * Math.abs(x));
      const y = floor + (rand() - .5) * .19 * rise;
      puff(az + x * width * 1.35, y, width * size * .23, rise * size * .84, 0, y - .32 * size * rise, rise);
    }
  }

  // Low strung-out banks far away, then the taller clouds and their escorts.
  for (let i = 0; i < 20; i++) drift(i * 18 + rand() * 7, .75 + rand() * 1.8, 12 + 10 * rand(), 1.9 + rand() * 4.3);
  for (const group of [
    [21, 8, 34, 16, .19], [79, 7, 44, 26, -.14], [122, 6, 19, 8, .12],
    [162, 7, 35, 22, -.13], [222, 6, 42, 27, .14], [257, 9, 16, 6, .08],
    [302, 6, 40, 22, -.18], [334, 5, 18, 7, .12],
  ]) bank(...group);
  for (const group of [
    [350, 20, 10, 3], [46, 12, 8, 2], [109, 21, 17, 5],
    [134, 9, 6, 2], [183, 13, 12, 3], [266, 21, 12, 4], [326, 30, 16, 4],
  ]) drift(...group);

  const map = new THREE.DataTexture(new Uint8Array(data.buffer), width, height);
  map.wrapS = THREE.RepeatWrapping;
  map.minFilter = map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

export const PAINTED_SKY = /* glsl */ `
uniform sampler2D tCloudRelief;
uniform float uCastInk;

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

// The sky is behind the disc of the moon and the stars. The clouds lie in
// front of them, so keep this layer separate and premultiplied.
vec4 paintDome(vec3 d, float sd, out vec3 air) {
  float h = max(0., d.y);
  float day = smoothstep(.065, .43, uSunAt.y);
  float blue = smoothstep(.006, .147, -uSunAt.y);
  float night = smoothstep(.122, .218, -uSunAt.y);
  float sunset = (1. - day) * (1. - blue);
  float towardSun = sd * sd;
  float dawn = smoothstep(.08, .64, uSunAt.x) * sunset;
  float cover = clamp(uCloudiness, 0., 1.);
  float rain = smoothstep(.42, .93, cover);
  float mist = smoothstep(.004, .008, uFogDensity) * (1. - uRain);
  float veil = max(max(mist, rain), .84 * uSnow);

  // Thin rose light beneath the indigo of the evening. At midday the lower
  // sky is almost turquoise, giving way to a deep blue at the zenith.
  vec3 noon = mix(vec3(.012,.594,1.06), vec3(.006,.085,.55), smoothstep(.074, .86, h));
  noon = mix(noon, vec3(.83,1.12,1.14), exp(-h * 11.));
  vec3 evening = mix(vec3(.15,.23,.52), vec3(.037,.065,.33), smoothstep(.19,.77,h));
  evening = mix(evening, mix(vec3(.98,.31,.32), vec3(1.49,.29,.085), towardSun), exp(-h * 5.3));
  evening += vec3(.45,.59,.08) * exp(-h * 11.) * (.22 + .78 * towardSun);
  vec3 twilight = mix(vec3(.065,.088,.35),vec3(.013,.019,.152),smoothstep(.16,.78,h));
  twilight += vec3(.85,.224,.34) * (.21 + .79 * towardSun) * exp(-h * 7.);
  vec3 dark = mix(vec3(.098,.37,.84), vec3(.047,.075,.31), smoothstep(.02,.74,h));
  air = mix(mix(mix(evening, noon, day), twilight, blue), dark, night);
  air += vec3(.013,.091,.184) * dawn;
  float sun = smoothstep(-.085, .07, uSunAt.y);
  float halo = pow(sd, 8.) * .14 + pow(sd, 78.) * .47 + pow(sd, 1070.) * .93;
  air += mix(vec3(1.21,.53,.041), vec3(.87,.86,.57), day) * halo * sun;
  air += uSunDisc * smoothstep(.99977, .99986, sd) * 5.;

  // Use angular texture coordinates below the zenith and integral periods
  // in longitude so the brushwork joins up as the view wraps around.
  vec2 wind = sin(uWindScroll * .0008);
  vec3 ray = normalize(d - vec3(wind.x,0.,wind.y) * (.39 * h));
  float turn = atan(ray.z, ray.x + 1.e-7) / TAU;
  float el = asin(clamp(ray.y,0.,1.));
  vec2 p = vec2(turn * 6., el);
  vec4 mass = textureLod(tNoise, p + .27, 0.) - .5;
  vec4 curl = textureLod(tNoise, p * 4. + mass.rg * .24, 0.) - .5;
  vec4 tuft = textureLod(tNoise, p * 17. + curl.rg * .18, 0.) - .5;
  vec2 offset = mass.rg * .058 + curl.rg * .029 + tuft.rg * .008;
  offset.y *= .27 + .62 * smoothstep(0.,.26,el);
  vec2 uv = vec2(turn, el / TAU) + offset / TAU;
  vec4 relief = textureLod(tCloudRelief, uv * vec2(1., 8.), 0.);
  float edge = relief.a + .09 * tuft.b;
  float aa = clamp(.56 * fwidth(edge),.034,.37);
  float shape = smoothstep(.5-aa,.5+aa,edge) * smoothstep(.01,.147,h);

  // Sweep the higher, feathery clouds across a separate, nearly flat sky
  // plane. They move more slowly than the cumulus.
  vec2 high = ray.xz / (.25 + h) + .25 * wind;
  vec4 stratus = texture(tNoise, high * .42);
  vec2 streak = vec2(.84 * high.x - .54 * high.y, .54 * high.x + .84 * high.y);
  vec4 trail = texture(tNoise, streak * vec2(.41, 3.3) + stratus.rg * .54);
  float wisp = smoothstep(.53 - .16 * cover,.87,trail.r * .58 + stratus.b * .42)
             * (.084 + .32 * trail.g) * smoothstep(.055,.29,h);
  vec3 silk = mix(mix(vec3(1.85,.73,.38),vec3(1.16,1.32,1.56),day),vec3(.22,.37,.86),blue);
  air += silk * wisp * (.85 - .64 * night);

  // Cast cool shadow planes through the broad form, then turn out the small
  // lips of the billows towards the sun. Light seeps through the silhouette.
  float side = dot(vec2(-ray.z,ray.x),uSunDir.xz);
  vec2 n = relief.rg * 2. - 1.;
  float up = relief.b;
  float face = n.x * side * .83 + n.y * .6;
  float light = .267 + .34 * up + face * .53 + mass.b * .24 + curl.b * .16 + tuft.a * .073;
  float halfTone = smoothstep(.12,.47,light);
  float cut = smoothstep(.43, .47, light);
  float rim = (1. - smoothstep(.56,.96,edge)) * smoothstep(-.42,.68,face);
  float silver = max(rim, smoothstep(.57,.64,light));
  vec3 shade = mix(vec3(.13,.075,.29), vec3(.198,.408,.84), day);
  vec3 middle = mix(vec3(.54,.18,.33), vec3(.53,.75,1.1), day);
  vec3 lit = mix(vec3(1.42,.39,.19), vec3(1.02,1.23,1.44), day);
  vec3 top = mix(vec3(2.01,1.11,.21), vec3(1.94,1.93,1.71), day);
  shade = mix(shade, vec3(.055,.071,.20),blue);
  middle = mix(middle, vec3(.123,.162,.44),blue);
  lit = mix(lit, mix(vec3(.45,.237,.47),vec3(.18,.27,.66),night),blue);
  top = mix(top, mix(vec3(1.16,.40,.41),vec3(.41,.57,1.19),night),blue);
  vec3 cloud = mix(mix(shade,middle,halfTone),lit,cut);
  cloud = mix(cloud,top,silver);
  cloud += vec3(.92,.42,.14) * (rim + .115) * sunset * towardSun;
  cloud += vec3(.049,.095,.153) * dawn;
  cloud += uGlow * pow(sd,28.) * (.16 + .49 * rim);
  float alpha = shape * (.98 - .16 * blue) * (1. - .88 * pow(sd,470.) * sun);

  vec4 bank = vec4(cloud * alpha, alpha);
  if (veil == 0.) return bank;
  // Thunderheads close the gaps and lose their direct highlights. The
  // snowy campus bounces a little diffuse light back into the cloud base.
  float depth = stratus.r * .54 + stratus.a * .25 + trail.a * .21;
  float sheet = .4 + depth * .72 + smoothstep(.38,.48,depth) * .28;
  float diffuse = .49 + .27 * halfTone + .12 * cut + .13 * up;
  vec3 storm = mix(uFogColor, vec3(.19,.27,.39), smoothstep(.0,.58,h));
  storm *= (mix(sheet, diffuse, shape * (1. - .64 * uRain)) + .41 * uSnow)
         * (1. - .36 * uRain) * (1. - .57 * blue);
  storm = mix(storm, uFogColor, mist * .84);
  return mix(bank, vec4(storm,1.), veil);
}

vec4 campusDome(vec3 d, float sd, inout vec3 air) {
  if (uCastInk <= 0.) return campusClouds(d, sd, air);
  vec3 wash;
  vec4 painted = paintDome(d, sd, wash);
  if (uCastInk >= 1.) {
    air = wash;
    return painted;
  }
  vec4 base = campusClouds(d, sd, air);
  vec4 clouds = mix(base, painted, uCastInk);
  air = mix(air * (1. - base.a), wash * (1. - painted.a), uCastInk) / max(.0001, 1. - clouds.a);
  return clouds;
}
`;
