// All colours here are art-directed display swatches. Lighting is applied
// in broad regions, then the completed drawing is mapped into the scene.
export const cloth=/* glsl */ `
vec3 denimCode(int dye){
  if(dye==0)return vec3(.313,.427,.621);
  if(dye==1)return vec3(.529,.676,.793);
  if(dye==2)return vec3(.185,.191,.308);
  if(dye==3)return vec3(.332,.383,.292);
  if(dye==4)return vec3(.737,.544,.341);
  if(dye==5)return vec3(.996,.916,.781);
  if(dye==6)return vec3(.383,.243,.311);
  return vec3(.481,.522,.617);
}
float seamInk(float d,float r,float aa){return edgeInk(abs(d)-r,aa);}
// A fold loaded at one end, tapering into the cloth. Work in the garment
// pattern so the creases follow the animation, even at a grazing angle.
float foldInk(vec2 p,vec2 a,vec2 b,float width,float aa){
  vec2 h=b-a;
  float t=clamp(dot(p-a,h)/dot(h,h),0.,1.);
  float w=width*(1.-t*t)*smoothstep(0.,.205,t);
  return edgeInk(length(p-a-t*h)-w,aa)*min(1.,w/aa);
}
vec3 styleInk(vec3 p,vec3 skin,vec3 tint,float light){
  int f=int(vTraits.y+.5),shirt=(f>>13)&7,cut=(f>>17)&7,dye=(f>>20)&7;
  bool recital=vTraits.z== -1.,lady=(f&65536)!=0;
  int k=vPart;
  float x=abs(p.x),y=p.y,z=p.z;
  float aa=clamp(length(fwidth(p))*.41,.32,5.8);
  vec3 white=vec3(1.,.957,.829);
  vec3 ink=vec3(.095,.067,.107),navy=vec3(.113,.157,.249),teal=vec3(.102,.222,.247);
  vec3 amber=vec3(1.,.679,.069),trousers=denimCode(dye);
  vec3 shirtColor=pow(max(vTone.rgb,vec3(.001)),vec3(.45));
  vec3 clothLight=mix(vec3(.64,.614,.708),vec3(1.),light);
  int kit=int(vTone.w)>>7;
  if(kit>0&&(k==0||k==37||k==36||k==2||k==44||k==58||k==59||
      (k==1&&(kit&64)!=0&&x>706.)))return playingKit(p,shirtColor,skin,tint,clothLight,aa,kit);
  if(vFace.z==2.){
    if(k==36&&y<642.)return skin*tint;
    if(k==0||k==37||k==36)return mix(navy,shirtColor,smoothstep(57.,148.,x))*clothLight;
  }
  if(k==1){
    vec3 c=skin*tint;
    if(x<96.&&y>1490.){
      float shadow=smoothstep(1561.,1576.,y+.33*p.z-.0038*x*x+.095*p.x);
      c*=mix(vec3(1.),vec3(.56,.39,.425),shadow);
    }else if(x>745.){
      float nail=max((abs(vPen.x)-.56)*9.7,(abs(vPen.y-.884)-.062)*83.);
      float polish=edgeInk(nail,aa)*smoothstep(.47,.78,vPen.z);
      c=mix(c,mix(c,white,.38),polish);
      float joint=seamInk(vPen.y-.433,.013,aa*.012)+.57*seamInk(vPen.y-.716,.012,aa*.012);
      c*=1.-.125*joint*smoothstep(.24,.74,-vPen.z);
    }
    return c;
  }
  if(k==56)return mix(vec3(.571,.039,.207),vec3(.956,.121,.394),light);
  if(k==57||k==50||k==62)return mix(vec3(.574,.506,.539),white,light);
  if(k==13||k==34)return k==13?ink:navy;
  if(k==67){
    float line=y-1441.-.0031*x*x;
    float back=z<0.?1.:0.;
    float neck=line-54.*back;
    vec3 c=mix(vec3(.082,.061,.095),vec3(.16,.132,.165),light);
    c*=1.-.33*seamInk(y-1094.,3.2,aa);
    c=mix(c,skin*tint,smoothstep(-aa,aa,neck));
    float bone=seamInk(y-1497.+.157*(x-56.),1.1,aa)*smoothstep(7.,49.,x);
    if(z>35.)c=mix(c,skin*vec3(.7,.42,.391),bone);
    return mix(c,ink,seamInk(neck,1.92,aa));
  }
  if(k==66||k==68||k==45){
    vec3 blue=vec3(.408,.636,.853),bright=vec3(.81,.86,.915);
    float edge=k==66?min(vPen.x*411.,min(vPen.y,1.-vPen.y)*381.):
      min(min(vPen.x,1.-vPen.x),min(vPen.y,1.-vPen.y))*89.;
    vec3 c=blue*mix(vec3(.573,.643,.802),vec3(1.),light);
    if(k!=66)c=mix(c,bright,.12);
    if(k==66){
      c*=1.-.21*seamInk(y-1178.,1.3,aa);
      c*=1.-.33*seamInk(vPen.z-1.99,.012,aa*.005);
      if(z>0.){
        float rivet=length(vec2(x-88.,y-1169.));
        c=mix(c,ink,edgeInk(rivet-8.3,aa));
        c=mix(c,white,edgeInk(rivet-6.3,aa));
        c*=1.-.32*seamInk(x-129.-.037*(y-1311.),.93,aa);
      }
    }
    c=mix(c,bright,.93*seamInk(edge-5.,1.6,aa));
    c=mix(c,ink,.94*edgeInk(edge-2.11,aa));
    return c;
  }
  if(k==2||k==44||k==58||k==59){
    vec3 rubber=vec3(.987,.902,.773);
    vec3 blue=vec3(.132,.147,.256);
    vec3 c=k==58?blue:k==59?ink:k==44?white:rubber;
    if(recital){
      // Ivory mesh, suede overlays and a thin, wraparound running sole.
      vec3 suede=vec3(.676,.646,.553);
      vec3 gum=vec3(.722,.596,.361);
      float toe=smoothstep(82.,140.,z);
      float lip=1.-smoothstep(12.-aa,15.+aa,y-8.*toe);
      vec3 outsole=mix(gum,vec3(.746,.198,.209),toe);
      c=k==58?suede:k==59?outsole:k==44?white:mix(rubber,outsole,lip);
      if(k==58)c*=1.-.21*seamInk(y-42.-.17*abs(z-93.),1.2,aa);
    }
    if(k==2)c*=1.-(recital?.23:.59)*seamInk(y-22.,1.3,aa);
    if(k==44)c=mix(c,ink,.14*seamInk(z-69.,16.,aa));
    return c*clothLight;
  }
  if(k==36||k==42||k==43||k==47||k==46){
    vec3 c=trousers;
    if(k==46){
      c*=1.-.269*smoothstep(-.19,.01,vPen.z);
      c=mix(c,white,.714*seamInk(y-413.,5.,aa));
      c=mix(c,ink,.634*seamInk(y-434.,2.,aa));
      return c*clothLight;
    }
    if(cut==4&&vFace.z==0.&&k==36&&y<386.)return y<208.?white*clothLight:skin*tint;
    float shaded=1.-light;
    float hem=seamInk(y-1036.,1.35,aa);
    if(k==36){
      float seam=max(hem,seamInk(y-1069.,1.1,aa));
      float zip=seamInk(x-19.,1.22,aa)*smoothstep(927.,952.,y)*(1.-smoothstep(1035.,1038.,y));
      if(z>30.)seam=max(seam,max(zip,seamInk(x-2.1,1.4,aa)*smoothstep(866.,936.,y)));
      float outside=seamInk(z+19.+11.*sin(y*.01),1.77,aa)*smoothstep(112.,191.,x);
      seam=max(seam,.78*outside);
      float side=sign(p.x);
      vec2 q=vec2(x,y+.12*z+8.*side);
      float easeKnee=foldInk(q,vec2(28.,467.),vec2(150.+23.*side,511.),6.9,aa);
      easeKnee=max(easeKnee,foldInk(q,vec2(184.,524.-side*19.),vec2(99.,457.),4.2,aa));
      float cuff=foldInk(q,vec2(203.,221.),vec2(53.,161.-8.*side),7.5,aa);
      cuff=max(cuff,foldInk(q,vec2(42.,191.),vec2(147.,148.),5.4,aa));
      float wash=smoothstep(732.,857.,y)*(1.-smoothstep(890.,934.,y));
      c=mix(c,white,.064*wash*smoothstep(24.,103.,z));
      c=mix(c,ink,.53*seam);
      c=mix(c,ink,max(.258*easeKnee,.291*cuff));
    }else if(k==42){
      c*=vec3(.914,.946,.97);
      vec2 uv=vPen.xy;
      float edge=min(min(uv.x,1.-uv.x)*109.,(1.-uv.y)*101.);
      float top=uv.y*102.;
      float stitch=max(seamInk(edge-5.,1.24,aa),seamInk(top-8.,1.55,aa));
      c=mix(c,ink,.53*edgeInk(edge-2.35,aa));
      c=mix(c,white,.36*stitch*smoothstep(.4,.85,vPen.z));
    }
    else if(k==43)c*=.762;
    else if(k==47)c=mix(c,white,.116);
    if(y>981.&&!recital)c*=.873;
    if(cut==2)c=mix(c,white,.94*seamInk(z+11.,6.,aa)*smoothstep(137.,174.,x));
    return c*mix(vec3(1.),vec3(.665,.653,.744),shaded);
  }
  if(k==76){
    float hem=min(vPen.x,1.-vPen.x)*86.;
    return mix(ink,white,1.-edgeInk(min(hem,vPen.y*91.)-1.86,aa))*clothLight;
  }
  if(k==0||k==37||k==49){
    bool sleeve=k!=0;
    float u=sleeve?vPen.z:y;
    vec3 c=shirtColor;
    if(shirt==1){
      float h=sleeve?180.+u*.935:1530.-y+.18*p.x;
      float wide=abs(mod(h+20.,297.)-135.);
      c=mix(teal,amber,edgeInk(wide-71.,aa));
      if(k==0&&z>27.){
        float line=max(x-18.,1433.-y);
        c=mix(c,white,edgeInk(line,aa));
        c=mix(c,ink,edgeInk(length(vec2(p.x,y-1464.))-5.,aa));
        c=mix(c,ink,edgeInk(length(vec2(p.x,y-1496.))-4.,aa));
      }
    }else if(shirt==3){
      float stripe=sleeve?min(abs(u-347.),abs(u-373.)):abs(x-15.);
      if(sleeve)c=mix(c,white,edgeInk(stripe-6.5,aa));
      else if(z>25.){
        c=mix(c,ink,edgeInk(stripe-1.4,aa));
        float pin=length(vec2(p.x,mod(y-31.,86.)-43.));
        c=mix(c,ink,edgeInk(pin-8.3,aa));
        c=mix(c,white,edgeInk(pin-6.3,aa));
      }
    }else if(shirt==5){
      float band=min(abs(mod(p.x,65.)-31.),abs(mod(y,65.)-31.));
      c*=1.-.21*edgeInk(band-12.,aa);
      c=mix(c,white,.57*seamInk(band-11.,1.1,aa));
    }else if(shirt==7&&k==0&&z>0.){
      c=mix(white,c,smoothstep(51.,55.,x));
      c=mix(c,ink,seamInk(x-52.,2.,aa));
      c=mix(c,white,edgeInk(length(vec2(x-71.,mod(y,111.)-54.))-5.,aa));
    }else if(shirt==2){
      c=mix(c,white,edgeInk(abs(sleeve?u-364.:y-1413.)-14.,aa));
    }
    if(k==0){
      float neckline=y-1527.-.0041*x*x;
      if(z>6.){
        c=mix(c,ink,.76*seamInk(neckline+14.,2.1,aa));
        c=mix(c,ink,.77*seamInk(neckline+4.,1.5,aa));
      }
      c=mix(c,ink,.59*seamInk(vPen.z-982.,1.6,aa));
      vec2 q=vec2(x,y+.092*p.x-.042*z);
      float drape=foldInk(q,vec2(172.,992.),vec2(74.,1056.),7.3,aa);
      drape=max(drape,foldInk(q,vec2(162.,1130.),vec2(181.,1008.),6.6,aa));
      float underarm=foldInk(q,vec2(175.,1382.),vec2(89.,1248.),8.7,aa);
      c=mix(c,ink,.217*max(drape,underarm));
      c*=1.-.10*smoothstep(.79,.975,abs(vPen.x));
      if(shirt==6)c=mix(c,white,.139*seamInk(vPen.z-989.,1.65,aa));
    }else{
      c=mix(c,ink,.59*seamInk(u-372.,2.,aa));
      float tuck=foldInk(vec2(x,y),vec2(357.,1425.),vec2(245.,1491.),7.,aa);
      c=mix(c,ink,.232*tuck);
      if(k==49)c*=1.-.34*smoothstep(611.,616.,x);
    }
    return c*clothLight;
  }
  return otherInk(p,shirtColor,clothLight,aa);
}
`;
