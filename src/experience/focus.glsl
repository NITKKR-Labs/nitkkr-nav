// One texel per photograph. Test the projected eye positions against scene
// depth so a face on the other side of a wall can never pull focus.
layout(location=0) out vec4 hit;
uniform int eyeCount;
uniform vec4 eyes[8];
uniform highp sampler2D tDepth;
uniform float nearClip,farClip;
float metres(vec2 uv){
  return nearClip/max(.0000001,1.-texture(tDepth,uv).r*(1.-nearClip/farClip));
}
void main(){
  float z=metres(vec2(.5));
  bool locked=false;
  for(int i=0;i<8;i++){
    if(i>=eyeCount)break;
    vec3 e=eyes[i].xyz;
    float surface=metres(e.xy);
    if(abs(surface-e.z)<.047+.004*e.z){
      z=e.z;
      locked=true;
      break;
    }
  }
  // Store in two bytes to work with non-floating-point render targets too.
  float d=floor(clamp(z,.3,60.)*(65535./60.)+.5);
  hit=vec4(floor(d/256.)/255.,mod(d,256.)/255.,float(locked),1.);
}
