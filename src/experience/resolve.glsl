// All lighting and post effects up to the display transform are linear.
in vec2 vUv;
layout(location=0) out vec4 frag;
uniform highp sampler2D tDepth;
uniform sampler2D tHdr,tLight,tBloom,tDisk;
uniform bool sunProbe;
uniform sampler2D tNoise;
uniform vec3 uSunColor,uCamPos;
uniform float uRealism;
uniform vec2 pixel,lpixel,focal,lensCentre;
uniform mat3 toWorld;
uniform float nearClip,farClip;
uniform float exposure,bloom,night,sharpen,contrast,sat,grain;
uniform float lamp,reflection,rayLimit,indirect,paint,style,fxaa,vignette;
uniform vec3 tint;
uniform float indoors,uWet,uRain,wetLens,uTime,styleStrength;
float luma(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
float noise(vec2 p) {return fract(52.9829189 * fract(dot(p, vec2(.06711056,.00583715))));}
float depth(vec2 uv) {
  return nearClip / max(.0000001,1.-texture(tDepth,uv).r*(1.-nearClip/farClip));
}
vec3 view(vec2 uv,float d) {return d*vec3((uv-lensCentre)*2./focal,-1.);}
vec2 project(vec3 v){return lensCentre-.5*v.xy*focal/v.z;}

uniform int uRoadCount;
uniform vec4 uRoadRay[ROAD_LAMP_LIMIT],uRoadHead[ROAD_LAMP_LIMIT],uRoadTint[ROAD_LAMP_LIMIT];
uniform float uNight,uEye;
/* Water contact */
vec3 wetLights(vec3 ray,vec2 world,float film){
  // The reflected fixture is a virtual point below grade. Its direction
  // stays fixed in the world as the player pans, including on a phone.
  vec2 rough=texture(tNoise,world*1.06).ga-.5;
  vec2 grain=texture(tNoise,world*5.17).br-.5;
  float scatter=clamp(.64+rough.x+1.53*grain.x,.05,1.27);
  float mat=1.-film;
  vec2 spread=vec2(.81-.32*mat,.176-.089*mat);
  vec2 shift=(.87*rough+.49*grain)*(.37+.53*mat+.40*uRain);
  vec3 sum=vec3(0.);
  for(int i=0;i<ROAD_LAMP_LIMIT;i++){
    if(i>=uRoadCount)break;
    vec4 light=uRoadRay[i];
    vec2 delta=vec2(ray.x*light.z-ray.z*light.x,ray.y-light.y);
    vec2 offset=delta*light.w*spread+shift;
    float d=dot(offset,offset);
    if(d>28.||dot(ray,light.xyz)<.78)continue;
    vec3 source=uRoadHead[i].xyz;
    float clear=1.;
    vec2 edge=min(1.-source.xy,source.xy);
    if(min(edge.x,edge.y)>0.&&source.z>.1){
      float dz=depth(source.xy)-source.z;
      float visible=smoothstep(-1.23,-.23,dz);
      clear=mix(1.,visible,smoothstep(.0,.089,min(edge.x,edge.y)));
    }
    float glow=(.64/(.61+d*d)+.13/(1.+.44*d))*(1.-smoothstep(12.,28.,d));
    vec4 tint=uRoadTint[i];
    sum+=tint.rgb*(clear*glow*tint.a);
  }
  float on=smoothstep(.03,.12,uNight)*mix(.45,1.,uNight);
  return sum*((.107+.81*film)*on*scatter/max(.1,uEye));
}

#ifdef TRAVEL_BLUR
uniform mat4 priorLens;
uniform float shutter;
// The same world point, seen one frame earlier. Keep faces, the aim
// region and sky clean. Reject taps across silhouettes or a depth edge.
vec3 travel(vec3 rgb,vec2 uv,float z,float person){
  float edge=smoothstep(.17,.54,length(uv-.5));
  if(shutter<.008||edge<.01||person>.02||z>110.||z<.4)return rgb;
  vec4 prior=priorLens*vec4(view(uv,z),1.);
  if(prior.w<.01)return rgb;
  vec2 delta=(.5*prior.xy/prior.w+.5-uv)*(shutter*edge);
  float pixels=length(delta/pixel);
  if(pixels<.36)return rgb;
  delta*=min(1.,6.5/pixels);
  float total=1.;
  vec3 sum=rgb;
  for(int i=1;i<=3;i++){
    vec2 q=uv+delta*(float(i)*.333333);
    vec4 sampleAt=texture(tHdr,q);
    float weight=(1.-.186*float(i))*smoothstep(.004,.013,abs(sampleAt.a-.375));
    weight*=1.-smoothstep(.025,.093,abs(depth(q)-z)/max(1.,z));
    sum+=sampleAt.rgb*weight;
    total+=weight;
  }
  return mix(rgb,sum/total,.88*smoothstep(.36,1.8,pixels));
}
#endif

vec3 lighting(vec2 uv,float z) {
  // Reconstruct indirect light with a joint bilateral upsample. Where
  // all four depths miss a fine twig or leaf, still carry the positive
  // in-scatter along the ray. Never transfer a background contact shadow
  // to a foreground silhouette or veil a portrait with distant mist.
  vec2 a=uv/lpixel-.5;
  vec2 f=fract(a);
  a=(floor(a)+.5)*lpixel;
  float total=0.;
  vec3 accum=vec3(0.),air=vec3(0.);
  for(int k=0;k<4;k++){
    vec2 p=vec2(float(k%2),float(k/2));
    vec4 t=texture(tLight,a+lpixel*p);
    float w=abs(t.a-min(z,500.))/(.06+z*.018);
    vec2 weight=mix(1.-f,f,p);
    float spatial=weight.x*weight.y;
    float v=spatial/(1.+w*w);
    total+=v;
    accum+=t.rgb*v;
    air+=max(vec3(0.),t.rgb)*spatial;
  }
  accum+=air*(max(.036-total,0.)*smoothstep(3.,23.,z));
  return accum/max(.036,total);
}
vec4 stoneRay(vec2 uv,float z) {
  vec3 origin=view(uv,z);
  vec3 up=vec3(0.,1.,0.);
  vec3 n=normalize(transpose(toWorld)*up);
  vec3 direction=reflect(normalize(origin),n);
  float f=pow(1.-clamp(dot(n,normalize(-origin)),0.,1.),3.);
  float stride=.12+.02*z;
  vec3 base=origin+n*.065;
  float t=stride*.875;
  for(int i=0;i<27;i++){
    vec3 v=base+t*direction;
    vec2 q=project(v);
    if(v.z>-.09 || any(lessThan(q,vec2(.0))) || any(greaterThan(q,vec2(1.)))) break;
    float diff=-v.z-depth(q);
    if(diff>0. && diff<stride*1.6+.09+.01*z){
      // Refine the crossing to keep silhouettes connected to their base.
      float outer=t-stride, inner=t;
      for(int j=0;j<4;j++){
        float test=.5*(outer+inner);
        vec3 b=base+direction*test;
        if(-b.z>depth(project(b)))inner=test;else outer=test;
      }
      q=project(base+direction*inner);
      vec2 edge=min(1.-q,q);
      float fade=smoothstep(.0,.075,min(edge.x,edge.y))*(1.-smoothstep(28.,65.,t));
      float gloss=clamp(.44+f*.74,0.,1.);
      vec3 r=texture(tHdr,q).rgb;
      // Reflections on worn stone lose fine detail as the ray travels.
      // Filter screen-space hits to avoid printing sharp window cut-outs
      // through tiny gaps between chair legs.
      vec2 blurStep=pixel*clamp(1.+.41*t,1.,6.);
      vec3 fringe=texture(tHdr,q+blurStep*vec2(.73,.56)).rgb
                 +texture(tHdr,q+blurStep*vec2(-.73,-.56)).rgb
                 +texture(tHdr,q+blurStep*vec2(.56,-.73)).rgb
                 +texture(tHdr,q+blurStep*vec2(-.56,.73)).rgb;
      r=clamp(.24*r+.19*fringe,vec3(0.),vec3(.89));
      fade*=.87-.49*smoothstep(4.,15.,t);
      return vec4(r,fade*gloss);
    }
    t+=stride;
    stride*=1.19;
  }
  return vec4(0.);
}

// Filter bright single-pixel lights before blurring a glossy reflection.
// Re-normalising keeps a uniformly illuminated wall at its original value.
vec4 streetTap(vec2 q,float weight) {
  vec3 c=texture(tHdr,q).rgb;
  return vec4(c,1.)*(weight/(1.+.49*luma(c)));
}

// A wet road can be seen far along a street. Travelling the reflected
// ray in ever larger world-space jumps skipped narrow posts and stretched
// silhouettes over their neighbours. Step along the projected segment,
// recovering its depth from reciprocal z at every sample instead.
vec4 streetRay(vec2 uv,float z,float film,vec2 wave) {
  vec3 origin=view(uv,z);
  vec2 at=(uCamPos+toWorld*origin).xz;
  vec2 a=texture(tNoise,at/5.91).rg-.5;
  vec2 b=texture(tNoise,at.yx/1.27+vec2(.61,0.)).ba-.5;
  vec2 slope=(a+.73*b)*(.0021+.0052*(1.-film))+wave;
  if(uRain>.005)slope+=.0112*uRain*(texture(tNoise,at/1.37+uTime*vec2(.063,.093)).rg-.5);
  vec3 up=transpose(toWorld)*vec3(0.,1.,0.);
  vec3 n=normalize(transpose(toWorld)*vec3(slope.x,1.,slope.y));
  vec3 incident=normalize(origin);
  vec3 direction=reflect(incident,n);
  float nv=clamp(-dot(n,incident),0.,1.);
  vec3 base=origin+up*.018;
  float lengthRay=direction.z>.0?min(61.,(-base.z-.085)/direction.z):61.;
  vec3 end=base+direction*lengthRay;
  vec2 start=project(base),span=project(end)-start;
  vec2 room=mix(start,1.-start,step(vec2(0.),span));
  vec2 limit=room/max(abs(span),vec2(.000001));
  float reach=clamp(min(limit.x,limit.y),0.,1.);
  span*=reach;
  float inv=-1./base.z,delta=reach*(-1./end.z-inv);
  float pixels=max(abs(span.x)/pixel.x,abs(span.y)/pixel.y);
  if(pixels<.78||lengthRay<=.0)return vec4(0.);
  #ifdef LITE_MIRROR
  float count=clamp(ceil(pixels*.127),5.,rayLimit);
  #else
  float count=clamp(ceil(pixels*.216),7.,rayLimit);
  #endif
  float prior=0.,last=-base.z;
  for(int i=1;i<=22;i++){
    if(float(i)>count)break;
    float t=float(i)/count;
    t=t*(.51+.49*t);
    vec2 q=start+t*span;
    float rayZ=1./(inv+t*delta);
    float gap=rayZ-depth(q);
    if(gap>0.&&gap<abs(rayZ-last)*1.17+.12+.012*z){
      float lo=prior,hi=t;
      for(int j=0;j<4;j++){
        float mid=.5*(lo+hi);
        if(1./(inv+mid*delta)>depth(start+mid*span))hi=mid;else lo=mid;
      }
      q=start+hi*span;
      float sceneZ=depth(q);
      float mismatch=1./(inv+hi*delta)-sceneZ;
      vec3 target=view(q,sceneZ)-origin;
      float distanceHit=length(target);
      // A depth discontinuity can cross the ray without touching it.
      // Reject arbitrary walls behind poles and any part of the same
      // ground plane. Fade softly where the screen cannot supply data.
      float clearance=dot(target,up);
      if(clearance>.002){
        vec2 edge=min(1.-q,q);
        float fade=smoothstep(.0,.078,min(edge.x,edge.y))*(1.-smoothstep(27.,61.,distanceHit));
        fade*=1.-smoothstep(.11+.012*sceneZ,.57+.043*sceneZ,mismatch);
        fade*=smoothstep(.002,.058,clearance);
        float gloss=.37+.55*pow(1.-nv,2.);
        vec2 spread=pixel*vec2(.69,1.34)*clamp(.61+.051*distanceHit+1.72*(1.-film),.63,4.4);
        vec2 crossStep=vec2(-spread.x,spread.y);
        vec4 colour=streetTap(q,.39)+streetTap(q+spread,.1525)+streetTap(q-spread,.1525)
          +streetTap(q+crossStep,.1525)+streetTap(q-crossStep,.1525);
        return vec4(colour.rgb/colour.a,fade*gloss);
      }
    }
    prior=t;
    last=rayZ;
  }
  return vec4(0.);
}

vec3 painted(vec2 uv) {
  // Soft quadrant variance filter. Active only in the illustration theme.
  vec3 sum=vec3(0.);
  float weight=0.;
  for(int q=0;q<4;q++) {
    vec2 dir=vec2(q%2,q/2)*2.-1.;
    vec3 m=vec3(0.), m2=vec3(0.);
    for(int a=0;a<9;a++) {
      vec3 c=texture(tHdr,uv+vec2(a%3,a/3)*dir*pixel*paint).rgb;
      c=c/(1.+c); m+=c; m2+=c*c;
    }
    m/=9.;
    float v=length(m2/9.-m*m);
    float w=1./(.00000003+v*v);
    weight+=w;sum+=m*w;
  }
  vec3 c=sum/weight;
  return c/max(1.-c,.01);
}

vec3 display(vec3 x) {
  // A neutral shoulder with hue-preserving highlight compression and a
  // small, soft toe. Avoid clipping sunrise hues channel by channel.
  float overcast=uRain*(1.-indoors);
  x=max(x-(.002-.0008*overcast),vec3(0.));
  x*=mix(vec3(.68+.124*overcast),vec3(1.),smoothstep(.0,.14,x));
  float y=max(x.r,max(x.b,x.g));
  if(y>.55) {
    float compressed=.55+.45*(1.-exp((.55-y)/.48));
    x=mix(x*(compressed/y),vec3(compressed),.56*(1.-exp((.55-y)*.53)));
  }
  x=pow(clamp(x,0.,1.),vec3(contrast));
  return mix(x*12.92,1.055*pow(x,vec3(.4166667))-.055,step(.0031308,x));
}
vec3 wetGlass(vec2 uv) {
  vec2 cell=uv*vec2(focal.y/focal.x,1.)*12.;
  float line=noise(floor(cell.x)*vec2(10.21,2.47));
  float t=uTime*(.11+.14*line)+line*124.;
  cell.y+=t+sin(t*3.7)*.22;
  vec2 id=floor(cell);
  float seed=noise(id);
  vec2 p=fract(cell)-.5;
  p.x+=.27*sin(seed*525.);p.y*=.80;
  float r=length(p);
  float radius=.035+.064*seed;
  float drop=smoothstep(.37,.79,seed)*(1.-smoothstep(radius-.02,radius,r));
  return vec3(p*.25*drop,drop);
}
// Diffraction from a six-blade aperture. The occlusion pass updates
// once per frame and visibility drops to zero behind an opaque surface.
vec3 diffraction(vec2 uv) {
  vec3 disk=texelFetch(tDisk,ivec2(0),0).xyz;
  if(disk.z<.001)return vec3(0.);
  vec2 xy=(uv-disk.xy)*2./focal;
  float r=length(xy);
  if(r>.56)return vec3(0.);
  float angle=atan(xy.y,xy.x+.000001)+.262;
  float distanceToRay=r*abs(sin(angle*6.))/6.;
  float rays=.12+.88*pow(abs(cos(3.*angle)),1.7);
  float taper=.24+.76*pow(abs(cos(6.*angle)),9.);
  float star=exp(-distanceToRay*(372.+528.*r))*exp(-r*14.8)*rays*taper;
  float glow=.045*exp(-r*7.4)+.243*exp(-r*32.)+.563*exp(-r*107.);
  float t=(glow+.68*star)*(1.-smoothstep(.18,.55,r));
  vec3 light=uSunColor/max(.001,length(uSunColor));
  return mix(light,vec3(1.,.83,.64),.25)*t*pow(disk.z,.566);
}
/* Art passes */
void main() {
  vec2 uv=vUv;
  vec3 glass=vec3(0.);
  if(wetLens*uWet>.02 && indoors<.5){
    glass=wetGlass(uv)*uWet*wetLens;
    uv+=glass.xy;
  }
  float z=depth(uv);
  vec4 c=texture(tHdr,uv);
  vec3 col=c.rgb;
  vec2 sx=vec2(pixel.x,0.),sy=vec2(0.,pixel.y);
  vec4 n1=texture(tHdr,uv+sy),s1=texture(tHdr,uv-sy);
  vec4 e1=texture(tHdr,uv+sx),w1=texture(tHdr,uv-sx);
  vec3 north=n1.rgb,south=s1.rgb,east=e1.rgb,west=w1.rgb;
  bool anime=style==7.;
  float actor=1.-smoothstep(.001,.004,abs(c.a-.375));
  float plant=1.-smoothstep(.001,.004,abs(c.a-.984375));
  vec4 borders=abs(vec4(n1.a,s1.a,e1.a,w1.a)-.984375);
  float plantEdge=1.-smoothstep(.001,.004,min(min(borders.x,borders.y),min(borders.z,borders.w)));
  float lettering=1.-smoothstep(.001,.004,abs(c.a-.5625));
  vec4 adjacent=1.-smoothstep(vec4(.001),vec4(.004),abs(vec4(n1.a,s1.a,e1.a,w1.a)-.375));
  vec3 low=min(min(north,south),min(east,west)),high=max(max(north,south),max(east,west));
  float n=luma(north),s=luma(south),e=luma(east),w=luma(west);
  float diff=max(max(n,s),max(e,w))-min(min(n,s),min(e,w));
  if(paint>.1)col=mix(col,painted(uv),styleStrength);
  else {
    float gain=diff/(.007+luma(high));
    if(fxaa>0. && gain>.065){
      // Follow the long axis of the edge, in source pixels. Reach past
      // a staircase on a shallow slope, but keep the two samples tight
      // on diagonals and on the narrow strokes of a distant sign.
      vec2 direction=vec2(n-s,w-e);
      vec2 axis=abs(direction);
      float major=max(.0001,max(axis.x,axis.y));
      float corner=min(axis.x,axis.y)/major;
      vec2 along=direction/major*pixel*mix(.76,.46,corner);
      vec3 smoothed=.5*(texture(tHdr,uv-along).rgb+texture(tHdr,uv+along).rgb);
      float coverage=smoothstep(.065,.57,gain)*smoothstep(.14,.65,major/(diff+.001));
      col=mix(col,smoothed,fxaa*coverage*(1.-.55*lettering));
    }
    vec3 mean=.25*(north+south+east+west);
    if(anime){
      // Keep material detail as patches of tone. Avoid turning every
      // pore on the road and leaf in the distance into a dark contour.
      float weight=(1.-actor)*(.52-.301*smoothstep(.16,.91,gain));
      weight=mix(weight,.354,plant);
      weight*=1.-.67*lettering;
      col=mix(col,mean,weight*styleStrength);
      col+=lettering*styleStrength*.14*clamp(c.rgb-mean,-.5*c.rgb,.83*c.rgb);
    }
    // Recover soft surface detail while leaving ink and high-contrast
    // silhouettes intact. Never add a bright outline to an HDR highlight.
    float detail=sharpen*(1.-.84*smoothstep(.34,.96,gain));
    if(anime)detail*=.86*(1.-actor)*(1.-.7*lettering);
    col+=detail*clamp(col-mean,-.25*col,.19*(col+.06));
  }
  #ifdef TRAVEL_BLUR
  col=travel(col,uv,z,actor);
  #endif
  if(indirect>.5)col+=lighting(uv,z);
  // Leaves also write fractional alpha at their cut edges. Only wet
  // paving near grade and the marked interior floors can reflect.
  if((reflection>.1||uRoadCount>0) && c.a>=.259 && c.a<=.351 && z<95. &&
     (indoors>.5 || (uWet>.05 && abs(uCamPos.y+(toWorld*view(uv,z)).y)<.25))) {
    float puddle=clamp((c.a-.26)/.09,0.,1.);
    vec3 point=toWorld*view(uv,z);
    vec2 wave=indoors>.5?vec2(0.):puddleSlope(uCamPos.xz+point.xz)*(.26+.58*puddle);
    if(reflection>.1 && (indoors>.5||puddle>.109)){
      vec4 r=indoors>.5?stoneRay(uv,z):streetRay(uv,z,puddle,wave);
      col=mix(col,min(r.rgb,vec3(2.8)),puddle*r.a*reflection);
    }
    if(uRoadCount>0&&indoors<.5){
      vec3 ray=normalize(point);
      vec3 bent=normalize(ray+vec3(-wave.x*ray.y,dot(wave,ray.xz),-wave.y*ray.y)*1.58);
      col+=wetLights(bent,uCamPos.xz+point.xz,puddle);
    }
  }
  if(lamp>0. && z<38.){
    vec3 pos=view(uv,z);
    vec3 norm=normalize(cross(dFdx(pos),dFdy(pos)));
    float r=length(pos.xy)/z;
    float spot=1.-smoothstep(.11,.46,r);
    float fall=spot*(1.+.07*sin(r*85.))*lamp*(1.-smoothstep(9.,36.,z))/(.7+.06*z*z);
    float cosTheta=abs(dot(norm,normalize(pos)));
    col+=fall*(.25+.75*cosTheta)*vec3(1.,.838,.595)*(.093+clamp(c.rgb*exposure,.015,.4)*.69)/max(1.,exposure*.11);
  }
  if(bloom>.0){
    vec3 glow=textureLod(tBloom,uv,1.).rgb*.47+textureLod(tBloom,uv,2.6).rgb*.31+textureLod(tBloom,uv,4.3).rgb*.22;
    col+=glow*bloom;
  }
  if(any(isnan(col))||any(isinf(col)))col=vec3(.066,.062,.054);
  col=clamp(col,vec3(0.),vec3(2048.))*exposure*tint;
  if(sunProbe)col+=diffraction(vUv)*uRealism;
  float y=luma(col);
  col=mix(vec3(y),col,sat);
  col=mix(col,vec3(.51,.78,1.14)*y,night*.68*(1.-smoothstep(.015,.11,y))*(1.-.87*actor));
  col*=1.-vignette*smoothstep(.05,.57,dot(vUv-.5,vUv-.5));
  col+=.018*glass.b;
  col=display(col);
  if(style>0.){
    vec3 baseColour=col;
    col=illustrate(col,uv,z,diff/max(.05,luma(high)),actor,adjacent,max(plant,plantEdge),lettering);
    col=mix(baseColour,col,styleStrength);
  }
  col+=(noise(gl_FragCoord.xy)-.5)*grain;
  frag=vec4(clamp(col,0.,1.),1.);
}
