// Screen space diffuse occlusion, a small amount of reflected irradiance,
// and world-space integration of the light falling through the canopy.
// The camera looks down -Z in view coordinates. The far clip is 40 km.
in vec2 vUv;
layout(location=0) out vec4 indirect;
uniform highp sampler2D tDepth,tIndoor;
uniform mat4 roomProjection;
uniform sampler2D tHdr,tShade;
uniform highp sampler2DShadow tCloseLight;
uniform mat4 uCloseProject;
uniform vec3 uCloseLight;
uniform vec2 pixel,focal,uExtentMin,lensCentre;
uniform mat3 toWorld;
uniform float nearClip,farClip,uExtentInv;
uniform vec3 uCamPos,uSunDir,uSunColor;
uniform float uCloudiness,uNight,uWet,shafts,bounce,ao,indoors;
uniform float dust;
uniform int taps;

float depth(vec2 uv) {
  return nearClip / max(1e-7,1.-texture(tDepth,uv).r*(1.-nearClip/farClip));
}
vec3 view(vec2 uv) {
  return vec3((uv-lensCentre)*2./focal,-1.) * depth(uv);
}
float noise(vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(.06711056,.00583715))));
}
vec3 hemi(vec3 p,vec2 uv,float h) {
  // Shorter of forward and backward derivatives on each axis. This prevents
  // an edge at a door reveal darkening the entire room behind it.
  vec3 dx=view(uv+vec2(pixel.x,0.))-p, bx=p-view(uv-vec2(pixel.x,0.));
  vec3 dy=view(uv+vec2(0.,pixel.y))-p, by=p-view(uv-vec2(0.,pixel.y));
  vec3 n=normalize(cross(abs(dx.z)<abs(bx.z)?dx:bx,abs(dy.z)<abs(by.z)?dy:by));
  n=dot(n,p)>0.?-n:n;
  vec3 albedo=texture(tHdr,uv).rgb;
  float o=0.,contacts=0.;
  vec3 reflected=vec3(0.);
  vec2 pattern=vec2(cos(6.283*h),sin(6.283*h));
  float radius=clamp(.32-.066*p.z,.38,3.25);
  vec2 disk=clamp(.43 * radius / -p.z,.0001,.13)*focal;
  for(int i=0;i<16;i++){
    if(i>=taps) break;
    float j=(float(i)+.55)/float(taps);
    vec2 q=uv+pattern*(disk*j*j+pixel*2.1);
    vec3 diff=view(q)-p;
    float r2=dot(diff,diff);
    float cosA=dot(diff,n)*inversesqrt(max(.000001,r2));
    float k=max(cosA-.092,0.) * max(0.,1.-r2/(radius*radius));
    k*=smoothstep(.0001,.0008,r2);
    o+=k;
    float scale=min(.71,.052-p.z*.031);
    contacts+=k*(1.-smoothstep(.0,scale*scale,r2));
    if(bounce>0.) reflected+=min(texture(tHdr,q).rgb,vec3(1.6))*k;
    pattern=mat2(-.73737,.67549,-.67549,-.73737)*pattern;
  }
  float scale=1.-smoothstep(32.,95.,-p.z);
  float occlusion=(1.-exp(-(3.71*o+5.12*contacts)/float(taps)))*ao;
  occlusion=min(.875,occlusion);
  return scale*(-min(albedo,vec3(.74))*occlusion + bounce*reflected/float(taps)*(.094+min(albedo,vec3(.85))*.6));
}
vec3 air(vec3 p,float h) {
  vec3 world=toWorld*p;
  float distanceToSurface=length(world);
  vec3 direction=world/distanceToSurface;
  float lengthInAir=min(distanceToSurface,120.);
  float cosA=dot(direction,uSunDir);
  float phase=.035+.065*max(cosA,0.)+.23*pow(max(0.,cosA),6.)+.56*pow(max(0.,cosA),47.);
  float integral=0., density=0.;
  float fog=mix(.024,.063,dust);
  int samples=taps>10?24:10;
  vec3 origin=(uCloseProject*vec4(uCamPos,1.)).xyz*.5+.5;
  vec3 ray=(uCloseProject*vec4(direction,0.)).xyz*.5;
  // Quadratic spacing leaves enough resolution for the first few metres.
  for(int i=0;i<24;i++){
    if(i>=samples) break;
    float s=(float(i)+h)/float(samples);
    float t=lengthInAir*s*s;
    vec3 w=uCamPos+direction*t;
    vec2 q=w.xz-uSunDir.xz*max(0.,w.y)/max(uSunDir.y,.12);
    vec3 occult=texture(tShade,(q-uExtentMin)*uExtentInv).rgb;
    float transmission=smoothstep(w.y+.4,w.y+1.5,occult.b*64.);
    float shade=max(transmission,clamp(occult.r*1.66,0.,1.)*(1.-smoothstep(7.,17.,w.y)));
    // The cached depth field retains railings, window voids and
    // individual branches even when they are outside the camera frustum.
    vec3 d=origin+ray*t;
    float border=max(abs(.5-d.x),abs(.5-d.y));
    if (uCloseLight.x>0. && border<.498 && d.z<1.) {
      float thru=texture(tCloseLight,d);
      shade=mix(1.-thru,shade,smoothstep(.39,.498,border));
    }
    float volume=2.*lengthInAir*s/float(samples)*exp(-t*fog-.13*max(w.y-2.,0.));
    integral+=volume*(1.-shade);
    density+=volume;
  }
  float energy=max(0.,integral-.305*density);
  float sun=smoothstep(.005,.14,uSunDir.y)*(1.-.84*uCloudiness)*(1.-uNight);
  return energy * uSunColor * phase * sun * shafts * (.012+dust*.023);
}
// Airborne dust is lit only along paths through a window or a grille.
// The occlusion map comes from the active room's real window geometry.
vec3 motes(vec3 p,float h){
  vec3 dir=toWorld*normalize(p);
  float lengthInAir=min(length(p),29.);
  vec3 origin=(roomProjection*vec4(uCamPos,1.)).xyz*.5+.5;
  vec3 rayDir=(roomProjection*vec4(dir,0.)).xyz*.5;
  float sum=0.;
  int steps=taps>10?24:12;
  for(int i=0;i<24;i++){
    if(i>=steps)break;
    float t=lengthInAir*(h+float(i))/float(steps);
    vec3 point=origin+rayDir*t;
    float m=step(.0,min(min(point.x,point.y),min(1.-point.x,1.-point.y)));
    float d=texture(tIndoor,point.xy).r;
    sum+=smoothstep(point.z-.00029,point.z+.00018,d)*m*exp(-t*.15);
  }
  float phase=pow(max(.0,dot(uSunDir,dir)),6.);
  float rho=(.0031+.027*phase)*lengthInAir/float(steps);
  return uSunColor*sum*rho*(1.-uNight)*shafts*(.85+.7*dust);
}
void main() {
  vec2 uv=(floor(vUv/pixel)+.5)*pixel;
  float h=noise(gl_FragCoord.xy);
  vec3 p=view(uv);
  vec3 light=vec3(0.);
  if(-p.z<96. && ao+bounce>.01)
    light=hemi(p,uv,h);
  if(shafts>.01 && indoors<.5 && uNight<.95)
    light+=air(p,h);
  if(shafts>.01 && indoors>.5 && uNight<.95)light+=motes(p,h);
  indirect=vec4(clamp(light,vec3(-1.),vec3(3.)),min(-p.z,500.));
}
