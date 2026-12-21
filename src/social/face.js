// Each movement owns its clock. Matching the face to the same phase
// keeps a room spectator and a slow-motion replay on the same gesture.
// Stay at the neutral value on both sides of a repeated gesture.
export function footballExpression(workout){
  if(!Number.isFinite(workout?.phase))return .25;
  const phase=workout.phase;
  const beat=Math.sin(Math.PI*phase);
  const lift=beat*beat;
  switch(workout.kind){
    case 'applaud':return .25+.69*lift*(2-lift);
    case 'coach':return .25+lift*(.33+.089*Math.sin(6*Math.PI*phase));
    case 'beckon':return .25+.385*lift;
    case 'listen':return .25+.132*lift;
    case 'parry':return .25-.232*lift;
    case 'trap':case 'instep':return .25-.19*lift;
    default:return .25;
  }
}

// Facial details use bind-space landmarks in millimetres. The eye spheres,
// glasses and brow remain aligned when the neck moves or the head turns.
export const faceShape=/* glsl */ `
vec3 shapeFace(vec3 p,bool feminine,vec4 expression,vec4 profile){
  vec3 m=1000.*p;
  float x=abs(m.x),y=m.y,z=m.z;
  float front=smoothstep(16.,94.,z);
  float chin=1.-smoothstep(1636.,1706.,y);
  float cap=smoothstep(1593.,1624.,y);
  float jaw=chin*cap;
  float cheek=1.-smoothstep(2.,32.,length(vec2(x-46.,y-1704.)));
  float chinTip=(1.-smoothstep(1629.,1654.,y))*front*cap;
  float mouth=(1.-smoothstep(22.,39.,x))*(1.-smoothstep(7.,26.,abs(y-1665.4)))*front;
  float smile=expression.y;
  if(feminine){
    // Ease the neck back into the shoulder seams. Keep the chin in
    // front of the throat and leave room below the lower lip when the
    // cheeks lift. The two profiles share the same jaw hinge.
    float throat=(1.-cap)*smoothstep(1505.,1568.,y)*(1.-smoothstep(70.,127.,x));
    m.x*=1.-.135*jaw-.121*throat+.021*cheek;
    m.z+=front*(-8.47*jaw+3.93*cheek)+1.41*chinTip;
    m.y+=chinTip*4.08;
    float nose=(1.-smoothstep(4.,16.,x))*(1.-smoothstep(5.,29.,abs(y-1699.)));
    m.z-=nose*front*5.16;
    m.x*=1.-.127*nose*front;
    m.y+=nose*front*1.73;
    m.z+=mouth*(.63-.0016*x*x);
  }else{
    m.x*=1.+.059*jaw+.016*cheek;
    m.z+=1.68*front*cheek+2.21*chinTip;
  }
  float tip=front*(1.-smoothstep(1696.,1731.,y))*smoothstep(1681.,1696.,y)
    *(1.-smoothstep(6.,19.,x));
  m.x*=1.+.091*jaw*profile.x+.106*tip*profile.y;
  m.y+=chinTip*(2.06+3.49*profile.x)+tip*1.82*profile.z;
  m.z+=2.99*tip*profile.y+2.86*front*cheek*profile.z+1.91*profile.x*chinTip;
  // Move both mouth corners and the cheek above them. The central
  // philtrum and the chin remain still.
  float corner=mouth*smoothstep(4.,28.,x);
  m.y+=corner*smile*(7.27+.91*profile.z*sign(m.x))+cheek*front*smile*2.17;
  m.x*=1.+(.059*smile+.057*profile.w)*mouth;
  m.z-=corner*smile*2.17;
  if(y>1721.&&y<1748.&&x<55.&&z>80.){
    float lidWidth=1.-smoothstep(8.,18.,abs(x-32.));
    float upper=smoothstep(1732.,1737.6,y)*(1.-smoothstep(1738.,1747.,y));
    float lower=(1.-smoothstep(1730.,1734.,y))*smoothstep(1721.,1729.,y);
    float blink=expression.x*lidWidth;
    // The upper lid relaxes slightly as the lower one follows the
    // cheek. Leave the eyelids in contact through a complete blink.
    float ease=.59*smile+.17*profile.x+.68*(1.-smoothstep(.02,.25,smile));
    m.y+=lidWidth*(((-.197-ease)*upper+.116*lower)*(1.-blink)+.036*(x-32.));
    if(feminine){
      m.y+=lidWidth*((.178*upper-.047*lower)*(1.-blink)+.038*(x-32.));
      m.z-=.495*lidWidth;
    }
    m.y+=(-7.12*upper+1.12*lower)*blink;
    m.y+=.81*lower*smile*lidWidth*(1.-blink);
    m.z+=1.88*blink*upper;
  }
  return m*.001;
}
`;

export const facePaint=/* glsl */ `
float fadeLine(float q,float width,float feather){
  return 1.-smoothstep(width-feather,width+feather,abs(q));
}
void lips(inout vec3 c,vec3 m,bool fem){
  float x=abs(m.x);
  float s=x/(fem?24.1:23.7);
  float bow=1.25*rib(x-6.,5.8)-.84*rib(x,4.);
  float seam=1665.46-.0049*x*x+.46*rib(x-9.,7.);
  float d=m.y-seam;
  float shape=pow(max(.0,1.-s*s),.68);
  float top=((fem?6.84:6.12)+bow)*shape;
  float bottom=(fem?7.66:6.57)*shape;
  float fade=1.-smoothstep(21.,26.,x);
  float coverage=fade*smoothstep(-bottom-1.17,-bottom+1.16,d)*(1.-smoothstep(top-1.22,top+1.11,d));
  float lower=1.-smoothstep(-1.,1.,d);
  float grove=.919+.054*sin(1.94*m.x+.172*d+.76*sin(.73*m.x))+.019*sin(3.19*m.x-.42*d);
  float wet=rib(d+3.57,2.3)*rib(x,14.);
  vec3 rose=fem?vec3(.924,.394,.432):vec3(.847,.522,.548);
  vec3 pigment=c*rose*mix(.811,1.057,lower)*grove;
  pigment+=vec3(.054,.031,.027)*wet;
  c=mix(c,pigment,.814*coverage);
  c*=1.-.547*fade*fadeLine(d,.488,.904);
  c*=1.-.144*fade*rib(d+bottom+2.,3.);
  c*=1.-.209*rib(x-22.,4.)*rib(d,2.96);
}
void pigment(inout vec3 c,vec3 p,bool fem,vec4 expression,float shape){
  vec3 m=p*1000.;
  float x=abs(m.x),y=m.y;
  if(y<1606.)return;
  if(m.z<34.||x>79.){
    // Warm transmitted light around the thinner edge of the ear.
    float ear=smoothstep(67.,80.,x)*rib(y-1701.,43.)*rib(m.z+6.,46.);
    c*=mix(vec3(1.),vec3(1.169,.871,.847),ear);
    return;
  }
  float front=smoothstep(35.,83.,m.z);
  // Subtle shadow on the underside of the nose and along its wings.
  float nostril=length(vec2(x-8.63,(y-1694.7)*1.96));
  float wing=(1.-smoothstep(1.4,6.7,abs(x-15.64)))*(1.-smoothstep(1.4,9.4,abs(y-1695.)));
  c*=1.-front*(.621*(1.-smoothstep(1.21,4.32,nostril))+.124*wing);
  c*=1.-.162*front*rib(y-1692.5,8.)*rib(x,14.);
  float liveliness=front*rib(y-1694.,32.)*rib(x-49.,27.);
  c*=mix(vec3(1.),fem?vec3(1.08,.872,.869):vec3(1.06,.938,.934),liveliness);
  if(y>1648.&&y<1679.&&x<33.&&m.z>86.)lips(c,m,fem);
  if(y>1647.&&y<1696.&&x<45.){
    float nasolabial=17.2+.457*(1695.-y)-.0054*pow(abs(1695.-y),2.);
    c*=1.-front*(.059+.14*expression.y)*rib(x-nasolabial,3.76)*rib(y-1678.,18.);
    c*=1.-front*.093*rib(x,1.98)*rib(y-1682.,8.);
  }
  if(y>1710.&&y<1774.&&m.z>57.){
    float dx=x-32.;
    float hollow=length(vec2(dx,(y-1732.)*1.52));
    c*=mix(.829,1.,smoothstep(7.23,31.,hollow));
    // A shallow fold above the eye, tear line, and a soft lower lash.
    // All follow the same lateral axis as the iris and blink.
    float lateral=1.-smoothstep(10.9,17.1,abs(dx));
    float a=clamp(1.-dx*dx/249.,.0,1.);
    float frontFold=1740.95+1.1*a-2.54*(1.-a);
    float lowFold=1729.+2.19*(1.-a);
    c*=1.-lateral*.26*fadeLine(y-frontFold,.24,.88);
    c*=1.-lateral*.114*fadeLine(y-lowFold,.25,1.1);
    c*=1.-lateral*.075*fadeLine(y-lowFold+4.7,.26,1.59);
    float lash=1738.47-4.57*(1.-a);
    float root=lateral*fadeLine(y-lash,fem?.762:.491,.88);
    if(fem){
      float tip=1734.17+.438*(dx-14.);
      root=max(root,fadeLine(y-tip,.432,.89)*smoothstep(10.4,14.,dx)*(1.-smoothstep(15.,19.3,dx)));
    }
    c=mix(c,vec3(.023,.011,.008),root*(fem?.932:.751));
    float inner=1.-smoothstep(.63,3.84,length(vec2(x-17.8,y-1732.6)));
    c*=mix(vec3(1.),vec3(.84,.549,.617),inner);
    // The inner third rises more slowly than the tapered outer third.
    float s=clamp((x-10.6)/47.,0.,1.);
    float arch=sin(s*2.74);
    // The same live expression that raises the cheeks also moves the
    // brow. A glance lifts the leading side by less than a millimetre.
    float glance=expression.z<0.?0.:clamp(expression.w*279.,-1.,1.);
    float focus=1.-smoothstep(.02,.25,expression.y);
    float lift=1.37*(expression.y-.5)-.69*expression.x;
    lift-=1.71*focus*(1.-s);
    float path=1747.89+(4.17+1.26*shape)*arch-s*s*3.93+(fem?2.33:0.)
      +(.71+.58*shape)*sign(m.x)*s+lift*(1.-s*s)+.72*sign(m.x)*glance*arch;
    float width=(fem?2.61:3.33)*(1.-.637*s+.136*arch)+.312*shape;
    float off=y-path;
    float strand=x*4.279-off*(1.21+5.31*s)+.417*sin(x*.819);
    float fine=(1.-smoothstep(1.58,4.2,fwidth(strand)))*sin(strand);
    float taper=smoothstep(7.5,18.,x)*(1.-smoothstep(51.8,61.6,x));
    float soft=.147*sin(.667*x-.391*off+1.24*s)+.08*sin(1.837*x-.822*off);
    float brow=taper*fadeLine(off+.164*fine+soft,width,1.393);
    c=mix(c,vec3(.023,.014,.009),brow*(.891+.034*fine-.054*soft));
    c*=1.-.061*fadeLine(off,width+2.,2.)*taper;
  }
  float edge=1000.*hairline(atan(x,m.z+13.));
  float shadow=smoothstep(-12.,3.,y-edge)*front;
  c*=1.-.451*shadow-.078*smoothstep(1751.,1785.,y);
}
vec3 eyeball(vec3 p,vec3 skin,vec4 expression,float elevation,bool fem,float hue){
  float blink=expression.x;
  float gaze=expression.z<0.?.0:expression.w;
  float x=abs(p.x)*1000.-31.77;
  vec2 lens=vec2(x-sign(p.x)*gaze*1000.,(p.y-1.73454-elevation)*1000.);
  float r=length(lens);
  float a=atan(lens.y,lens.x);
  float fine=1.-smoothstep(.17,.58,fwidth(a));
  float sunburst=1.+fine*(.22*sin(a*36.+.271*r)+.142*cos(a*71.+r));
  float pupil=3.04+.27*hue;
  vec3 brown=mix(vec3(.031,.014,.008),vec3(.091,.042,.016),.56-.404*sin(a));
  brown*=1.+vec3(.24,.289,.201)*hue;
  brown*=sunburst;
  float edge=smoothstep(4.79,5.99,r);
  brown=mix(brown,vec3(.014,.006,.004),.938*edge);
  vec3 iris=mix(vec3(.005,.003,.002),brown,smoothstep(pupil-.33,pupil+.26,r));
  vec3 white=vec3(.403,.382,.368);
  white*=1.-.479*smoothstep(7.,15.,abs(x));
  white*=mix(vec3(1.),vec3(1.09,.613,.595),1.-smoothstep(-14.9,-8.77,x));
  vec3 c=mix(iris,white,smoothstep(5.61,6.47,r));
  float upper=1738.27-.0228*x*x-8.43*blink+.035*x;
  float lower=1729.67+.0122*x*x+.81*blink+.035*x;
  upper-=(.47+.59*expression.y+.68*(1.-smoothstep(.02,.25,expression.y)))*(1.-blink);
  lower+=(.29+.34*expression.y)*(1.-blink);
  if(fem){
    upper+=.174*(1.-blink)+.038*x;
    lower-=.055*(1.-blink)-.038*x;
  }
  float y=p.y*1000.;
  float gap=min(upper-y,y-lower);
  // Upper lid shades the sclera. The cool wet highlight is anchored on
  // the cornea, with a much smaller highlight from the lower tear line.
  c*=.497+.503*smoothstep(-.84,3.27,upper-y);
  float shine=length((lens-vec2(-1.65*sign(p.x),1.61))*vec2(.864,1.11));
  c+=vec3(.823,.89,.939)*(1.-smoothstep(.29,1.18,shine));
  c+=vec3(.088,.115,.131)*rib(length(lens-vec2(1.24*sign(p.x),1.13)),.77);
  c+=vec3(.067,.074,.092)*rib(r-4.79,.91)*rib(a+1.3,.812);
  float line=fadeLine(y-lower-.6,.14,.39)*rib(x,10.1);
  c+=vec3(.106,.093,.077)*line;
  c=mix(skin*.736,c,smoothstep(-.63,.58,gap));
  c*=1.-(fem?.844:.749)*fadeLine(y-upper,.352,.871);
  c*=1.-.25*fadeLine(y-lower,.144,.688);
  return c;
}
`;
