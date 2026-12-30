// The same ink drawing drives the wardrobe, the player and the crowd.
import {ShaderMaterial,GLSL3,DoubleSide,CustomBlending,OneFactor,OneMinusSrcAlphaFactor,ConstantAlphaFactor} from 'three';
import {COMMON} from '../../lib/glsl.js';
import {courtLighting} from '../court-light.js';
import {cloth} from './cloth.js';
import {expression} from './expression.js';
import {gear} from './gear.js';

const vertexShader=/* glsl */ `
uniform highp sampler2D tPeople;
in vec4 aJoints,aWeights,aTraits,aTone,aFace,aFlow,aProfile;
in vec3 aInk;
in float aPart;
flat out vec4 vTraits,vTone,vFace,vProfile;
flat out float vLook;
flat out vec3 vHeadView;
flat out int vPart;
out vec3 vPoint,vNormal,vBind,vPen;
mat4 getFrame(float j,int row){
  int i=int(j)*4;
  return mat4(texelFetch(tPeople,ivec2(i,row),0),texelFetch(tPeople,ivec2(i+1,row),0),
    texelFetch(tPeople,ivec2(i+2,row),0),texelFetch(tPeople,ivec2(i+3,row),0));
}
void main(){
  int part=int(aPart+.5),flags=int(aTraits.y+.5),row=int(aTraits.w+.5);
  int cut=(flags>>9)&15,shirt=(flags>>13)&7,bottom=(flags>>17)&7;
  int kit=int(aTone.w)>>7;
  bool lady=(flags&65536)!=0,dance=aTraits.z== -1.;
  bool swim=aFace.z==2.,pitch=kit!=0,training=aFace.z!=0.&&aFace.z!= -4.;
  bool eyeline=(flags&320)!=0;
  bool riding=aFlow.w>=1.,handlebars=(flags&64)!=0;
  bool skirt=bottom==4&&!pitch&&!training;
  bool draw=true;
  if(part>=6&&part<=12)draw=(flags&8)==0&&!eyeline&&!training;
  if(part==14||part==71)draw=cut==1;
  if(part==15||part==48)draw=cut==2;
  if(part==16)draw=(flags&4)!=0&&!swim;
  if(part>=24&&part<=26)draw=(flags&16)!=0;
  if(part==29)draw=cut==3;
  if(part==30)draw=cut==4;
  if(part==32)draw=cut==6;
  if(part==40)draw=cut==8;
  if(part==46)draw=skirt;
  if(part==52||part==53||part==54)draw=swim;
  if(part==55)draw=aFace.z<0.;
  if(part==63)draw=cut==2||cut==4||cut==7||cut==8;
  if(part==64)draw=cut<2||cut==3||cut==5;
  if(part==65)draw=cut==0;
  if(part==39)draw=cut==7;
  if(part==41)draw=cut==9;
  if(part==31)draw=cut==5;
  if(part==62)draw=lady&&!pitch&&!training;
  if(part==66||part==67||part==68||part==45)draw=dance;
  if(part==0||part==37)draw=!dance;
  if(part==76)draw=!dance&&shirt==1&&!training;
  if(part==49)draw=!dance&&!training&&(shirt==4||shirt==5||shirt==7);
  if(part==42||part==43)draw=!pitch&&!training&&!skirt&&bottom<=1;
  if(part==47||part==50)draw=!pitch&&!training&&!skirt;
  if(part==13||part==34)draw=!training&&!pitch&&aTraits.z>=0.&&fract(aTone.w)>.64;
  if(part==56)draw=aTraits.z<0.;
  if(part==57)draw=dance;
  bool hair=part==3||part==63||part==64||part==65||part==39||part==41||part==31
    ||part==14||part==15||part==29||part==30||part==32||part==40||part==48||part==71;
  if(swim&&(hair||part==2||part==44||part==58||part==59))draw=false;
  if(eyeline&&(hair||part==4||part==16||part==52||part==53||part==54||(part>=60&&part<=62)))draw=false;
  if(handlebars&&part==1&&abs(position.x)<.114)draw=false;
  if(!draw){gl_Position=vec4(2.,2.,2.,1.);return;}
  vPart=part;vBind=position*1000.;vTraits=aTraits;vTone=aTone;vFace=aFace;
  bool sharedBall=aFace.z== -1.75;
  float crouch=max(0.,-1.-aFlow.w);
  vProfile=sharedBall?vec4(0.):aProfile;vLook=riding?0.:crouch>0.?-.0012*crouch:aFlow.w;vPen=aInk;
  vec3 p=position,n=normal;
  float sx=abs(position.x);
  if(part==55&&aFace.z== -4.){
    p=p*vec3(.256,.094,.169)*aFace.w+vec3(-.807,1.482,-.043);
  }
  if(part==36||part==42||part==43||part==47||part==50){
    float h=p.y;
    float leg=1.-smoothstep(.824,.962,h);
    float fit=bottom==1?1.074:bottom==2?.85:bottom==3?.88:1.04;
    float ankle=1.-smoothstep(.13,.391,h);
    if(bottom==2)fit-=.197*ankle;
    if(bottom==3)fit-=.082*ankle;
    if(skirt||swim||pitch){
      float shorts=(kit&3)==3?.817:.971;
      float shin=.434+.189*smoothstep(.131,.364,h)+.071*smoothstep(.464,.724,h);
      float flare=smoothstep(.545,.587,h);
      fit=mix((kit&3)==3?.783-.233*ankle:shin,shorts,flare);
      if(skirt||swim)fit=shin;
    }
    vec2 pivot=vec2(.114*sign(p.x),-.02+.017*smoothstep(.235,.464,h));
    p.xz=pivot+(p.xz-pivot)*mix(1.,fit,leg);
    // The track-pants waistband stays inside the fitted jersey during a
    // low dribble. Leave the trouser drape below the hem untouched.
    if(riding)p.xz-=vec2(.198,.257)*smoothstep(.891,1.032,h)*vec2(p.x,p.z+.019);
    else if(part==36&&(sharedBall||aFace.z==3.))
      p.xz-=vec2(.123,.189)*smoothstep(.936,1.042,h)*vec2(p.x,p.z+.019);
    if(part==36&&swim){
      float toe=1.-smoothstep(.093,.139,p.y);
      p.y-=.077*toe;p.z+=.071*toe;
    }
  }
  // Draw the waistband under the shirt while the knees take the load.
  if(crouch>0.&&(part==36||part==47||part==50||part==46)){
    p.xz-=vec2(.146,.204)*crouch*smoothstep(.874,1.012,p.y)*vec2(p.x,p.z+.019);
  }
  bool top=part==0||part==37||part==49||part==76||part==66||part==45||part==67||part==68;
  if(top&&(pitch||training||shirt==0||shirt==3)){
    float tailor=pitch||training?.115:.065;
    float cinch=tailor*(1.-smoothstep(1.302,1.478,p.y))*(1.-smoothstep(.177,.21,sx));
    if(p.y<1.094)cinch*=smoothstep(.97,1.094,p.y);
    p.xz-=cinch*vec2(p.x,p.z+.011);
    if(part==37){
      float k=smoothstep(.204,.306,sx);
      p.x-=sign(p.x)*k*.019;
      p.yz-=k*tailor*(p.yz-vec2(1.514,-.075));
    }
  }
  if((part==0||part==37)&&shirt==6&&!training&&!pitch){
    // A dropped sleeve and an almost straight side seam. Keep the shoulder
    // boundary common to both pieces through the raglan gusset.
    float box=1.-smoothstep(1.3,1.508,p.y);
    float waist=box*smoothstep(.946,1.09,p.y);
    p.xz+=vec2(p.x,p.z+.018)*(.046*box+.103*waist);
    p.y-=.052*(1.-smoothstep(.961,1.185,p.y));
    if(part==37){
      float drop=smoothstep(.227,.381,sx);
      p.yz+=.084*drop*(p.yz-vec2(1.509,-.074));
      p.x+=sign(p.x)*drop*.024;
    }
  }
  if(part==4){
    float jaw=1.-smoothstep(1.616,1.698,p.y);
    p.x*=1.+(.078*vProfile.x+(lady?-.016:.123))*jaw+.022*vProfile.y;
    p.z+=.007*jaw*vProfile.z;
    p.y-=(lady?0.:.012)*jaw;
  }
  if(part==1 && abs(p.x)<.096 && p.y>1.46){
    p.x*=lady?.919:1.096;
    p.z=mix(-.018,p.z,lady?.961:1.06);
  }
  if(part==1&&abs(p.x)>.115){
    float k=smoothstep(.125,.21,abs(p.x))*(1.-smoothstep(.505,.672,abs(p.x)));
    p.yz+=k*(lady?-.033:.141)*(p.yz-vec2(1.508,-.075));
    if(!dance){
      float inside=1.-smoothstep(.286,.367,abs(p.x));
      if(!training&&(shirt==4||shirt==5||shirt==7))inside=max(inside,1.-smoothstep(.51,.61,abs(p.x)));
      p.yz=mix(p.yz,vec2(1.504,-.071),.52*inside);
    }
    if((kit&64)!=0&&sx>.719)p+=n*.006*smoothstep(.719,.749,sx);
  }
  mat4 m=getFrame(aJoints.x,row)*aWeights.x;
  if(aWeights.y>0.)m+=getFrame(aJoints.y,row)*aWeights.y;
  if(aWeights.z>0.)m+=getFrame(aJoints.z,row)*aWeights.z;
  if(aWeights.w>0.)m+=getFrame(aJoints.w,row)*aWeights.w;
  vHeadView=vec3(0.,0.,1.);
  if(part==4){
    mat4 head=modelMatrix*instanceMatrix*m;
    vec3 centre=(head*vec4(0.,1.701,0.,1.)).xyz;
    vHeadView=normalize(transpose(mat3(head))*(cameraPosition-centre));
  }
  p=(m*vec4(p,1.)).xyz;
  n=mat3(m)*n;
  if(part==55&&aFace.z!= -4.){
    bool keepUp=aFace.z< -2.;
    vec3 center=keepUp?vec3(-.139,-aFace.z-2.,.339):vec3(-.394,-aFace.z,.347);
    if(sharedBall){
      center=aProfile.xyz;
      // World-aligned seam rotation stays continuous through a handoff.
      float c=cos(aProfile.w),s=sin(aProfile.w);
      vBind.xz=mat2(c,-s,s,c)*vBind.xz;
    }
    p=center+position*(keepUp?.903:1.);n=normal;
    float spin=aFace.w*6.283185;
    vBind.yz=mat2(cos(spin),-sin(spin),sin(spin),cos(spin))*vBind.yz;
  }
  if(part>=24&&part<=26){p=position;n=normal;}
  if(part==39){
    float fall=max(0.,1.72-position.y);
    float free=smoothstep(.041,.425,fall);
    if(dance){
      mat4 head=getFrame(aJoints.x,row);
      vec3 origin=(head*vec4(0.,1.705,-.073,1.)).xyz;
      vec2 right=normalize(head[0].xz+vec2(.0001,0.));
      mat2 basis=mat2(right,vec2(-right.y,right.x));
      // Swing the ends on arcs about the nape. Leave the roots attached
      // and let the shorter strands trace a smaller arc than the ends.
      float loosen=smoothstep(.041,.204,fall);
      float throwBack=aFlow.z*(.61+free*.39)*(.90-.68*smoothstep(-.088,.078,position.z));
      float side=aFlow.x*(.63+.37*free);
      vec3 lock=position-vec3(0.,1.705,-.073);
      float cs=cos(throwBack),sn=sin(throwBack);
      lock.yz=mat2(cs,sn,-sn,cs)*lock.yz;
      cs=cos(side);sn=sin(side);
      lock.xy=mat2(cs,sn,-sn,cs)*lock.xy;
      lock.z-=.053*abs(aFlow.x);
      lock.xz=basis*lock.xz;
      float weight=smoothstep(.018,.46,abs(side)+throwBack);
      p=mix(p,origin+lock,loosen*weight);
      vec3 down=origin+vec3(0.,-fall,0.);
      down.xz+=basis*vec2(position.x*.94,.171+position.z*.72);
      p=mix(p,down,aFlow.y*smoothstep(.079,.24,fall));
    }else p+=free*vec3(aFlow.x*1.36,aFlow.z,-aFlow.y*1.3-((flags&8)==0?.144:0.));
    // Keep the centre ends outside the loose tee during the forward
    // drive. Leave the front pieces, kit number and bag ties in place.
    if(!dance&&!pitch&&(flags&8)!=0)
      p.z-=.055*free*(1.-smoothstep(.117,.16,sx))*(1.-smoothstep(-.126,-.089,position.z));
    if(pitch){
      // Keep the shoulders loose, leaving space for the printed number.
      vec3 crown=(getFrame(aJoints.x,row)*vec4(0.,1.657,-.088,1.)).xyz;
      p=mix(p,crown+(p-crown)*vec3(.983,.628,1.),smoothstep(.008,.134,fall));
    }
  }
  if(part==15||part==40){
    float slack=1.-smoothstep(1.451,1.755,position.y);
    p+=slack*vec3(1.57*aFlow.x,1.135*aFlow.z,-1.67*aFlow.y-((flags&8)==0?.14:0.));
  }
  if(riding&&(part==39||part==15||part==40)){
    // Keep the hair behind the shoulders as the torso folds forward.
    float roots=smoothstep(.022,.209,1.72-position.y);
    float back=part==39?1.-smoothstep(-.072,-.008,position.z):1.;
    p.z-=roots*back*(.027+.113*(aFlow.w-1.));
    p.y-=roots*back*.047*(2.-aFlow.w);
  }
  // Let long strands spread over the floor during a tumble.
  if((part==39||part==15||part==40)&&p.y<.009){
    float fold=.009-p.y;
    p+=fold*vec3(.36*sign(p.x),1.,-.32);
  }
  if(top||(part==1&&sx>.115)){
    float k=smoothstep(1.073,1.342,position.y)*(1.-smoothstep(.22,.613,sx));
    p.x*=1.-k*(lady?(shirt==6&&!training?.057:.094):.018);
  }
  if(handlebars&&(top||part==1)){
    // Ease shoulders behind the camera. A hard cutoff through the arms
    // exposes their open ends when looking into a turn. Keep both grips.
    float along=clamp((sx-.243)/.414,0.,1.);
    vec3 delta=vec3(0.,.47,.25);
    p-=delta*(1.-smoothstep(.0,1.,along));
    if(along>0.&&along<1.){
      // Rotate the normal by the same change in arm tangent, keeping the
      // ink contour on the outside of the arm through tight turns.
      vec3 axis=normalize(m[0].xyz)*sign(position.x);
      vec3 tangent=normalize(axis+delta*(6.*along*(1.-along)/.414));
      vec3 q=cross(axis,tangent),v=cross(q,n);
      n+=v+cross(q,v)/max(.01,1.+dot(axis,tangent));
    }
  }
  vec4 world=modelMatrix*instanceMatrix*vec4(p,1.);
  if(eyeline&&!handlebars&&(top||(part==1&&sx<.225)))world.y-=.38;
  vPoint=world.xyz;
  vNormal=mat3(modelMatrix)*mat3(instanceMatrix)*n;
  gl_Position=projectionMatrix*viewMatrix*world;
}`;

const paint=/* glsl */ `
uniform float uPortraitFill;
flat in vec4 vTraits,vTone,vFace,vProfile;
flat in float vLook;
flat in vec3 vHeadView;
flat in int vPart;
in vec3 vPoint,vNormal,vBind,vPen;
out vec4 outC;
${expression}
${gear}
${cloth}
${courtLighting}
vec3 hairInk(vec3 n,float power,float viewAngle,int cut){
  bool wave=cut==7||cut==2;
  vec3 dark=wave?vec3(.060,.045,.063):vec3(.069,.048,.061);
  vec3 level=wave?vec3(.151,.116,.120):vec3(.157,.122,.126);
  vec3 shine=wave?vec3(.301,.245,.218):(cut==9?vec3(.441,.262,.232):vec3(.344,.263,.236));
  float a=vPen.x,t=vPen.y,s=vPen.z;
  float shade=power+.16*n.y-.14*abs(a);
  float fill=(wave?.61:.36)*smoothstep(-.74,.46,n.y);
  vec3 c=mix(dark,level,mix(fill,1.,smoothstep(-.075,.28,shade)));
  if(s>=0.){
    // A soft line parallel to the sweep of each lock, strongest on the
    // convex side of a wave. No transverse bands across the hairstyle.
    float strand=a+.33-.17*t;
    float edge=1.-smoothstep(.037,.31,abs(strand));
    float fall=smoothstep(.04,.38,t)*(1.-smoothstep(.47,.96,t));
    float skySheen=smoothstep(-.71,.54,n.y)*(.43+.57*smoothstep(-.85,.2,power));
    float ribbon=edge*fall*max(.7*skySheen,mix(.40,1.,smoothstep(-.14,.67,power)));
    float shadeLine=1.-smoothstep(.021,.076,abs(a-.61+.16*t));
    c=mix(c,shine,(.24+.49*s)*ribbon);
    c=mix(c,vec3(.258,.207,.207),(.115+.25*edge)*skySheen*(1.-abs(a)*.71));
    c=mix(c,dark,.56*shadeLine*smoothstep(.15,.39,t));
    c=mix(c,dark,smoothstep(.8,1.,abs(a))*.69);
  }
  float rim=(1.-smoothstep(.14,.46,viewAngle))*smoothstep(-.025,.59,power+.25*n.y);
  return mix(c,shine,.64*rim);
}
void main(){
  vec3 p=vBind;
  int part=vPart,flags=int(vTraits.y+.5);
  bool woman=(flags&65536)!=0;
  int cut=(flags>>9)&15;
  vec3 n=normalize(vNormal)*(gl_FrontFacing?1.:-1.);
  vec3 eye=normalize(cameraPosition-vPoint);
  float facing=abs(dot(n,eye));
#ifdef PORTRAIT
  vec3 sun=normalize(vec3(-.51,.83,.49));
#else
  vec3 sun=normalize(mix(uSunDir,vec3(-.46,.73,.52),uNight));
#endif
  float power=dot(n,sun);
  float light=smoothstep(-.147,-.105,power);
  vec3 skin=skinInk(vTraits.x);
  vec3 tint=mix(vec3(.842,.681,.724),vec3(1.),light);
  vec3 c=skin*tint;
  float coverage=1.;
  vec3 key=vec3(.081,.052,.102);
  bool hair=part==3||part==63||part==64||part==65||part==39||part==41||part==31||part==15||part==29||part==30||part==40;
  if(hair)c=hairInk(n,power,facing,cut);
  else if(part==4)c=expressionInk(p,skin,woman,power);
  else if(part==16){
    // Clear acetate. Only the rim and temple pieces have geometry.
    // The face is already in the buffer, so the eyes stay unobscured.
    float edge=1.-smoothstep(.22,.81,facing);
    float shine=smoothstep(.68,.98,dot(n,normalize(sun+eye)));
    float sky=smoothstep(-.24,.66,n.y);
    c=mix(vec3(.31,.275,.29),vec3(.85,.922,.953),sky);
    c=mix(c,vec3(.989,.986,.96),shine);
    coverage=.29+.33*edge+.3*shine;
  }
  else if(part==60)c=mix(skin,skin*vec3(.761,.515,.492),smoothstep(.19,.53,vPen.z));
  else if(part==61)c=key;
  else if(part==62)c=mix(vec3(.521,.547,.633),vec3(1.,.956,.842),smoothstep(-.2,-.124,power));
  else c=styleInk(p,skin,tint,light);
  bool clothTop=part==0||part==37||part==49||part==76||part==66||part==45||part==67||part==68;
  if(clothTop){
    // Broad planes pick up the skylight. The patch under long hair
    // follows the garment, so it never swims as the character turns.
    c*=.92+.19*smoothstep(-.63,.58,n.y);
    if(cut==7||cut==2){
      float back=(1.-smoothstep(-121.,-48.,p.z))*(1.-smoothstep(84.,223.,abs(p.x)));
      c*=1.-.22*back*smoothstep(1228.,1442.,p.y+abs(p.x)*.27);
    }
  }
  // The thin edge of an ear and the sides of a finger can transmit light.
  // Preserve the inked contour above the warm, narrow transmitted band.
  if(part==1||part==60||part==4){
    float thin=part==60?.84:part==1?smoothstep(714.,855.,abs(p.x)):.19;
    float through=smoothstep(.03,.86,-dot(eye,sun))*smoothstep(-.87,.13,power);
    c=mix(c,vec3(1.,.52,.35),thin*through*(1.-smoothstep(.12,.69,facing))*.47);
  }
  float farCast=smoothstep(5.,19.,length(cameraPosition-vPoint));
  float ink=mix(.115,.222,smoothstep(.001,.053,fwidth(facing)))*(1.-.23*farCast);
  bool hand=part==1&&abs(p.x)>711.;
  if(hand)ink*=.46;
  float rim=(1.-smoothstep(ink-.058,ink+.03,facing));
  if(hand)rim*=1.-.72*smoothstep(3.,10.,length(cameraPosition-vPoint));
  if(part!=62&&part!=16)c=mix(c,mix(key,c,.24*farCast),rim*(hair?.76:.96));
#ifdef PORTRAIT
  outC=vec4(c*coverage,coverage);
#else
  vec3 gloss=vec3(0.);
  float interior=clamp(vTraits.z,0.,1.);
  float face=part==4||part==1||part==60?1.:0.;
  vec3 lamps=lightOnCloth(vPoint,n,eye,face,float(hair),gloss)*uEye;
  float sky=clamp(projectedSun(vPoint,sunFoot(vPoint)),0.,1.);
  // A narrow band of transmitted light sits *inside* the outline.
  // Cut it in shadow and after dusk, including floodlit sports scenes.
  if(hair||clothTop){
    float back=smoothstep(.19,.94,-dot(eye,sun));
    float band=smoothstep(.125,.277,facing)*(1.-smoothstep(.316,.699,facing));
    float keySide=smoothstep(-.62,.24,power+.31*n.y);
    float sunlit=back*band*keySide*sky*(1.-interior)*(1.-uNight);
    c+=vec3(1.,.707,.46)*sunlit*(hair?.164:.11);
    if(hair)c+=vec3(.047,.044,.052)*smoothstep(-.53,.8,n.y)*(.9-.45*uNight);
    if(uCastInk>0.){
      // A cool sky plane on the tops of the locks, then a narrower
      // broken amber edge on the sunward crests and shoulders.
      float exterior=uCastInk*(1.-interior)*(1.-uNight);
      float clear=1.-smoothstep(.22,.83,uCloudiness);
      float sweep=smoothstep(-.13,.47,n.y+.21*power)*(1.-.65*rim);
      float arc=back*band*smoothstep(-.47,.1,power+.54*n.y);
      float edge=arc*clear*smoothstep(.015,.18,uSunDir.y)*sky;
      vec3 accent=hair?vec3(.263,.157,.083):vec3(.21,.126,.074);
      c+=exterior*(accent*edge+vec3(.059,.054,.068)*sweep*(hair?1.:.38));
    }
  }
  vec3 skyLight=mix(vec3(.651,.697,.82),vec3(1.05,1.01,.976),sky);
  // Keep the face legible as the wearer moves from sun to a covered
  // gallery. A light wall returns some of its colour into the shade.
  vec4 bounce=shelterAt(vPoint+.21*vec3(n.x,0.,n.z));
  float ambient=1.-.62*sky;
  vec3 chroma=clamp(uSkyColor/max(.04,dot(uSkyColor,vec3(.333))),.51,1.55);
  skyLight*=mix(vec3(1.),chroma,.27*ambient*smoothstep(-.89,.43,n.y));
  skyLight*=1.-(.384-.127*face)*ambient*bounce.a;
  skyLight+=bounce.rgb*ambient*(.617-.222*n.y);
  skyLight+=vec3(.085,.053,.032)*ambient*smoothstep(.0,.9,-n.y)*(1.-.74*bounce.a);
  if(uCastInk>0.){
    float band=smoothstep(.21,.68,sky)-sky;
    skyLight+=uCastInk*(vec3(.168,.148,.121)*band+
      vec3(.081,.035,.004)*sky*smoothstep(.03,.62,power));
  }
  vec3 keyLight=mix(skyLight,vec3(.30,.363,.561)+min(lamps*1.03,vec3(.787,.687,.599)),uNight);
  keyLight=mix(keyLight,vec3(.96,.89,.82),interior);
  keyLight=mix(keyLight,vec3(1.,.987,.989),max(uPortraitFill*.87,vTraits.z== -1.?.708:.0));
  vec3 rgb=(pow(max(c,vec3(.0)),vec3(2.15))*keyLight+.0068)/max(.07,uEye)+min(gloss,.051/max(.07,uEye));
  outC=vec4(applyFog(rgb,vPoint)*coverage,coverage);
#endif
}`;

export function castMaterial(field,texture,portrait=false){
  return new ShaderMaterial({name:'Students',glslVersion:GLSL3,side:DoubleSide,
    // Keep one instanced draw. The post pass reads a .375 student mask
    // in scene alpha, while the wardrobe reads normal portrait opacity.
    blending:CustomBlending,blendSrc:OneFactor,blendDst:OneMinusSrcAlphaFactor,
    blendSrcAlpha:ConstantAlphaFactor,blendDstAlpha:OneMinusSrcAlphaFactor,blendAlpha:portrait?1:.375,
    vertexShader,fragmentShader:(portrait?'':COMMON)+paint,
    defines:portrait?{PORTRAIT:1}:{},uniforms:{...(portrait?{}:field.uniforms),
      tPeople:{value:texture},uPortraitFill:{value:0}}});
}
