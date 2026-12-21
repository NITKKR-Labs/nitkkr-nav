// Procedural farmland beyond the measured campus. Both the outer strip
// of the field and the distant plain evaluate this in the same coordinates.
export const HORIZON=/* glsl */ `
vec3 landOutside(vec2 world) {
  vec2 p=mat2(.984,.179,-.179,.984)*world;
  vec3 weathered=texture(tNoise,p/1284.).rgb;
  vec2 old=texture(tNoise,p/3378.).gb;
  p+=(old-.5)*146.+(weathered.rg-.5)*32.;
  float row=floor(p.y/126.);
  float offset=hash12(vec2(row,-2.17));
  float spacing=74.+121.*hash12(vec2(row,91.03));
  vec2 field=vec2((p.x+offset*419.)/spacing,p.y/126.);
  vec2 id=floor(field);
  vec3 pick=hash42(id).xyz;
  vec2 edge=min(fract(field),1.-fract(field));
  float foot=max(fwidth(field.y),.0006);
  float hedge=1.-smoothstep(.0,.009+foot,min(edge.x,edge.y));
  hedge*=smoothstep(.26,.62,weathered.b+pick.b*.11);
  vec3 crop=mix(vec3(.055,.139,.038),vec3(.197,.233,.077),pick.x);
  vec3 fallow=mix(vec3(.167,.136,.061),vec3(.285,.241,.154),pick.y);
  vec3 farm=mix(crop,fallow,smoothstep(.45,.87,pick.z*.58+weathered.g*.42));
  float divider=step(.68,pick.y)*(1.-smoothstep(.002,.009+foot,abs(fract(field.y)-.428)));
  float ridge=smoothstep(.38,.74,old.x+weathered.r*.17);
  farm=mix(farm,vec3(.125,.172,.063),.22+.21*ridge);
  farm=mix(farm,vec3(.021,.066,.036),hedge*.61+divider*.41);
  farm=mix(farm,vec3(.58,.65,.73),uSnow*.87);
  float trees=texture(tNoise,p/81.).b;
  farm*=.72+.42*weathered.b+.18*trees;
  float away=smoothstep(990.,3150.,length(p));
  farm=mix(farm,vec3(.119,.148,.061),.75*away);
  return farm*(uSunColor*.38+uSkyColor*.46);
}
`;
