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
vec3 illustrate(vec3 c,vec2 uv,float d,float contrastEdge) {
  float v=luma(c),grainy=paper(uv)-.5;
  float shade=1.-v;
  vec2 p=uv/pixel;
  float edge=smoothstep(.08,.68,contrastEdge);
  float border=drawnEdge(uv,d,1.05);
  float ink=clamp(border*.76+edge*.54,0.,1.);
  if(style==7.){
    // Cel palette. Give deep shade a blue cast and push the lighter
    // greens into yellow, with a much finer contour on the distant sky.
    float q=mix(v,cel(v,6.),.71);
    vec3 colour=mix(vec3(q),max(vec3(0.),c+(q-v)),1.29);
    vec3 ramp=mix(vec3(.068,.092,.184),vec3(1.,.974,.854),q);
    float green=smoothstep(.032,.18,c.g-max(c.r,c.b));
    colour=mix(colour,ramp,.19)+vec3(.058,.116,-.011)*green;
    colour=colour*vec3(.971,1.016,1.062)+vec3(.018,.014,.054)*shade;
    float line=ink*mix(.763,.25,smoothstep(11.,78.,d));
    return mix(colour,vec3(.056,.062,.139),line);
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
  if(style==10.){
    // Print emulation with a cyan shadow bias and a softer orange shoulder.
    float k=v*v*(3.-2.*v);
    vec3 printScale=mix(vec3(1.04,1.088,1.105),vec3(1.073,.978,.853),v);
    vec3 col=mix(vec3(v),c,.91)*printScale;
    col+=vec3(.027,.043,.059)*(1.-k)+vec3(.047,.013,-.014)*k;
    col*=1.-.28*dot(uv-.5,uv-.5);
    return col+grainy*.029;
  }
  if(style==11.){
    float tone=cel(v,.5+4.);
    float crossLine=sin((p.y+p.x*.33)*1.42+.58*sin(p.x*.032+p.y*.19));
    float stroke=smoothstep(.511,.682,crossLine)*smoothstep(.14,.537,shade);
    vec3 col=mix(vec3(.096,.182,.245),vec3(.913,.831,.633),smoothstep(.1,.761,tone));
    float orange=smoothstep(-.05,.179,c.r-c.b)*smoothstep(.028,.28,v)*(1.-smoothstep(.65,.94,v));
    col=mix(col,vec3(.809,.303,.165),orange);
    return mix(col,vec3(.027,.064,.089),max(ink,.65*stroke))+.065*grainy;
  }
  return c;
}
