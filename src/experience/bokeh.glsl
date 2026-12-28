// Gather after the display pass so lighting, screen-space reflections and
// inked outlines all follow the same lens. The sharp focal plane bypasses
// the gather entirely. This program only runs with the aperture open.
in vec2 vUv;
layout(location=0) out vec4 frag;
uniform sampler2D tPicture,tPlane;
uniform highp sampler2D tDepth;
uniform vec2 pixel,focal;
uniform float focus,blur,nearClip,farClip;
uniform bool eyeFocus;
uniform int discSamples;
float metres(vec2 uv){
  return nearClip/max(.0000001,1.-texture(tDepth,uv).r*(1.-nearClip/farClip));
}
void main(){
  vec3 src=texture(tPicture,vUv).rgb;
  float plane=focus;
  if(eyeFocus){
    vec2 d=texelFetch(tPlane,ivec2(0),0).rg;
    plane=dot(d,vec2(256.,1.))*(255.*60./65535.);
  }
  float z=metres(vUv);
  float band=.039+.005*plane;
  float thinLens=max(0.,abs(z-plane)-band)/max(z,.24);
  float sensor=clamp(.020/max(pixel.x,pixel.y),6.,26.);
  float r=blur*sensor*clamp(focal.y*.52,.65,1.32)*min(thinLens,1.);
  if(r<.48){frag=vec4(src,1.);return;}
  // A sunflower disc gives a round highlight even at the low sample count.
  // Reconstruct in approximate linear light to keep glints and lamps bright.
  int samples=min(discSamples,12+int(r*3.5));
  vec3 sum=src*src;
  float total=1.;
  vec2 rot=vec2(.997,.0774);
  float farSide=sign(z-plane);
  float margin=band+.013*plane;
  for(int j=0;j<48;j++){
    if(j>=samples)break;
    float fraction=(float(j)+.5)/float(samples);
    vec2 uv=vUv+rot*pixel*(r*sqrt(fraction));
    float other=metres(uv);
    // Reject the opposite side of the focal plane. Protect hair and lashes
    // even where they are no more than one pixel wide against a bright sky.
    float valid=smoothstep(.0,margin,farSide*(other-plane)-band);
    // Keep a slightly defocused elbow from blooming outward across a
    // distant wall, even though both surfaces lie beyond the eye plane.
    if(farSide>0.)valid*=smoothstep(.2,.73,(other-plane)/clamp(z-plane,.22,1.89));
    vec3 c=texture(tPicture,uv).rgb;
    float glint=smoothstep(.63,1.,dot(c,vec3(.25,.65,.10)));
    float weight=valid*(1.+1.24*glint*glint);
    sum+=weight*c*c;
    total+=weight;
    rot=mat2(-.737369,.675490,-.675490,-.737369)*rot;
  }
  frag=vec4(mix(src,sqrt(max(sum/total,vec3(0.))),smoothstep(.48,1.75,r)),1.);
}
