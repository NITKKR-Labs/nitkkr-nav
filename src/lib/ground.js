import {surfaceTexture} from './decode-texture.js';
// The ground under the grass: soil up close, with the shade of what stands on it, the straw of what was mown and
// the ash of what burnt; far off, where no blades are drawn, it takes the colour of the grass itself.
import * as THREE from 'three';
import { HORIZON } from '../nature/horizon.js';
import { poolOpening } from '../campus/basin.js';
import { COMMON, FIRE_RAMP, LEAF_LIGHT } from './glsl.js';

const vertex = /* glsl */ `
${COMMON}
uniform vec2 uGroundOrigin;
out vec3 vWorld;
out vec3 vNormal;
void main() {
  vec2 xz = uGroundOrigin + position.xz;
  float h = groundAt(xz);
  vNormal = normalize(vec3(groundAt(xz - vec2(1.0, 0.0)) - groundAt(xz + vec2(1.0, 0.0)), 2.0, groundAt(xz - vec2(0.0, 1.0)) - groundAt(xz + vec2(0.0, 1.0))));
  vWorld = vec3(xz.x, h, xz.y);
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
`;

const fragment = /* glsl */ `
#define BRUSH_RECEIVER
${COMMON}
${LEAF_LIGHT}
${FIRE_RAMP}
${HORIZON}
layout(location = 0) out vec4 outC;
uniform sampler2D tSoil;
uniform sampler2D tSoilN;
uniform sampler2D tDirt;
uniform sampler2D tDirtN;
uniform float uHeight;
in vec3 vWorld;
in vec3 vNormal;

vec4 finishGround(vec3 c,float dist,vec2 uvE) {
  float border=(.5-max(abs(uvE.x-.5),abs(uvE.y-.5)))/uExtentInv;
  if (border<210. && uRealism>.0) {
    c=mix(landOutside(vWorld.xz),c,1.-uRealism*(1.-smoothstep(4.,210.,border)));
  }
  if(uPaving)c*=lawnContact(vWorld.xz)*branchContact(vWorld.xz);
  return vec4(applyFog(c, vWorld), mix(1.0, 0.4, smoothstep(120.0, 200.0, dist)));
}

void main() {
  if(uPaving) ${poolOpening}
  vec2 uvE = extentUv(vWorld.xz);
  if (uvE.x < 0.0 || uvE.y < 0.0 || uvE.x > 1.0 || uvE.y > 1.0) discard;
  vec4 m = texture(tMap, uvE);
  if(uPaving)m.b=0.;
  vec2 suv = stateUv(vWorld.xz);
  vec4 st = texture(tState, suv);
  vec4 fr = texture(tFire, suv);
  float dist = distance(vWorld, uCamPos);
  float bare = 1.0 - smoothstep(0.12, 0.5, m.g + (texture(tNoise, vWorld.xz / 2.3).r - 0.5) * 0.2);
  float detail = 1.0 - smoothstep(12.0, 40.0, dist);
  float charred = smoothstep(0.1, 0.8, fr.g);
  float standing = m.g * smoothstep(0.05, 0.3, st.b) * (1.0 - charred);
  float mown = m.g * (1.0 - smoothstep(0.08, 0.3, st.b)) * (1.0 - charred);
  float cloud = groundSun(vWorld.xz);
  float glow = texture(tGlow, suv).g + lampAt(vWorld) * mix(1.0, 0.35, standing);
  float illustration=uPaving?uCastInk*(1.-charred)*(1.-smoothstep(.01,.16,glow)):0.;
  vec3 field=vec3(0.);
  if(illustration>.0) {
    vec2 p=vWorld.xz;
    vec3 stroke=pigment(mat2(.731,.682,-.682,.731)*p*1.23);
    float cover=smoothstep(.09,.51,m.g+.135*stroke.z);
    vec2 flecks=texture(tNoise,p*.036).ga;
    float group=.19*stroke.x+.69*flecks.x+.31*flecks.y;
    float dry=smoothstep(.28,.767,m.r+.14*stroke.x+.13*mown);
    vec3 bed=lawnShape(p);
    vec3 greens=lawnInk(bed,windFace(gustAt(p)),dry,.12*stroke.x-.074*detail);
    vec2 bend=(st.rg*255.-128.)/127.;
    greens*=1.-.24*min(1.,dot(bend,bend)*2.);
    vec3 earth=mix(vec3(.271,.172,.102),vec3(.405,.304,.179),smoothstep(.444,.547,group));
    field=turfBrush(mix(earth,greens,cover),p,stroke,cover,1.-smoothstep(9.,34.,dist));
    field=mix(field,greens,cover*.82*detail);
    float visible=leafDapple(p,cloud);
    vec3 light=paintedDaylight(visible)+.53*lampsAt(p,.0);
    // Under a dense canopy of blades the root mat sees less direct
    // sunlight than the bent tips, particularly in the nearest ring.
    field*=light*mix(vec3(1.),vec3(.403,.468,.65),standing*detail);
    // The painted plate is opaque here. Avoid decoding soil, loam,
    // normal maps and ash beneath it. Fractional blends and snow still
    // use the whole lighting model below.
    if(illustration>=1.&&uSnow<=0.){
      outC=finishGround(field*(1.-uWet*(.15+.14*bare)),dist,uvE);
      return;
    }
  }


  // two sizes of the same soil, mixed by a slow noise, so no repeat shows
  vec2 u1 = vWorld.xz / 1.9;
  vec2 u2 = vWorld.xz.yx / 5.7 + 0.37;
  float blend = smoothstep(0.3, 0.7, texture(tNoise, vWorld.xz / 11.0).a);
  vec3 rooted=texture(tSoil,u1).rgb;
  vec3 soil = mix(rooted, texture(tSoil, u2).rgb, 0.3 + 0.4 * blend) * 0.85;
  vec3 dirt = mix(texture(tDirt, u1 * 0.8).rgb, texture(tDirt, u2).rgb, 0.3 + 0.4 * blend);
  vec3 albedo = mix(soil, vec3(0.5, 0.43, 0.27) * (0.85 + 0.3 * texture(tStrokes, vWorld.xz / 9.0).r), bare);
  albedo = mix(albedo,mix(soil,dirt,bare)*vec3(1.3,1.33,1.19),uRealism);
  vec3 nt = mix(texture(tSoilN, u1).xyz, texture(tDirtN, u1 * 0.8).xyz, bare) * 2.0 - 1.0;
  vec3 N = normalize(vNormal + vec3(nt.x, 0.0, nt.y) * 0.2 * detail);
  albedo *= mix(1.0, 0.5, m.b);

  // under the grass the soil is mostly hidden: last year's dead blades lie on it, and low green things grow between
  float under = texture(tNoise, vWorld.xz / 0.37).r;
  float low = texture(tNoise, vWorld.xz / 1.1 + 0.6).b;
  vec3 litter = mix(vec3(0.026, 0.085, 0.03), vec3(0.018, 0.06, 0.034), smoothstep(0.4, 0.62, low)) * (0.7 + 0.6 * under);
  albedo = mix(albedo, litter, m.g * (1.0 - bare));
  // mown, it is a mat of stubble and clippings
  albedo = mix(albedo, mix(vec3(0.075, 0.105, 0.028), vec3(0.2, 0.17, 0.07), smoothstep(0.3, 0.7, m.r)) * (0.7 + 0.6 * texture(tNoise, vWorld.xz / 0.7).b), mown * 0.82);
  float fleck = hash12(floor(vWorld.xz * 70.0));
  float ashN = texture(tNoise, vWorld.xz / 3.7).g * 0.6 + texture(tNoise, vWorld.xz.yx / 0.83 + 0.3).a * 0.4;
  vec3 ash = mix(vec3(0.010, 0.009, 0.009), vec3(0.12, 0.115, 0.11), smoothstep(0.42, 0.72, ashN) * 0.5 + step(0.975, fleck) * 0.5);
  albedo = mix(albedo, ash, charred);

  float shade = mix(1.0, 0.3, standing);
  vec3 c = albedo * (uSunColor * cloud * max(dot(N, uSunDir), 0.0) * shade + mix(uBounceColor, uSkyColor, N.y * 0.5 + 0.5) * mix(1.0, 0.4, standing));
  // (grass is a bright paint: under a lamp it is given less of the light than a road is)
  c += albedo * uFireColor * glow + albedo * lampsAt(vWorld.xz, 0.0) * 0.4;
  // embers left in the ash, and the ground lit from just above while it burns
  // a few points of it still glow, each round, each breathing in its own time
  vec2 sp = vWorld.xz * 38.0;
  vec2 sc = floor(sp);
  float sr = hash12(sc);
  vec2 off = sp - sc - 0.5 - (vec2(hash12(sc + 3.0), hash12(sc + 5.0)) - 0.5) * 0.5;
  float spark = step(0.955, sr) * exp(-dot(off, off) * 22.0) * (0.35 + 0.65 * sin(uTime * (1.0 + 2.5 * hash12(sc + 7.0)) + sr * 60.0)) * detail;
  c += vec3(2.2, 0.42, 0.03) * fr.b * (max(spark, 0.0) * 2.4 + 0.025);
  c += fireRamp(0.55) * fr.r * 0.5;

  // beyond the last blades the ground is the grass
  // A distant tiled court or dry track remains bare from a drone.
  float farK = (uPaving?m.g:max(m.g, 0.88 * smoothstep(50.0, 200.0, dist))) * (1.0 - charred);
  if (farK > 0.0 && (uCastInk<1. || !uPaving)) {
    float gust = gustAt(vWorld.xz);
    float U = uWind.z;
    float dry = smoothstep(0.3, 0.7, m.r) * (1.0 - 0.5 * m.b);
    float rel = slopeRel(landNormal(vWorld.xz));
    vec3 g = meadowGreen(0.6 + 0.1 * gust * min(U / 6.0, 1.0) + (rel - 0.5) * mix(0.6, 0.4, smoothstep(150.0, 450.0, dist))) * mix(vec3(1.0), meadowTint(vWorld.xz), 0.5 * (1.0 - smoothstep(40.0, 110.0, dist)));
    g = mix(g, uStraw, dry * 0.45);
    // seen from off, a meadow is not one green: darker tufts stand in it, and where flowers grow it is dusted
    // with their colour
    float tuft = texture(tNoise, vWorld.xz / 3.1).g * 0.6 + texture(tNoise, vWorld.xz / 0.83 + 0.2).r * 0.4;
    g *= mix(1.0, 0.76, smoothstep(0.52, 0.62, tuft) * smoothstep(9.0, 30.0, dist) * (1.0 - smoothstep(50.0, 130.0, dist)));
    float drift = smoothstep(0.42, 0.7, texture(tNoise, vWorld.xz / 23.0).g);
    float away = smoothstep(30.0, 110.0, dist);
    float dust = m.a * (0.16 + 0.84 * drift) * smoothstep(0.5, 0.62, mix(texture(tNoise, vWorld.xz / 0.6).a, 0.54, away) + 0.2 * drift);
    float kn = hash12(floor(vWorld.xz/7.)) * 3.999;
    vec3 heads = kn < 1.0 ? vec3(0.8, 0.8, 0.74) : kn < 2.0 ? vec3(0.85, 0.62, 0.02) : kn < 3.0 ? vec3(0.86, 0.34, 0.55) : vec3(0.93, 0.88, 0.8);
    // (one kind to a drift near by; far off, where a drift is a few pixels, the colour of them all together)
    heads = mix(heads, vec3(0.88, 0.76, 0.7), smoothstep(60.0, 180.0, dist));
    g = mix(g, heads, dust * 0.5 * smoothstep(20.0, 34.0, dist) * (1.0 - smoothstep(80.0, 170.0, dist)));
    // past the meadow it is farmland, as it is painted
    vec3 lawn = g;
    if(uRealism<.999) {
      vec4 fl = floorAt(vWorld.xz);
      g = mix(g, fl.rgb, fl.a);
      g = paintGround(g, vWorld.xz, dist, 0.0);
      float sx = strokeCoord(vWorld);
      g = landStrokes(g, vWorld.xz, dist, sx, fwidth(sx));
      float sy = strokeCoord2(vWorld.xz);
      g = landStrokes(g, vWorld.xz, dist, sy, fwidth(sy));
      vec2 hq = heroAngle(vWorld);
      g = heroPaint(g, vWorld, hq, fwidth(hq), dist);
    }
    if(uRealism > .0) {
      // A clipped lawn has a fibrous underlayer even where the individual
      // leaves have become subpixel. Offsetting the two scales breaks tiling.
      float grain = clamp(soil.r*7.7 + dirt.g*1.65, .36, 1.56);
      vec3 cool = mix(vec3(.49,.77,.39),vec3(.77,.92,.61),under);
      cool = mix(cool,vec3(.89,.82,.61),dry*.66);
      float lawnPatch = texture(tNoise, vWorld.xz / 17.0 + under*.014).r;
      lawn *= cool * (.63+.31*lawnPatch+.19*tuft);
      lawn*=vec3(.93,.83,.75);
      lawn*=mix(vec3(1.),vec3(1.64,.86,.58),max(.0,uSeason)*.72);
      lawn *= mix(1.0, .61+.49*grain, 1.0-smoothstep(9.0,68.0,dist));
      lawn *= .86+.29*texture(tNoise,vWorld.zx*.022).b;
      // A trampled ground layer under the living blades. Both lookups use
      // the original soil slots to stay inside the mobile sampler budget.
      float relief=clamp(1.+dot(nt.xy,uSunDir.xz)*1.15*cloud,.43,1.68);
      float grassTone=smoothstep(.058,.32,rooted.g);
      vec3 clover=rooted*mix(vec3(.45,.71,.38),vec3(.71,.82,.48),dry);
      clover*=.29+1.09*grassTone;
      // A quiet green underlayer between blades, with warm, visible
      // soil where traffic or the roots have worn the grass away.
      vec3 fibre=mix(vec3(.015,.042,.018),vec3(.048,.091,.021),grassTone);
      vec3 turf=mix(lawn*.65,clover,.52);
      turf=mix(turf,fibre,standing*.74);
      float cutGrass=1.-smoothstep(4.,25.,dist);
      lawn=mix(lawn,turf*relief,cutGrass);
      g = mix(g,lawn,uRealism);
    }
    g = mix(g, mix(vec3(0.1, 0.14, 0.035), vec3(0.24, 0.2, 0.085), dry), mown / max(m.g, 1e-3) * 0.8);
    vec3 lit = g * meadowLight(cloud * slopeSun(rel)) + g * uFireColor * glow * 0.5 + g * lampsAt(vWorld.xz, 0.0) * 0.4;
    // nearer, between the blades that are drawn, it is the dim green under them
    c = mix(c, lit * mix(0.78, 1.0, smoothstep(8.0, 60.0, dist)), farK);
  }
  if(illustration>.0)c=mix(c,field,illustration);
  // Darken damp loam, let snow settle in patches between the blades.
  c *= 1.0 - uWet * (.15+.14*bare);
  if (uSnow > 0.0) {
    vec2 q=mat2(uSnowAxis.x,-uSnowAxis.y,uSnowAxis.y,uSnowAxis.x)*vWorld.xz;
    vec2 pillow=texture(tNoise,q*vec2(.114,.239)+.091*vec2(low,under)).rg-.5;
    float ripple=.64*pillow.x+.36*pillow.y+.096*(under-.5);
    float catchment=.41*(low-.5)+.29*(under-.5)+ripple*.32;
    float bank=smoothstep(.034,.613,uSnow+.78*catchment-.092*uPond);
    bank*=smoothstep(0.,.126,uSnow)*(1.-smoothstep(.11,.345,shelterAt(vWorld).a));
    float sunward=smoothstep(-.216,.21,ripple);
    sunward=mix(sunward,smoothstep(-.058,.017,ripple),uCastInk*.48);
    vec3 snow = mix(vec3(.627,.745,.926),vec3(.897,.932,.984),sunward) * (.87+.16*dot(N,uSunDir)) *
                (meadowLight(cloud) + lampsAt(vWorld.xz,.0));
    c = mix(c,snow,bank);
  }
  outC=finishGround(c,dist,uvE);
}
`;

/** A square grid whose cells are 1 m near the middle and grow outwards, so one mesh reaches the horizon. */
function warpedGrid(inner = 80, outer = 60, growth = 1.06) {
  const line = [0];
  for (let i = 1; i <= inner; i++) line.push(i);
  let step = 1;
  for (let i = 0; i < outer; i++) {
    step *= growth;
    line.push(line[line.length - 1] + step);
  }
  const coords = [...line.slice(1).reverse().map((v) => -v), ...line];
  const n = coords.length;
  const positions = new Float32Array(n * n * 3);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      positions[(i + j * n) * 3] = coords[i];
      positions[(i + j * n) * 3 + 2] = coords[j];
    }
  }
  const indices = new Uint32Array((n - 1) * (n - 1) * 6);
  let k = 0;
  for (let j = 0; j < n - 1; j++) {
    for (let i = 0; i < n - 1; i++) {
      const a = i + j * n;
      indices[k++] = a;
      indices[k++] = a + n;
      indices[k++] = a + 1;
      indices[k++] = a + 1;
      indices[k++] = a + n;
      indices[k++] = a + n + 1;
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  return geometry;
}

export function createGround(shared, textures, { height = 0.52, extentMin, texel }) {
  const uniforms = {
    ...shared,
    uGroundOrigin: { value: new THREE.Vector2() },
    tSoil: { value: textures.soil },
    tSoilN: { value: textures.soilNormal },
    tDirt: { value: textures.dirt },
    tDirtN: { value: textures.dirtNormal },
    uHeight: { value: height },
  };
  const material = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vertex, fragmentShader: fragment, uniforms });
  // An entirely level height field needs neither the walking grid nor its
  // per-tick resnap. Cover the whole extent, including the far map corners.
  const heights=shared.tHeight.value.image.data;
  let level=true;
  for(let i=1;i<heights.length;i++) if(heights[i]!==heights[0]) {level=false;break;}
  const extent=1/shared.uExtentInv.value;
  const grid=level?new THREE.PlaneGeometry(extent,extent,12,12).rotateX(-Math.PI/2):warpedGrid();
  // Remove two redundant samplers from the flat campus variant. The
  // total must fit devices offering 16 fragment texture units.
  if(level&&shared.uPaving.value)material.defines.CAMPUS_PLAIN=1;
  if(level) uniforms.uGroundOrigin.value.set(extentMin[0]+extent/2,extentMin[1]+extent/2);
  const mesh = new THREE.Mesh(grid, material);
  mesh.frustumCulled = false;
  return {
    mesh,
    uniforms,
    /** Keeps the fine middle of the grid under the camera, its vertices on the height map's texel centres. */
    follow(x, z) {
      if(level) return;
      uniforms.uGroundOrigin.value.set(
        extentMin[0] + (Math.floor((x - extentMin[0]) / texel) + 0.5) * texel,
        extentMin[1] + (Math.floor((z - extentMin[1]) / texel) + 0.5) * texel,
      );
    },
  };
}

/** Plain soil and dirt, for a field made before its pictures have loaded or without any. */
export function flatTextures() {
  const one = (r, g, b, srgb) => {
    const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };
  return { soil: one(70, 48, 34, true), soilNormal: one(128, 128, 255), dirt: one(120, 100, 72, true), dirtNormal: one(128, 128, 255) };
}

/** The CC0 ground pictures in `base` (ambientCG's Ground048 and Ground103), set up to repeat. */
export async function loadGroundTextures(renderer, base = './textures/', turf=null) {
  const load = async (file, srgb) => {
    const t = await surfaceTexture(file);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const [soil, soilNormal, dirt, dirtNormal] = await Promise.all([load(turf?.[0]??(base+'Ground048_Color.jpg'),true),load(turf?.[1]??(base+'Ground048_NormalGL.jpg')),load(base+'Ground103_Color.jpg',true),load(base+'Ground103_NormalGL.jpg')]);
  return { soil, soilNormal, dirt, dirtNormal };
}
