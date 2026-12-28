// Pool the three lamps on each long side of the basketball court into
// two soft key lights. Use the same centre of light in the cast shadows.
import {COURTS} from '../campus/architecture/sports-layout.js';

const court=COURTS.basketball,angle=court.yaw*Math.PI/180;
const c=Math.cos(angle),s=Math.sin(angle);
const heights=[-10.35,-1.86,7.03];
const span=10.55,h=8.77;
export function courtLights(x,z,target){
  const dx=x-court.x,dz=z-court.z;
  const u=dx*c+dz*s,v=dz*c-dx*s;
  if(Math.abs(u)>10.4||Math.abs(v)>15.3)return false;
  let total=0,centre=0;
  for(const at of heights){
    const power=1/(1+.043*(v-at)**2);
    total+=power;centre+=power*at;
  }
  const length=v-centre/total;
  for(let i=0;i<2;i++){
    const reach=u+(i?-span:span);
    const lamp=target[i];
    lamp.x=(c*reach-s*length)/(h-.73);
    lamp.z=(s*reach+c*length)/(h-.73);
    lamp.strength=.227/(.79+.0067*(reach*reach+length*length));
  }
  return true;
}

export const courtLighting=/* glsl */`
#ifndef PORTRAIT
vec3 lightOnCloth(vec3 p,vec3 N,vec3 V,float skin,float hair,out vec3 gloss){
  gloss=vec3(0.);
  if(uNight<.001)return vec3(0.);
  // Use the smooth lamp irradiance instead of applying a threshold to
  // individual folds, especially on near-white fabrics.
  vec3 light=lampsAt(p.xz,p.y);
  float normalWeight=.872+.263*N.y;
  vec2 delta=p.xz-vec2(${court.x.toFixed(2)},${court.z.toFixed(2)});
  mat2 turn=mat2(${c},-${s},${s},${c});
  vec2 q=turn*delta;
  float venue=(1.-smoothstep(8.43,10.6,abs(q.x)))*(1.-smoothstep(14.8,16.6,abs(q.y)));
  if(venue>.0){
    vec3 ends=vec3(-10.35,-1.86,7.03);
    vec3 spread=vec3(q.y)-ends;
    vec3 weights=1./(1.+.043*spread*spread);
    float z=dot(weights,ends)/dot(weights,vec3(1.))-q.y;
    vec2 left=transpose(turn)*vec2(-10.55-q.x,z);
    vec2 right=transpose(turn)*vec2(10.55-q.x,z);
    vec3 L=normalize(vec3(left.x,8.77-p.y,left.y));
    vec3 R=normalize(vec3(right.x,8.77-p.y,right.y));
    float balance=clamp(.461+.042*q.x,.139,.837);
    float r=max(0.,.18+.82*dot(N,R));
    float l=max(0.,.18+.82*dot(N,L));
    float diffuse=mix(l,r,balance);
    float sky=.319+.092*max(.0,N.y);
    float energy=sky+1.04*diffuse+.082*skin;
    normalWeight=mix(normalWeight,energy,venue);
    float edge=pow(1.-clamp(dot(N,V),0.,1.),3.);
    float sheen=mix(pow(max(0.,dot(N,normalize(V+L))),26.),pow(max(0.,dot(N,normalize(V+R))),26.),balance);
    gloss=light*venue*((.009+.198*hair+.058*skin)*sheen+edge*(.116*hair+.019*skin));
  }
  return light*mix(1.02,normalWeight,uRealism);
}
#endif
`;
