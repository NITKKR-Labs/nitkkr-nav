// Clipped tufts in the few metres around a low viewing position. Use the
// pitch coordinates (in metres), wear and chalk from the athletic surface.
// Instances index a sliding square. The random seed belongs to the ground.
import * as THREE from 'three';
import {COMMON} from '../lib/index.js';
import {COURTS,courtPoint} from '../campus/architecture/sports-layout.js';
import {PITCH_WEAR} from '../campus/architecture/pitch-wear.js';

const pitch=COURTS.football;
const angle=pitch.yaw*Math.PI/180;
const u=Math.cos(angle),v=Math.sin(angle);
const vertex=/* glsl */ `
${COMMON}
${PITCH_WEAR}
uniform vec2 uPitchCamera;
uniform float uPitchBreeze;
out vec3 vWorld;
out vec3 vBlade;
const mat2 gridToWorld=mat2(${u},${v},${-v},${u});
const vec2 centre=vec2(${pitch.x.toFixed(4)},${pitch.z.toFixed(4)});
void main(){
  gl_Position=vec4(2.,2.,2.,1.);
  vec2 cell=vec2(gl_InstanceID%PITCH_GRID,gl_InstanceID/PITCH_GRID)
           +floor(uPitchCamera/PITCH_STEP)-float(PITCH_GRID/2);
  vec4 seed=cellRand(cell,1021.);
  vec2 local=(cell+seed.xy)*PITCH_STEP;
  if(any(greaterThan(abs(local),vec2(31.8,52.8))))return;
  vec2 root=centre+gridToWorld*local;
  vec3 centreWorld=vec3(root.x,${pitch.surfaceY},root.y);
  vec3 eye=uCamPos-centreWorld;
  float reach=length(eye);
  float visible=1.-smoothstep(PITCH_LIMIT*.493,PITCH_LIMIT,reach);
  if(visible<.045||uSnow>.86)return;
  vec2 curl=textureLod(tNoise,root*.0112,0.).ga-.5;
  vec2 scuff=root+curl*6.81;
  float chips=textureLod(tNoise,scuff*.85,0.).g;
  float patches=pitchPatches(scuff,curl,chips);
  vec4 worn=pitchWear(local,curl,patches,chips,(seed.w-.5)*.23);
  // Leave the centre spot and the chalk itself bare. Lower and thin
  // the grass around boot scuffs first, then clear the exposed dirt.
  float grass=1.-smoothstep(.10,.60,worn.x);
  if(worn.y<.077||grass<.08||seed.z>.14+.82*grass)return;
  float tip=position.y;
  float pick=fract(seed.w*12.918+position.z*.19347);
  float size=(.013+.02*pick)*(.79+.52*seed.w)*visible*grass;
  size*=smoothstep(.068,.128,worn.y)*(1.-uSnow);
  vec2 side=vec2(eye.z,-eye.x)/max(.05,length(eye.xz));
  float t=position.z*2.39996+seed.z*6.283;
  vec2 stem=vec2(cos(t),sin(t));
  vec2 bend=stem*(.27+.82*pick)+vec2(.086,.09);
  float gust=.25+.63*gustAt(root)+.12*sin(seed.y*8.+uCanopyFlow.z*3.1);
  bend+=uPitchBreeze*min(8.,uCanopyFlow.w*windExposure(root))*uWind.xy*gust*.031*(1.-.55*uCastInk);
  vec2 dir=root-uPushers[0].xz;
  float crush=1.-smoothstep(.085,max(.097,.91*uPushers[0].w),length(dir));
  bend+=crush*dir/max(length(dir),.1);
  float r=(.0017+.0021*seed.x)*(.62+.38*visible)*(1.+.57*uCastInk);
  root+=stem*(.007+.025*fract(pick*4.311+seed.w*2.31))+side*position.x*r+tip*bend*size;
  vWorld=vec3(root.x,${pitch.surfaceY}-.001+size*tip*(1.-.54*crush),root.y);
  gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
  float bleach=clamp((patches-.30)*1.31+.67*seed.w-.03+.46*worn.x,.0,1.);
  float lum=(.56+.60*tip)*(.78+.38*seed.z+.29*pick);
  vBlade=vec3(bleach,lum,dot(stem,uSunDir.xz));
}`;
const fragment=/* glsl */ `
${COMMON}
layout(location=0) out vec4 outC;
in vec3 vWorld;
in vec3 vBlade;
void main(){
  vec3 stem=mix(vec3(.053,.137,.034),vec3(.25,.233,.086),vBlade.x);
  float shade=sunAt(vec3(vWorld.x,${pitch.surfaceY},vWorld.z));
  vec3 lamps=lampsAt(vWorld.xz,vWorld.y);
  vec3 light=lamps+meadowLight(shade)*(1.+vBlade.z*.23*shade);
  if(uCastInk>0.){
    float straw=smoothstep(.41,.65,vBlade.x);
    vec3 tuft=mix(vec3(.092,.196,.069),vec3(.348,.278,.126),straw);
    stem=mix(stem,tuft,uCastInk);
    light=mix(light,lamps+paintedDaylight(shade),uCastInk);
  }
  stem=mix(stem,vec3(.82,.85,.94),uSnow);
  vec3 col=stem*light*vBlade.y*(1.-.27*uWet);
  outC=vec4(applyFog(col,vWorld),uCastInk>0.?.625:.4);
}`;

export function pitchDetail(field,small,quality){
  const high=(quality==='high'||quality==='ultra')&&!small;
  const n=small?66:high?142:104;
  const step=small?.115:high?.086:.097;
  const limit=(n*.5-2)*step;
  const geometry=new THREE.InstancedBufferGeometry();
  const vertices=[];
  for(let i=0;i<(small?3:4);i++)vertices.push(-1,0,i,1,0,i,0,1,i);
  geometry.instanceCount=n*n;
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  const uniforms={...field.uniforms,uPitchCamera:{value:new THREE.Vector2()},uPitchBreeze:{value:1}};
  const material=new THREE.ShaderMaterial({
    uniforms,glslVersion:THREE.GLSL3,side:THREE.DoubleSide,
    defines:{PITCH_GRID:n,PITCH_STEP:step,PITCH_LIMIT:limit.toFixed(4)},
    vertexShader:vertex,fragmentShader:fragment,
  });
  const mesh=new THREE.Mesh(geometry,material);
  mesh.name='Football ground · cut grass';
  mesh.frustumCulled=false;
  mesh.visible=false;
  return {mesh,update(camera,reduced){
    const p=camera.position;
    if(p.y>limit||p.y<0||Math.abs(p.x-pitch.x)>43||Math.abs(p.z-pitch.z)>63){
      mesh.visible=false;
      return;
    }
    const local=courtPoint(pitch,p.x,p.z);
    mesh.visible=Math.abs(local.x)<32+limit&&Math.abs(local.z)<53+limit;
    uniforms.uPitchCamera.value.set(local.x,local.z);
    uniforms.uPitchBreeze.value=reduced?0:1;
  }};
}
