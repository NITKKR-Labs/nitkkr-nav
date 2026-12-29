import { foreground } from '../figure/foreground.js';
import { boxwood } from './architecture/boxwood.js';
// The clipped walls along campus streets and lower flowering beds at the
// main road. Each core has sloping shoulders and a continuous floral pattern
// over its sides and top. Nearby sprays in nature/sprays.js grow out of these
// same shoulders, leaving collision and wayfinding on the original runs.
import * as THREE from 'three';
import { COMMON } from '../lib/index.js';
import { glsl } from './world.js';
import { paintedGarden } from '../nature/painted-foliage.js';

export const HEDGE = { height: 0.85, width: 0.7 };
/** The flowering one: knee high and broader (clip 0005 at 90 s, beside kerb blocks of a known length). */
const LOW = { height: 0.55, width: 0.9 };

// The measured dimensions include leaves and blooms. Draw a slightly
// smaller solid core under those leaves. Both are centred on the same run.
const skin=({height,width})=>({height:height-.105,width:width-.10});
export const cores=[skin(HEDGE),skin(LOW)];
export const floweringBand=/* glsl */ `
float yellowFlowers(vec2 world) {
  // 0005 at 90 s. Long red beds alternate with pockets of yellow.
  return smoothstep(.56,.625,texture(tNoise,world/90.+.27).a);
}
`;

const vertex = /* glsl */ `
${COMMON}
in vec3 aAt;   // metres along the run and up it; 1 for a hedge in flower
out vec3 vWorld;
out vec3 vNormal;
out vec3 vAt;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  vNormal = normal;
  vAt = aAt;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const fragment = /* glsl */ `
${COMMON}
layout(location = 0) out vec4 outC;
in vec3 vWorld;
in vec3 vNormal;
in vec3 vAt;
uniform sampler2D tShrub;
${floweringBand}
${paintedGarden}
void main() {
  vec3 N = normalize(vNormal);
  // (leaves are laid on the top as the ground's dabs are, and on a side from the hedge's own metres)
  vec2 p = vec2(vAt.x,vAt.y*1.3);
  float tone = (texture(tStrokes, p / 2.3).r - 0.5) * 0.9 + (texture(tStrokes, p.yx / 0.9 + 0.31).r - 0.5) * 0.6 + (texture(tNoise, p / 7.0).g - 0.5) * 0.8;
  // the measured leaf, deeper inside and lighter in new growth, which is yellower and mostly along the top
  vec3 leaf = ${glsl('hedge_leaf')};
  vec3 paint = mix(leaf * 0.55, leaf * 1.15, smoothstep(-0.08, 0.08, tone));
  paint = mix(paint, leaf * vec3(2.2, 1.9, 1.5), smoothstep(0.12, 0.2, tone) * (0.3 + 0.5 * N.y));
  vec2 shoots=texture(tShrub,p*.938+vec2(.11,.34)).rg;
  paint*=.76+.451*shoots.x+.16*shoots.y;
  float bloom=0.;
  vec3 petals=vec3(0.);
  if (vAt.z > 0.5) {
    // in flower: heads a few centimetres across, thick on the top and thinner down the sides. Red for most of the
    // road, yellow for stretches of it, and here and there a spray of the red-brown leaf.
    // A continuous mapping over the shoulder avoids the stretched
    // streaks caused by projecting a slope onto the ground.
    vec2 uv=vec2(vAt.x,vAt.y);
    vec2 drift=texture(tNoise,uv*.41+.31).gr;
    vec2 bed=uv/.061+.91*drift;
    vec2 cell=floor(bed);
    float head = hash12(cell + 11.0);
    // (each a round dab, set a little off the middle of its cell)
    vec2 offset=fract(bed)-.5-(vec2(hash12(cell+2.),hash12(cell+9.))-.5)*.51;
    float radius=.16+.23*hash12(cell+4.);
    float dab=1.-smoothstep(radius*.65,radius,length(offset));
    float share=(.12+.23*N.y)*(.26+1.23*smoothstep(.29,.74,drift.x));
    bool yellow=yellowFlowers(vWorld.xz)>.5;
    // (under a lamp a flower is no brighter than the road beside it: by night the heads are painted down towards
    // the leaf, the yellow most, or a lit hedge glows like a sign)
    float dusk = lampsOn() * (yellow ? 0.72 : 0.45);
    if (head < share) paint = mix(paint, (yellow ? ${glsl('hedge_yellow')} : ${glsl('hedge_red')}) * (0.9 + 0.5 * hash12(cell + 5.0)) * (1.0 - dusk), dab);
    else if (head > 0.94) paint = mix(paint, ${glsl('hedge_bronze')} * 1.4, dab);
    if(uCastInk>0.){
      float aa=min(.47,.58*length(fwidth(bed)));
      float size=radius*1.14;
      bloom=(1.-smoothstep(.73*size-aa,size+aa,length(offset)))*step(head,share);
      petals=(yellow?vec3(.878,.598,.08):vec3(.732,.053,.071))*(.84+.27*head);
    }
  }
  // the foot dark, where no light gets in
  paint *= 0.6 + 0.4 * smoothstep(0.0, 0.35, vWorld.y);
  float incoming=sunAt(vWorld);
  float lit = smoothstep(0.02, 0.14, dot(N, uSunDir)) * smoothstep(0.4, 0.8, incoming);
  vec3 sun = uSunColor * 0.42 + uSkyColor * 0.3;
  vec3 sky = mix(uSkyColor, vec3(dot(uSkyColor, vec3(0.333))), 0.55) * vec3(0.84, 0.9, 0.96) + 0.12;
  vec3 light=lampsAt(vWorld.xz+N.xz*.5,vWorld.y);
  vec3 color=paint*(mix(sky*.8,sun,lit)+light);
  if(uRealism>.0&&uCastInk<1.) {
    vec3 growth=texture(tNoise,p*.83).rgb;
    vec3 varied=normalize(N+(growth-.5)*.84);
    float fleck=texture(tNoise,p*5.3).a;
    vec3 base=paint*vec3(.65,.82,.54)*(.64+.76*fleck);
    base*=1.-.24*uWet;
    base=mix(base,vec3(.75,.816,.87),uSnow*smoothstep(.1,.74,varied.y));
    vec3 natural=base*(uSkyColor*(.47+.38*varied.y)+uSunColor*incoming*max(.05,.65*dot(varied,uSunDir))+light);
    color=mix(color,natural,uRealism);
  }
  if(uCastInk>0.){
    vec3 ink=leafBed(vWorld.y,.193+.471*tone+.519*shoots.r+.109*shoots.g,N.y,lit,bloom,petals,light);
    color=mix(color,ink,uCastInk);
  }
  outC=vec4(applyFog(color,vWorld),1.);
}
`;

/**
 * @param runs [ax, az, bx, bz] along the middle of each clipped hedge (world.js, plantHedges)
 * @param flowering the same for the low hedges in flower
 */
export function createHedges(field, runs, flowering = []) {
  const pos = [];
  const nor = [];
  const at = [];
  let inFlower = 0;
  const quad = (a, b, c, d, n, length, h0, h1,upper=n) => {
    for (const [v, s, h] of [[a, 0, h0], [b, length, h0], [c, length, h1], [a, 0, h0], [c, length, h1], [d, 0, h1]]) {
      pos.push(...v);
      nor.push(...(h===h1?upper:n));
      at.push(s, h, inFlower);
    }
  };
  for (const [ax, az, bx, bz, low] of [...runs.map((run) => [...run, 0]), ...flowering.map((run) => [...run, 1])]) {
    inFlower = low;
    const { height: H, width } = cores[low];
    // clipped square, its top edges taken off: straight sides to the shoulder, a slope in, a flat top
    const SHOULDER = H - 0.2;
    const IN = 0.14;
    const slope = Math.hypot(IN, H - SHOULDER);
    const length = Math.hypot(bx - ax, bz - az);
    const dx = (bx - ax) / length;
    const dz = (bz - az) / length;
    for (const side of [-1, 1]) {
      // (to this side of the run: its foot, its shoulder and the edge of its top, from one end to the other)
      const nx = -dz * side;
      const nz = dx * side;
      const at = (x, z, out, y) => [x + nx * out, y, z + nz * out];
      const [a, b] = side > 0 ? [[ax, az], [bx, bz]] : [[bx, bz], [ax, az]];
      quad(at(...a, width / 2, 0), at(...b, width / 2, 0), at(...b, width / 2, SHOULDER), at(...a, width / 2, SHOULDER), [nx, 0, nz], length, 0, SHOULDER);
      quad(at(...a, width / 2, SHOULDER), at(...b, width / 2, SHOULDER), at(...b, width / 2 - IN, H), at(...a, width / 2 - IN, H), [nx,0,nz], length, SHOULDER, SHOULDER+slope,[0,1,0]);
      quad(at(...a, width / 2 - IN, H), at(...b, width / 2 - IN, H), at(...b, 0, H), at(...a, 0, H), [0, 1, 0], length, SHOULDER+slope, SHOULDER+slope+width/2-IN);
    }
    // and its two ends
    for (const [x, z, ex, ez] of [[ax, az, -dx, -dz], [bx, bz, dx, dz]]) {
      const sx = (-dz * width) / 2;
      const sz = (dx * width) / 2;
      const alpha=1-2*IN/width;
      quad([x - sx,0,z - sz],[x + sx,0,z + sz],[x + sx,SHOULDER,z + sz],[x - sx,SHOULDER,z - sz],[ex,0,ez],width,0,SHOULDER);
      quad([x - sx,SHOULDER,z - sz],[x + sx,SHOULDER,z + sz],[x + sx*alpha,H,z + sz*alpha],[x - sx*alpha,H,z - sz*alpha],[ex,0,ez],width,SHOULDER,H);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geometry.setAttribute('aAt', new THREE.Float32BufferAttribute(at, 3));
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vertex, fragmentShader: foreground(fragment), uniforms:{...field.uniforms,tShrub:{value:boxwood()}}, side: THREE.DoubleSide }));
  mesh.userData.hedgeRuns={runs,flowering};
  mesh.frustumCulled = false;
  return mesh;
}
