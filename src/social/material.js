import {facePaint} from './face.js';
import * as T from 'three';
import {COMMON} from '../lib/glsl.js';
import {tailoring,bottoms} from './fits.js';
import {surfaces} from './fabric.js';
import {kitFit,kitPaint} from './football-kit.js';

// A row contains the palette of 65 joint matrices for one person. The near and far
// batches and the bicycle batches all reference the same wardrobe attributes.
const vertex = /* glsl */ `
#ifdef BIKE
in float aFork;
vec3 turnWheel(vec3 p, float a) {
  const vec3 axis=normalize(vec3(0.,.53,-.132));
  float c=cos(a);
  return p*c+cross(axis,p)*sin(a)+axis*(dot(axis,p)*(1.-c));
}
#else
uniform highp sampler2D tPeople;
in vec4 aJoints;
in vec4 aWeights;
mat4 joint(int index,int row){
  int x=index*4;
  return mat4(texelFetch(tPeople,ivec2(x,row),0),texelFetch(tPeople,ivec2(x+1,row),0),
              texelFetch(tPeople,ivec2(x+2,row),0),texelFetch(tPeople,ivec2(x+3,row),0));
}
${tailoring}
${kitFit}
#endif
in float aPart;
in vec4 aTraits;
in vec4 aTone;
in vec4 aFace;
in vec4 aFlow;
in vec4 aProfile;
out vec3 vPoint, vNormal, vBind;
flat out vec2 vProfile;
flat out vec4 vTraits, vTone, vFace;
flat out float vElevation;
flat out int vPart;
void main(){
  vPart=int(aPart+0.5);
  vBind=position;
  vTraits=aTraits;
  vTone=aTone;
  vFace=aFace;
  vProfile=aProfile.zw;
  vElevation=aFlow.w;
  vec3 p=position;
  vec3 n=normal;
#ifdef BIKE
  // x is the axle. The soles and cranks are driven by exactly the same phase.
  bool wheel=vPart==20 || vPart==28;
  if (wheel || vPart==22 || vPart==23) {
    float phase=wheel?aTraits.w:aTraits.x;
    vec2 centre=wheel?vec2(0.34,p.z>0.0?0.622:-0.453):vec2(0.324,0.022);
    mat2 spin=mat2(cos(phase),sin(phase),-sin(phase),cos(phase));
    if(vPart==23){
      vec2 lift=vec2(sign(p.x)*.163,0.);
      p.yz+=spin*lift-lift;
    }else{
      p.yz=centre + spin*(p.yz-centre);
      n.yz=spin*n.yz;
    }
  }
  if(aFork>0.5){
    const vec3 axle=vec3(0.,.34,.622);
    p=turnWheel(p-axle,vTone.w)+axle;
    n=turnWheel(n,vTone.w);
  }
#else
  int features=int(aTraits.y+0.5);
  int shirt=(features>>13)&7;
  int cut=(features>>17)&7;
  int hair=(features>>9)&15;
  bool pool=aFace.z>1.5;
  if(pool){hair=0;shirt=2;cut=2;}
  bool fem=(features&65536)!=0;
  bool umbrella=vPart>=24 && vPart<=26;
  bool ball=vPart==55;
  int strip=int(aTone.w)>>7;
  bool keeper=(strip&64)!=0;
  // Suppress the watch and the separate calf lining under the fitted
  // socks. Both are independent islands of the source mesh.
  bool hide=strip!=0&&(vPart==13||vPart==34||(vPart==1&&p.y<.5));
  if (hide||(ball?aFace.z>=0.:pool?hideInPool(vPart):vPart>=52) ||
      (!(keeper&&vPart==49)&&wrongFit(vPart,hair,shirt,cut,features))){
    gl_Position=vec4(2.0,2.0,2.0,1.0);return;
  }
  int row=int(aTraits.w+0.5);
  if(ball&&aFace.z< -3.5){
    mat4 hand=joint(int(aJoints.x),row);
    vec3 q=p*vec3(.135,.066,.167);
    q.y+=abs(q.z)*.237;
    q.x+=.003*sin(p.z*67.);
    p=(hand*vec4(vec3(-.845,1.452,-.031)+q*aFace.w,1.)).xyz;
    n=mat3(hand)*normalize(n*vec3(1.,2.,.81));
  }else if(ball){
    bool soccer=aFace.z< -2.;
    float angle=aFace.w*6.283185;
    mat2 spin=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
    p.yz=spin*p.yz;n.yz=spin*n.yz;
    p=soccer?p*.9+vec3(-.139,-2.-aFace.z,.339):p+vec3(-.394,-aFace.z,.347);
  }else if(vPart==46){
    drape(p,n,ivec4(aJoints),row);
  }else if (!umbrella) {
  p=fit(p,vPart,hair,shirt,cut,fem,aFace,aProfile);
  if(strip!=0){
    if(vPart==36)p=matchLeg(vBind,p,n,strip,fem);
    else if(vPart==2&&vBind.y>.124){
      // The original shoe has a tucked-in lining up to mid-calf.
      // Pull it inside the boot collar on both the sock and track cuts.
      p.xz=mix(vec2(sign(p.x)*.121,-.043),p.xz,.36);
      p.y=.114+.26*(p.y-.114);
    }else if(vPart==47){
      p.z+=.016;
      p.y=.073+(p.y-.079)*.646;
    }else if(vPart==37&&(strip&32)!=0&&vBind.x>.235){
      float edge=1.-smoothstep(.027,.041,abs(vBind.x-.286));
      p.yz+=.053*edge*(p.yz-vec2(1.504,-.076));
    }else if(keeper&&vPart==49){
      // Fitted keeper undershirt beneath a short training jersey.
      vec2 axis=vec2(1.506,-.076);
      p.yz=mix(axis,p.yz,.624+.184*smoothstep(.483,.655,abs(p.x)));
    }else if(keeper&&vPart==1&&abs(p.x)>.627){
      // Soft keeper padding. Keep the palm and finger anchors in place.
      p+=.0043*n*smoothstep(.627,.673,abs(p.x));
    }
  }
  if(vPart==15||vPart==39||vPart==40||vPart==41||vPart==48){
    float loose=smoothstep(0.,.261,1.742-vBind.y);
    p+=loose*vec3(aFlow.x,aFlow.z,-aFlow.y);
  }else if(vPart==0){
    float hem=1.-smoothstep(1.,1.307,vBind.y);
    p.x+=hem*.275*aFlow.x;
    p.y+=hem*.456*aFlow.z;
    p.z+=hem*.442*aFlow.y;
  }else if(vPart>=6 && vPart<=12 && vPart!=8){
    p.y+=.692*aFlow.z;
  }
  mat4 palette=joint(int(aJoints.x),row)*aWeights.x;
  if (aWeights.y>0.0) palette+=joint(int(aJoints.y),row)*aWeights.y;
  if (aWeights.z>0.0) palette+=joint(int(aJoints.z),row)*aWeights.z;
  if (aWeights.w>0.0) palette+=joint(int(aJoints.w),row)*aWeights.w;
  p=(palette*vec4(p,1.0)).xyz;
  n=mat3(palette)*n;
  if(fem){
    // Narrow shoulders ease back to the shared wrist and ankle anchors.
    float shoulders=smoothstep(1.04,1.406,vBind.y)*(1.-smoothstep(1.521,1.674,vBind.y));
    float hands=1.-smoothstep(.229,.715,abs(vBind.x));
    p.x*=1.-.102*shoulders*hands;
  }
  // The eye sits between the shoulders in the handlebar view. Bring the
  // driver's sleeves behind the near plane while keeping wrists on the bars.
  if(((features&64)!=0 || (features&288)==288) &&
    (vPart<=1 || vPart==13 || vPart==34 || vPart==37 || vPart==49) && vBind.y>1.26){
    float d=1.-smoothstep(.235,.64,abs(vBind.x));
    p+=((features&64)!=0?vec3(sign(vBind.x)*.112,-.095,-.59):
      vec3(sign(vBind.x)*.111,-.134,-.452))*d;
  }
  }
#endif
  mat4 pose=modelMatrix * instanceMatrix;
  vPoint=(pose*vec4(p,1.0)).xyz;
  vNormal=normalize(mat3(pose)*n);
  gl_Position=projectionMatrix*viewMatrix*vec4(vPoint,1.0);
}
`;

const fragment = /* glsl */ `
#ifndef PORTRAIT
${COMMON}
#endif
in vec3 vPoint, vNormal, vBind;
flat in vec2 vProfile;
flat in vec4 vTraits, vTone, vFace;
flat in float vElevation;
flat in int vPart;
layout(location=0) out vec4 outC;
float sdBox2(vec2 p,vec2 h){vec2 q=abs(p)-h;return max(q.x,q.y);}
// A repeating band with an anti-aliased edge and a stable distant average.
float repeatBand(float phase,float width) {
  float aa=max(.001,fwidth(phase)*.51);
  float ink=1.-smoothstep(width-aa,width+aa,abs(fract(phase+.5)-.5));
  return mix(ink,2.*width,smoothstep(.28,.82,aa));
}
vec3 tartan(vec3 c,vec2 q){
  q*=12.2;
  float warp=repeatBand(q.x,.193),weft=repeatBand(q.y,.202);
  c*=1.-.336*warp-.272*weft;
  float pale=max(repeatBand(q.x-.25,.024),repeatBand(q.y-.25,.024));
  return mix(c,vec3(.78,.743,.67),.57*pale);
}
#ifndef BIKE
${bottoms}
${surfaces}
${facePaint}
${kitPaint}
// Screen-printed collegiate numerals. Work on the unposed torso so the
// strokes shear and wrinkle together with the dyed fabric.
float varsityEdge(vec2 p,vec2 halfSize,float cut){
  vec2 q=abs(p)-halfSize;
  return max(max(q.x,q.y),(q.x+q.y+cut)*.7071);
}
float kitDigit(vec2 p,int digit){
  float frame=varsityEdge(p,vec2(.508,1.),.149);
  if(digit==1){
    float stem=sdBox2(p-vec2(.056,0.),vec2(.139,1.));
    float cap=max(max(p.x,-.337-p.x),abs(p.y-.866-p.x*.489)-.132);
    float foot=sdBox2(p-vec2(.033,-.879),vec2(.37,.121));
    return min(min(stem,cap),foot);
  }
  if(digit==7){
    float slant=abs(p.x-p.y*.402-.068)-.143;
    return max(min(.738-p.y,slant),max(-.508-p.x,max(p.x-.508,abs(p.y)-1.)));
  }
  if(digit==4){
    float stem=sdBox2(p-vec2(.22,0.),vec2(.137,1.));
    float bar=sdBox2(p-vec2(0.,-.213),vec2(.508,.128));
    float leg=max(abs(p.x-.541*p.y+.288)-.147,max(-.212-p.y,p.y-1.));
    return min(min(stem,bar),leg);
  }
  if(digit==0)return max(frame,-varsityEdge(p,vec2(.229,.752),.062));
  // The counter of an eight opens into the side for 2, 3, 5, 6 and 9.
  vec2 q=vec2(p.x,abs(p.y)-.432);
  float hole=varsityEdge(q,vec2(.229,.309),.049);
  float side=0.;
  if(digit==2)side=p.y>0.?-1.:1.;
  else if(digit==3)side=-1.;
  else if(digit==5)side=p.y>0.?1.:-1.;
  else if(digit==6&&p.y>0.)side=1.;
  else if(digit==9&&p.y<0.)side=-1.;
  if(side!=0.)hole=min(hole,max(-side*q.x,abs(q.y)-.309));
  return max(frame,-hole);
}
vec3 printKit(vec3 paint,vec3 p,int number,vec3 tint){
  vec2 q=p.z>0.?vec2(p.x,p.y-1.313)/.051:vec2(-p.x,p.y-1.284)/.105;
  float aa=max(.006,max(fwidth(q.x),fwidth(q.y))*.527);
  if(number>=10){
    number=q.x<0.?number/10:number%10;
    q.x+=q.x<0.?.591:-.591;
  }
  float d=kitDigit(q,number);
  float white=step(dot(tint,vec3(.269,.628,.103)),.47);
  vec3 ink=mix(vec3(.012,.033,.053),vec3(.955,.944,.879),white);
  float fade=1.-smoothstep(.26,.67,aa);
  paint*=1.-.473*fade*(1.-smoothstep(.036-aa,.036+aa,d));
  return mix(paint,ink,fade*(1.-smoothstep(-aa,aa,d)));
}
#endif
float mark(vec2 q) {
  // Three embroidered initials on the rucksack. Local +x is left looking at his back.
  q.x=-q.x;
  float N=min(sdBox2(vec2(abs(q.x+0.038)-0.013,q.y),vec2(0.004,0.019)),
              sdBox2(vec2(q.x+0.038+q.y*0.68,q.y),vec2(0.004,0.019)));
  float I=sdBox2(q+vec2(0.003,0.0),vec2(0.004,0.019));
  float T=min(sdBox2(q-vec2(0.028,0.015),vec2(0.017,0.004)),
              sdBox2(q-vec2(0.028,0.0),vec2(0.004,0.019)));
  float aa=max(0.0007,max(fwidth(q.x),fwidth(q.y))*0.52);
  return 1.0-smoothstep(-aa,aa,min(N,min(I,T)));
}
void main(){
  vec3 N=normalize(vNormal);
  // A short, stable coverage fade when a local diner yields their chair.
  // This remains in the opaque student batch with normal depth writes.
  if(vTraits.z>1.){
    float threshold=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    if(threshold<vTraits.z-1.)discard;
  }
#ifdef PORTRAIT
  vec3 V=normalize(cameraPosition-vPoint);
#else
  vec3 V=normalize(uCamPos-vPoint);
#endif
  if (!gl_FrontFacing) N=-N;
  vec3 p=vBind;
  float metal=0.0;
  float fabric=0.0;
  float flash=0.0;
  float hairLight=.0;
  float skinLight=.0;
  vec3 tint=vTone.rgb;
  float style=fract(vTone.w);
  vec3 paint=vec3(0.023,0.029,0.042);
  vec3 trim=vec3(0.90,0.805,0.58);
#ifdef BIKE
  if(vPart==18) paint=mix(vec3(0.16,0.19,0.23),tint,0.72);
  else if(vPart==19) paint=vec3(0.021,0.022,0.023);
  else if(vPart==21) {
    paint=vec3(0.98,0.047,0.014); flash=1.0;
    if((int(vTraits.y+0.5)&128)!=0){paint*=3.;flash=1.62;}
  } else if(vPart==27) {paint=vec3(0.89,0.96,0.92);flash=1.5;}
  else if(vPart==28) {paint=vec3(1.0,0.43,0.02);flash=0.34;}
  else {paint=vec3(0.32,0.35,0.38); metal=1.0;}
#else
  float complexion=vTraits.x;
  int strip=int(vTone.w)>>7;
  bool keeper=(strip&64)!=0;
  // A cyclist can see the rider's arms, legs, grips and pedals when looking
  // down. Exclude the head, chest and backpack surrounding this camera.
  int features=int(vTraits.y+0.5);
  int shirt=(features>>13)&7;
  int cut=(features>>17)&7;
  bool pool=vFace.z>1.5;
  if(pool){shirt=2;cut=2;}
  bool fem=(features&65536)!=0;
  vec3 dye=dyes[(features>>20)&7];
  vec3 skin=mix(vec3(.158,.055,.028),vec3(.771,.425,.274),complexion);
  if((features&320)!=0){
    bool leg=vPart==36||vPart==2||vPart==17||vPart==42||vPart==43||vPart==44||
             vPart==46||vPart==47||vPart==50;
    bool arm=(vPart==1||vPart==13||vPart==34||vPart==37||vPart==49) && abs(p.x)>.226;
    if(!(leg||arm))discard;
  }
  if(vPart==55){
    vec3 q=normalize(p);
    if(vFace.z< -3.5){
      float toast=sin(q.x*17.+q.z*7.)*cos(q.z*12.+q.y*4.);
      paint=mix(vec3(.721,.434,.147),vec3(.197,.069,.021),smoothstep(.617,.84,toast));
    }else if(vFace.z< -2.){
      vec3 a=abs(q);
      float cell=max(max(dot(a,vec3(.851,.526,.0)),dot(a.yzx,vec3(.851,.526,.0))),dot(a.zxy,vec3(.851,.526,.0)));
      paint=mix(vec3(.714,.735,.72),vec3(.021,.027,.055),smoothstep(.902,.927,cell));
    }else{
      float channel=min(min(abs(q.y),abs(q.x)),abs(abs(q.z)-.518+.153*q.y*q.y));
      paint=mix(vec3(.028,.013,.008),vec3(.611,.113,.034),smoothstep(.016,.045,channel));
    }
    fabric=1.;
  }else if(pool && (vPart==36 || vPart==2 || vPart==17)){
    // Tights have an offset stripe down each side, with a contrasting
    // angled knee panel. The socks and soles are darker at the toes.
    float along=abs(p.z+.036-.057*smoothstep(.39,.76,p.y));
    float side=smoothstep(.13,.162,abs(p.x));
    float stripe=side*(1.-smoothstep(.006,.013,along));
    float panel=1.-smoothstep(.019,.025,abs(p.y-.538+.488*p.z));
    paint=vec3(.012,.021,.044)+.046*tint;
    if(vPart==36)paint=mix(paint,tint,.81*stripe+.25*panel);
    else paint*=.46+.31*smoothstep(.013,.1,p.y);
    fabric=.39;
  }else if(vPart==52){
    float edge=p.y-.58*p.z-1.713;
    paint=mix(tint,vec3(.026,.056,.125),.31);
    if(abs(edge-.038)<.009||abs(edge-.059)<.004)paint=trim;
    metal=.21;
  }else if(vPart==53){
    paint=vec3(.012,.022,.041);
  }else if(vPart==54){
    paint=mix(vec3(.013,.085,.179),vec3(.059,.484,.553),smoothstep(1.717,1.749,p.y));
    metal=.99;
  }else if(vPart==36){
    fabric=.92;
    if(strip!=0)paint=competitionLeg(p,strip,tint,skin,fabric);
    else paint=trousers(p,cut,dye,smoothstep(.122,.152,abs(p.x)));
  } else if(vPart==46){
    paint=dye*(.574+.404*smoothstep(.930,1.071,length(p.xz)));
    if(p.y<.382)paint*=.47;
    if(abs(p.y-.385)<.003)paint=trim*.88;
    fabric=.749;
  } else if(vPart==42||vPart==43){
    paint=dye*(vPart==42?.805:1.14);
    if(vPart==43&&p.y<.749)paint*=.747;
    fabric=1.15;
  } else if(vPart==0||vPart==37) {
      paint=tint;
      float stripe=0.0;
      float across=abs(p.x);
      float along=p.x+p.z*.38;
      if(shirt==1) {
        stripe=repeatBand((p.y-1.363)*5.45,.19);
        stripe=max(stripe,repeatBand((p.y-1.413)*5.45,.027));
      } else if(shirt==2) {
        if(pool)paint=mix(vec3(.013,.029,.072),tint,smoothstep(1.187,1.368,p.y));
        float seam=across+.34*(p.y-1.503);
        paint*=1.-.58*smoothstep(.134,.139,seam);
        stripe=1.-smoothstep(.005,.008,abs(seam-.131));
        if(across>.204)stripe=max(stripe,1.-smoothstep(.004,.007,abs(p.z+.064)));
        float weave=repeatBand(p.y*76.,.188)*repeatBand(p.x*71.,.17);
        paint*=1.-weave*.174;
      } else if(shirt==3) {
        // Pale sleeves, piping, a central placket and small metal snaps.
        float snap=length(vec2(p.x,fract(p.y*10.)*.1-.041));
        if(across+.054*(p.y-1.39)>.20 && p.y>1.336)paint=trim*.79;
        if(p.z>.06 && across<.014){
          paint*=.59;
          if(snap<.006){paint=trim*.91;metal=.79;}
        }
        if(p.y<1.042)stripe=repeatBand(p.y*42.,.17);
      } else if(shirt==4) {
        float pocket=sdBox2(vec2(p.x,p.y-1.144),vec2(.152,.096));
        pocket=max(pocket,across+(p.y-1.15)*.35-.122);
        if(p.z>.034&&pocket<.003)paint*=pocket>-.004?.48:.81;
        if(p.y<1.045)paint*=.69+.151*repeatBand(p.x*217.,.25);
      } else if(shirt==5) {
        paint=tartan(paint,vec2(along,p.y));
        if(p.z>.102&&across<.012){
          paint*=.66;
          if(length(vec2(p.x,fract(p.y*10.)*.1-.042))<.004)paint=trim;
        }
      }else if(shirt==6){
        // Two-scale graphic and contrasting tiny woven hem flag.
        if(p.z<-.046 && p.y>1.177 && p.y<1.493 && across<.141){
          vec2 q=p.xy-vec2(0.,1.348);
          float ink=mark(q*.506);
          float track=length(q*vec2(.82,1.281));
          ink=max(ink,(1.-smoothstep(.006,.011,abs(track-.097)))*step(-.104,q.x));
          paint=mix(paint,dot(tint,vec3(.32))>.53?vec3(.036,.052,.069):trim,.903*ink);
        }
        if(across>.148&&p.y<1.017&&p.z>.033&&p.z<.056)paint=vec3(.641,.109,.042);
      }else if(shirt==7 && p.z>.035){
        float lapel=across-.044-.014*smoothstep(1.271,1.56,p.y);
        if(lapel<.0)paint=mix(trim,vec3(.89,.867,.792),.721);
        else if(lapel<.027){
          paint*=.744;
          if(length(vec2(lapel-.014,fract(p.y*9.)*.112-.06))<.005)paint=trim;
        }
        vec2 pocketLine=abs(vec2(across-.129,p.y-1.34));
        if(pocketLine.x<.044 && pocketLine.y<.051)paint*=max(pocketLine.x/.044,pocketLine.y/.051)>.902?.413:.857;
      }
      if(across>.28&&shirt<3) stripe=max(stripe,1.0-smoothstep(0.006,0.009,abs(across-0.308)));
      paint=mix(paint,trim,stripe*0.84);
      float collar=length(vec2(p.x*1.08,p.z+0.004));
      paint*=0.82+0.18*smoothstep(0.105,0.15,collar);
      if(p.y>1.531 && collar<0.121 && shirt!=7){
        // Dark binding underneath a folded rib collar. The crewneck
        // shares the garment dye except for the jersey's piped trim.
        float ribs=.84+.16*repeatBand(atan(p.z,p.x)*29.,.24);
        paint=shirt==4?paint*.62:shirt==2?mix(paint,trim,.69):paint*ribs;
      }
      if(strip!=0&&p.z>0.06&&p.x>.049&&p.x<.119&&p.y>1.365&&p.y<1.447){
        vec2 badge=p.xy-vec2(.083,1.409);
        float crest=max(sdBox2(badge,vec2(.023,.024)),abs(badge.x)*.62-badge.y-.028);
        float aa=max(.001,fwidth(crest)*.56);
        paint=mix(paint,trim,1.-smoothstep(-aa,aa,crest));
        paint=mix(paint,ink,1.-smoothstep(-aa,aa,crest+.003));
        paint=mix(paint,chalk,mark(vec2(-badge.x,badge.y)*2.49));
      }else if(shirt!=5 && shirt!=7 && p.z>0.06 && p.x>0.054 && p.x<0.11 && p.y>1.381 && p.y<1.43) {
        vec2 badge=(p.xy-vec2(0.083,1.410))*3.0;
        paint=mix(paint,trim,mark(vec2(-badge.x,badge.y)));
      }
      int number=int(vTone.w)&127;
      if(shirt==2&&number>0){
        // Navy on the bright amber jerseys, warm white on the deeper dyes.
        vec3 ground=strip!=0&&tint.r>.587?vec3(1.):tint;
        paint=printKit(paint,p,number,ground);
        if((strip&32)!=0&&vPart==37&&abs(p.x-.286)<.036)paint=brassard(p);
      }
      paint*=0.86+0.14*smoothstep(0.977,1.03,p.y);
    fabric=1.0;
  } else if(vPart==1 || vPart==49) {
    paint=skin;
    // Cover the seam when the recovering arm rolls above the shoulder.
    if(abs(p.x)>.109 && abs(p.x)<.312 && p.y>1.384){
      paint=pool?tint*.42:tint;
      if(shirt==3)paint=trim*.79;
      fabric=1.;
    }
    if(vPart==49 || (shirt>=3 && shirt!=6 && abs(p.x)>.25 && abs(p.x)<.655)){
      fabric=1.;
      paint=shirt==3?trim*.79:tint;
      if(shirt==5)paint=tartan(paint,vec2(p.x,p.y+p.z*.38));
      if(abs(p.x)>.603){
        paint=shirt==5?tint*.69:tint*.738;
        if(shirt==3)paint=mix(paint,trim,.85*repeatBand((p.x+.001)*43.,.14));
      }
    }
    if(p.y>1.60 && abs(p.x)<.091)pigment(paint,p,fem,vFace,vProfile.x);
    if(p.y<0.5) paint=vec3(0.035,0.046,0.071);
    if((features&32)!=0 && abs(p.x)>0.655)paint=abs(p.x)>0.69?vec3(0.85,0.89,0.83):vec3(0.018,0.03,0.07);
    if(keeper&&abs(p.x)>.263){
      float arm=abs(p.x);
      float cuff=smoothstep(.592,.603,arm);
      paint=mix(mix(ink,tint,.34),ink,cuff);
      paint=mix(paint,tint,.68*rib(arm-.557,.017));
      if(arm>.621)paint=mix(ink,tint,.86*rib(arm-.663,.019));
      if(arm>.687){
        paint=chalk;
        if(p.y>1.507)paint=mix(chalk,tint,.82*rib(arm-.739+.49*(p.z+.076),.024));
      }
      fabric=.483;
    }
  } else if(strip!=0&&(vPart==2||vPart==17||vPart==44||vPart==47)){
    paint=competitionBoot(p,strip,vPart);
    fabric=.486;
  } else if(vPart==2 || vPart==17) {
    paint=vec3(.59,.574,.528);
    if(p.y<.016)paint=vec3(.219,.167,.102);
    else if(p.y<.041)paint*=1.11;
    else if(p.y>.122)paint=vec3(.42,.401,.367);
    else if(p.z<-.052 || p.z>.14 || abs(p.y-.074+.349*p.z)<.007){
      paint=mix(dye,tint,.436);
    }else if(p.z>.06)paint*=.739+.157*repeatBand(p.z*142.,.172);
    if(p.y>.054 && p.z>.017 && p.z<.103){
      float panel=abs(abs(p.x)-.112);
      if(panel<.024)paint=mix(dye,tint,.216)*.854;
      if(abs(panel-.026)<.001)paint*=.56;
    }
    float outsole=smoothstep(.014,.018,p.y)*(1.-smoothstep(.036,.043,p.y));
    paint*=1.-.13*outsole*(1.-repeatBand(p.z*91.,.313));
    paint*=.52+.48*smoothstep(.003,.032,p.y);
    paint*=1.-.351*smoothstep(.095,.119,p.y);
    fabric=.814;
  } else if(vPart==44||vPart==47){
    paint=vPart==44?vec3(.86,.817,.788):tint;
    fabric=.91;
  } else if(vPart==3 || vPart==15 || (vPart>=29 && vPart<=31) || (vPart>=39&&vPart<=41) || vPart==51) {
    paint=mix(vec3(.009,.007,.008),vec3(.038,.022,.014),style);
    hairLight=finishHair(paint,N,p,vPoint,vPart,skin,V,(features>>9)&15);
  } else if(vPart==4) {
    paint=eyeball(p,skin,vFace,vElevation,fem,vProfile.y);
  } else if(vPart==5) {
    paint=vec3(.024,.005,.007);
  } else if(vPart==16 || vPart==13) {
    paint=vec3(0.019,0.013,0.013);
    metal=vPart==16?0.48:0.05;
  } else if(vPart==6 || vPart==7) {
    vec3 canvas=mix(vec3(0.031,0.059,0.088),vec3(0.115,0.076,0.043),step(0.67,style));
    paint=canvas*1.35+tint*0.083;
    if(vPart==7) paint*=1.27;
    fabric=1.4;
  } else if(vPart==8) {
    paint=vec3(0.015,0.017,0.023);
    if(p.z>-.095 && p.y>1.167){
      float pad=.116+.032*(1.-smoothstep(1.272,1.501,p.y));
      float edge=abs(abs(p.x)-pad);
      float width=mix(.021,.024,smoothstep(1.309,1.402,p.y));
      float tape=p.y-.847*p.z;
      paint*=1.+.192*repeatBand(tape*251.,.214);
      paint+=vec3(.017,.018,.024)*rib(edge-width,.0022)*repeatBand(tape*157.,.329);
    }
    fabric=1.4;
  } else if(vPart==9 || vPart==34 || vPart==50) {
    paint=vec3(0.383,0.392,0.393);
    metal=1.0;
  } else if(vPart==10) {
    paint=mix(tint,vec3(0.96,0.38,0.07),0.75);
  } else if(vPart==11) {
    paint=vec3(0.022,0.343,0.41);metal=0.54;
  } else if(vPart==12) {
    vec2 q=p.xy-vec2(0.0,1.394);
    float edge=smoothstep(-0.003,0.0,sdBox2(q,vec2(0.068,0.027)));
    paint=mix(vec3(0.09,0.115,0.139),trim,max(edge,mark(q)));
  } else if(vPart==14) {
    paint=mix(tint,vec3(0.038,0.056,0.073),0.4);
    fabric=1.0;
  } else if(vPart==32) {
    // Broad pleats converge at the front and continue around the crown.
    float wrap=p.y*73.+abs(p.x+.011)*37.-p.z*18.;
    float crossing=repeatBand(wrap*.515,.148);
    paint=mix(vec3(.021,.041,.077),tint,.51);
    paint*=.76+.36*crossing+.13*sin(wrap*2.);
    fabric=1.06;
  } else if(vPart==33||vPart==35||vPart==45||vPart==48){
    paint=vPart==33||vPart==45?tint*.84:trim;
    fabric=1.;
  } else if(vPart==24) {
    float sector=atan(p.z-0.038,p.x+0.099)*1.27323954;
    paint=mix(tint*0.56,tint*1.17+0.029,step(1.0,mod(sector,2.0)));
    if(p.y<1.945) paint=mix(paint,trim,0.76);
    if(fract(sector)<0.022) paint*=0.64;
    metal=0.28;
  } else if(vPart==25) {
    paint=vec3(0.25); metal=1.0;
  }
  if(fabric>0.0){
    finishCloth(paint,N,p,vPoint,vPart,cut,shirt,fabric);
    if(vPart==0&&(features&8)==0){
      // The shoulder webbing blocks a little of the sky on the chest.
      float strap=.116+.032*(1.-smoothstep(1.272,1.501,p.y))+.062*(1.-smoothstep(1.196,1.288,p.y));
      float local=rib(abs(p.x)-strap,.048)*smoothstep(1.223,1.312,p.y);
      paint*=1.-.29*local;
    }
    if(vPart==36)paint*=.69+.31*(1.-smoothstep(.842,.976,p.y));
    if(vPart==0||vPart==37||vPart==49)paint*=.876;
  }else if(vPart==1||vPart==36){
    finishSkin(paint,N,p,vPoint,fem);
    skinLight=1.;
  }
#endif
#ifdef PORTRAIT
  // A fixed soft box to camera left and a narrower light behind the right
  // shoulder. Portrait rendering needs no campus texture, clock or exposure.
  vec3 key=normalize(vec3(-.61,.84,.73));
  vec3 rim=normalize(vec3(.79,.33,-.64));
  float gloss=pow(max(dot(N,normalize(V+key)),0.),mix(22.,68.,metal));
  float fresnel=pow(1.-max(dot(N,V),0.),2.9);
  vec3 fill=mix(vec3(.237,.205,.192),vec3(.51,.55,.63),.5+.5*N.y);
  float diffuse=clamp(dot(key,N)*.84+.16,0.,1.);
  vec3 lit=paint*(fill+vec3(1.01,.949,.858)*diffuse);
  lit+=vec3(.72,.86,1.)*pow(max(dot(rim,N),0.),2.)*(paint*.63+.23*fresnel);
  lit+=vec3(1.,.935,.85)*gloss*(.014+.37*metal+.009*skinLight)+paint*fresnel*(.12+.22*fabric);
  lit+=hairLight*(fresnel*.027+gloss*.024)*vec3(1.,.769,.617);
  lit/=1.+.131*lit;
  outC=sRGBTransferOETF(vec4(max(vec3(0.),lit),1.));
#else
#ifdef CAMPUS_SHADOWS
  // Trace the height of each sleeve and boot to its own light ray.
  // The local baked map includes stands and goals, not the athlete.
  float open=projectedSun(vPoint,sunFoot(vPoint));
#else
  float open=openAt(vPoint.xz)*(1.0-builtShade(vPoint.xz));
#endif
  float diffuse=max(0.0,dot(N,uSunDir)*0.85+0.15);
  float up=clamp(0.5+0.5*N.y,0.0,1.0);
  float facing=max(0.0,dot(N,V));
  float interior=min(1.,vTraits.z);
  float rain=uWet*(1.0-interior);
  float snow=uSnow*(1.0-interior);
  if ((int(vTraits.y+0.5)&16)!=0 && (vPart<24 || vPart>28)) {rain*=0.13;snow=0.0;open*=0.25;}
  paint*=1.0-0.18*rain*min(1.,fabric);
  paint=mix(paint,vec3(0.71,0.82,0.91),snow*0.67*smoothstep(0.59,0.99,N.y));
  vec3 ambient=mix(uBounceColor,uSkyColor,0.22+up*0.78);
  vec3 light=ambient*1.047+uSunColor*diffuse*open*0.562;
  // Fabric scatters light around silhouettes, particularly against a setting sun.
  light+=uSkyColor*pow(1.0-facing,3.0)*(0.154+0.367*fabric);
  light+=lampsAt(vPoint.xz,vPoint.y,N)*1.15;
  light+=vec3(0.046+0.037*uNight);
  // The room light shares the exposure of the indoor shader. Keep the
  // warm return from the floor on cheeks and a cooler top light on hair.
  float electric=smoothstep(.035,.76,uNight);
  vec3 roomLight=vec3(.30,.32,.345)*(.92+.3*up);
  vec3 tubes=vec3(.248,.208,.171)+vec3(.234,.264,.281)*up;
  roomLight=mix(roomLight,tubes/max(.216,uEye),electric);
  light=mix(light,roomLight,interior*(.77+.12*electric));
  float hard=pow(max(0.0,dot(N,normalize(V+uSunDir))),mix(12.0,54.0,metal));
  vec3 col=paint*light+uSunColor*open*hard*(0.008+0.39*metal+.006*skinLight);
  float rim=pow(1.-facing,3.3);
  col+=uSkyColor*rim*(hairLight*.031+skinLight*.019);
  col+=open*uSunColor*hairLight*(.013*hard+.018*rim)*vec3(1.,.838,.718);
  col+=rain*uSkyColor*max(N.y,0.)*(0.055+0.39*pow(1.0-facing,3.0));
  if(vPart==10)col+=paint*(0.44*uFestival+0.16*uNight)/max(0.1,uEye);
  col+=paint*flash*uNight*1.9/max(0.1,uEye);
  outC=vec4(applyFog(col,vPoint),0.39);
#endif
}
`;

export function peopleMaterial(field,texture,bike=false,portrait=false,fabric=null) {
  return new T.ShaderMaterial({
    name:bike?'Campus cycles':'Students',
    glslVersion:T.GLSL3,
    vertexShader:vertex,fragmentShader:fragment,
    defines:portrait?{PORTRAIT:1}:{...(bike?{BIKE:1}:{}),...(field.uniforms.tCloseLight?{CAMPUS_SHADOWS:1}:{})},
    uniforms:{...(portrait?{}:field.uniforms),tPeople:{value:texture},tCloth:{value:fabric}},
    side:T.DoubleSide,
  });
}
