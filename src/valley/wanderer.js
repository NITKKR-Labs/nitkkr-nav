// The travelling cloak and its wide hat follow the same custom body
// as the student wardrobe. Only these two cloth pieces use cel shading.
import * as THREE from 'three';
import { Cloak } from '../figure/cloak.js';
import { loadMan } from '../figure/man.js';
import { COMMON } from '../lib/index.js';

const fragment = /* glsl */ `
${COMMON}
uniform vec3 uLit;
uniform vec3 uShade;
uniform float uInk;
uniform float uInside;
uniform vec4 uTube;   // a lamp he stands near, under a roof: where it is, and how bright (0 for none)
in vec3 vWorld;
in vec3 vN;
in float vFold;
in vec2 vCloth;
uniform vec3 uTrim;
layout(location = 0) out vec4 outC;
void main() {
  vec3 N = normalize(vN);
  // (which side is seen is asked of the normal, not of the triangle: the hat and the cloth are wound as they come)
  bool back = dot(N, uCamPos - vWorld) < 0.0;
  if (back) N = -N;
  // in the light or out of it, and nothing between: a figure in a film is two tones
  // (the shade of trees, clouds and buildings, but not his own shadow on the ground, which he stands in the middle of)
  float open = smoothstep(0.35, 0.6, openAt(vWorld.xz) * (1.0 - builtShade(vWorld.xz)));
  float lit = smoothstep(0.0, 0.035, dot(N, uSunDir) + 0.06) * open;
  // the inside of a cloak is always in its own shade
  if (back && uInside > 0.5) lit = 0.0;
  // The folds of hanging cloth, as they are drawn: a few wedges of deeper colour rising from the hem, and the
  // bottom of whatever fold the wind or his walking has really put in it.
  float deep = 0.0;
  if (uInside > 0.5) {
    float across = vCloth.x * 5.0 + 0.2 * sin(vCloth.x * 23.0);
    float wedge = abs(fract(across) - 0.5);
    float rise = smoothstep(0.28, 1.0, vCloth.y);
    deep = (1.0 - smoothstep(0.13 * rise, 0.13 * rise + 0.012, wedge)) * step(0.3, vCloth.y);
    deep = max(deep, smoothstep(0.011, 0.014, back ? -vFold : vFold));
  }
  vec3 litPaint = uLit;
  vec3 shadePaint = uShade;
  // a band of another colour along the hem
  if (uInside > 0.5 && !back && vCloth.y > 0.935) {
    litPaint = uTrim;
    shadePaint = uTrim * vec3(0.66, 0.6, 0.7);
  }
  vec3 sun = uSunColor * 0.42 + uSkyColor * 0.3;
  // (the shade's light is nearly without colour: a shade colour is mixed as it should look, as cel paint is)
  float grey = dot(uSkyColor, vec3(0.333));
  vec3 sky = mix(uSkyColor, vec3(grey), 0.8) * 1.15 + 0.2;
  // three tones in all: in the light, in the shade, and the deep of a fold
  vec3 col = mix(shadePaint * sky, litPaint * sun, lit * (1.0 - deep));
  col = mix(col, shadePaint * sky * vec3(0.64, 0.64, 0.8), deep * (1.0 - lit));
  // under a roof with a lamp near, he is lit by it as the walls are (the same measure as a hostel's tubes on its
  // plaster), in his two tones: what of him faces the lamp, and what does not
  if (uTube.w > 0.0) {
    vec3 to = uTube.xyz - vWorld;
    float facing = smoothstep(0.0, 0.035, dot(N, normalize(to)) + 0.06) * (1.0 - deep) * (back && uInside > 0.5 ? 0.0 : 1.0);
    // (and a little of it from every side, off the walls: between two lamps he is still a figure in a lit place)
    col += (mix(shadePaint * 0.3, litPaint, facing) / (1.0 + dot(to, to) * 0.5) + shadePaint * 0.12) * vec3(0.78, 0.95, 1.05) * uTube.w;
  }
  outC = vec4(applyFog(col, vWorld), uInk);
}
`;

const plainVertex = /* glsl */ `
in float aFold;
out vec3 vWorld;
out vec3 vN;
out float vFold;
out vec2 vCloth;
void main() {
  vFold = aFold;
  vCloth = uv;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

// What he wears: [in the light, in the shade], as paint. The shade is a colour of its own, cooler and deeper, not
// the light one made darker.
export const CLOTHES = {
  CLOAK: [[0.14, 0.32, 0.64], [0.07, 0.13, 0.4]],
  HAT: [[0.95, 0.74, 0.34], [0.66, 0.46, 0.26]],
};
const INK = { CLOAK: 0.03, HAT: 0.06 };

/**
 * @param field the valley's meadow: its uniforms are the light he stands in
 * @param onProgress 0 to 1 as his files arrive
 * @param clothes any of CLOTHES, to dress him otherwise
 */
export async function createWanderer(field, onProgress, clothes = {}) {
  const palette = { ...CLOTHES, ...clothes };
  // (one lamp for all he wears: `tube` below)
  const tube = { value: new THREE.Vector4(0, 0, 0, 0) };
  const paint = (upper, { inside = 0 } = {}) =>
    new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      side: THREE.DoubleSide,
      uniforms: {
        ...field.uniforms,
        uLit: { value: new THREE.Color(...palette[upper][0]) },
        uShade: { value: new THREE.Color(...palette[upper][1]) },
        uInk: { value: INK[upper] },
        uInside: { value: inside },
        uTrim: { value: new THREE.Color(0.95, 0.78, 0.4) },
        uTube: tube,
      },
      vertexShader: plainVertex,
      fragmentShader: fragment,
    });

  const man = await loadMan({ onProgress });
  // the hat: a low crown and a wide brim, set on while he still stands in the pose he was made in
  man.object.updateMatrixWorld(true);
  const profile = [[0, 0.15], [0.05, 0.143], [0.095, 0.11], [0.118, 0.05], [0.125, 0.0], [0.21, -0.035], [0.3, -0.075], [0.37, -0.105]].map(([r, y]) => new THREE.Vector2(r, y));
  const hat = new THREE.Mesh(new THREE.LatheGeometry(profile, 28), paint('HAT'));
  hat.position.set(0, 1.805, -0.012);
  hat.rotation.x = -0.1;
  man.object.add(hat);
  hat.updateMatrixWorld(true);
  man.bones.Head.attach(hat);

  // the cloak: cloth, moved by his walking and the valley's wind
  const cloak = new Cloak(man.bones);
  cloak.hat = hat;
  const { cols, rows } = cloak;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(cloak.p, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('normal', new THREE.BufferAttribute(cloak.normals, 3).setUsage(THREE.DynamicDrawUsage));
  const index = [];
  for (let j = 0; j + 1 < rows; j++) {
    for (let i = 0; i + 1 < cols; i++) {
      const k = i + j * cols;
      index.push(k, k + cols, k + 1, k + 1, k + cols, k + cols + 1);
    }
  }
  geometry.setIndex(index);
  // (where on the cloth: 0 to 1 round it, 0 at the collar to 1 at the hem)
  const where = new Float32Array(cols * rows * 2);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) where.set([i / (cols - 1), j / (rows - 1)], (i + j * cols) * 2);
  geometry.setAttribute('uv', new THREE.BufferAttribute(where, 2));
  // how deep in a fold each point of the cloth is: what a painter would shade
  const folds = new Float32Array(cols * rows);
  geometry.setAttribute('aFold', new THREE.BufferAttribute(folds, 1).setUsage(THREE.DynamicDrawUsage));
  const cloakMesh = new THREE.Mesh(geometry, paint('CLOAK', { inside: 1 }));
  cloakMesh.frustumCulled = false;

  const group = new THREE.Group();
  group.add(man.object, cloakMesh);
  return {
    man,
    hat,
    cloak,
    group,
    /** A lamp he stands near under a roof, for a place that has such: set(x, y, z, how bright), 0 for none. */
    tube: tube.value,
    /** After he has moved: the cloth. `air(x, y, z, out)` is the wind there, `ground(x, z)` the land's height. */
    update(dt, air, ground) {
      cloak.update(dt, air, ground);
      // a fold's bottom is where the cloth to either side stands out from it, the way its outside faces
      const { p, normals } = cloak;
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const k = (i + j * cols) * 3;
          const l = (Math.max(i - 1, 0) + j * cols) * 3;
          const r = (Math.min(i + 1, cols - 1) + j * cols) * 3;
          folds[i + j * cols] = (p[l] + p[r] - 2 * p[k]) * normals[k] + (p[l + 1] + p[r + 1] - 2 * p[k + 1]) * normals[k + 1] + (p[l + 2] + p[r + 2] - 2 * p[k + 2]) * normals[k + 2];
        }
      }
      geometry.attributes.aFold.needsUpdate = true;
      geometry.attributes.position.needsUpdate = true;
      geometry.attributes.normal.needsUpdate = true;
    },
  };
}
