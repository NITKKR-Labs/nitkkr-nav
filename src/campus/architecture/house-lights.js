// Material for the enclosed auditorium. The sun, rain and snowfall belong
// outside the shell. Warm side light pools alternate with the ceiling lights,
// plus spill from the two open doors, a stage wash and moving festival spots.
import * as THREE from 'three';
import { COMMON } from '../../lib/index.js';
import { FINISH as F } from '../things/paint.js';

export const velvet=101, carpet=102;
const vertex=/* glsl */ `
in vec3 aPaint;
in vec2 aAt;
in vec3 aMark;
out vec2 uvAt;
out vec3 dye;
out vec3 room;
out vec3 wPos;
out vec3 wall;
flat out int kind;
void main(){
  vec4 p=modelMatrix*vec4(position,1.);
  float c=.034899497, s=.999390827;
  vec2 q=p.xz-vec2(-99.7,143.45);
  room=vec3(c*q.x-s*q.y,p.y,s*q.x+c*q.y);
  uvAt=aAt;
  wall=vec3(c*normal.x-s*normal.z,normal.y,s*normal.x+c*normal.z);
  dye=aPaint;
  wPos=p.xyz;
  kind=int(aMark.x+.5);
  gl_Position=projectionMatrix*viewMatrix*p;
}`;
const fragment=/* glsl */ `
${COMMON}
in vec2 uvAt;
in vec3 dye;
in vec3 room;
in vec3 wPos;
in vec3 wall;
flat in int kind;
layout(location=0) out vec4 outC;
void main() {
  vec3 col=dye;
  if(kind==${F.lamp}) {
    col=dye*2.42;
  } else {
    vec3 n=gl_FrontFacing?wall:-wall;
    vec3 p=room;
    float fine=texture(tNoiseHi,uvAt*vec2(2.89,1.992)).r-.5;
    if(kind==${velvet}) {
      float fiber=texture(tNoise,uvAt*vec2(3.38,.383)).g-.5;
      col*=1.+.27*fiber+.27*fine+.32*abs(n.x);
    } else if(kind==${F.timber}) {
      float ring=texture(tNoise,uvAt*vec2(.13,1.673)).r;
      float plank=floor(uvAt.y*5.14);
      col*=.71+.27*ring+.31*hash12(vec2(plank,28.34))+.217*fine;
      col*=1.-.18*smoothstep(.463,.5,abs(fract(uvAt.y*5.14)-.5));
    } else if(kind==${carpet}) {
      col*=.85+.49*fine;
      col*=.88+.12*step(.109,abs(fract(uvAt.x*2.9+sin(uvAt.y*19.))-.5));
    } else col*=1.+.166*fine;
    float open=1.-smoothstep(1.5,7.85,-p.z);
    vec2 doorway=vec2(abs(p.x)-2.233,p.z-.66);
    vec3 sunwash=vec3(1.,.886,.737)*open*max(.06,dot(n,vec3(0.,.75,.65)));
    sunwash*=(1.-lampsOn())*2.03/(1.+.18*dot(doorway,doorway));
    vec2 gap=vec2(p.x/3.473,(p.z+3.124)/3.269);
    vec2 panel=(fract(gap+.5)-.5)*vec2(3.473,3.269);
    float pool=1./(1.+dot(panel,panel)*.741);
    float aisle=exp(-3.86*abs(abs(p.x)-3.68));
    float ceiling=max(.0,n.y)*(.16+.63*pool);
    float floorBounce=.29+.198*n.y+.092*aisle+.119*pool;
    float ceilingShade=smoothstep(4.631,7.12,p.y);
    vec3 warm=vec3(1.,.865,.734)*(floorBounce+ceiling);
    warm*=mix(1.,.784,ceilingShade);
    vec2 cyc=vec2(p.x,(p.z+23.76)*1.93);
    float spot=exp(-.041*dot(cyc,cyc));
    vec3 stage=vec3(1.,.851,.709)*spot*(1.23+.68*max(.0,n.y));
    float side=step(.0,p.x)*2.-1.;
    vec2 poolCentre=vec2(side*3.84,0.);
    vec2 onWall=vec2(p.x,p.y-3.25);
    float light=exp(-.19*dot(onWall-poolCentre,onWall-poolCentre));
    stage+=vec3(.94,.65,.437)*light*smoothstep(18.6,23.8,-p.z);
    if(uFestival>.01) {
      vec2 moving=poolCentre+vec2(2.31*sin(uTime*1.31+side),1.45*cos(uTime*.732+side));
      vec2 radius=onWall-moving;
      float swept=exp(-.381*dot(radius,radius));
      stage+=mix(vec3(1.,.092,.39),vec3(.099,.706,1.),.5+.5*side)*swept*2.181*uFestival*smoothstep(18.4,22.2,-p.z);
    }
    float seat=1.-smoothstep(.12,.29,abs(fract((p.z+2.85)/.895+.5)-.5));
    float nearSeat=(1.-smoothstep(17.98,18.69,-p.z))*smoothstep(2.35,2.66,-p.z);
    float ao=1.-.44*seat*nearSeat*(1.-smoothstep(.0,.25,p.y))*(1.-min(1.,2.*aisle));
    col*=ao*(warm+stage+sunwash);
  }
  outC=vec4(applyFog(col/uEye,wPos),.4);
}`;
export function houseMaterial(field) {
  return new THREE.ShaderMaterial({
    glslVersion:THREE.GLSL3,uniforms:field.uniforms,vertexShader:vertex,
    fragmentShader:fragment,side:THREE.DoubleSide
  });
}
