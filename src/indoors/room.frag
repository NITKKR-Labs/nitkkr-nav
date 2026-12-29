in vec3 w,norm,base;
in vec2 vUv;
flat in vec4 data;
layout(location=0) out vec4 outC;
uniform highp sampler2D tIndoor;
uniform sampler2D tTurf,tFacade,tWood,tCloth,tTerrazzo,tStone,tAO,tInk;
uniform sampler2D tStrokes,tNoise;
uniform float uCastInk;
uniform mat4 roomProjection;
uniform vec4 bounds, floorSet;
uniform vec3 uSunColor,uSunDir,uSkyColor,uFogColor;
uniform float uNight,uCloudiness,uEye,strip,clock,texelSize;
uniform vec3 person;
uniform vec4 fixture,tubeRows;
uniform vec2 lamps;

/* Surface marks */

float sun(vec3 p) {
  vec3 q=(roomProjection*vec4(p,1.)).xyz*.5+.5;
  if(any(greaterThan(q.xy,vec2(.999)))||any(lessThan(q.xy,vec2(.001))))return 1.;
  float shadow=0.;
  vec2 size=vec2(texelSize);
  vec2 f=fract(q.xy/size-.5);
  vec2 t=q.xy+size*(.5-f);
  for(int i=0;i<4;i++){
    vec2 m=vec2(i%2,i/2);
    vec2 weight=mix(1.-f,f,m);
    float z=texture(tIndoor,t+size*(m-.5)).r;
    shadow+=weight.x*weight.y*smoothstep(q.z-.00079,q.z-.00021,z);
  }
  return shadow;
}
float hash(vec2 p){return fract(sin(dot(p,vec2(12.989,78.213)))*43758.55);}
float grout(vec2 q,float width){
  vec2 dd=fwidth(q)*.56;
  vec2 gap=abs(fract(q+.5)-.5);
  vec2 line=1.-smoothstep(vec2(width)-dd,vec2(width)+dd+1e-6,gap);
  return max(line.x,line.y);
}
float band(float q,float width){
  float aa=fwidth(q)*.5+.001;
  float edge=abs(fract(q+.5)-.5);
  return (1.-smoothstep(width-aa,width+aa,edge))*(1.-smoothstep(.32,.72,aa));
}
// Small printed cotton motifs. Derivatives fade the stitching at a distance.
vec3 woven(vec3 color,vec2 p,float type,float seed){
  p+=seed*.45;
  p+=.0021*vec2(sin(p.y*25.),sin(p.x*37.));
  if(type==10.){
    float q=p.x*14.7+p.y*3.;
    color*=1.-.39*band(q,.19);
    color=mix(color,vec3(.87,.74,.51),.52*band(q+.29,.032));
  } else if(type==13.){
    vec2 q=p*10.2;
    color*=1.-.28*(band(q.x,.18)+band(q.y,.18));
    color=mix(color,vec3(.78,.74,.61),.47*max(band(q.x+.26,.029),band(q.y+.26,.029)));
  } else if(type==14.||type==15.){
    vec2 q=p*vec2(7.6,8.1);
    float aa=clamp(length(fwidth(q)),.001,.9);
    q.x+=.5*mod(floor(q.y),2.);
    vec2 f=fract(q)-.5;
    float r=length(f);
    float a=atan(f.y,f.x);
    float petals=abs(r-.15-.083*cos(6.*a));
    float pattern=(1.-smoothstep(.004,.04+.26*aa,min(petals,min(abs(r-.065),abs(r-.317)))))*(1.-smoothstep(.14,.51,aa));
    vec3 ink=mix(vec3(.84,.64,.416),vec3(.138,.08,.07),smoothstep(.3,.55,color.g));
    color=mix(color,ink,pattern*(type==14.?.78:.28));
    if(type==15.){
      float embroidery=(1.-smoothstep(.0,.018,abs(vUv.y-.081)))+.86*(1.-smoothstep(.0,.0028,abs(vUv.y-.099)));
      color=mix(color,vec3(.69,.46,.19),embroidery*.54);
      color*=.84+.17*smoothstep(.003,.064,min(vUv.x,1.-vUv.x));
    } else {
      float tape=1.-smoothstep(.059,.079,min(vUv.x,1.-vUv.x));
      color=mix(color,ink,tape*(.61+.18*sin(vUv.y*244.)));
    }
  }
  return color;
}
// Seven segment console. The panel's last instance attribute packs
// metres and tenths of a kilometre per hour.
float panelNumber(vec2 p,float value){
  vec2 a=fwidth(p);
  int k=int(clamp(floor(p.x),0.,2.));
  p.x-=float(k)+.5;
  int d=int(mod(floor(value/(k==0?100.:k==1?10.:1.)),10.));
  int bits=int[10](63,6,91,79,102,109,125,7,127,111)[d];
  vec2 q=abs(p);
  int h=(q.y<.37?64:p.y<0.?8:1);
  int v=p.x>0.?(p.y>0.?2:4):(p.y>0.?32:16);
  float dx=max(q.x-.256,abs(q.y-(h==64?0.:.744))-.061);
  float dy=max(abs(q.x-.321)-.057,abs(q.y-.36)-.267);
  float x=.5-clamp(dx/max(.049,a.y),-.5,.5);
  float y=.5-clamp(dy/max(.041,a.x),-.5,.5);
  return max(x*((bits&h)>0?1.:.043),y*((bits&v)>0?1.:.043));
}
// A separate set of surface colours in room metres. Lines follow the
// installed slabs and brick courses. Leave lettering and displays alone.
vec3 drawnRoom(float style,vec2 p,vec3 c,vec3 brush){
  float tone=.54*brush.x+.31*brush.y+.17*brush.z;
  if(style==0.||style==1.) {
    vec3 plaster=gouache(base,brush,style==1.?.29:.481);
    float wash=smoothstep(.07,.19,tone);
    float scuff=1.-smoothstep(.065,.463,w.y+.113*brush.y+.078*brush.z);
    plaster*=mix(vec3(.994,.97,.924),vec3(1.069,1.039,.986),wash);
    plaster*=mix(vec3(1.),vec3(.817,.816,.871),scuff);
    return mix(plaster,c,style==1.?.171:.09);
  }
  if(style==2.){
    // Long fibres on a desk, darker bands of open grain at their ends.
    vec2 wood=texture(tStrokes,p*vec2(.944,3.81)+.15*brush.xy+data.y).gr;
    float fibre=smoothstep(.426,.657,wood.x+.184*(wood.y-.5));
    vec3 amber=mix(vec3(.814,.665,.615),vec3(1.256,1.108,.921),fibre);
    return mix(gouache(base*amber,brush,.58),c,.14);
  }
  if(style==4.||style==8.||style==12.||style==19.){
    float unit=style==4.?1.22:style==8.?.62:style==12.?.236:.912;
    vec2 slab=p/unit;
    float joint=grout(slab,.0032);
    float tile=hash(floor(slab));
    vec3 stone=gouache(base,brush,.701);
    stone*=mix(vec3(.88,.909,.997),vec3(1.08,1.047,.983),tile);
    float chips=smoothstep(.34,.559,brush.z+.39*brush.x);
    stone+=chips*base*.145;
    stone*=1.-.281*joint;
    return mix(stone,c,style==19.?.26:.111);
  }
  if(style==9.){
    vec2 q=p/vec2(.208,.076);
    q.x+=mod(floor(q.y),2.)*.5;
    float mark=grout(q,.032);
    vec3 brick=gouache(base*vec3(1.25,1.123,.856),brush,.791);
    brick*=.861+.291*hash(floor(q));
    return brick*mix(1.,.612,mark*(.34+.66*smoothstep(-.12,.053,tone)));
  }
  if(style==11.||style==16.) {
    return mix(c,base*mix(vec3(.587,.82,.943),vec3(1.225,1.207,.715),smoothstep(-.12,.061,tone)),.67);
  }
  if(style==3.||style==10.||(style>=13.&&style<=15.)){
    // Preserve the actual stitches, checks and embroidery on the cloth.
    return gouache(woven(base,p,style,data.y),brush,.414);
  }
  return mix(c,gouache(c,brush,.43),.64);
}

void main() {
  vec3 n=normalize(norm);
  vec3 tangent=normalize((abs(n.y)>.7)?cross(n,vec3(0.,0.,1.)):cross(vec3(0.,1.,0.),n));
  vec3 bitan=normalize(cross(n,tangent));
  vec2 p=vec2(dot(tangent,w),dot(bitan,w));
  vec3 c=base;
  float rough=.8;
  float metallic=0.;
  float strength=.42;
  float alpha=.4;
  vec3 map=texture(tFacade,p*.46+data.y).rgb;
  float style=data.x;
  float floorMask=0.;
  if(style==0.) {
    // Uneven whitewash. Water marks, hand grime and chips below skirting.
    float low=1.-smoothstep(.10,.51,w.y);
    float grime=texture(tFacade,p*vec2(.17,.11)).b;
    float dust=smoothstep(.0,.29,max(0.,.49-grime)*1.2+max(.0,.5-map.b)*.78);
    c*=.75+.53*map.b;
    c*=1.-dust*(.12+.44*low);
    c*=mix(vec3(1.),vec3(.86,.83,.76),low);
    c*=1.-.065*grout(p/vec2(1.9,2.35),.0012);
  } else if(style==1.){
    c*=.9+.19*map.b;
    rough=.5;strength=.14;
  } else if(style==2.){
    map=texture(tWood,p*vec2(.83,.4)+data.y).rgb;
    c*=clamp(.35+3.21*map.b,.5,1.58);
    rough=.41;
  } else if(style==3.||style==10.||(style>=13.&&style<=15.)){
    map=texture(tCloth,p*1.8).rgb;
    c*=.47+map.b*3.93;
    c=woven(c,p,style,data.y);
    strength=.224;rough=.94;
  } else if(style==19.){
    // Pressed gym flooring. Fine rubber crumbs in worn, individually
    // joined squares. Grazing light reveals scuffed areas near the racks.
    floorMask=step(.9,n.y);
    vec2 slat=p/.912;
    vec4 wear=texture(tFacade,p*.602);
    vec4 grain=texture(tTerrazzo,p*1.743);
    float join=grout(slat,.0039);
    float pale=smoothstep(.655,.849,grain.b);
    map=mix(grain,wear,.42).rgb;
    c*=clamp(.663+wear.b*.492+.187*hash(floor(slat))+.513*(grain.b-.31),.32,1.38);
    c=mix(c,vec3(.389,.298,.216),pale*.43);
    c*=1.-.65*join;
    rough=.684+.23*grain.g;
    strength=.116;
  } else if(style==4.||style==8.){
    floorMask=step(.9,n.y);
    bool marble=style==8.;
    map=marble?texture(tStone,p*.36).rgb:texture(tTerrazzo,p*.28).rgb;
    float wear=texture(tFacade,p*.55).b;
    float edge=grout(p/(marble?.62:1.22),.0022);
    c*=clamp((marble?.33+map.b*1.68:.11+map.b*2.)*(.75+.46*wear),.45,1.63);
    c*=1.-edge*.36;
    rough=clamp(.08+wear*.27+edge*.42,.09,.85);
    strength=.21;
    if(floorMask>.5)alpha=.272;
  }else if(style==5.){
    c*=.72;
    rough=.11;metallic=.48;strength=.05;
  }else if(style==6.){
    // Bare bulbs and backlit displays remain readable at night.
    outC=vec4(c*data.w/max(.216,uEye),.4);return;
  }else if(style==7.){
    rough=.214;metallic=.83;strength=.067;
  }else if(style==9.){
    vec2 brick=p/vec2(.208,.076);
    brick.x+=mod(floor(brick.y),2.)*.5;
    c*=.62+.37*hash(floor(brick))+.23*map.b;
    c=mix(c,vec3(.31,.24,.19),grout(brick,.036)*.67);
    strength=.68;
  }else if(style==11.){
    // Overlapping leaves in the courtyard.
    c*=.31+.38*map.b+smoothstep(.33,.8,map.r)*.88;
  }else if(style==22.){
    vec2 t=(vUv-.5)*vec2(8.54,2.34);
    float speed=mod(data.w+.1,1000.);
    float meters=floor(data.w*.001+.00001);
    float decimal=1.-smoothstep(.057,.135,length(t-vec2(-1.745,-.691)));
    vec3 ink=vec3(.052,1.049,.777)*max(decimal,panelNumber(t+vec2(3.749,0.),speed))
             +vec3(1.24,.579,.114)*panelNumber(t-vec2(.75,0.),meters);
    outC=vec4(c+ink/max(.38,uEye),.4);
    return;
  }else if(style==16.){
    vec3 raw=texture(tFacade,p*.052).rgb;
    float dark=raw.b;
    c*=.39+map.b*.35+.47*dark;
    if(n.y>.82){
      vec3 turf=texture(tTurf,p*.342+raw.rg).rgb;
      float cover=texture(tFacade,p*.0125).b;
      float shade=smoothstep(.44,.72,cover*.64+dark*.36);
      float b=clamp(dot(turf,vec3(.921,2.953,1.21)),.41,1.68);
      c*=mix(.48,1.137,shade)*(.52+.48*b);
      float verge=abs(w.x-bounds.x-bounds.z*.5)-bounds.z*.5;
      c*=.71+.29*smoothstep(0.,6.3,verge);
      c=mix(c,vec3(.189,.116,.048),.34*smoothstep(.58,.82,dark+map.b*.172));
    }
  }else if(style==17.){
    outC=vec4(c*(.54+4.5*uNight),.4);return;
  }else if(style==18.){
    if(abs(n.y)<.11){
      vec2 cell=vec2(p.x/3.4,w.y/3.24);
      vec2 r=abs(fract(cell)-.5);
      c*=.71+.38*map.b;
      float inside=1.-smoothstep(.1,.12,max(r.x*.43,r.y*.45));
      float lit=step(.71,hash(floor(cell)))*uNight;
      c=mix(c,mix(vec3(.049,.065,.063),vec3(1.4,.78,.43),lit),inside);
      c=mix(c,vec3(.72,.66,.59),smoothstep(.436,.467,r.y)*.69);
    }
  }else if(style==12.){
    float spot=texture(tFacade,p*.91).b;
    c*=.7+spot*.58;
    c*=1.-.41*grout(p/.236,.0042);
    rough=.23;
  }
  vec3 brush=vec3(0.);
  if(uCastInk>0. && data.z<=0.){
    brush=pigment(p*vec2(1.74,1.611));
    c=mix(c,drawnRoom(style,p,c,brush),uCastInk);
    strength*=1.-.946*uCastInk;
    rough=mix(rough,metallic>.2?.264:.672,uCastInk*.813);
  }
  if(data.z>0.){
    vec2 tile=vec2(mod(data.z-1.,4.),floor((data.z-1.)*.25));
    vec2 u=(tile+clamp(vec2(vUv.x,1.-vUv.y),vec2(.003,.02),vec2(.997,.98)))/vec2(4.,16.);
    u.y=1.-u.y;
    c=texture(tInk,u).rgb;
    rough=.78;
  }
  n=normalize(n+(map.r-.5)*strength*tangent+(map.g-.5)*strength*bitan);
  vec3 eye=normalize(cameraPosition-w);
  vec3 light=normalize(uSunDir);
  vec3 h=normalize(eye+light);
  float view=max(dot(n,eye),.0);
  float day=1.-smoothstep(.015,.73,uNight);
  float diffuse=max(dot(n,light),.0);
  float shadow=sun(w+norm*.012);
  vec3 coord=(vec3(w.x,w.y,w.z)-vec3(bounds.x,0.,bounds.y))/vec3(bounds.z,floorSet.x,bounds.w);
  vec2 side=min(coord.xz,1.-coord.xz);
  float wallDistance=min(side.x*bounds.z,side.y*bounds.w);
  float edge=smoothstep(0.,.33,wallDistance);
  float under=clamp(min(coord.y,1.-coord.y),.0,1.);
  float concave=mix(.58,1.,smoothstep(.0,.18,under));
  float ao=texture(tAO,coord.xz).r;
  float outside=1.-smoothstep(-1.,-.05,wallDistance);
  float floorAmb=mix(1.,ao,1.-smoothstep(-.04,1.55,w.y));
  if(wallDistance<-.05)floorAmb=1.;
  float shade=1.-.49*exp(-4.*length((person.xz-w.xz)*vec2(1.,.89)))*floorMask;
  float lift=clamp(w.y/floorSet.x,0.,1.);
  // Sky openings on the two long elevations, and beneath the open loggia.
  float skyView=.47+.76*exp(-.49*max(.0,side.x*bounds.z));
  float occ=mix(mix(.75,1.,edge),concave,abs(n.x)+abs(n.z)>.65?.68:.09);
  vec3 ambient=uSkyColor*(.52+.39*n.y)*skyView+vec3(.095,.071,.04)*(.73+.52*lift)*day;
  ambient+=uSunColor*vec3(.042,.035,.026)*(.68+.36*lift)*skyView;
  ambient=mix(ambient,uSkyColor*(.89+.32*n.y),outside);
  // The radiance of a line of fluorescent tubes and warm pools of desk light.
  vec3 f=vec3(w.x,floorSet.x-.22,w.z);
  f.x=round(f.x/floorSet.y)*floorSet.y;
  f.z=floorSet.z+round((f.z-floorSet.z)/floorSet.w)*floorSet.w;
  // Extend each fitting into a 1.18 m source. The second, broader
  // term is light reflected off the pale walls and ceiling. Limit the
  // highlight close to a fitting while keeping the tables readable.
  float banks=step(.5,tubeRows.w);
  if(banks>.5){
    f.x=(w.x<0.?-1.:1.)*tubeRows.x;
    f.y=tubeRows.y;
    f.z=clamp(f.z,tubeRows.z,tubeRows.z+(tubeRows.w-1.)*floorSet.w);
  }
  vec3 dl=f-w;
  dl.x-=clamp(dl.x,-.54,.54)*banks;
  float d2=dot(dl,dl);
  float facing=max(.0,dot(dl,n)*inversesqrt(max(d2,.00001)));
  float strengthTube=mix(.098,1.,1.-day)*strip;
  vec3 warmBounce=vec3(1.,.875,.75)*(.185+.115*occ+.049*max(n.y,0.));
  float direct=(.43+2.1*facing)*3.46/(1.59+d2);
  vec3 artificial=(vec3(.889,.967,1.)*direct+warmBounce)*strengthTube;
  float warm=3.22*fixture.w/(.3+dot(fixture.xyz-w,fixture.xyz-w));
  artificial+=vec3(1.,.57,.22)*warm;
  // A ceiling fitting throws most of its light down. A little colour
  // contrast along the wall edges keeps their three-dimensional relief.
  float topShade=1.-smoothstep(.62,1.,lift)*(.18+.155*max(-n.y,0.));
  artificial*=(1.-outside)*(.79+.21*occ)*topShade;
  artificial*=mix(vec3(.94,.969,1.),vec3(1.),day);
  float shine=pow(max(0.,dot(n,h)),mix(230.,8.,rough));
  float f0=mix(.048,.4,metallic);
  float fresnel=f0+(1.-f0)*pow(1.-view,5.);
  // Outdoor nights are rendered at 0.18 exposure, with the interior
  // eye opening by 1.24. Electric light stays stable across that change.
  vec3 indirect=ambient*occ+artificial/max(.216,uEye);
  if(uCastInk>0.){
    // Keep the projected window bars and the on/off state of each
    // fitting. Break the sunlit boundary with a little dry brush.
    float edge=brush.y*.132+brush.z*.081;
    float sunPatch=smoothstep(.227,.714,shadow+edge);
    float key=day*(1.-.77*uCloudiness);
    shadow=mix(shadow,sunPatch,.74*key*uCastInk);
    vec3 skyFill=vec3(.836,.945,1.164);
    vec3 cream=vec3(1.247,1.073,.832);
    float bounce=clamp(.21+.33*lift+.294*max(-n.y,.0)+.31*sunPatch,0.,1.);
    vec3 fill=ambient*mix(skyFill,cream,bounce)*occ;
    fill+=day*skyView*vec3(.063,.041,.023)*(.31+.69*ao);
    vec3 lampshade=artificial*vec3(1.103,.977,.949)/max(.216,uEye);
    indirect=mix(indirect,fill+lampshade,uCastInk);
    diffuse=mix(diffuse,.24*smoothstep(.02,.21,diffuse)+.76*diffuse,uCastInk*key);
    c*=mix(vec3(1.),vec3(1.103,1.032,.901),key*shadow*diffuse*uCastInk);
  }
  vec3 col=c*(indirect*floorAmb+uSunColor*diffuse*shadow)*shade;
  // Backlighting at a curtain edge, with a second soft reflection
  // on the ceiling before daylight falls away from the window side.
  if(style==15.)col+=c*uSunColor*max(0.,-dot(light,n))*.18*day;
  col+=uSunColor*shine*shadow*(.59-rough*.47)*fresnel;
  col+=indirect*fresnel*(1.-rough)*.34;
  if(metallic>.0){
    // Box-projected window and strip reflections. Keep them anchored to
    // the room as the eye crosses the counter and moves between tables.
    vec3 dR=reflect(-eye,n);
    vec3 ext=vec3(bounds.z,floorSet.x,bounds.w);
    vec3 lengths=(step(vec3(0.),dR)-coord)*ext/(dR+vec3(1e-6));
    float dist=min(lengths.x,min(lengths.y,lengths.z));
    vec3 at=w+clamp(dist,0.,27.)*dR;
    float window=smoothstep(.83,1.3,at.y)*(1.-smoothstep(2.57,3.26,at.y));
    float panes=1.-smoothstep(.235,.402,abs(fract((at.z-bounds.y)/3.42)-.5));
    float visible=1.-smoothstep(.1,.52,abs(lengths.x-dist));
    float horizon=1.-smoothstep(.025,.144,abs(dR.y+.097));
    float strips=(1.-smoothstep(.03,.178,abs(fract((at.z-floorSet.z)/floorSet.w+.5)-.5)))*smoothstep(floorSet.x-.15,floorSet.x,at.y);
    vec3 room=vec3(.042,.04,.039)+(.31+.15*dR.y)*indirect;
    vec3 viewLight=visible*panes*window*mix(uSkyColor,vec3(.48,.52,.52),.31)*1.7*day;
    vec3 bands=vec3(.78,.92,.9)*strips*strip*(.59+.41*uNight)/max(.216,uEye);
    vec3 spec=room*(1.-.46*horizon)+viewLight+bands;
    float amount=metallic*(style==7.?.73:.48);
    col=mix(col,spec*(.151+1.26*fresnel)*(.46+.64*c),amount);
  }
  if(floorMask>.5)col+=vec3(.21,.23,.23)*smoothstep(.35,.5,view)*warm*.09;
  float haze=clamp(length(cameraPosition-w)*(.0014+.0011*uCloudiness+.0021*outside),0.,.94);
  outC=vec4(mix(col,uFogColor,haze),alpha);
}
