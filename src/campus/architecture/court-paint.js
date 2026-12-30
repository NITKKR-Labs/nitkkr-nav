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

// A shoe twists on its toe, leaving a short broken arc and sometimes
// a second, thinner one. Confine each arc to its own irregular cell.
float pivotMarks(vec2 p,float traffic,float wear) {
  vec2 cell=mat2(.819,.574,-.574,.819)*p*.77;
  vec4 r=cellRand(floor(cell),173.);
  vec2 v=(fract(cell)-.5-(r.xy-.5)*.46)/.77;
  vec2 dir=vec2(cos(r.z*TAU),sin(r.z*TAU));
  float radius=.09+.162*r.y;
  float segment=smoothstep(.11,.86,dot(v,dir)/radius);
  float d=length(v)-radius;
  float arc=mark(d,.006+.013*segment)+.64*mark(d+.032,.004);
  return arc*segment*(.37+.63*wear)*smoothstep(.29,.63,r.w)*
    (.13+.87*traffic)*(1.-smoothstep(.012,.052,px));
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
  vec3 stone=vec3(.5,.5,.227);
  if(uCastInk<1.)stone=texture(tCourtGrit,uv).rgb;
  float detail=uRealism*(1.-smoothstep(.026,.14,px))*(1.-uCastInk);
  float grain=clamp(stone.b*4.365-.99,-.61,1.2)*detail;
  float traffic=1.-smoothstep(.023,1.74,min(abs(three),min(abs(key),basket))+.36*curl.x);
  float wear=smoothstep(.43,.755,patches+.124*traffic+.19*grit+.087*grain);
  paint=mix(paint,vec3(.271,.265,.233),wear*(.115+.17*traffic));
  paint=mix(paint,vec3(.91,.915,.878),white*(.99-.086*wear));
  float seam=min(abs(stripe(p.x+.73,4.58)),abs(stripe(p.y+.55,4.)));
  float chip=mark(seam,.006)*(.109+.116*chips);
  paint*=1.-chip+.19*grit+.36*grain+.24*(patches-.5);
  vec3 stroke=vec3(0.);
  if(uCastInk>0.){
    // Drag the roller along the length. Wear gathers beside the key,
    // with smaller passes of fresh paint around the chalk lines.
    stroke=pigment(p.yx*vec2(1.06,1.45));
    float sunbleach=smoothstep(.49,.595,patches+.17*stroke.x+.066*traffic);
    vec3 acrylic=mix(vec3(.044,.245,.157),vec3(.037,.205,.407),inside(court));
    acrylic=mix(acrylic,vec3(.577,.075,.058),inside(key));
    acrylic=mix(acrylic,vec3(.053,.318,.151),inside(max(q.y-8.2,freeThrow)));
    acrylic=gouache(acrylic,stroke,.954);
    acrylic+=vec3(.034,.047,.042)*sunbleach*(.51+.49*traffic);
    float turn=pivotMarks(p,traffic,clamp(.54+stroke.y+grit,0.,1.));
    acrylic*=1.-.26*turn-.61*chip;
    float broken=smoothstep(.18,.49,stroke.z+.28*stroke.y);
    // Preserve the analytic stripe coverage and the real court colours.
    vec3 chalk=vec3(.96,.943,.824)*(.986+.119*stroke.x);
    acrylic=mix(acrylic,chalk,white*(1.-broken*.155*traffic));
    paint=mix(paint,acrylic,uCastInk);
  }
  if(uSnow>0.)paint=driftedSnow(paint,vWorld.xz,patches,grit,white,traffic);

  float damp=patches+.259*curl.x+.06*grit-.092*grain;
  float supply=uPond*(1.-uSnow);
  damp-=.231*(1.-supply);
  float film=supply*smoothstep(.417,.649,damp);
  film=mix(film,supply*smoothstep(.495,.605,damp+.127*stroke.y+.13*stroke.x),uCastInk);
  vec2 slope=(stone.rg-.5)*.58*detail*(1.-film*.81);
  if(uWet>.01){
    vec2 wave=puddleSlope(vWorld.xz);
    slope+=wave;
    paint*=1.+2.93*dot(wave,eye.xz);
  }
  vec3 N=normalize(vec3(slope.x,1.,slope.y));
  // Use the coverage channel for thin fence shadows. A single post in
  // the distant height map otherwise marks a whole texel as fully shaded.
  float sun=groundSun(vWorld.xz);
  float shade=clamp(1.+sun*(dot(uSunDir,N)-uSunDir.y)*1.28,.46,1.56);
  vec3 light=meadowLight(sun)*shade;
  if(uCastInk>0.) {
    float opening=leafDapple(vWorld.xz,sun);
    light=mix(light,paintedDaylight(opening),uCastInk);
    sun=mix(sun,opening,uCastInk);
  }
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
    float gleam=mix(1.,.34+.57*smoothstep(.08,.36,stroke.z+.34*stroke.y),uCastInk);
    col+=spec*sun*(1.-uCloudiness)*uSunColor*(.14*uWet+.82*film)*gleam;
    if(on>.001){
      float shine=wetCourtLamps(p,ray,film);
      col+=vec3(.79,.921,1.)*on*shine*(.083*uWet+.64*film)*gleam;
    }
  }
  // The camera reads 0.26 to 0.35 as an increasing mirror weight.
  // Reserve the strong reflections for deeper puddles elsewhere.
  return vec4(applyFog(col,vWorld),film>.09?.26+.036*film:.4);
}
`;
