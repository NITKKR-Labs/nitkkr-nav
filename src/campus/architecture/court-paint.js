import { COURTS } from './sports-layout.js';

const court=COURTS.basketball;
const angle=court.yaw*Math.PI/180;
const c=Math.cos(angle).toFixed(7), s=Math.sin(angle).toFixed(7);

export const BASKETBALL_PAINT=/* glsl */ `
uniform sampler2D tCourtGrit;

// Integrate across each stripe's own normal. At player height the pixel
// footprint along a sideline can be many times its width across the line.
float courtStripe(float d){
  float t=max(.0001,fwidth(d)*.58);
  return smoothstep(-t,t,d+.031)-smoothstep(-t,t,d-.031);
}

// The six paired lamps stand at x = +/-10.705 m, above the side returns.
// Project the reflected view onto the lenses' height and find the nearest
// pair there. The angular width of its reflection stretches at grazing views.
float wetCourtLamps(vec2 p,vec3 ray,float film){
  vec2 direction=mat2(${c},-${s},${s},${c})*ray.xz;
  float invRange=max(.004,ray.y/8.77);
  vec2 hit=p+direction/invRange;
  float z=hit.y< -6.105 ? -10.35 : hit.y<2.585 ? -1.86 : 7.03;
  vec2 error=(hit-vec2(hit.x<0.?-10.5:10.5,z))*invRange;
  float along=dot(error,direction);
  float spread=max(0.,dot(error,error)-along*along);
  float highlight=1./(1.+spread*mix(27.,215.,film));
  return highlight*highlight*smoothstep(.03,.15,ray.y);
}

vec4 basketballPaint(vec2 p,vec3 eye,float patches,float grit,float chips,vec2 curl) {
  vec2 q=abs(p);
  float court=boxD(p,vec2(${court.width/2},${(court.length/2).toFixed(1)}));
  vec2 goal=q-vec2(0.,${court.rimZ});
  float basket=length(goal);
  float three=goal.y> -1.415 ? q.x-6.6 : basket-6.75;
  float key=boxD(vec2(q.x,q.y-11.1),vec2(2.45,2.9));
  float freeThrow=length(vec2(q.x,q.y-8.2))-1.8;
  float centre=length(p)-1.8;
  float restricted=length(vec2(q.x,min(0.,goal.y)))-1.25;
  float ticks=abs(stripe(q.y-9.61,.911));
  float white=max3(courtStripe(court),courtStripe(centre),courtStripe(p.y));
  white=max(white,max3(courtStripe(three),courtStripe(key),courtStripe(freeThrow)));
  white=max(white,courtStripe(restricted)*inside(goal.y-.375))*inside(court-.062);
  white=max(white,courtStripe(ticks)*inside(abs(q.x-2.536)-.086)*inside(abs(q.y-10.83)-1.73));

  vec3 green=vec3(.053,.197,.074);
  vec3 paint=mix(green,vec3(.034,.164,.372),inside(court));
  paint=mix(paint,vec3(.444,.047,.036),inside(key));
  paint=mix(paint,vec3(.078,.267,.067),inside(max(q.y-8.2,freeThrow)));

  // Acrylic over fine aggregate. The same small pores catch light when
  // damp. Larger, faded patches collect around the lane and shooting arc.
  vec2 uv=(vWorld.xz+curl*.33)*.356;
  vec3 stone=texture(tCourtGrit,uv).rgb;
  float detail=uRealism*(1.-smoothstep(.026,.14,px));
  float grain=clamp(stone.b*4.365-.99,-.61,1.2)*detail;
  float traffic=1.-smoothstep(.023,1.74,min(abs(three),min(abs(key),basket))+.36*curl.x);
  float wear=smoothstep(.43,.755,patches+.124*traffic+.19*grit+.087*grain);
  paint=mix(paint,vec3(.271,.265,.233),wear*(.115+.17*traffic));
  paint=mix(paint,vec3(.91,.915,.878),white*(.99-.086*wear));
  float seam=min(abs(stripe(p.x+.73,4.58)),abs(stripe(p.y+.55,4.)));
  float chip=mark(seam,.006)*(.109+.116*chips);
  paint*=1.-chip+.19*grit+.36*grain+.24*(patches-.5);
  paint=mix(paint,vec3(.8,.84,.9),uSnow);

  float damp=patches+.259*curl.x+.06*grit-.092*grain;
  float film=uWet*smoothstep(.417,.649,damp);
  vec2 slope=(stone.rg-.5)*.58*detail*(1.-film*.81);
  vec3 N=normalize(vec3(slope.x,1.,slope.y));
  // Use the coverage channel for thin fence shadows. A single post in
  // the distant height map otherwise marks a whole texel as fully shaded.
  float sun=groundSun(vWorld.xz);
  float shade=clamp(1.+sun*(dot(uSunDir,N)-uSunDir.y)*1.28,.46,1.56);
  vec3 light=meadowLight(sun)*shade;
  // Read the unsaturated linear pool of light before the street lamp bands.
  float on=lampsOn()/uEye;
  vec3 glow=texture(tLamps,extentUv(vWorld.xz)).rgb;
  glow*=glow*on;
  vec2 beam=vec2(q.x-5.7,min(abs(p.y+10.35),min(abs(p.y+1.86),abs(p.y-7.03))));
  glow*=.83+.36*exp(-dot(beam,beam)*.071);
  vec3 col=paint*(light+glow)*(1.-.15*uWet-.22*film);
  if(uWet>.01){
    vec3 ray=reflect(-eye,N);
    float edge=.037+.58*pow(1.-max(0.,eye.y),4.);
    vec3 sky=mix(uFogColor,uSkyColor,smoothstep(.013,.51,ray.y));
    col+=(.26*sky+.11*glow)*edge*(.35*uWet+film);
    float spec=pow(max(0.,dot(ray,uSunDir)),112.);
    col+=spec*sun*(1.-uCloudiness)*uSunColor*(.14*uWet+.82*film);
    if(on>.001){
      float shine=wetCourtLamps(p,ray,film);
      col+=vec3(.79,.921,1.)*on*shine*(.083*uWet+.64*film);
    }
  }
  // The camera reads 0.26 to 0.35 as an increasing mirror weight.
  // Reserve the strong reflections for deeper puddles elsewhere.
  return vec4(applyFog(col,vWorld),film>.09?.26+.036*film:.4);
}
`;
