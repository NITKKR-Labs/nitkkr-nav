import {puddleWaves} from '../../experience/puddle-waves.js';

// The flared gate apron overlaps the road field. Every sample of the wet
// film, including the edges of puddles, must be in one shared world frame.
// A broad depression collects a pool. Aggregate and roughness break up the
// boundary on the scale of the road, not on the scale of the camera.
export const roadFinish = /* glsl */ `
${puddleWaves}
uniform vec4 uGateApproach;
vec2 gateLocal(vec2 p){
  vec2 d=p-uGateApproach.xy;
  return vec2(dot(d,vec2(uGateApproach.z,-uGateApproach.w)),dot(d,uGateApproach.wz));
}
// The measured distance to the road centre bends the ruts round turns.
// A pair of wheels compacts a narrow path in each lane. Abrasion varies
// over several metres, broken by gravel or fresh powder at the edge.
float wheelTrack(vec2 p,float mid,float lane,float wash,float fine,float dist){
  vec2 drift=texture(tNoise,p.yx/43.+.18).rb-.5;
  float centre=lane+.58*drift.x+.18*wash+.056*fine;
  float separation=.72+.035*drift.y;
  float fromTrack=abs(abs(mid-centre)-separation);
  float edge=.042+.085*smoothstep(5.,39.,dist);
  float radius=.118+.09*fine+.051*drift.y;
  float pressure=.53+.47*smoothstep(-.24,.048,drift.y+.42*fine);
  return (1.-smoothstep(radius-edge,radius+edge,fromTrack))*pressure*(1.-smoothstep(36.,76.,dist));
}

// The road keeps a dark, porous film in the damp. The smoother part
// only fills as the water level crosses the hollows in the aggregate.
// The same contours drive luminance, roughness and the camera's mask.
float rainFilm(vec2 p,float rough,float wash,float fine,float dist,float wear){
  if(uWet<.005 || uSnow>=1.)return 0.;
  vec2 r=mat2(.811,-.585,.585,.811)*p;
  vec2 coarse=texture(tNoise,r/23.+.27).gb-.5;
  vec2 hollow=texture(tNoise,(r+.36*coarse)/3.47+.17).ra-.5;
  float exposed=1.-smoothstep(.11,.345,shelterAt(vec3(p.x,.04,p.y)).a);
  float low=.126*wash+.29*coarse.x+.22*coarse.y+.28*fine
           +.172*hollow.x+.116*hollow.y+.46*(.873-rough)+.053*wear;
  // Water draining off the apron gathers in the shallow transverse
  // gutter. Carry its irregular shoreline across both road meshes.
  vec2 approach=gateLocal(p);
  if(abs(approach.x)<10.&&abs(approach.y-27.8)<5.){
    float across=(approach.y-27.8-.51*coarse.y-.91*wash)/1.35;
    low+=.119*(1.-smoothstep(5.,10.,abs(approach.x)))*exp(-across*across);
  }
  float flood=.26*uPond+.017*uRain-.303;
  float soft=.024+.053*smoothstep(7.,44.,dist);
  float basin=smoothstep(-soft,soft,low+flood);
  float margin=smoothstep(-.134,-.009,low+flood+.045*hollow.y);
  return exposed*(1.-uSnow)*(.051*uWet+uPond*(.151*margin+.766*basin))
    *(1.-smoothstep(53.,129.,dist));
}

// Project a reflected direction into the cloud field that shades the
// street. At grazing angles the layer dissolves into horizon haze.
vec3 streetSky(vec3 p,vec3 ray){
  float up=max(0.,ray.y);
  float height=smoothstep(.021,.694,up);
  vec3 sky=mix(uFogColor,uSkyColor,height);
  vec2 q=(p.xz+ray.xz*(522./max(.22,up))-uWindScroll*2.6)/3400.;
  float c=texture(tNoiseHi,q).b*.7+texture(tNoiseHi,q*2.7+.19).a*.3;
  float haze=smoothstep(.45-.1*uCloudiness,.63-.085*uCloudiness,c);
  float grey=dot(vec3(.2126,.7152,.0722),sky);
  vec3 cloud=mix(vec3(1.21,1.21,1.24),vec3(.78,.846,.923),uCloudiness)*grey;
  return mix(sky,cloud,haze*smoothstep(.026,.26,up)*(.7-.41*uNight));
}

vec3 wetRoad(vec3 p,inout vec3 paint,vec2 tangent,float r,float near_,float lit,float water,vec3 lamps){
  vec3 V=normalize(uCamPos-p),L=uSunDir;
  // On a pool, the water plane obscures the shape of the grit below.
  // The small change in slope follows moving disturbances, never a grid
  // of concentric circles. Individual drops draw their own impact rings.
  vec2 slope=tangent*.364*(1.-.956*water);
  if(uRain>.01&&water>.18){
    vec2 swirl=texture(tNoise,p.xz*1.32+uTime*vec2(.13,-.19)).ga-.5;
    slope+=swirl*.059*water*uRain;
  }
  if(water>.07)slope+=puddleSlope(p.xz)*(.51+.49*water);
  vec3 N=normalize(vec3(slope.x,1.,slope.y));
  vec3 H=normalize(L+V+1.e-6);
  float nl=max(0.,dot(N,L)),nh=clamp(dot(N,H),0.,1.),nv=clamp(dot(N,V),.045,1.);
  float rough=mix(max(.36,.65*r-.13*uWet),.102,water);
  float a=rough*rough,d=nh*nh*(a-1.)+1.;
  float D=a/(3.14159*d*d+.00001);
  float fresnel=.024+.976*pow(1.-clamp(dot(H,V),0.,1.),5.);
  float geom=1./(4.*max(.09,nv)*max(.1,nl)+.08);
  paint*=mix(1.,clamp(1.+.54*(nl-L.y)*lit,.72,1.25),near_);
  float spec=D*fresnel*geom*nl;
  vec3 sheen=uSunColor*(spec/(1.+.55*spec))*lit*(.29+.47*uWet)*near_;
  float mirror=.034+.81*pow(1.-nv,4.);
  float damp=smoothstep(.035,.211,water)*(1.-smoothstep(.21,.56,water));
  paint*=1.-.192*uWet*near_-.31*water-.121*damp;
  if(water>.005){
    vec3 sky=streetSky(p,reflect(-V,N));
    sheen+=water*(sky*(.052+.52*mirror)*(.69+.31*lit)+(.09+.46*mirror)*lamps);
  }
  return sheen;
}

// Unbroken powder. Treads belong to the passing shoe or bicycle in
// impressions.js. The asphalt wear mask must never cut rails in snow.
vec3 snowRoad(vec3 p,vec3 old,vec3 lamps,float lit,float crisp,float bank,
              float wash,float fine,float grain,float dist,float kerb){
  vec2 q=mat2(uSnowAxis.x,-uSnowAxis.y,uSnowAxis.y,uSnowAxis.x)*p.xz;
  vec2 flow=texture(tNoise,q*vec2(.091,.274)+vec2(wash,fine)*.22).rg-.5;
  vec2 flakes=texture(tNoise,q*vec2(.42,1.17)+.13*flow).ba-.5;
  float near=1.-smoothstep(5.,24.,dist);
  float crystal=grain*near+.42*flakes.x;
  // Wind packs small scallops against the kerb. Let the sheltered
  // hollows stay blue while the raised lip picks up the warm sky.
  float crust=.59*flow.x+.46*flakes.y+near*.17*crystal;
  float shoulder=bank*smoothstep(-.28,.24,crust+.13+wash*.3);
  float powder=.7+.46*wash+.22*fine+.36*flow.y+.23*flakes.x+.064*grain+.19*shoulder;
  float cover=.76+.237*smoothstep(.32,.814,powder);
  cover*=1.-.136*crisp-.24*kerb;
  cover*=1.-smoothstep(.11,.345,shelterAt(p).a);
  float rise=flow.y+.28*flakes.y+.32*wash+.105*shoulder;
  float crest=smoothstep(.014,.262,rise);
  float trough=smoothstep(.08,.323,-rise-.19*flakes.x);
  float light=.57+.35*crest-.45*trough;
  light=mix(light,.26+.35*smoothstep(-.125,-.062,rise)+.32*smoothstep(.148,.191,rise),uCastInk*.64);
  vec3 snow=mix(vec3(.496,.633,.829),vec3(.914,.948,.998),light);
  snow*=1.+.063*flakes.y+.079*shoulder+.036*crystal;
  vec3 colour=snow*(indirectLight(p,lit,meadowLight(lit))+lamps);
  // Only sunlight can light the raised facets of a crystal. The position
  // belongs to the crust and rolls away softly before the pixel footprint
  // outgrows a patch.
  float fleck=smoothstep(.31,.69,crystal+.18*flakes.y);
  vec3 h=normalize(normalize(uCamPos-p)+uSunDir+1e-5);
  float spark=smoothstep(.45,.91,dot(h,normalize(vec3(flow.x,1.,flow.y))));
  colour+=uSunColor*(.15*fleck*lit*spark*near);
  // The first dusting catches against the verge. Thicker snow joins
  // the patches, then hides the paint. Runoff opens the hollows again.
  float keep=.236*crust+.133*wash+.177*shoulder-.075*crisp-.05*kerb;
  float depth=smoothstep(.083,.69,uSnow+keep-.114*uPond)*smoothstep(0.,.11,uSnow);
  return mix(old,colour,cover*mix(uSnow,depth,.855));
}

// The dry binder is dark and cool. Exposed aggregate is warmer, most
// visible where the sun catches it. Keep road paint, lamps and the
// specular layer on wet roads independent of the binder.
vec3 dryBinder(float sun,float wear,float markings){
  float light=smoothstep(.025,.31,uSunDir.y)*(1.-uWet)*(1.-uSnow)*(1.-uCloudiness);
  float mica=smoothstep(.068,.312,wear)*sun;
  vec3 cool=mix(vec3(.582,.571,.69),vec3(.462,.539,.723),uCastInk);
  vec3 stone=vec3(.943,.839,.764);
  return mix(vec3(1.),mix(cool,stone,mica),light*(1.-clamp(markings,0.,1.)));
}

// Pigment and mineral grain sit at different scales. Preserve the long
// painted sweeps and just a few sharply lit chips at walking distance.
vec3 paintedStreet(vec3 p,vec3 base,vec3 lamps,float sun,float tarmac,
                   float crisp,float wash,float fine,float water,float aggregate){
  vec3 mark=pigment(mat2(.36,.933,-.933,.36)*p.xz);
  float keep=1.-.82*clamp(crisp,0.,1.);
  float dist=distance(uCamPos,p);
  float near=1.-smoothstep(18.,97.,dist);
  float road=tarmac*keep;
  float light=leafDapple(p.xz,sun);
  vec3 daylight=indirectLight(p,light,paintedDaylight(light));
  vec3 swatch=mix(vec3(1.104,1.022,.913),vec3(.748,.763,.733),road);
  vec3 paint=gouache(base*swatch,mark,(.43+.31*keep)*(.4+.6*near));
  float slate=smoothstep(.022,.104,wash+.26*mark.x+.09*mark.y);
  float chips=smoothstep(.236,.476,aggregate+.305*mark.z);
  float pores=smoothstep(.229,.47,-aggregate+.212*mark.y);
  paint*=1.+road*((slate-.42)*.16+near*(.247*aggregate+.121*chips-.196*pores));
  vec3 colour=paint*(daylight+lamps);
  if(uWet>.005 && near>.002){
    float pool=smoothstep(.16,.88,water);
    float rim=4.*pool*(1.-pool);
    vec3 eye=normalize(uCamPos-p);
    float angle=1.-clamp(eye.y,.0,1.);
    float grazed=angle*angle;
    vec2 wave=puddleSlope(p.xz)*(.41+.59*water);
    vec3 ray=reflect(-eye,normalize(vec3(wave.x,1.,wave.y)));
    vec3 sky=streetSky(p,ray)*vec3(.817,.973,1.14);
    float drag=texture(tStrokes,p.zx*vec2(.354,1.25)).g-.5;
    float glitter=smoothstep(.155,.314,drag+.22*mark.y+.135*aggregate);
    // Wet stone catches a broad broken highlight. The pools are more
    // directional with a thin sun path through the sky reflection.
    float aligned=clamp(dot(uSunDir,ray),0.,1.);
    float horizonError=dot(ray.xz,vec2(-uSunDir.z,uSunDir.x));
    float streak=exp(-horizonError*horizonError*89.)*pow(aligned,12.);
    float glint=(pow(aligned,74.)*.52+streak*.48)*(1.-uCloudiness)*sun;
    float damp=smoothstep(.03,.208,water)*(1.-smoothstep(.21,.56,water));
    colour*=1.-((.193-.068*light)*uWet*keep*near+.294*water+.149*damp);
    colour+=sky*water*(.094+.342*grazed+.134*glitter)*(.56+.44*light);
    colour+=lamps*(.12+.18*grazed)*water;
    float catches=smoothstep(.07,.225,drag+.28*mark.y+.18*mark.z+.125*aggregate);
    colour+=uSunColor*vec3(1.,.835,.571)*glint*(.22+.47*glitter+.133*mark.x)*
      (uWet*near*keep+water*(.76+.81*glitter));
    colour+=uSunColor*vec3(1.,.856,.645)*catches*streak*near*keep*
      (1.-uCloudiness)*sun*(.28*uWet+.42*water);
    colour+=(sky+lamps)*rim*(.014+.119*glitter);
    float lip=dot(wave,eye.xz);
    colour*=1.+clamp(lip*3.,-.24,.17);
    colour+=(sky+lamps)*max(.0,lip)*water*1.29;
  }
  return colour;
}
float roadMask(float film,float dist,float clean){
  return film>.03?.26+.09*film:mix(mix(1.,.4,smoothstep(120.,200.,dist)),.4,clean);
}
`;

export const gateAsphalt = /* glsl */ `
${roadFinish}
vec4 gatePavement(vec3 p, vec3 paint, float wash, float fine) {
  float sun=groundSun(p.xz);
  vec3 lamps=lampsAt(p.xz,0.);
  float water=0.,grain=0.,dist=distance(uCamPos,p);
  vec2 g=gateLocal(p.xz);
  float mid=abs(g.x-.044*min(0.,g.y));
  float lane=1.9+1.58*(1.-smoothstep(8.,24.,abs(g.y)));
  float fade=smoothstep(-37.,-30.,g.y)*(1.-smoothstep(17.,24.,g.y));
  float tyre=uSnow>0.?0.:fade*wheelTrack(p.xz,mid,lane,wash,fine,dist);
  paint*=1.-.083*tyre;
  paint*=dryBinder(sun,wash+fine*.51,0.);
  vec3 base=paint;
  vec3 extra=vec3(0.);
  if(uRealism>.001 && dist<165.){
    float near_=1.-smoothstep(55.,165.,dist);
    vec2 uv=(p.xz+vec2(wash,fine)*.35)/4.5;
    float roughness=texture(tRoughness,uv).r;
    water=rainFilm(p.xz,roughness,wash,fine,dist,tyre);
    vec3 asphalt=texture(tAsphalt,uv).rgb;
    grain=clamp(asphalt.b*4.365,.34,1.84)-1.;
    if(uCastInk<1.){
      float grit=texture(tAsphalt,p.xz/1.8).b*4.365;
      paint*=1.+grain*near_*uRealism;
      paint*=1.+.24*(grit-1.)*near_*uRealism;
      paint*=mix(vec3(1.),vec3(.78,.77,.73),uRealism);
      extra=wetRoad(p,paint,asphalt.rg*2.-1.,roughness,near_*uRealism,sun,water,lamps);
    }
  }
  vec3 col=vec3(0.);
  if(uCastInk<1.)col=paint*(indirectLight(p,sun,meadowLight(sun))+lamps)+extra;
  if(uCastInk>.0){
    vec3 ink=paintedStreet(p,base,lamps,sun,1.,0.,wash,fine,water,grain);
    col=mix(col,ink,uCastInk);
  }
  if(uSnow>0.) col=snowRoad(p,col,lamps,sun,0.,0.,wash,fine,grain,dist,0.);
  return vec4(applyFog(col,p),roadMask(water,dist,0.));
}
`;
