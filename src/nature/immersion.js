// Follow the two ends of each posed shoe through the surface. These are
// the same points used for sole shadows. Bare tile and raised feet leave
// no mark. Only the near player needs the under-water detail.
import {wetBed} from '../campus/architecture/wading.js';
export function wetSole(u,index,heel,toe,scale){
  const h=u.uWetHeel?.value,t=u.uWetToe?.value;
  if(!h||!t)return;
  const i=index*4;
  h[i+3]=0;
  const base=Math.min(heel.y-.04*scale,toe.y-.023*scale);
  if(base>.35)return;
  const level=wetBed((heel.x+toe.x)*.5,(heel.z+toe.z)*.5,base,
    Math.max(u.uPond?.value??u.uWet?.value??0,u.uSenateFlow?.value||0));
  if(!level||base>=level)return;
  h[i]=heel.x;h[i+1]=heel.z;h[i+2]=level-heel.y;h[i+3]=scale;
  t[i]=toe.x;t[i+1]=toe.z;t[i+2]=level-toe.y;t[i+3]=level;
}

export const immersion=/* glsl */ `
uniform vec4 uWetHeel[2],uWetToe[2];
vec3 immersed(vec3 color,vec3 world,vec3 eye,vec3 pulse){
  if(uWetHeel[0].w+uWetHeel[1].w<.01)return color;
  for(int i=0;i<2;i++){
    vec4 heel=uWetHeel[i],toe=uWetToe[i];
    vec2 p=world.xz-heel.xy;
    if(heel.w<.01||dot(p,p)>.366||abs(world.y-toe.w)>.059)continue;
    // Snell's law for a ray entering still water. Bend the short path
    // between surface and sole a little further under a returning wave.
    vec2 refracted=.75*eye.xz;
    vec2 shift=refracted*inversesqrt(max(.12,1.-dot(refracted,refracted)))+pulse.xy*.851;
    vec2 span=toe.xy-heel.xy;
    vec2 d=span+shift*(max(0.,toe.z)-max(0.,heel.z));
    vec2 q=p-shift*max(0.,heel.z);
    float t=clamp(dot(q,d)/max(.0001,dot(d,d)),0.,1.);
    float depth=mix(heel.z,toe.z,t);
    float wet=smoothstep(-.027,.031,depth);
    float r=heel.w*(.051+.009*smoothstep(.21,.72,t));
    float dist=length(q-d*t);
    float sole=1.-smoothstep(.64*r,1.19*r,dist);
    float occlusion=1.-smoothstep(.6*r,2.07*r,dist);
    float through=smoothstep(.043,.69,eye.y);
    float attenuation=wet*through*(1.-.34*smoothstep(.018,.187,depth));
    // Water keeps the colour of the surrounding tile. The foot absorbs
    // some of the return, with a narrow glint along the breaking edge.
    float welt=1.-smoothstep(.66*r,1.03*r,dist);
    color*=1.-attenuation*(.203*occlusion+.527*sole);
    color+=vec3(.13,.169,.154)*attenuation*(sole-welt)*min(vec3(1.),.36+color);
    float foot=length(p-.182*span);
    float lip=1.-smoothstep(.001,.016,abs(foot-.067*heel.w));
    float caustic=(.46+.54*max(0.,dot(normalize(p+vec2(.00001)),eye.xz)));
    color+=vec3(.23,.315,.352)*lip*caustic*wet*(.41+pulse.z)*min(1.,.18+length(color));
  }
  return color;
}`;
