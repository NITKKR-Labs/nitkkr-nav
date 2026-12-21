// Evaluate visibility across the apparent disc once. Intervening
// railings and leaf gaps can leave part of the disc visible at sunset.
out vec4 result;
uniform highp sampler2D tDepth;
uniform vec3 uSunDir;
uniform vec2 focal,lensCentre;
uniform mat3 toWorld;
uniform float uNight,uCloudiness;
void main(){
  vec3 v=transpose(toWorld)*uSunDir;
  result=vec4(0.);
  if(v.z>-.04 || uNight>.1 || uCloudiness>.96)return;
  vec2 centre=lensCentre-.5*focal*v.xy/v.z;
  float edge=max(abs(.5-centre.x),abs(.5-centre.y));
  if(edge>.516)return;
  vec2 offset=vec2(1.,0.);
  vec2 stretch=vec2(.00394)*focal/(-v.z);
  float count=0.;
  for(int i=0;i<48;i++) {
    vec2 uv=centre+offset*sqrt((float(i)+.29)/48.)*stretch;
    offset=mat2(-.73737,.67549,-.67549,-.73737)*offset;
    count+=step(.9999999,texture(tDepth,uv).r);
  }
  float k=count/48.*(1.-smoothstep(.434,.516,edge));
  k*=smoothstep(.012,.106,uSunDir.y)*(1.-smoothstep(.125,.96,uCloudiness));
  result=vec4(centre,k,1.);
}
