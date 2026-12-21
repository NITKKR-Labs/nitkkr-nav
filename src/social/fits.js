import {faceShape} from './face.js';
import {Color} from 'three';
import {LOOK_OPTIONS} from './appearance.js';

const linear=c=>{
  const tint=new Color(c);
  return 'vec3('+tint.toArray().map(v=>v.toFixed(5)).join(',')+')';
};

// Fit pieces in the bind pose before the common joint transforms. Adjusting
// the cloth here preserves the same articulated hands, knees and pedals.
export const tailoring=/* glsl */ `
${faceShape}
bool shortSleeve(int top){return top<3 || top==6;}
bool hideInPool(int id){
  return id==3||id==13||id==16||id==34||id==44||id==47;
}
bool wrongFit(int id,int head,int top,int cut,int flags){
  return (id==14 && head!=1) || (id==15 && head!=2) ||
    (id==16 && (flags & 4)==0) || ((flags&8)!=0 && id>=6 && id<=12) ||
    (id>=24 && id<=26 && (flags&16)==0) ||
    (id>=29 && id<=32 && id-26!=head) ||
    ((id==33 || id==35) && top!=4) ||
    (id>=39 && id<=41 && id-32!=head) ||
    ((id==42 || id==43 || id==50) && cut!=1) ||
    (id==45 && top!=7) || (id==46 && cut!=4) ||
    (id==48 && head!=8) || (id==49 && shortSleeve(top)) ||
    (id==51 && head<7);
}

vec3 fit(vec3 p,int id,int head,int shirt,int cut,bool fem,vec4 expression,vec4 profile){
  float side=sign(p.x),wide=abs(p.x);
  if(id==36){
    // The ankle and shin have a different centreline from the thigh. Add
    // ease per section and scrunch the last two folds above the trainer.
    float leg=1.-smoothstep(.822,.989,p.y);
    float hem=1.-smoothstep(.143,.268,p.y);
    float knee=1.-smoothstep(.0,.184,abs(p.y-.521));
    float bend=smoothstep(.382,.713,p.y);
    vec2 axis=vec2(.12-.012*bend,-.041+.062*bend);
    vec2 dir=vec2(wide,p.z)-axis;
    dir/=max(.018,length(dir));
    float flare=cut==0?.037:cut==1?.046:cut==2?.027:cut==3?.024:-.011;
    float crease=.006*sin(p.y*68.+p.z*24.+side*.89)+.005*cos(p.y*91.+p.x*13.);
    float width=flare*(1.-.43*bend)+.005*knee+crease*(.286+.59*knee+.947*hem);
    if(cut==1)width-=.012*(1.-smoothstep(.117,.196,p.y));
    if(cut==2)width*=mix(.13,1.,smoothstep(.129,.219,p.y));
    if(cut==3)width-=.008*hem;
    if(cut==4)width=-.01;
    // Along the joined crotch keep shared edges sewn together.
    float inner=smoothstep(.005,.056,wide);
    p.x+=side*width*leg*dir.x*inner;
    p.z+=width*.924*leg*dir.y;
    p.y+=hem*(cut==3?.02:cut==2?.014:-.012+.007*sin(p.x*52.+p.z*22.)+.028*smoothstep(-.011,.098,p.z));
    if(fem)p.x*=1.+.068*smoothstep(.61,.905,p.y);
  }else if(id==0){
    float room=shirt==6?.19:shirt==7?.154:shirt==4?.162:shirt==3?.113:shirt==2?.022:.069;
    float skirt=1.-smoothstep(1.012,1.36,p.y);
    float wrap=1.-smoothstep(1.23,1.473,p.y);
    // Keep the shoulder seams and collar in place. Pull the looser hem
    // down to the hip and let the side seam break around the waist.
    p.x*=1.+room*(.39*skirt+.61*wrap)+.021*wrap;
    p.z+=room*wrap*(p.z-.029)+.0041*wrap*sin(p.x*97.+p.y*8.);
    float crease=(.73*sin(56.*p.x+p.y*7.3)+.64*sin(79.*p.x-p.y*4.6))*
      (1.-smoothstep(1.086,1.329,p.y));
    p.z+=crease*(.0032+.013*room)*smoothstep(.008,.116,abs(p.z))*sign(p.z);
    p.x+=.0029*wrap*skirt*sin(41.*p.z+5.*p.y);
    p.y-=skirt*skirt*(room*(cut==4?.145:.435)+.007*cos(p.x*31.));
    if(shirt==2){
      // The fitted jersey still needs to clear the track waistband and
      // the rising hip as the knee comes up for a trap or a sprint.
      float hem=1.-smoothstep(1.009,1.177,p.y);
      p.x*=1.+.051*hem;
      p.z+=hem*(.126*(p.z-.023)-.002);
      p.y+=.019*hem*smoothstep(.02,.141,p.z);
    }
    if(cut==4){
      p.x*=1.+.025*skirt;
      p.z+=.057*skirt*(p.z-.025);
    }
    if(fem){
      float waist=1.-smoothstep(.02,.168,abs(p.y-1.135));
      p.x*=1.-.056*waist+.051*(1.-smoothstep(.911,1.067,p.y));
      p.z+=.017*(1.-smoothstep(.057,.146,abs(p.y-1.369)))*smoothstep(.001,.14,p.z);
      p.z-=waist*.011*smoothstep(.02,.149,p.z);
    }
  }else if((id==8 || id==9) && p.z>0. && p.y>1.12){
    // Let the pad out over the chest for thicker layers and fuller fits.
    float room=shirt==6?.019:shirt==7||shirt==4?.016:shirt==3?.012:shirt==2?.002:.007;
    float thick=(room-.007)*(1.-smoothstep(1.23,1.473,p.y));
    float bend=fem?.016*(1.-smoothstep(.057,.146,abs(p.y-1.369))):0.;
    p.z+=(bend+thick)*smoothstep(.012,.121,p.z);
  }else if(id==37){
    float end=smoothstep(.23,.334,wide);
    float loose=shirt==6?.389:shortSleeve(shirt)?.112:.25;
    float seam=1.-smoothstep(.001,.016,abs(wide-.321));
    p.yz+=end*(loose+.038*seam)*(p.yz-vec2(1.531,-.076));
    p.x+=side*end*loose*.254;
  }else if(id==49){
    float bell=1.-smoothstep(.57,.633,wide);
    float pad=shirt==4?.092:shirt==7?.044:shirt==5?-.087:.015;
    p.yz+=bell*pad*(p.yz-vec2(1.52,-.076));
  }else if(id==1 || id==5){
    if(p.y>1.5 && wide<.135)p=shapeFace(p,fem,expression,profile);
    else if(wide>.279 && wide<.694){
      float scale=fem?-.105:0.;
      p.yz+=scale*(p.yz-vec2(1.509,-.076));
    }
  }else if(id==3){
    float crown=smoothstep(1.759,1.841,p.y);
    float front=smoothstep(-.025,.086,p.z)*crown;
    if(head==2||head==4){
      // Pull the hair upward toward the tie. Leave the ear loop in
      // place, with finer loose locks in front of it.
      float edge=1.-smoothstep(1.707,1.751,p.y);
      float temple=edge*smoothstep(.024,.047,p.z);
      p.y+=.014*temple+.012*edge*(1.-smoothstep(-.072,-.048,p.z));
      p.x+=.00164*temple*side;
    }else if(head==3){
      float flow=atan(p.x,p.z+.011);
      float loft=smoothstep(1.738,1.812,p.y);
      float roll=1.17*sin(5.*flow+47.*p.y);
      float curls=.0034*cos(17.*flow+p.y*151.+roll)+.0024*sin(21.*flow-121.*p.y-roll);
      p.xz*=1.+loft*(.15+7.*curls);
      p.y+=loft*(.015+curls);
    }else if(head==5){
      p.x-=.008*crown;
      p.z+=.007*front;
      p.y+=.003*front;
    }else if(head==0){
      p.y+=.009*crown+.0024*front*sin(127.*p.x);
      p.z+=.006*front;
      p.x-=.006*crown;
    }
  }else if(id==13||id==34){
    if(fem)p.yz-=.089*(p.yz-vec2(1.509,-.076));
  }else if(id==2 || id==44 || id==47){
    p.x+=side*(wide-.117)*.137;
    p.z+=.087*(p.z-.021);
    if(id==2)p.y+=.008*smoothstep(.016,.076,p.y);
    if(id==44)p.y+=.0067;
  }else if(id==15&&p.z<-.07){
    // An asymmetric ponytail peeks past the cheek in the studio and
    // sits above the shoulder strap when the student turns.
    float tail=1.-smoothstep(1.55,1.782,p.y);
    p.x+=tail*.059;
    p.z-=tail*.015;
    p.y-=tail*.028;
  }
  if(expression.z>1.5){
    // Fitted rash vest, swim tights, and soft aqua shoes share the same
    // joint weights as the dry clothes. Keep the wrists and eyes fixed.
    if(id==36){
      float knee=smoothstep(.43,.784,p.y);
      vec2 axis=vec2(side*.114,-.038+.061*knee);
      p.xz=mix(axis,p.xz,.55+.31*knee+.14*smoothstep(.714,.942,p.y));
    }else if(id==0){
      p.x*=.93+.07*smoothstep(1.37,1.52,p.y);
      p.z-=.086*(p.z-.018);
    }else if(id==37){
      p.yz-=.038*(p.yz-vec2(1.51,-.073));
    }else if(id==2 || id==17){
      p.x=mix(.117*side,p.x,.749);
      p.z=mix(-.031,p.z,.813);
      p.y=mix(.085,p.y,.752);
    }
  }
  return p;
}
// The two knee positions and a changing cross-section guide a cloth tube.
// Each ring stays around both legs even when the knees are staggered.
void drape(inout vec3 p,inout vec3 n,ivec4 joints,int row){
  float edge=clamp((1.029-p.y)/.696,0.,1.);
  float bend=1.-smoothstep(.468,.629,p.y);
  mat4 a=joint(joints.x,row),b=joint(joints.y,row);
  if(bend>.0){
    a=a*(1.-bend)+joint(joints.z,row)*bend;
    b=b*(1.-bend)+joint(joints.w,row)*bend;
  }
  vec3 l=(a*vec4(.112,p.y,.016-.043*bend,1.)).xyz;
  vec3 r=(b*vec4(-.112,p.y,.016-.043*bend,1.)).xyz;
  vec3 side=normalize(l-r+vec3(.061,0.,0.));
  vec3 down=(mat3(a)+mat3(b))*vec3(0.,1.,0.);
  vec3 outwards=normalize(cross(side,down)+vec3(0.,.0,.05));
  vec3 north=normalize(cross(outwards,side));
  vec2 ring=normalize(p.xz);
  float frill=length(p.xz);
  float waist=smoothstep(.0,.299,edge);
  float size=mix(.032,.075,waist)+.099*smoothstep(.12,.97,edge);
  float degrees=smoothstep(-.794,.794,ring.x);
  vec3 centre=mix(r,l,degrees);
  frill=mix(1.,frill,waist);
  p=centre+side*ring.x*size*frill+outwards*ring.y*(.084+.058*waist+.048*edge)*frill;
  p.y-=.015*edge*edge;
  n=normalize(mat3(side,north,outwards)*n);
}
`;

export const bottoms=/* glsl */ `
const vec3 dyes[8]=vec3[8](${LOOK_OPTIONS.bottom.map(linear).join(',')});
vec3 trousers(vec3 p,int cut,vec3 dye,float legSide){
  float crease=sin(p.y*82.+p.x*18.)*.034+sin(p.y*62.+p.z*41.)*.047;
  float across=abs(p.x);
  float ankle=1.-smoothstep(.171,.402,p.y);
  float knee=1.-smoothstep(.047,.212,abs(p.y-.563));
  float high=smoothstep(.88,1.015,p.y);
  float axis=-.041+.055*smoothstep(.462,.73,p.y);
  float line=abs(p.z-axis);
  vec3 base=dye*(.93+crease*(knee+.82*ankle+.41)-.38*high);
  if(cut==0){
    // Faded knees, honeycomb wear and double topstitching on denim.
    float front=smoothstep(-.052,.033,p.z);
    float wear=.23*knee*front+.16*smoothstep(.05,.205,across);
    base=mix(base,base*1.458+vec3(.049,.05,.057),wear);
    float seam=legSide*(1.-smoothstep(.009,.016,line));
    base*=1.-.227*seam;
    float dotted=repeatBand(p.y*114.,.309);
    float thread=1.-smoothstep(.00042,.0022,abs(line-.006));
    base=mix(base,vec3(.676,.48,.24),.546*seam*thread*dotted);
    base*=.72+.28*smoothstep(.114,.127,p.y);
  } else if(cut==1){
    float seam=legSide*(1.-smoothstep(.004,.007,line));
    base*=1.-.32*seam;
    base*=1.-.131*(1.-smoothstep(.009,.018,abs(p.y-.245)));
  } else if(cut==2){
    float strip=max(1.-smoothstep(.011,.014,line),1.-smoothstep(.001,.0039,abs(line-.019)));
    base=mix(base,vec3(.804,.763,.674),.934*legSide*strip);
    if(p.y<.147)base*=.69+.104*repeatBand(p.x*161.,.216);
  } else if(cut==3){
    float dart=abs(across-.12);
    float pressed=1.-smoothstep(.0,.017,dart);
    base*=1.+pressed*.114*sign(across-.12);
    if(p.y<.133)base*=.668;
  } else base=mix(dye*.19,vec3(.026,.031,.039),.77);
  return base;
}
`;
