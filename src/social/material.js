import {ShaderMaterial,GLSL3} from 'three';
import {COMMON} from '../lib/glsl.js';
import {castMaterial} from './ink/studio.js';

const bikeVertex=/* glsl */ `
in float aFork,aPart;
in vec4 aTone,aTraits;
out vec3 vWorld,vNormal;
flat out int kind,features;
mat2 revolve(float phase){
  float s=sin(phase),c=cos(phase);
  return mat2(c,s,-s,c);
}
vec3 swivel(vec3 p,float phase){
  vec3 axis=normalize(vec3(0.,.53,-.132));
  return p*cos(phase)+sin(phase)*cross(axis,p)+axis*dot(axis,p)*(1.-cos(phase));
}
void main(){
  kind=int(aPart+.5);
  features=int(aTraits.y+.5);
  vec3 p=position,n=normal;
  if(kind==20||kind==28){
    vec2 hub=vec2(.34,p.z>0.?.622:-.453);
    mat2 wheel=revolve(aTraits.w);
    p.yz=hub+wheel*(p.yz-hub);
    n.yz=wheel*n.yz;
  }else if(kind==22||kind==23){
    mat2 crank=revolve(aTraits.x);
    vec2 pivot=vec2(.324,.022);
    if(kind==22){p.yz=pivot+crank*(p.yz-pivot);n.yz=crank*n.yz;}
    else{
      vec2 delta=vec2(.163*sign(p.x),0.);
      p.yz+=crank*delta-delta;
    }
  }
  if(aFork>.5){
    vec3 pivot=vec3(0.,.34,.622);
    p=swivel(p-pivot,aTone.w)+pivot;
    n=swivel(n,aTone.w);
  }
  mat4 world=modelMatrix*instanceMatrix;
  vWorld=(world*vec4(p,1.)).xyz;
  vNormal=mat3(world)*n;
  gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
}`;

const bikeFragment=COMMON+/* glsl */ `
in vec3 vWorld,vNormal;
flat in int kind,features;
out vec4 outC;
void main(){
  vec3 n=normalize(vNormal),v=normalize(cameraPosition-vWorld);
  vec3 key=normalize(mix(uSunDir,vec3(-.33,.72,.65),uNight));
  float light=dot(n,key);
  vec3 cyan=vec3(.053,.627,.641),rubber=vec3(.093,.077,.127);
  vec3 c=kind==18?cyan:kind==19?rubber:kind==23?vec3(.941,.487,.109):
    kind==28?vec3(.973,.74,.083):vec3(.693,.764,.823);
  c*=mix(vec3(.429,.46,.631),vec3(1.),smoothstep(-.14,-.08,light));
  if(kind==9||kind==18)c=mix(c,vec3(.996,.952,.831),.775*smoothstep(.89,.96,dot(n,normalize(v+key))));
  c=mix(rubber,c,smoothstep(.038,.175,dot(n,v)));
  vec3 lum=pow(c,vec3(2.15))*mix(.71+.33*sunAt(vWorld),.35,uNight)+.006;
  if(kind==21)lum=vec3(1.,.018,.003)*((features&128)!=0?4.:.68+1.32*uNight);
  if(kind==27)lum=vec3(1.,.944,.726)*(.74+4.*uNight);
  if(kind==28)lum+=vec3(.509,.207,.014)*uNight;
  outC=vec4(applyFog(lum/max(.07,uEye),vWorld),.375);
}`;

export function peopleMaterial(field,texture,bike=false,portrait=false) {
  if(!bike)return castMaterial(field,texture,portrait);
  return new ShaderMaterial({name:'Campus bicycle',glslVersion:GLSL3,
    vertexShader:bikeVertex,fragmentShader:bikeFragment,uniforms:field.uniforms});
}
