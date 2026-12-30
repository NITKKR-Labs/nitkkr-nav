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
uniform float dust,uCastInk;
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
  vec4 surface=texture(tHdr,uv);
  vec3 albedo=surface.rgb;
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
  // At portrait range a half-resolution AO pixel can span an eye or a
  // finger. Students carry local occlusion in their materials. Keep full
  // contact shadows on the floor, even directly beneath their shoes.
  float figure=1.-smoothstep(.001,.004,abs(surface.a-.375));
  scale*=1.-.73*figure*(1.-smoothstep(3.,11.,-p.z));
  // A screen-space sample spans several unrelated blades or leaves.
  // Use the local occlusion painted into the roots and crowns.
  float plant=1.-smoothstep(.001,.004,abs(surface.a-.984375));
  scale*=1.-.86*plant;
  float occlusion=(1.-exp(-(3.71*o+5.12*contacts)/float(taps)))*ao;
  occlusion=min(.875,occlusion);
  return scale*(-min(albedo,vec3(.74))*occlusion + bounce*reflected/float(taps)*(.094+min(albedo,vec3(.85))*.6));
}
vec3 air(vec3 p,float h) {
  // Integrate single scattering in a shallow, humid layer, stopping at
  // the first surface. In backlit views the scattering peaks toward the sun.
  vec3 path=toWorld*p;
  float distanceToSurface=length(path);
  vec3 direction=path/distanceToSurface;
  float end=min(distanceToSurface,76.);
  float cosine=dot(direction,uSunDir);
  float sun=smoothstep(.005,.14,uSunDir.y)*(1.-smoothstep(.15,.865,uCloudiness))*(1.-uNight);
  // High overhead views use only the larger-scale atmospheric perspective.
  sun*=1.-smoothstep(21.,45.,uCamPos.y);
  if(sun<.002)return vec3(0.);
  // Henyey–Greenstein, g = 0.60, with a diffuse lobe.
  float mie=1.36-1.2*cosine;
  float phase=.012+.051*inversesqrt(mie*mie*mie);
  float attenuation=mix(.036,.075,dust)+max(0.,direction.y)*.126;
  float density=exp(-.126*max(0.,uCamPos.y-2.));
  bool descending=uCamPos.y>2.&&direction.y<0.;
  float opacity=1.-exp(-end*attenuation);
  // Spend extra taps only near the forward peak, where leaf gaps matter.
  // A fractional final step avoids rings as the budget varies across the view.
  float samples=mix(taps>10?10.:taps<6?4.:6.,taps>10?24.:taps<6?8.:16.,smoothstep(.47,.965,cosine));
  vec3 origin=(uCloseProject*vec4(uCamPos,1.)).xyz*.5+.5;
  vec3 ray=(uCloseProject*vec4(direction,0.)).xyz*.5;
  vec2 slope=uSunDir.xz/max(.05,uSunDir.y);
  vec2 uv0=(uCamPos.xz-uExtentMin-uCamPos.y*slope)*uExtentInv;
  vec2 duv=(direction.xz-direction.y*slope)*uExtentInv;
  // Invert the exponential extinction CDF. This concentrates samples in
  // nearby air even on sky rays. For descending paths, apply the height
  // falloff separately so density saturates as we approach the ground.
  float integral=0.,gaps=0.;
  float localWeight=smoothstep(.035,.12,uSunDir.y);
  for(int i=0;i<24;i++){
    float stepWeight=clamp(samples-float(i),0.,1.);
    if(stepWeight<=0.)break;
    float jitter=.25+.5*fract(h+float(i)*.41421356);
    float u=(float(i)+jitter*stepWeight)/samples;
    float t=-log(max(.00001,1.-opacity*u))/attenuation;
    float y=uCamPos.y+direction.y*t;
    float rho=stepWeight*(descending?exp(-.126*max(0.,y-2.)):density);
    // The campus map gives broad crown coverage (red) and an occluder
    // height (blue). Only a lit sample in the detailed near shadow map
    // can reveal a shaft of light passing through that crown.
    vec3 mask=texture(tShade,uv0+duv*t).rgb;
    float built=smoothstep(y+.4,y+1.5,mask.b*64.);
    float tree=mask.r*(1.-smoothstep(7.,17.,y));
    float clear=1.-max(tree,built);
    vec3 d=origin+ray*t;
    float edge=max(abs(.5-d.x),abs(.5-d.y));
    if(uCloseLight.x>0. && edge<.494 && d.z>.002 && d.z<.998){
      float local=texture(tCloseLight,d);
      float weight=(1.-smoothstep(.346,.494,edge))*localWeight;
      clear=mix(clear,local,weight);
      gaps+=rho*tree*weight*local;
    }
    integral+=rho*clear;
  }
  float lit=integral/samples,gap=gaps/samples;
  float volume=opacity/attenuation;
  float throughLeaves=gap*(.47+1.12*smoothstep(.10,.68,gap));
  // Keep separate values for the near, middle and distant planes.
  // Dense sunward haze easily erases the first row of buildings at
  // golden hour. Preserve the actual gaps where sunlight reaches a path.
  float nearPlane=1.-smoothstep(18.,73.,distanceToSurface);
  // Keep the shafts through foliage. A second full layer of light in
  // open air would flatten the treeline against the bright sky.
  float openAir=(.273+.187*uCloudiness)*lit*smoothstep(.115,.86,lit);
  float energy=volume*(openAir*(1.-.67*uCastInk*nearPlane)+throughLeaves);
  vec3 light=uSunColor * phase * sun * shafts * (.014+dust*.023)*energy;
  // Roll off bright shafts without clipping the warm channels separately.
  return light/(1.+1.63*light.g);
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
