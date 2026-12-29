// Local feather coordinates remain attached to the original, curved
// geometry throughout a display. The shaft lifts before the eyes spread.
export const fan=/* glsl */`
  bool vane=vPart==10;
  float raised=aAnimal.z;
  if(vane && raised>.001){
    float upper=smoothstep(.002,.91,raised);
    float spread=smoothstep(.18,1.,raised);
    float quiver=.0027*sin(160.8495*uTrainClock+.64*aDetail.z)*smoothstep(.69,.92,raised);
    vec3 pin=vec3(-.094,.556,0.);
    vec3 off=q-pin;
    float span=length(off.xy);
    float layer=mod(aPaint.z,2.);
    float phi=mix(atan(off.y,max(.0001,-off.x)),1.271+.349*layer+aDetail.z*.012+quiver,upper);
    float a=aPaint.x*spread;
    float co=cos(phi),si=sin(phi);
    vec3 shaft=vec3(-co*cos(a),si*cos(a),sin(a));
    vec3 across=vec3(co*sin(a),-si*sin(a),cos(a));
    q=pin+shaft*span+across*(aDetail.y*aPaint.y*spread);
    q.z+=off.z*(1.-spread);
    q.x+=layer*.131*spread;
    n=mix(n,normalize(vec3(si,co,.136*aDetail.y)),upper);
  }
`;

export const plumage=/* glsl */`
  else {
    bool hen=code==7;
    vec3 p=vBind;
    float flash=clamp(.36+.37*dot(N,uSunDir)+.42*(1.-facing),0.,1.);
    vec2 silk=texture(tStrands,p.xy*vec2(1.41,3.07)+p.z*.611).ra;
    float fibre=close*(silk.r+.35*silk.g-.67)*(1.-.81*uCastInk);
    if(vPart==6){
      // Directional blue and green along the neck. Feather rows align to
      // the resting neck and rise with the head rather than swimming over it.
      float neck=smoothstep(.50,.62,p.y);
      float row=p.y*90.;
      float q=(p.x+p.z*.71)*84.+.5*mod(floor(row),2.);
      float edge=abs(fract(row)-.62-.64*pow(abs(fract(q)-.5),2.));
      float scales=.86+.14*smoothstep(.01,.136,edge);
      vec3 male=mix(vec3(.005,.028,.164),vec3(.025,.148,.543),neck);
      male=mix(male,vec3(.032,.27,.225),flash*flash*.7);
      vec3 female=mix(vec3(.202,.134,.061),vec3(.022,.126,.074),neck);
      female=mix(female,vec3(.131,.064,.023),smoothstep(.757,.802,p.y));
      albedo=(hen?female:male)*mix(1.,scales,close);
      albedo*=.93+.10*silk.r;
      if(!hen)albedo=mix(vec3(.013,.036,.068),albedo,smoothstep(.415,.557,p.y));
      if(p.y>.774&&abs(p.z)>.018){
        vec2 eye=p.xy-vec2(.249,.819);
        float r=length(eye*vec2(26.,52.));
        float mask=(1.-smoothstep(.96,1.19,r))*smoothstep(.002,.009,abs(eye.y+.002));
        vec3 marking=mix(vec3(.596,.579,.467),vec3(.012,.029,.036),
          1.-smoothstep(.43,.64,r+.11*sin(199.*eye.x)));
        albedo=mix(albedo,marking,mask);
      }
      sheen=.25;shine=.058;rough=19.;
    }
    if(vPart==7){
      albedo=hen?vec3(.171,.102,.052):mix(vec3(.022,.15,.087),vec3(.307,.24,.083),flash);
      albedo*=.61+.39*smoothstep(.13,.38,vDetail.x);
      sheen=.17;shine=.05;
    }
    if(vPart==8){
      float line=(p.x-p.y*.23+abs(p.z)*.16)*591.+3.7*sin(p.y*92.+p.x*61.)+.95*sin(p.y*319.);
      float bars=smoothstep(-.42,.03,sin(line));
      if(uCastInk>0.){
        // Broader coverts in the painted wing. Fade narrow bars before
        // their spacing drops below two pixels during a turn.
        float arc=(p.x-p.y*.23+abs(p.z)*.16)*221.+1.5*sin(p.y*58.+p.x*29.);
        float spread=fwidth(arc);
        float pattern=smoothstep(-.31,.19+.29*spread,sin(arc));
        bars=mix(bars,mix(pattern,.52,smoothstep(1.,3.,spread)),uCastInk);
      }
      vec3 barred=mix(vec3(.018,.017,.014),vec3(.39,.296,.153),mix(.51,bars,close));
      albedo=hen?vec3(.22,.154,.082)*(1.+bars*.1):barred;
    }
    if(vPart==9){
      float tip=1.-smoothstep(.11,.27,vDetail.x);
      albedo*=1.-.38*tip;
      if(hen)albedo*=vec3(.64,.71,1.);
    }
    if(vPart==10){
      // An ocellus has a copper rim, green and sapphire rings and a
      // notched velvet centre. Break up the outer barb tips and keep the
      // central rachis bright along the underside of the train.
      float x=vDetail.y,y=vDetail.x;
      float lane=abs(x),footprint=min(fwidth(x),.275);
      float vane=(y-.023*lane)*401.+vDetail.z*8.72;
      vane+=.71*sin(x*6.12+vDetail.z*8.87)+.54*sin(y*56.+x*12.61);
      float barbs=sin(vane)*.65+sin(2.281*vane)*.35;
      barbs=mix(barbs,.59*sin(vane*.382)*(1.-smoothstep(1.,3.,fwidth(vane)*.382)),uCastInk);
      if(close>.39&&lane>.848+.136*barbs+.057*silk.g)discard;
      float facingGold=.36+.33*flash+.31*vDetail.z;
      vec3 ground=mix(vec3(.023,.12,.054),vec3(.208,.364,.081),facingGold);
      ground=mix(ground,vec3(.011,.209,.156),.47+.437*barbs);
      ground+=vec3(.16,.142,.081)*(1.-smoothstep(.022,.072,lane));
      vec2 uv=vec2(x*1.311,(y-.054)*18.32);
      float rad=length(uv)+barbs*.035;
      rad*=.93+.192*vDetail.z;
      vec3 eye=mix(vec3(.133,.108,.029),vec3(.564,.296,.062),smoothstep(.64,.92,rad));
      eye=mix(eye,ground,smoothstep(.87,1.024,rad));
      eye=mix(vec3(.057,.462,.496),eye,smoothstep(.565,.632,rad));
      eye=mix(vec3(.011,.077,.539),eye,smoothstep(.437,.512,rad));
      float pupil=length(vec2(uv.x,uv.y-.027-.141*(1.-smoothstep(.0,.14,abs(uv.x)))));
      albedo=mix(vec3(.005,.004,.029),eye,smoothstep(.256,.322,pupil));
      albedo=mix(ground,albedo,smoothstep(.015,.38,uCoverts));
      albedo*=1.03+barbs*.224*close+.34*vDetail.z;
      albedo+=vec3(.018,.039,.009)*flash;
      sheen=.21;shine=.047;
      if(!gl_FrontFacing){
        // Pale quills radiate behind the muted undersides of the vanes.
        // They remain legible when the shafts become subpixel.
        float stem=1.-smoothstep(.021,.087+.35*footprint,lane);
        float luma=dot(albedo,vec3(.24,.64,.12));
        vec3 umber=vec3(.051,.041,.024)+luma*vec3(.314,.281,.162);
        albedo=mix(umber*(1.+barbs*.38),vec3(.597,.517,.354),stem*smoothstep(.062,.24,y));
        sheen=.068;shine=.02;
      }
    }
    if(vPart==13 && hen)albedo*=vec3(.906,.796,.622);
    if(vPart==14){
      if(hen)albedo=mix(vec3(.622,.546,.409),vec3(.142,.078,.049),smoothstep(.319,.449,p.y));
      else {
        // The blue breast ends at a brown belly. Down under the short
        // tail and thighs carries pale buff flecks.
        float chest=smoothstep(-.08,.118,p.x+.077*fibre)*smoothstep(.276,.383,p.y);
        float vent=1.-smoothstep(-.263,-.211,p.x+.038*fibre);
        float thigh=1.-smoothstep(.25,.306,p.y-.025*fibre);
        float down=max(vent,thigh);
        vec3 fleck=mix(vec3(.149,.088,.04),vec3(.502,.387,.216),smoothstep(.16,.64,silk.g));
        albedo=mix(mix(vec3(.072,.038,.019),albedo,chest),fleck,down);
      }
    }
    if(vPart==15)albedo*=.79;
    if(vPart==16){
      float stem=1.-smoothstep(.026,.138,abs(vDetail.y));
      float worn=.73+.27*smoothstep(.06,.24,vDetail.x);
      albedo*=worn*(.79+.39*silk.r);
      albedo+=stem*vec3(.158,.108,.059)*smoothstep(.22,.71,vDetail.x);
    }
    albedo*=1.+fibre*.31;
  }
`;
