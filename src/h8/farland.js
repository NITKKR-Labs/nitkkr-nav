// The distant plain lies outside the measured campus. Broken belts of trees
// give the horizon depth from the air without adding city landmarks.
import * as THREE from 'three';
import { HORIZON } from '../nature/horizon.js';
import { COMMON } from '../lib/index.js';
import { mulberry } from '../lib/noise.js';

const vertex = /* glsl */ `
${COMMON}
out vec3 vWorld;
out vec2 vAt;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  vAt = uv;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const fragment = /* glsl */ `
${COMMON}
layout(location = 0) out vec4 outC;
in vec3 vWorld;
in vec2 vAt;
uniform float uBand;
${HORIZON}
void main() {
  vec3 lit = uSunColor * 0.42 + uSkyColor * 0.34;
  vec3 shade = uSkyColor * 0.7 + 0.06;
  vec3 col;
  if (uBand > 0.5) {
    // crowns against the sky: tall and short, the odd eucalyptus standing over the rest
    float a = vAt.x * 260.0;
    float top = 0.45 + 0.3 * texture(tNoise, vec2(a * 0.11, 0.3)).r + 0.22 * texture(tNoise, vec2(a * 0.53, 0.7)).g + 0.2 * smoothstep(0.62, 0.7, texture(tNoise, vec2(a * 0.29, 0.1)).b);
    // Break the distant tree belt into groves of uneven height. The
    // survey ends before these, so no specific building is implied.
    vec3 canopy=texture(tNoise,vec2(a*.092,.41)).rgb;
    float rural=.29+.38*canopy.r+.27*smoothstep(.47,.59,canopy.g)
      +.17*(texture(tNoise,vec2(a*.98,.47)).b-.5);
    top=mix(top,rural,uRealism);
    if (vAt.y > top) discard;
    float clump = texture(tNoise, vec2(a * 0.7, vAt.y * 3.0)).a;
    col = mix(vec3(0.045, 0.1, 0.05) * shade, vec3(0.13, 0.24, 0.07) * lit, smoothstep(0.42, 0.58, clump + (vAt.y / top - 0.5) * 0.5));
    vec3 leafy=mix(vec3(.031,.068,.029),vec3(.091,.147,.047),clump);
    vec3 tint=mix(leafy,vec3(.202,.089,.017),max(.0,uSeason)*.63);
    tint=mix(tint,vec3(.42,.235,.23),max(.0,-uSeason)*.26);
    tint=mix(tint,vec3(.61,.68,.72),uSnow*vAt.y);
    col=mix(col,tint*mix(shade*.74,lit,.22+.63*vAt.y),uRealism);
  } else {
    col = vec3(0.15, 0.27, 0.075) * mix(shade, lit, 0.8) * (0.9 + 0.2 * texture(tNoise, vWorld.xz / 240.0).r);
  }
  if(uBand<.5&&uRealism>.0) col=mix(col,landOutside(vWorld.xz),uRealism);
  outC = vec4(applyFog(col, vWorld), 0.4);
}
`;

// This group is shared with the small hostel scene. Units below are
// local to its plain, scaled 4x horizontally and 1.6x high on the campus.
function groves() {
  const r=mulberry(419997);
  const positions=[],uv=[],indices=[];
  for(let i=0;i<1420;i++) {
    const a=r()*Math.PI*2;
    const distance=243+1150*r()**1.6;
    const x=distance*Math.cos(a),z=distance*Math.sin(a);
    if(Math.max(Math.abs(x),Math.abs(z))<281) continue;
    const bearing=-.18+(r()<.5?0:Math.PI*.5)+(r()-.5)*.81;
    const dx=Math.cos(bearing),dz=Math.sin(bearing);
    const length=10+r()*44, height=8+r()*16;
    const seed=r();
    for(const t of [0,.09,.28,.55,.8,.94,1]) {
      const bend=(r()-.5)*3.7;
      const px=x+dx*length*(t-.5)-dz*bend;
      const pz=z+dz*length*(t-.5)+dx*bend;
      const high=t===0||t===1?.33:.76+.31*r();
      const k=positions.length/3;
      positions.push(px,-1,pz,px,height*high,pz);
      const u=seed+length*t/1870;
      uv.push(u,0,u,1);
      if(t>0) indices.push(k-2,k-1,k,k-1,k,k+1);
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);
  return geometry;
}

export function createFarLand(field) {
  const group = new THREE.Group();
  const make = (band) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vertex, fragmentShader: fragment, uniforms: { ...field.uniforms, uBand: { value: band } }, side: THREE.DoubleSide });
  const plain = new THREE.Mesh(new THREE.RingGeometry(250, 9000, 96, 1), make(0));
  plain.rotation.x = -Math.PI / 2;
  plain.position.y = -0.2;
  group.add(plain);
  group.add(new THREE.Mesh(groves(), make(1)));
  group.traverse((o) => {
    o.frustumCulled = false;
  });
  return group;
}
