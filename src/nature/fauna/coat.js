import {ShaderMaterial,GLSL3,DoubleSide,DataTexture,LinearMipmapLinearFilter,LinearFilter,RepeatWrapping} from 'three';
import {seed} from './math.js';
import {fan,plumage} from './feathers.js';
import {COMMON} from '../../lib/glsl.js';

const vertex=/* glsl */`
uniform highp sampler2D tPose;
uniform float uTrainClock,uCoverts;
in vec3 aSkin, aDetail;
in vec4 aPaint,aAnimal;
out vec3 vWorld,vNormal,vBind,vRestN,vTint,vDetail;
flat out int vPart;
flat out vec3 vAnimal;
mat3x4 bone(int id,int row){
  int x=id*3;
  return mat3x4(texelFetch(tPose,ivec2(x,row),0),texelFetch(tPose,ivec2(x+1,row),0),
    texelFetch(tPose,ivec2(x+2,row),0));
}
void main(){
  // Skip the pose lookups for coverts hidden on the hen or beneath
  // a resting train. Each feather has a consistent value at every corner.
  float moult=.921-mod(aPaint.z,2.)+.068*aDetail.z;
  if(aPaint.w==10. && (aAnimal.y>6.5 || moult>uCoverts || (aPaint.z>1.499&&aAnimal.z<.036))){
    gl_Position=vec4(2.,2.,2.,1.);
    return;
  }
  int row=int(aAnimal.x);
  mat3x4 skin=bone(int(aSkin.x),row);
  if(aSkin.z>0.)skin=skin*(1.-aSkin.z)+bone(int(aSkin.y),row)*aSkin.z;
  vec3 p=position;
  vPart=int(aPaint.w);
  vAnimal=aAnimal.yzw;
  vBind=position;
  vRestN=normal;
  vTint=aPaint.xyz;
  vDetail=aDetail;
  if(vPart==3){
    p.y=mix(p.y,.590,aAnimal.z*.97);
    p.z*=1.-.22*aAnimal.z;
  }
  vec3 q=vec4(p,1.)*skin;
  vec3 n=vec4(normal,0.)*skin;
  ${fan}
  vec4 world=instanceMatrix*vec4(q,1.);
  vWorld=world.xyz;
  vNormal=normalize(mat3(instanceMatrix)*n);
  gl_Position=projectionMatrix*viewMatrix*world;
}
`;

const fragment=/* glsl */`
${COMMON}
uniform sampler2D tStrands;
uniform float uCoverts;
in vec3 vWorld,vNormal,vBind,vRestN,vTint,vDetail;
flat in int vPart;
flat in vec3 vAnimal;
layout(location=0) out vec4 outC;
float film(vec2 st){return fract(52.982*.98*fract(dot(st,vec2(.06711056,.00583715))));}
// A chest blaze, mask and boot lengths are defined on the reference skin,
// keeping fur and patches in place as the joints turn.
vec3 coat(int code,vec3 p,float mottling){
  float lateral=abs(p.z);
  bool ebony=code<2;
  vec3 dye=code==0?vec3(.039,.036,.035):code==1?vec3(.044,.039,.032):
    code==2?vec3(.483,.205,.061):code==3?vec3(.278,.095,.028):
    code==4?vec3(.622,.335,.123):vec3(.412,.259,.136);
  float crown=smoothstep(.425,.571,p.y)*(1.-smoothstep(.228,.31,p.x));
  dye*=1.-crown*vec3(.29,.25,.19);
  if(vPart==1){
    float tip=smoothstep(.93,.975,vDetail.x+mottling*.022);
    return mix(dye,vec3(.67,.623,.518),tip*((code==0||code==2||code==5)?1.:0.));
  }
  if(code==3 || code==5){
    float saddle=1.-smoothstep(.67,1.27,length((p.xy-vec2(-.058,.516))*vec2(4.8,6.7))+.23*mottling);
    dye=mix(dye,vec3(.033,.022,.019),saddle*(code==3?.92:.62));
  }
  float muzzle=length((p-vec3(.416,.548,0.))*vec3(11.,22.,14.));
  float face=smoothstep(.51,.83,muzzle+.046*mottling);
  dye*=mix(vec3(.094,.136,.2),vec3(1.),mix(face,1.,ebony?.76:.09));
  float cheek=length((abs(p)-vec3(.317,.605,.053))*vec3(35.,83.,72.));
  dye*=1.+(1.-smoothstep(.17,1.,cheek))*.69;
  float dark=length((abs(p)-vec3(.333,.589,.05))*vec3(31.,47.,43.));
  dye*=.49+.51*smoothstep(.53,.98,dark);
  float trim=code==0?.011:code==1?.021:code==2?.061:code==4?.053:.037;
  float apron=1.-smoothstep(trim,trim+.014,lateral+.017*mottling+.114*abs(p.y-.4));
  apron*=smoothstep(.162,.239,p.x)*smoothstep(.276,.341,p.y)*(1.-smoothstep(.431,.538,p.y));
  float socks=code==1?.082:code==2?.132:code==4?.092:code==5?.117:.016;
  float boot=1.-smoothstep(socks-.01,socks+.006,p.y+.026*mottling+(p.z>0.?.019:0.)+(p.x>0.?.012:0.));
  if(code==3||code==0)boot=0.;
  float star=code==2?smoothstep(.578,.596,p.y)*(1.-smoothstep(.004,.011,lateral+.008*mottling))*smoothstep(.301,.332,p.x):0.;
  float bib=code==4?1.-smoothstep(.263,.354,p.y+mottling*.06):0.;
  dye=mix(dye,vec3(.722,.671,.579),max(star,max(apron,max(boot,bib*.44))));
  return dye;
}

void main(){
  if(vAnimal.z<.999 && film(gl_FragCoord.xy)>vAnimal.z)discard;
  vec3 V=normalize(cameraPosition-vWorld);
  vec3 N=normalize(vNormal)*(gl_FrontFacing?1.:-1.);
  float d=length(cameraPosition-vWorld),close=1.-smoothstep(3.,13.,d);
  int code=int(vAnimal.x+.5);
  bool dog=code<=5;
  vec3 albedo=vTint;
  float sheen=.031,shine=0.,rough=23.;
  float ao=.64+.36*smoothstep(0.,.108,vWorld.y);
  float facing=clamp(dot(V,N),0.,1.);
  float rim=pow(1.-facing,2.7);
  if(dog){
    bool hair=vPart<=1 || vPart==5;
    if(hair){
      vec3 p=vBind;
      // Following a single projection across the chest pinches the hair
      // into a chevron. Cross the two comb directions in bind space.
      float front=smoothstep(.13,.81,abs(vRestN.x));
      vec2 slope=p.xy+vec2(.26,.43)*p.z;
      vec3 grain=texture(tNoise,slope*vec2(3.09,3.83)).rgb;
      float noise=grain.g+grain.b-.96;
      vec2 shoulder=vec2(p.x-.25*p.y,p.y+.35*p.z+.003*sin(p.x*81.));
      vec2 brisket=vec2(p.y+.23*p.x,p.z+.19*p.x+.002*cos(p.y*107.));
      float flank=smoothstep(.139,.292,p.y);
      shoulder=mix(vec2(-p.y,p.x+.35*p.z),shoulder,flank);
      vec2 drift=.0018*(grain.rg-.5);
      float body=smoothstep(.23,.33,p.y)*(1.-smoothstep(.235,.299,p.x));
      albedo=vPart==5?albedo*(code<2?.27:.61):coat(code,p,noise)*albedo;
      // Shoulder strokes run down the legs, switching to the other
      // projection across the brisket. Both follow the resting skin.
      vec3 fur=albedo;
      if(uCastInk<1.){
        vec2 fibres=mix(texture(tStrands,(shoulder+drift)*3.57).gb,
                        texture(tStrands,(brisket+drift)*4.32).gb,front);
        float tooth=dot(fibres-.5,vec2(.87,.81))*close;
        albedo*=1.+.085*noise+.388*tooth;
        N=normalize(N+vec3(.019*noise,.149*tooth,.05*(grain.r-.51))*uRealism*(1.-uCastInk));
      }
      if(uCastInk>0.){
        float curl=mix(texture(tStrokes,shoulder*vec2(.96,1.81)).g,
                       texture(tStrokes,brisket*vec2(1.58,1.14)).g,front);
        float tip=smoothstep(.59,.742,curl+.12*noise);
        vec3 fleck=fur*(1.+(.22*tip-.08*smoothstep(.56,.77,1.-curl))*close);
        albedo=mix(albedo,fleck,uCastInk);
      }
      ao*=1.-.26*body*(1.-smoothstep(.30,.42,p.y));
      sheen=.132;shine=.019;
    }else if(vPart==3||vPart==4){
      rough=vPart==3?93.:60.;
      shine=vPart==3?.196:.041;sheen=.012;
    }
  }
  ${plumage}
  float wet=uWet*clamp(.65+.35*N.y,0.,1.);
  albedo*=1.-.18*wet;
  float sky=clamp(.5+.5*N.y,0.,1.);
  float direct=clamp(.85*dot(N,uSunDir)+.15,0.,1.);
  float open=sunAt(vWorld);
  float hard=pow(max(0.,dot(N,normalize(V+uSunDir))),rough+wet*16.);
  vec3 ambient=mix(uBounceColor,uSkyColor,.25+sky*.75);
  vec3 lamps=lampsAt(vWorld.xz,vWorld.y,N);
  vec3 light=ambient*ao+lamps+vec3(.036+.026*uNight);
  light+=uSunColor*open*direct*.62;
  vec3 col=albedo*light;
  col+=open*uSunColor*(hard*(shine+.014*wet)+sheen*rim*.14)*(.27+.73*direct);
  col+=uSkyColor*rim*(sheen*.43+.033*wet);
  col=mix(col,(floor(light*6.)+.3)*albedo/6.,(1.-uRealism)*.57);
  if(uCastInk>0.){
    float lightSide=smoothstep(.178,.321,direct);
    float top=smoothstep(.66,.84,direct);
    float upward=smoothstep(.31,.67,sky);
    vec3 shade=mix(uBounceColor*.87,uSkyColor*.92,.27+.67*upward);
    vec3 key=uSunColor*open*(.334*lightSide+.168*direct+.102*top);
    vec3 wash=albedo*(shade*ao+lamps+key);
    // A cool, narrow sky reflection gives a dark coat a readable
    // brow and muzzle even under trees. Keep it inside the contour.
    float edge=smoothstep(.23,.85,rim)*(.45+.55*upward);
    float dark=1.-smoothstep(.038,.243,albedo.g);
    vec3 fill=(.035+.12*upward)*albedo;
    fill+=vec3(.022,.028,.042)*dark*(.33+.67*upward)*ao;
    fill+=vec3(.063,.073,.097)*edge;
    fill+=vec3(.115,.083,.053)*edge*lightSide*open*(1.-uNight);
    if(dog&&vPart==3){
      // The iris, pupil and white catchlight are separate geometry.
      fill=albedo*vec3(1.12,.89,.64)*(.58+.32*upward);
    }
    wash+=fill*(1.-.43*uNight)/max(.08,uEye);
    wash+=open*uSunColor*smoothstep(.58,.87,hard)*shine*.86;
    col=mix(col,wash,uCastInk);
  }
  outC=vec4(applyFog(max(col,vec3(0.)),vWorld),.39);
}
`;

export function coatMaterial(field,palette){
  const data=new Uint8Array(128*128*4);
  const rand=seed(19486156);
  for(let i=0;i<data.length;i++)data[i]=Math.floor(rand()*256);
  // Red and alpha retain the grain of individual feather barbs. Green
  // holds a short, dense undercoat. Blue carries the longer guard hairs.
  // Tile the fibres across both edges before generating mip levels.
  for(let y=0;y<128;y++){
    for(let x=0;x<128;x++){
      const pos=4*(128*y+x);
      let base=0,guard=0;
      for(let k=-5;k<=5;k++){
        const a=4*(128*y+((x+k)&127));
        base+=(data[a]-127.5)*Math.max(0,4-Math.abs(k));
        guard+=data[a+3]-127.5;
      }
      data[pos+1]=Math.max(0,Math.min(255,128+base*.104));
      data[pos+2]=Math.max(0,Math.min(255,128+guard*.218));
    }
  }
  const strands=new DataTexture(data,128,128);
  strands.magFilter=LinearFilter;
  strands.minFilter=LinearMipmapLinearFilter;
  strands.wrapS=strands.wrapT=RepeatWrapping;
  strands.generateMipmaps=strands.needsUpdate=true;
  return new ShaderMaterial({name:'Guard hairs and coverts',glslVersion:GLSL3,
    vertexShader:vertex,fragmentShader:fragment,side:DoubleSide,
    uniforms:{...field.uniforms,tPose:{value:palette},tStrands:{value:strands},uTrainClock:{value:0},uCoverts:{value:1}}});
}
