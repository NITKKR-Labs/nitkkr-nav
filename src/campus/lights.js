// The campus's lights after dark: what each throws on the ground, and how its head shows.
//
// A light is { at: [x, y, z], colour, reach, power, top, bare } in the campus's metres: where the lamp is, the
// colour of its light, how many metres along the ground it reaches (22), how strong it is right under the lamp
// (1), how high up things are lit by it (its own height; more for a lamp that points up) and whether its head is
// seen as a point of light (true; false for one hidden in a fitting). The things and the buildings list their own
// (userData.lights: things/paint.js, maker.light).
//
// All of them are laid into one map over the campus, tLamps, which every material reads through lampsAt
// (lib/glsl.js). So a pool of lamplight falls on the roads' sheet, the grass, a hedge, a trunk and a wall alike,
// without looping over fixtures in each material. Walls stop it: a place is lit only if the straight line from
// the lamp's foot to it crosses no building. Wet-road glints follow the visible heads separately in optics.
import * as THREE from 'three';
import { COMMON } from '../lib/index.js';
import { EXTENT, LAND, MIN, land } from './map.js';
import {storeLights} from './static-grid.js';
import {bakeLightPixels} from './light-bake.js';
import {prepareLightPixels} from './light-bake-job.js';

const input=lights=>({lights,land,built:LAND.built,N:EXTENT,MIN});

function lampTexture(data){
  const map = new THREE.DataTexture(data, EXTENT, EXTENT, THREE.RGBAFormat, THREE.UnsignedByteType);
  map.minFilter = map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return storeLights(map);
}

// Resolve to the compact texture. Retaining a promise for the dense
// array here would keep all 16 MiB alive after its first upload.
export async function prepareLights(lights,serial){
  return lampTexture(await prepareLightPixels(input(lights),serial));
}

const vertex = /* glsl */ `
${COMMON}
in vec3 aColour;
in vec4 aSpark;   // how big, metres; 0 a lamp's head, 1 a moth; two numbers of its own
out vec3 vColour;
out float vMoth;
uniform float uHalf;   // half the picture's height, pixels
void main() {
  vec3 p = position;
  float shine = lampsOn() / uEye;
  if (aSpark.y > 0.5) {
    // a moth: round and round under the lamp on a loop of its own, never still
    float t = uTime * (1.4 + 2.4 * aSpark.z) + aSpark.w * 40.0;
    float r = 0.2 + 0.7 * aSpark.w;
    p += vec3(cos(t) * r + 0.22 * sin(t * 2.7 + aSpark.z * 9.0), 0.3 * sin(t * 1.7 + aSpark.w * 20.0) - 0.1 - 0.5 * aSpark.z, sin(t * 1.13 + aSpark.z * 5.0) * r);
    // (seen from near by only)
    shine *= 1.0 - smoothstep(30.0, 70.0, distance(p, uCamPos));
  }
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(aSpark.x * projectionMatrix[1][1] * uHalf / max(-mv.z, 0.1), aSpark.y > 0.5 ? 1.5 : 4.0, 240.0);
  vColour = aColour * shine;
  vMoth = aSpark.y;
}
`;

const fragment = /* glsl */ `
precision highp float;
layout(location = 0) out vec4 outC;
in vec3 vColour;
in float vMoth;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  if (r >= 1.0) discard;
  // a lamp's head: a hot heart, a ring of lit air with an edge to it, and a glow that dies away
  float head = 1.5 * (1.0 - smoothstep(0.08, 0.15, r)) + 0.16 * (1.0 - smoothstep(0.26, 0.46, r)) + 0.12 * (1.0 - r) * (1.0 - r);
  float moth = 0.7 * (1.0 - smoothstep(0.4, 1.0, r));
  outC = vec4(vColour * mix(head, moth, vMoth), 0.0);
}
`;

/**
 * @param lights every light there is (see the top of this file)
 * @param map the precomputed lamp texture, optional for synchronous callers
 * @returns the points of light to draw (the lamps' heads, and the moths round each street lamp), having given the
 * field its map of lamplight
 */
export function createLights(field, lights, map=lampTexture(bakeLightPixels(input(lights)))) {
  field.uniforms.tLamps.value = map;
  field.roadLamps=lights.filter(light=>light.bare!==false);
  const pos = [];
  const colour = [];
  const spark = [];
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const light of lights) {
    if (light.bare === false) continue;
    const [x, y, z] = light.at;
    pos.push(x, y - 0.1, z);
    colour.push(...light.colour);
    spark.push(light.head ?? 2.6, 0, 0, 0);
    // moths come to a lamp on a post, a handful to each
    for (let k = 0; k < (light.moths ?? 0); k++) {
      pos.push(x, y - 0.25, z);
      colour.push(...light.colour.map((c) => c * 0.8 + 0.2));
      spark.push(0.07, 1, random(), random());
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('aColour', new THREE.Float32BufferAttribute(colour, 3));
  geometry.setAttribute('aSpark', new THREE.Float32BufferAttribute(spark, 4));
  const material = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: vertex,
    fragmentShader: fragment,
    uniforms: { ...field.uniforms, uHalf: { value: 540 } },
    transparent: true,
    depthWrite: false,
    // light is added to what is behind it; the picture's alpha, which says what is painted, is left as it was
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  const size = new THREE.Vector2();
  points.onBeforeRender = (renderer) => {
    material.uniforms.uHalf.value = renderer.getDrawingBufferSize(size).y / 2;
  };
  return points;
}
