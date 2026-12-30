// Remove the two landscape sheets inside the pool. Pushing all the
// court decals closer made lane ropes and feet disappear at 20–50 m.
import { COURTS } from './architecture/sports-layout.js';
import { aeTurn,gardenPools } from './architecture/ae-layout.js';
const {x,z,yaw,width,length}=COURTS.swimming;
const radians=yaw*Math.PI/180;
const c=Math.cos(radians),s=Math.sin(radians);
const local=`mat2(${c},${-s},${s},${c})`;
const center=`vec2(${x.toFixed(4)},${z.toFixed(4)})`;
// On a grazing view the slope bias on the road can lift it above the
// water by several centimetres. Cut the actual tile footprints, including
// the water below the bridge. Keep the path between the basins.
const ca=Math.cos(aeTurn),sa=Math.sin(aeTurn);
const gardenRadius2=Math.ceil(Math.max(...gardenPools.map(({x0,x1,z0,z1})=>
  Math.max(x0*x0,x1*x1)+Math.max(z0*z0,z1*z1))));
const gardenCuts=gardenPools.map(({x0,x1,z0,z1})=>
  `if(q.x>${x0} && q.x<${x1} && q.y>${z0} && q.y<${z1}) discard;`).join('\n    ');
export const gardenOpening=/* glsl */ `
  if(dot(vWorld.xz,vWorld.xz)<${gardenRadius2}.) {
    vec2 q=mat2(${ca},${sa},${-sa},${ca})*vWorld.xz;
    ${gardenCuts}
  }
`;
export const poolOpening=/* glsl */ `
  {
    vec2 fromCentre=abs(${local}*(vWorld.xz-${center}));
    if (fromCentre.x<${width/2-.003} && fromCentre.y<${length/2-.003}) discard;
  }
`;

// The rope ends are fastened at the wall. A swimmer makes the closest
// sleeves lift in turn, with the wake spreading out behind the stroke.
export const laneMotion=/* glsl */ `
uniform vec4 uSwimmer;
float floatLift(vec2 p){
  vec2 lane=${local}*(p-${center});
  float freeEnd=smoothstep(.095,1.9,${length/2}.-abs(lane.y));
  float t=uCanopyFlow.z;
  float lift=.004*sin(lane.y*1.49-t*1.8+.54*lane.x);
  if(uSwimmer.w>.0){
    vec2 dir=vec2(sin(uSwimmer.z),cos(uSwimmer.z));
    vec2 d=p-uSwimmer.xy;
    float aft=dot(d,dir);
    float side=abs(dot(d,vec2(-dir.y,dir.x)));
    float radius=length(vec2(aft*.42,side));
    float wake=smoothstep(-1.37,.32,aft)*(1.-smoothstep(.65,3.6,radius));
    lift+=.038*wake*uSwimmer.w*sin(6.5*radius-t*8.7);
  }
  return lift*freeEnd;
}
`;

// Water darkens the aggregate and catches the sky at grazing angles.
// Keep the gloss off dry tiles beyond the edge and out of the joints.
export const poolGleam=/* glsl */ `
vec4 wetStone(vec3 n,float wear,float joint,float grain){
  vec2 p=abs(${local}*(vWorld.xz-${center}))-vec2(${width/2},${length/2}.);
  float dist=max(p.x,p.y);
  float mantle=1.-smoothstep(.38,1.34,dist+wear*1.45);
  float film=mantle*(1.-joint)*smoothstep(.25,.94,n.y)*(1.-uSnow);
  vec3 eye=normalize(uCamPos-vWorld);
  vec3 r=reflect(-eye,n);
  float gleam=pow(max(0.,dot(r,uSunDir)),53.);
  float side=1.-clamp(dot(n,eye),0.,1.);
  float facing=clamp(.5+.5*dot(r.xz,uSunDir.xz),0.,1.);
  float facets=smoothstep(.139,.404,grain+.061*side+.067*wear);
  vec3 image=mix(uFogColor,uSkyColor,smoothstep(.09,.61,r.y));
  image*=vec3(.91,.98,1.11)*(.873+.37*side+.212*grain)*(1.-.54*uNight);
  image+=uSunColor*(.068+gleam+facets*(.691+.68*facing));
  return vec4(image,film*(.156+.293*side*side+.231*facets));
}
`;
