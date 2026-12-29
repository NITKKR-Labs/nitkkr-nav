// Work on the current view. Occlusion boundaries come from linear scene
// depth rather than colour alone, so printed signs keep their inner edges.
float drawnEdge(vec2 uv,float z,float radius){
  vec2 d=pixel*radius;
  vec2 lo=vec2(depth(uv-vec2(d.x,0.)), depth(uv-vec2(0.,d.y)));
  vec2 hi=vec2(depth(uv+vec2(d.x,0.)), depth(uv+vec2(0.,d.y)));
  vec2 jump=abs(hi+lo-2.*z)/max(.61,z);
  return smoothstep(.013,.139,max(jump.x,jump.y));
}
float paper(vec2 uv){
  vec2 p=floor(uv/pixel);
  return .57*noise(p)+.26*noise(floor(p*.47))+.17*noise(floor(p*.29));
}
float cel(float x,float bands){
  float tone=clamp(x,.0,.999)*bands;
  return (floor(tone)+smoothstep(.31,.65,fract(tone)))/bands;
}
vec3 illustrate(vec3 c,vec2 uv,float d,float contrastEdge,float actor,vec4 adjacent,float plant,float lettering) {
  float v=luma(c),grainy=paper(uv)-.5;
  if(style==7.&&d>.95*farClip&&dot(adjacent,vec4(1.))==0.)return mix(vec3(v),c,1.13);
  float shade=1.-v;
  vec2 p=uv/pixel;
  float edge=smoothstep(.08,.68,contrastEdge);
  float border=drawnEdge(uv,d,1.05);
  float ink=clamp(border*.76+edge*.54,0.,1.);
  if(style==7.){
    // A constant-width contour over the animated silhouettes. Within
    // one character only physical changes of depth should lay down ink.
    float neighbours=dot(adjacent,vec4(1.));
    vec3 pen=vec3(.081,.047,.107);
    if(actor>.5){
      float width=1.-smoothstep(5.,15.,d);
      float silhouette=smoothstep(.0,1.85,4.-neighbours);
      float interiorInk=smoothstep(.18,.88,border)*mix(.26,.65,width);
      float line=max(silhouette*.892,interiorInk)*mix(.236,1.,width);
      vec3 colour=mix(vec3(v),c,1.183)+vec3(.023,.004,-.019)*v;
      return mix(colour,pen,line);
    }
    if(lettering>.5)return c;
    float q=mix(v,cel(v,8.),.29);
    vec3 colour=mix(vec3(q),c+(q-v),1.292);
    vec3 ramp=mix(vec3(.111,.165,.32),vec3(1.,.993,.837),q);
    float green=smoothstep(.017,.141,c.g-max(c.r,c.b));
    colour=mix(colour,ramp,.11)+vec3(.047,.094,-.019)*green;
    colour=colour*vec3(1.033,1.036,1.051)+vec3(.013,.023,.047)*shade;
    float line=(border*.48+edge*.147)*mix(.821,.273,smoothstep(6.,53.,d));
    line*=1.-.961*plant;
    colour=mix(colour,vec3(.066,.069,.141),line);
    if(neighbours>0.)colour=mix(colour,pen,.38*smoothstep(.0,1.95,neighbours));
    return colour;
  }
  if(style==8.){
    // Hand-painted washes. The variance filter separates large shapes
    // before this step, leaving broken pigment along the contour.
    vec3 light=mix(vec3(.082,.157,.268),vec3(1.,.962,.72),v);
    vec3 colour=mix(vec3(v),c,1.37);
    float green=smoothstep(.007,.115,c.g-c.b)*smoothstep(.0,.091,c.g-c.r+.04);
    float sky=smoothstep(.02,.17,c.b-c.r)*smoothstep(.48,.83,v);
    colour=mix(colour,vec3(.24,.53,.37)*shade+vec3(.876,.99,.532)*v,.42*green);
    colour=mix(colour,vec3(.194,.582,.877)*shade+vec3(.796,.961,.996)*v*.98,sky*.48);
    float lift=smoothstep(.13,.65,v);
    colour=mix(colour,light,.21)+vec3(.061,.083,.067)+vec3(.073,.035,.014)*lift;
    colour*=1.-.155*ink*(.7+grainy);
    return colour+grainy*.049;
  }
  if(style==9.){
    vec2 rot=mat2(.866,-.5,.5,.866)*p;
    vec2 dots=fract(rot*.25)-.5;
    float distanceToDot=dot(dots,dots);
    float dotInk=1.-smoothstep(-.018,.042,distanceToDot-.31*shade);
    float solid=smoothstep(.65,.89,shade);
    float screen=mix(v,1.-dotInk,.77)*(.994-solid);
    return mix(vec3(.036,.037,.048),vec3(.987,.976,.95),screen*(1.-ink))+.032*grainy;
  }
  return c;
}
