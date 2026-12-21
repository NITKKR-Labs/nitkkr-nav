// Animated jets in the ornamental basin. All trajectories terminate at the
// waterline. The central and satellite jets follow the same gravitational
// acceleration. The wind bows their fine tips and the pump pulses in phase
// across the three heads. One indexed mesh includes the turbulent pool.
import * as THREE from 'three';
import { COMMON } from '../../lib/index.js';

const vertex=/* glsl */ `
${COMMON}
in vec4 jet;
in vec4 arc;
out vec3 world;
out vec3 normalJet;
out vec3 localPoint;
out vec4 current;
void main(){
  vec3 p=position;
  current=jet;
  normalJet=vec3(.0,1.,.0);
  if(jet.w>.0) {
    float t=jet.x, phase=jet.z;
    float height=arc.y*(1.+.097*sin(uTime*1.423+phase)+.051*sin(uTime*2.543+phase*2.));
    float duration=sqrt(8.*height/9.81);
    vec2 breeze=clamp(uWind.xy*uWind.z*.043,vec2(-.183),vec2(.183));
    vec2 sway=breeze*(.82+.35*uWind.w);
    vec3 tangent=normalize(vec3(arc.x,4.*height*(1.-2.*t),arc.z)+vec3(sway.x,0.,sway.y)*2.*t);
    vec3 side=normalize(cross(tangent,vec3(-arc.z,0.,arc.x)));
    vec3 N=side*cos(jet.y)+cross(tangent,side)*sin(jet.y);
    p.xz+=arc.xz*t+sway*t*t;
    p.y+=4.*height*t*(1.-t);
    float run=t*duration-uTime;
    float spray=mix(.026,.513,smoothstep(.4,.98,t));
    float width=arc.w*(1.+.42*t+spray*sin(run*27.3+phase));
    p+=N*width;
    p.xz+=spray*.087*vec2(sin(run*31.37),cos(run*20.43+phase));
    normalJet=mat3(modelMatrix)*N;
    current.z=run;
  }
  localPoint=p;
  vec4 w=modelMatrix*vec4(p,1.);
  world=w.xyz;
  gl_Position=projectionMatrix*viewMatrix*w;
}`;
const fragment=/* glsl */ `
${COMMON}
in vec3 world;
in vec3 localPoint;
in vec3 normalJet;
in vec4 current;
layout(location=0) out vec4 outC;
void main() {
  vec3 E=normalize(uCamPos-world);
  vec3 N=normalize(normalJet);
  vec2 p=localPoint.xz;
  float ix=clamp(floor((p.x+2.735)/5.47),-1.,1.);
  vec2 q=p-vec2(ix*5.47,0.);
  float r=length(q);
  float foam=.0;
  if(current.w<.5) {
    vec2 a=texture(tNoise,world.xz*.453+uTime*vec2(.057,.021)).rg;
    vec2 b=texture(tNoiseHi,world.xz*1.323-uTime*vec2(.232,.063)).rg;
    vec2 wav=(a-.5)*.33+(b-.5)*.082;
    float d=abs(r-1.773);
    float radial=sin(d*24.13-uTime*11.432)*exp(-1.19*d);
    float angle=atan(q.x,q.y);
    float landing=.55+.45*cos(angle*9.-ix*2.25+uTime*.322);
    foam=exp(-11.2*d)*smoothstep(.21,.818,a.y+b.y*.421)*(.267+.733*landing);
    foam+=exp(-2.6*r)*.74;
    N=normalize(vec3(wav.x,.991,wav.y)+vec3(q.x,.0,q.y)*.043*radial);
  } else {
    float sparkle=texture(tNoise,vec2(current.z*12.48,current.y*1.78)).b;
    float unravel=smoothstep(.61,.95,current.x);
    float mist=texture(tNoiseHi,world.xz*18.72+vec2(0.,uTime*6.7)).g;
    if(unravel*(.85-mist)>sparkle*.53+.29)discard;
    foam=.164+.35*sparkle+.21*unravel;
  }
  float facing=clamp(abs(dot(N,E)),.0,1.);
  float fresnel=.081+.839*pow(1.-facing,3.);
  vec3 R=reflect(-E,N);
  vec3 sky=mix(uFogColor*.79,uSkyColor,smoothstep(.0,.674,R.y));
  vec2 crown=R.xz/max(.084,abs(R.y))+world.xz*.016;
  float leaf=texture(tNoise,crown*.253).g;
  sky=mix(vec3(.102,.146,.056)*uSkyColor,sky,smoothstep(-.16,.16,R.y-leaf*.351));
  float sun=sunAt(world);
  float glint=pow(max(.0,dot(R,uSunDir)),146.)*sun*(1.-uCloudiness);
  vec3 light=meadowLight(sun)+lampsAt(world.xz,world.y);
  vec3 water=vec3(.035,.219,.263);
  vec2 edge=abs(p)-vec2(8.37,3.086);
  water*=.57+.43*smoothstep(.0,.49,-max(edge.x,edge.y));
  vec3 col=mix(water*light,sky,fresnel);
  col=mix(col,vec3(.76,.922,.965)*light,foam);
  col+=uSunColor*glint*1.379;
  vec3 tint=.555+.445*cos(vec3(.0,2.17,4.28)+uTime*.977+ix*1.991);
  vec3 base=mix(vec3(.167,.715,.922),tint,uFestival);
  float lightpool=exp(-r*.723)+min(current.w,1.)*.547;
  col+=base*lightpool*lampsOn()*.688/uEye;
  outC=vec4(applyFog(col,world),.4);
}`;

export function fountainWater(field) {
  const pos=[],jet=[],arc=[],index=[];
  const level=.439;
  for(const [x,z] of [[-8.382,-3.104],[8.382,-3.104],[8.382,3.104],[-8.382,3.104]]) {
    pos.push(x,level,z);
    jet.push(0,0,0,0);arc.push(0,0,0,0);
  }
  index.push(0,2,1,0,3,2);
  for(let bank=-1;bank<=1;bank++) {
    for(let j=0;j<12;j++) {
      const rising=j>=9, theta=2*Math.PI*j/(rising?3:9)+bank*.25;
      const run=rising?.446:1.667, y=rising?(bank?1.791:2.678):(bank?.711:1.196);
      const steps=rising?19:14, sectors=5;
      const first=pos.length/3;
      for(let i=0;i<=steps;i++)for(let a=0;a<sectors;a++){
        const x=Math.sin(theta),z=Math.cos(theta);
        pos.push(bank*5.47+x*.111,level,z*.111);
        jet.push(i/steps,a*Math.PI*2/sectors,j*.819+bank*.517,1);
        arc.push(x*run,y,z*run,rising?.033:.024);
        if(i===steps)continue;
        const m=first+i*sectors+a,n=first+i*sectors+(a+1)%sectors;
        index.push(m,n,m+sectors,n,n+sectors,m+sectors);
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setIndex(index);
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('jet',new THREE.Float32BufferAttribute(jet,4));
  geo.setAttribute('arc',new THREE.Float32BufferAttribute(arc,4));
  geo.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,1.91,0),9.32);
  const mesh=new THREE.Mesh(geo,new THREE.ShaderMaterial({
    glslVersion:THREE.GLSL3,uniforms:field.uniforms,vertexShader:vertex,
    fragmentShader:fragment,side:THREE.DoubleSide
  }));
  mesh.name='Central Park fountain';
  return mesh;
}
