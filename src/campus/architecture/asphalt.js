// The entrance flares into the public road outside the surveyed centre-line
// width. Its short mesh uses the same world-scale albedo, normal and wet
// response as roads.js, so the sheet and the flared apron share a finish.
export const gateAsphalt = /* glsl */ `
vec4 gatePavement(vec3 p, vec3 paint, float wash, float fine) {
  float sun = sunOn(p.xz)*(1.-builtShade(p.xz));
  vec3 lamps = lampsAt(p.xz,.0);
  float water=0.;
  float dist=distance(uCamPos,p);
  vec3 extra=vec3(0.);
  if (uRealism>.001 && dist<165.) {
    float near_=uRealism*(1.-smoothstep(55.,165.,dist));
    vec2 uv = (p.xz+vec2(wash,fine)*.35)/4.5;
    vec3 asphalt = texture(tAsphalt,uv).rgb;
    float roughness = texture(tRoughness,uv).r;
    float grit = texture(tAsphalt,p.xz/1.8).b*4.365;
    paint*=mix(1.,clamp(asphalt.b*4.365,.34,1.84),near_);
    paint*=1.+.24*(grit-1.)*near_;
    paint*=mix(vec3(1.),vec3(.78,.77,.73),uRealism);
    vec3 V=normalize(uCamPos-p),L=uSunDir;
    water=uWet*smoothstep(.21,.64,.5+wash+fine*.44+.4*(.8-roughness));
    vec2 radial=fract(p.xz*1.23)-.5;
    float phase=fract(uTime*1.7+hash12(floor(p.xz*1.23)));
    float ripple=length(radial);
    float rings=sin((ripple-phase*.44)*126.)*smoothstep(0.,.13,phase)*(1.-smoothstep(.21,.43,ripple))*(1.-phase)*.04*water;
    vec2 tangent=(asphalt.rg*2.-1.)*.43*(1.-water*.85)+radial*rings;
    vec3 N=normalize(vec3(tangent.x,1.,tangent.y));
    vec3 H=normalize(L+V);
    float nl=max(0.,dot(N,L)),nh=max(0.,dot(N,H)),nv=max(.045,dot(N,V));
    float spec=mix(.52*max(.48,roughness),.068,water);
    float a=spec*spec,d=(nh*nh)*(a-1.)+1.;
    float D=a/(3.14159*d*d+.00001);
    float fresnel=.038+.962*pow(1.-max(0.,dot(H,V)),5.);
    float geom=1./(4.*max(.09,nv)*max(.1,nl)+.08);
    paint*=mix(1.,clamp(1.+.54*(nl-L.y)*sun,.72,1.25),near_);
    extra+=uSunColor*(min(1.8,D*fresnel*geom*nl)*sun*.68)*near_;
    paint*=1.-.52*water;
    float mirror=.04+.76*pow(1.-nv,4.);
    extra+=water*(uFogColor*.48+uSkyColor*.16)*mirror*(.52+sun*.48);
    extra+=(.15+mirror)*water*lamps;
    paint=mix(paint,vec3(.73,.83,.89),uSnow*clamp(.63+fine*1.9+wash,0.,1.));
  }
  vec3 col=paint*(meadowLight(sun)+lamps)+extra;
  float mask=water>.12?.26+.09*water:mix(1.,.4,smoothstep(120.,200.,dist));
  return vec4(applyFog(col,p),mask);
}
`;
