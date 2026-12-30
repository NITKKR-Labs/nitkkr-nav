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
import {cores} from '../nature/hedge-shoots.js';
import {plantFlex} from '../nature/plant-flex.js';
import {flexibleHedges} from '../nature/hedge-sections.js';
export {HEDGE} from '../nature/hedge-shoots.js';
export const floweringBand=/* glsl */ `
float yellowFlowers(vec2 world) {
  // Long red beds alternate with pockets of yellow.
  return smoothstep(.56,.625,texture(tNoise,world/90.+.27).a);
}
// Five petals without evaluating an angle for each fragment.
float florets(vec2 q,float d,float seed){
  float u=mix(q.x,q.y,step(.5,seed))/max(.001,d);
  return u*(16.*u*u*u*u-20.*u*u+5.);
}
`;

const vertex = /* glsl */ `
${COMMON}
${plantFlex}
in vec3 aAt;   // metres along the run and up it; 1 for a hedge in flower
out vec3 vWorld;
out vec3 vNormal;
out vec3 vAt;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  float press=flexPlant(w.xyz,position,0.,UNDERGROWTH,vec2(0.));
  vWorld = w.xyz;
  vNormal = normal+vec3(0.,press,0.);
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
  // Keep the directions of growth continuous across the shoulder.
  vec2 p=vec2(vAt.x,vAt.y*1.08);
  vec3 group=texture(tNoise,p*.61).rgb-.5;
  vec4 shoots=texture(tShrub,p*.973+vec2(.11,.34)+.081*group.xy);
  // Break the straight lower silhouette into groups of leaf tips.
  // Each group is fixed in bed coordinates even during a crossing.
  float cluster=clamp(.58*shoots.b+.74*shoots.r+.332*group.g,0.,1.);
  if(vAt.y+.086*cluster<.065+.029*group.r)discard;
  float tone=dot(group,vec3(.35,.27,.15))+.38*(shoots.x-.43);
  vec3 leaf=${glsl('hedge_leaf')};
  vec3 paint=leaf*mix(vec3(.28,.46,.62),vec3(1.56,1.51,.92),shoots.r);
  paint*=.738+.26*shoots.g+.613*tone+.224*cluster+.122*N.y;
  paint.r+=.067*shoots.g*shoots.g;
  float bloom=0.;
  vec3 petals=vec3(0.);
  if (vAt.z > 0.5) {
    // in flower: heads a few centimetres across, thick on the top and thinner down the sides. Red for most of the
    // road, yellow for stretches of it, and here and there a spray of the red-brown leaf.
    // A continuous mapping over the shoulder avoids the stretched
    // streaks caused by projecting a slope onto the ground.
    vec2 uv=vec2(vAt.x,vAt.y);
    vec2 drift=texture(tNoise,uv*.41+.31).gr;
    vec2 bed=uv/.094+.62*drift;
    vec2 cell=floor(bed);
    float head = hash12(cell + 11.0);
    vec2 offset=fract(bed)-.5-(vec2(hash12(cell+2.),hash12(cell+9.))-.5)*.43;
    float d=length(offset),lobes=florets(offset,d,head);
    float radius=(.17+.16*hash12(cell+4.))*(1.+.21*lobes);
    float aa=min(.43,.38*length(fwidth(bed)));
    float dab=1.-smoothstep(.79*radius-aa,radius+aa,d);
    float share=(.021+.134*N.y)*smoothstep(.448,.778,drift.x);
    bool yellow=yellowFlowers(vWorld.xz)>.5;
    float dusk=lampsOn()*(yellow?.72:.45);
    float heart=1.-smoothstep(.037,.087+aa,d);
    vec3 petal=yellow?${glsl('hedge_yellow')}:${glsl('hedge_red')};
    petal=mix(petal*(1.13+.62*head+.21*lobes),vec3(.77,.393,.036),heart);
    if(head<share)paint=mix(paint,petal*(1.-dusk),dab);
    else if(head>.987)paint=mix(paint,${glsl('hedge_bronze')}*1.4,dab);
    bloom=(1.-smoothstep(.8*radius-aa,1.17*radius+aa,d))*step(head,share);
    petals=(yellow?vec3(.878,.598,.08):vec3(.732,.053,.071))*(.84+.27*head);
    petals=mix(petals,vec3(.998,.73,.176),heart);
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
    vec3 varied=normalize(N+group*.77+vec3(.43*(shoots.x-.47),.39*shoots.x,.32*(shoots.y-.26)));
    vec3 base=paint*vec3(.749,.891,.837)*(.629+.751*shoots.x);
    base*=1.-.24*uWet;
    base=mix(base,vec3(.75,.816,.87),leafSnow(varied.y,shoots.r)*smoothstep(.1,.74,varied.y));
    vec3 natural=base*(uSkyColor*(.657+.17*varied.y)+uBounceColor*.339+
      uSunColor*incoming*max(.05,.65*dot(varied,uSunDir))+light);
    color=mix(color,natural,uRealism);
  }
  if(uCastInk>0.){
    vec3 ink=leafBed(vWorld.y,.139+.36*tone+.493*shoots.r+.154*shoots.g,N.y,lit,bloom,petals,light);
    color=mix(color,ink,uCastInk);
  }
  // Keep pockets dark behind the near sprays. Far away the unbroken
  // core takes over their light as the last individual leaves fade.
  float near=1.-smoothstep(9.,24.,distance(cameraPosition,vWorld));
  color*=mix(vec3(1.),vec3(.59,.72,.82)+.19*cluster,near*(1.-uSnow));
  outC=vec4(applyFog(color,vWorld),plantMask());
}
`;

/**
 * @param runs [ax, az, bx, bz] along the middle of each clipped hedge (world.js, plantHedges)
 * @param flowering the same for the low hedges in flower
 */
export function createHedges(field, runs, flowering = [],rig) {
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
  const geometry=flexibleHedges(pos,nor,at,[...runs,...flowering],rig);
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vertex, fragmentShader: foreground(fragment,{border:true}), uniforms:{...field.uniforms,tShrub:{value:boxwood()}}, side: THREE.DoubleSide }));
  mesh.userData.hedgeRuns={runs,flowering};
  mesh.frustumCulled = false;
  return mesh;
}
