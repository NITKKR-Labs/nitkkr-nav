// The camera and the planar mirror see the same direction field. Packed
// relief keeps parallax, edge lighting and wind independent of resolution.
export const EVENING_SKY=/* glsl */ `
uniform sampler2D tEvening;
uniform float uEveningReady;

float eveningShell(float v,float w){return exp(-v*v*w);}

// The lower bank catches the last pink edge after the disc has set.
vec4 roseBank(vec2 p,vec3 d,vec3 folds,float ink){
  if(p.x<.05||p.y>.56)return vec4(0.);
  float turn=atan(d.z,d.x+1.e-7)/TAU;
  vec4 head=sunlitHeads(turn+folds.x*.0056,p.y+folds.y*.029,1.);
  float edge=head.a+folds.z*.227;
  float a=smoothstep(.37,.69,edge)*smoothstep(.072,.261,p.x)*
    smoothstep(.013,.118,p.y)*(1.-smoothstep(.435,.542,p.y));
  vec2 n=head.rg*2.-1.;
  float incidence=dot(n,vec2(-.68,.48))+.63*(head.b-.5)+.295*folds.x;
  float band=smoothstep(-.47,.65,incidence);
  band=mix(band,.25*smoothstep(.22,.28,band)+.37*smoothstep(.49,.54,band)+.38*smoothstep(.77,.81,band),ink);
  float edgeLight=(1.-smoothstep(.53,.717,edge))*smoothstep(-.32,.36,incidence);
  vec3 m=mix(vec3(.067,.056,.161),vec3(.732,.203,.234),band);
  m+=vec3(1.51,.404,.168)*edgeLight;
  m*=1.+ink*vec3(.31,.16,.38);
  return vec4(m,a);
}

// The clear sky keeps big areas of negative space. The blue channel
// contains fine, sheared cloud streaks. Only their tips glow in sunlight.
vec3 honeyAir(float h,float sd,float streak,float ink,out float a){
  vec3 blue=mix(vec3(.111,.287,.553),vec3(.014,.081,.251),smoothstep(.21,.712,h));
  blue*=1.+vec3(-.24,.027,.25)*ink;
  vec3 air=mix(vec3(.873,.42,.048),vec3(.42,.475,.506),smoothstep(.023,.23,h));
  air=mix(air,blue,smoothstep(.121,.386,h));
  float hot=pow(sd,20.);
  air+=vec3(.17,.086,.003)*hot;
  float tufts=smoothstep(.462,.712,streak);
  float blades=smoothstep(.483,.591,streak);
  a=mix(tufts,blades,ink)*(.75+.25*ink);
  vec3 fibre=mix(vec3(.783,.464,.24),vec3(1.86,.855,.243),smoothstep(.535,.701,streak));
  return mix(air,fibre,a*.77);
}

vec3 roseAir(float h,float x,float streak,float ink,out float a){
  vec3 blue=mix(vec3(.129,.116,.344),vec3(.021,.068,.259),smoothstep(.17,.57,h));
  blue*=1.+vec3(-.06,.275,.62)*ink;
  vec3 air=mix(vec3(1.05,.154,.063),vec3(.337,.13,.289),smoothstep(.021,.164,h));
  air=mix(air,blue,smoothstep(.092,.292,h));
  float blades=smoothstep(.326,.692,streak);
  a=mix(blades,.471*smoothstep(.362,.431,streak)+.529*smoothstep(.501,.624,streak),ink);
  a*=1.-smoothstep(.19,.655,h)*.54;
  vec3 fleece=mix(vec3(.173,.097,.261),vec3(1.18,.204,.137),smoothstep(.35,.67,streak));
  fleece+=vec3(.267,.054,.012)*ink*a;
  air+=vec3(.232,.042,.032)*eveningShell(x+.04,3.)*eveningShell(h-.035,96.);
  return mix(air,fleece,a*.884);
}

// A ragged slot through the bank. The baked depth controls transmission
// and local shadows. Rays are constrained to the air below the slot.
vec3 monsoonAir(vec2 p,vec3 layer,vec3 f,float ink,out float a){
  float x=p.x,h=p.y;
  vec3 blue=mix(vec3(.191,.211,.221),vec3(.042,.087,.124),smoothstep(.238,.662,h));
  blue*=1.+vec3(-.31,.051,.39)*ink;
  vec3 air=mix(vec3(.862,.242,.043),vec3(.249,.191,.199),smoothstep(.018,.194,h));
  air=mix(air,blue,smoothstep(.115,.393,h));
  float cut=h-(.202+.321*x+.391*x*x+.025*f.g);
  float arc=eveningShell(cut,138.)*eveningShell(x-.183,7.08);
  float fringe=smoothstep(.331,.658,layer.b);
  air+=vec3(1.076,.329,.021)*arc*(.51+1.25*fringe);
  air+=vec3(.251,.141,.077)*fringe*(1.-smoothstep(.33,.83,h));
  float rain=(1.-smoothstep(.097,.224,h+.046*f.r))*eveningShell(x+.652,18.4);
  vec3 sheet=textureLod(tNoise,vec2(x*7.-h*.71,h*1.17),1.).rgb;
  float shafts=dot(sheet,vec3(.3,.4,.3));
  air=mix(air,vec3(.129,.134,.161),rain*(.64+.25*shafts));

  float base=smoothstep(.024,.865,layer.r);
  a=mix(base,smoothstep(.076,.603,layer.r),ink);
  float lit=clamp(layer.g+.041*f.b,0.,1.);
  float split=mix(lit,.17+.126*smoothstep(.218,.264,lit)+.117*smoothstep(.329,.369,lit)
    +.194*smoothstep(.423,.477,lit)+.243*smoothstep(.59,.653,lit)+.16*smoothstep(.748,.793,lit),ink);
  vec3 shade=mix(vec3(.016,.022,.04),vec3(.113,.128,.157),smoothstep(.083,.499,split));
  shade*=1.+vec3(.21,.11,.46)*ink;
  float flow=smoothstep(.412,.724,split);
  float transmission=1.-smoothstep(.25,.95,layer.r);
  float edgeLight=flow+.61*transmission;
  float light=arc+.68*eveningShell(x-.232,10.)*eveningShell(h-.451,48.);
  vec3 heat=vec3(1.71,.48,.039)*(.064+1.37*light);
  vec3 cloud=shade+edgeLight*heat;
  cloud+=vec3(.133,.039,.008)*light*(.27+.73*split);
  cloud+=vec3(.033,.013,.003)*eveningShell(h-.23,34.);
  cloud=mix(cloud,vec3(.52,.151,.045),.81*(1.-smoothstep(.031,.211,h)));
  air=mix(air,cloud,a);
  float r=x-h*.871;
  float shaftsLow=(eveningShell(r+.161,1344.)+.63*eveningShell(r+.274,471.)+
    .356*eveningShell(r+.113,2843.))*smoothstep(.046,.141,h)*(1.-smoothstep(-.027,.051,cut));
  air+=vec3(.527,.191,.024)*shaftsLow*(.88+.12*shafts);
  return air;
}

vec4 eveningDome(vec3 d,float sd,inout vec3 air){
  float strength=dot(uEvening,vec3(1.))*uEveningReady;
  if(strength<.001)return campusDome(d,sd,air);

  // Reference the stationary direction of sunset on this date. Do not
  // drag the clouds round the world as the clock advances. The local
  // horizon relation is z = tan(latitude)*sin(elevation) + constant.
  float north=clamp(uSunAt.z+(.048-uSunAt.y)*.576,-.9,.9);
  vec2 axis=vec2(-sqrt(1.-north*north),north);
  vec2 p=vec2(atan(dot(d.xz,vec2(-axis.y,axis.x)),dot(d.xz,axis)+1.e-7),asin(clamp(d.y,0.,1.)));
  strength*=(1.-smoothstep(.811,1.234,abs(p.x)))*(1.-smoothstep(.733,.998,p.y));
  if(strength<.001)return campusDome(d,sd,air);

  float ink=uCastInk;
  vec3 weight=uEvening/max(.0001,dot(uEvening,vec3(1.)));
  vec2 drift=sin(uWindScroll*.00061);
  vec3 f=textureLod(tNoise,p*6.1-.235*drift,0.).rgb-.5;
  f+=.34*(textureLod(tNoise,p*28.6-.63*drift,0.).gbr-.5);
  vec2 uv=(p-vec2(.105,.042)*drift*(.36+p.y)+f.xy*vec2(.013,.009))/vec2(2.56,1.04)+vec2(.5,0.);
  vec3 layers=textureLod(tEvening,uv,0.).rgb;
  layers.b=clamp((layers.b-layers.g+.174)/.52,0.,1.);
  layers.g=clamp((layers.g-.187)/.451,0.,1.);
  vec3 sky=vec3(0.);
  float cover=0.,a=0.;
  if(weight.x>.0001){
    sky+=weight.x*honeyAir(p.y,sd,layers.b,ink,a);
    cover+=weight.x*a;
  }
  if(weight.y>.0001){
    sky+=weight.y*monsoonAir(p,layers,f,ink,a);
    cover+=weight.y*a;
  }
  if(weight.z>.0001){
    vec3 rose=roseAir(p.y,p.x,layers.b,ink,a);
    vec4 bank=roseBank(p,d,f,ink);
    sky+=weight.z*mix(rose,bank.rgb,bank.a);
    cover+=weight.z*max(a,bank.a);
  }

  float direct=(1.-weight.z)*smoothstep(-.008,.013,uSunAt.y);
  float light=direct*(1.-.81*cover);
  sky+=light*(mix(vec3(.59,.458,.052),vec3(.604,.203,.031),weight.y)*
    (.52*pow(sd,97.)+.9*pow(sd,1510.))+vec3(1.04,.728,.132)*pow(sd,10600.)
    +uSunDisc.r*vec3(8.,7.89,6.83)*sunFace);
  sky*=mix(vec3(1.),vec3(.991,1.02,1.11),ink);
  sky*=1.-.33*smoothstep(.064,.139,-uSunAt.y);
  float alpha=clamp(cover,0.,1.);
  if(strength>=.999){
    air=sky;
    dayWindow=1.-alpha;
    return vec4(sky*alpha,alpha);
  }
  vec4 c=campusDome(d,sd,air);
  dayWindow=mix(dayWindow,1.-alpha,strength);
  vec4 both=mix(c,vec4(sky*alpha,alpha),strength);
  air=mix(air*(1.-c.a),sky*(1.-alpha),strength)/max(.00001,1.-both.a);
  return both;
}
`;
