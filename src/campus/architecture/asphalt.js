// The flared gate apron overlaps the road field. Every sample of the wet
// film, including the edges of puddles, must be in one shared world frame.
// A broad depression collects a pool. Aggregate and roughness break up the
// boundary on the scale of the road, not on the scale of the camera.
export const roadFinish = /* glsl */ `
float rainFilm(vec2 p,float rough,float wash,float fine,float dist){
  if(uWet<.005)return 0.;
  vec2 r=vec2(.811*p.x+.585*p.y,.811*p.y-.585*p.x);
  vec2 puddle=texture(tNoise,r/22.+.27).gb-.5;
  float grit=texture(tNoise,r/2.19+.17).a-.5;
  float low=.545+.16*wash+.42*puddle.x+.34*puddle.y+.58*fine+.141*grit+.59*(.863-rough);
  float softness=.072+.05*smoothstep(13.,55.,dist);
  float wet=smoothstep(.515-softness,.552+softness,low);
  return uWet*(.091+.882*wet)*(1.-smoothstep(82.,162.,dist));
}
vec3 wetRoad(vec3 p,inout vec3 paint,vec2 tangent,float r,float near_,float lit,float water,vec3 lamps){
  vec3 V=normalize(uCamPos-p),L=uSunDir;
  vec2 slant=tangent*.414*(1.-.87*water);
  if(uRain>.01&&water>.16){
    vec2 cell=p.xz*1.23;
    float seed=hash12(floor(cell));
    vec2 radial=fract(cell)-.5;
    float phase=fract(uTime*(1.15+.76*seed)+seed);
    float ripple=length(radial);
    float band=ripple-phase*.442;
    float ring=sin(band*116.)*(1.-smoothstep(.018,.092,abs(band)));
    slant+=radial*ring*smoothstep(.0,.1,phase)*(1.-phase)*.149*water*uRain;
  }
  vec3 N=normalize(vec3(slant.x,1.,slant.y));
  vec3 H=normalize(L+V);
  float nl=max(0.,dot(N,L)),nh=clamp(dot(N,H),0.,1.),nv=clamp(dot(N,V),.045,1.);
  float rough=mix(.53*max(.48,r),.085,water);
  float a=rough*rough,d=nh*nh*(a-1.)+1.;
  float D=a/(3.14159*d*d+.00001);
  float fresnel=.038+.962*pow(1.-clamp(dot(H,V),0.,1.),5.);
  float geom=1./(4.*max(.09,nv)*max(.1,nl)+.08);
  paint*=mix(1.,clamp(1.+.54*(nl-L.y)*lit,.72,1.25),near_);
  vec3 sheen=uSunColor*min(1.47,D*fresnel*geom*nl)*lit*.664*near_;
  // Match the horizon and zenith of the dynamic sky. It also supplies
  // off-screen reflections and the entire mobile specular response.
  float mirror=.034+.72*pow(1.-nv,4.);
  paint*=1.-.443*water;
  float elevation=max(0.,reflect(-V,N).y);
  vec3 sky=mix(uFogColor,uSkyColor,smoothstep(.027,.71,elevation));
  sheen+=water*(sky*.599*mirror*(.47+.53*lit)+(.15+mirror)*lamps);
  return sheen;
}
float roadMask(float film,float dist,float clean){
  float wet=film*smoothstep(.09,.245,film);
  return wet>.003?.26+.09*wet:mix(mix(1.,.4,smoothstep(120.,200.,dist)),.4,clean);
}
`;

export const gateAsphalt = /* glsl */ `
${roadFinish}
vec4 gatePavement(vec3 p, vec3 paint, float wash, float fine) {
  float sun=resolveSun(vec3(p.x,.017,p.z),sunOn(p.xz)*(1.-builtShade(p.xz)));
  vec3 lamps=lampsAt(p.xz,0.);
  float water=0.,dist=distance(uCamPos,p);
  vec3 extra=vec3(0.);
  if(uRealism>.001 && dist<165.){
    float near_=1.-smoothstep(55.,165.,dist);
    vec2 uv=(p.xz+vec2(wash,fine)*.35)/4.5;
    vec3 asphalt=texture(tAsphalt,uv).rgb;
    float roughness=texture(tRoughness,uv).r;
    float grit=texture(tAsphalt,p.xz/1.8).b*4.365;
    paint*=mix(1.,clamp(asphalt.b*4.365,.34,1.84),near_*uRealism);
    paint*=1.+.24*(grit-1.)*near_*uRealism;
    paint*=mix(vec3(1.),vec3(.78,.77,.73),uRealism);
    water=rainFilm(p.xz,roughness,wash,fine,dist);
    extra=wetRoad(p,paint,asphalt.rg*2.-1.,roughness,near_*uRealism,sun,water,lamps);
    paint=mix(paint,vec3(.73,.83,.89),uSnow*clamp(.63+fine*1.9+wash,0.,1.));
  }
  vec3 col=paint*(meadowLight(sun)+lamps)+extra;
  return vec4(applyFog(col,p),roadMask(water,dist,0.));
}
`;
