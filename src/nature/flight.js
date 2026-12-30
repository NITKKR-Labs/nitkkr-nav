// Quiet wildlife, inspired by regional pond and garden fauna. No gameplay
// or network state depends on these paths. Geometry is shared by a flock.
import * as THREE from 'three';
import { batch } from './batch.js';
import { mainLake, onLake } from './water.js';
import { COMMON } from '../lib/index.js';
import { mulberry } from '../lib/noise.js';

const vertex=/* glsl */ `
${COMMON}
in vec4 aPaint;
out vec3 vNormal;
out vec3 vWorld;
out vec3 vPigment;
void main() {
  vec3 q=position;
  vec3 n=normal;
  float seed=float(gl_InstanceID)*3.497;
  float t=uTime;
  float side=sign(q.z);
  float wing=abs(q.z);
  vec3 pivot=instanceMatrix[3].xyz;
  #ifdef BUTTERFLY
    float flap=.38+.98*sin(seed+t*(31.+4.*sin(seed)));
    float edge=distance(cameraPosition,pivot);
    float fade=(1.-smoothstep(10.,16.,edge))*smoothstep(.25,.7,edge);
  #else
    // A few strokes, then a glide. The elbow flexes a little behind the
    // shoulder to fold the primaries on the upstroke.
    float phase=t*(17.1+sin(seed))+seed;
    float amplitude=smoothstep(-.71,.15,sin(t*1.36+.3*seed));
    float fold=smoothstep(.13,.51,wing);
    float flap=.19-.16*fold+amplitude*(.58+.21*fold)*sin(phase-.81*fold);
    float fade=1.;
  #endif
  if(aPaint.w>.5) {
    float c=cos(flap),s=sin(flap)*side;
    mat2 turn=mat2(c,-s,s,c);
    q.yz=turn*q.yz;
    n.yz=turn*n.yz;
  }
  vec4 world=instanceMatrix*vec4(q*fade,1.);
  vNormal=normalize(mat3(instanceMatrix)*n);
  vWorld=world.xyz;
  vPigment=aPaint.rgb*instanceColor;
  gl_Position=projectionMatrix*viewMatrix*world;
}
`;
const fragment=/* glsl */ `
${COMMON}
layout(location=0) out vec4 outC;
in vec3 vNormal;
in vec3 vWorld;
in vec3 vPigment;
void main() {
  vec3 facing=normalize(vNormal);
  float incident=max(.0,dot(facing,uSunDir));
  float transmission=max(.0,-dot(facing,uSunDir));
  float light=.53*incident+.19*transmission;
  #ifdef BUTTERFLY
    light*=sunAt(vWorld);
  #endif
  vec3 color=vPigment*(uSkyColor*(.71+.16*facing.y)+uSunColor*light);
  outC=vec4(applyFog(color,vWorld),1.);
}
`;

function bird() {
  const b=batch(8,5),cream=[.87,.846,.78],ink=[.032,.022,.009];
  b.sphere([.0,0,0],[.188,.064,.062],cream);
  b.sphere([.134,.031,0],[.066,.034,.037],cream,0,0,0,.83);
  b.sphere([.196,.083,0],[.064,.047,.042],cream);
  b.object(new THREE.ConeGeometry(.014,.142,6),[.306,.08,0],[1,1,1],[.82,.417,.026],0,0,0,-1.61);
  for(const sign of [-1,1]) {
    b.rod([-.107,-.016,sign*.017],[-.341,-.041,sign*.024],.005,ink);
    b.sphere([.22,.092,sign*.033],[.007,.007,.007],ink);
    b.sphere([-.171,.014,sign*.018],[.097,.016,.043],cream);
    // Tapered arm with overlapping primary feathers.
    b.sphere([.02,.015,sign*.204],[.108,.022,.223],cream,1);
    for(let j=0;j<7;j++) {
      const angle=(j-3)*.127;
      b.sphere([-.037+j*.022,.017,sign*(.387-.016*Math.abs(j-3))],
        [.026,.009,.141],[.697+.017*j,.71+.016*j,.69+.011*j],1,0,sign*angle,0);
    }
  }
  return b.finish();
}

function butterfly() {
  const b=batch(7,4),ink=[.032,.016,.011],light=[1,.91,.69];
  b.rod([-.018,0,0],[.016,0,0],.002,ink);
  for(const side of [-1,1]) {
    for(const j of [0,1]) {
      const x=j?.012:-.008;
      const z=side*(j?.019:.014);
      const r=j?.026:.018;
      b.sphere([x,0,z],[.014,.001,r],ink,1,0,side*(j?.65:-.46));
      b.sphere([x,.0006,z],[.012,.0013,r*.84],light,1,0,side*(j?.65:-.46));
    }
    b.rod([.013,0,0],[.022,.007,.007*side],.00056,ink);
  }
  return b.finish();
}

function flock(geometry,field,capacity,butterflies=false) {
  const mesh=new THREE.InstancedMesh(geometry,new THREE.ShaderMaterial({
    glslVersion:THREE.GLSL3,uniforms:field.uniforms,vertexShader:vertex,fragmentShader:fragment,
    defines:butterflies?{BUTTERFLY:1}:{},
  }),capacity);
  mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.count=0;
  mesh.name=butterflies?'Butterflies':'Flights over the campus';
  mesh.setColorAt(0,new THREE.Color(1,1,1));
  return mesh;
}

export function flight(field,small) {
  const passing=flock(bird(),field,8);
  const garden=flock(butterfly(),field,small?8:22,true);
  const reflected=passing.clone();
  reflected.instanceMatrix=passing.instanceMatrix;
  reflected.instanceColor=passing.instanceColor;
  const dark=new THREE.Color(.067,.053,.036),white=new THREE.Color(.944,.962,.967);
  const flockColour=new THREE.Color();
  const wings=[0xffd158,0xff9237,0xf8f2c9,0xf7de82].map(c=>new THREE.Color(c));
  const pose=new THREE.Object3D();
  pose.rotation.order='YXZ';
  function place(mesh,x,y,z,dx,dz,scale,tilt,color) {
    pose.position.set(x,y,z);
    pose.rotation.set(tilt,-Math.atan2(dz,dx),0);
    pose.scale.setScalar(scale);
    pose.updateMatrix();
    mesh.setMatrixAt(mesh.count,pose.matrix);
    mesh.setColorAt(mesh.count++,color);
  }
  // The nearest planted patch supplies the butterflies, so they don't
  // materialise in roads or buildings when a walker turns around.
  const candidates=[];
  let previous=-Infinity;
  function visit(x,z) {
    const u=Math.floor(x/9),v=Math.floor(z/9);
    const key=u+v*2048;
    if(key===previous) return;
    previous=key;
    candidates.length=0;
    for(let i=u-2;i<=u+2;i++) for(let j=v-2;j<=v+2;j++) {
      const r=mulberry((i+j*2048)*1103515245);
      const a=(i+r())*9,b=(j+r())*9;
      if(field.growthAt(a,b)<.69 || r()>.61) continue;
      candidates.push({x:a,z:b,s:r()*17,color:wings[Math.floor(r()*wings.length)]});
    }
  }
  const areas=[[-60,-194],[61,-41],[-334,-45],[277,405],[419,-14]];
  function update(camera,reduced) {
    const u=field.uniforms,t=u.uTime.value;
    const {x,y,z}=camera.position;
    const active=!reduced && y<98 && u.uNight.value<.22 &&
      u.uCloudiness.value<.78 && u.uSnow.value<.35 && (u.uSnowFall?.value??0)<.05;
    passing.count=garden.count=0;
    if(active) {
      if(mainLake&&Math.hypot(x+359,z-548)<152) {
        // On a clear evening this flock circles higher over both ponds.
        // The same birds and transforms appear in the planar reflection.
        const dusk=u.uEvening.value.x;
        flockColour.copy(white).lerp(dark,dusk);
        for(let i=0;i<3;i++) {
          const a=t*.181-i*.135+.38;
          const u=54+39*Math.cos(a),v=26+15*Math.sin(a)-1.19*i;
          const [px,pz]=onLake(u,v),[rx,rz]=onLake(u-39*Math.sin(a),v+15*Math.cos(a));
          const turn=t*.113-.855-i*.064;
          const dx=Math.cos(turn),dz=Math.sin(turn);
          place(passing,px+dusk*(-380+61*dx-px),3+.43*i+1.3*Math.cos(a*2.)+dusk*(8.93+.53*Math.sin(turn+i*2.4)),
            pz+dusk*(555+51*dz+.42*i*i-pz),(rx-px)*(1-dusk)-dusk*61*dz,(rz-pz)*(1-dusk)+dusk*51*dx,
            1-.043*i,.067+.17*Math.cos(a),flockColour);
        }
      }
      for(const [ax,az] of areas) {
        if(Math.hypot(ax-x,az-z)>181 || passing.count>3) continue;
        for(let i=0;i<4;i++) {
          const a=t*.136-i*.122+ax;
          const h=28+.71*i+2.2*Math.sin(a*3.+i);
          place(passing,ax+62*Math.cos(a),h,az+39*Math.sin(a)+i*2.1,-62*Math.sin(a),39*Math.cos(a),.75+.064*i,.22,dark);
        }
      }
      if(y<10 && u.uWet.value<.36 && u.uCloudiness.value<.51) {
        visit(x,z);
        for(const p of candidates) {
          if(garden.count>=garden.instanceMatrix.count || Math.hypot(x-p.x,z-p.z)>17)continue;
          const angle=t*1.19+p.s;
          const h=.57+.19*Math.sin(angle*.54)+.099*Math.cos(angle*2.3);
          place(garden,p.x+.95*Math.cos(angle),h,p.z+.65*Math.sin(angle*1.24),-Math.sin(angle),Math.cos(angle*1.24),1.,.34*Math.cos(angle),p.color);
        }
      }
    }
    for (const mesh of [garden,passing]) {
      mesh.visible=mesh.count>0;
      if(mesh.count) mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
    }
    reflected.visible=passing.visible;
    reflected.count=passing.count;
  }
  return {passing,garden,reflected,update};
}
