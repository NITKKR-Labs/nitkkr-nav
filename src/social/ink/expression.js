// Draw the facial features in object space, in mm, so pupils, eyelids and
// line thickness follow the curvature of the animated head in every view.
export const expression=/* glsl */ `
float saturateInk(float v){return clamp(v,0.,1.);}
float edgeInk(float d,float aa){return 1.-smoothstep(-aa,aa,d);}
float roundInk(vec2 p,float r,float aa){return edgeInk(length(p)-r,aa);}
float strokeInk(vec2 p,vec2 a,vec2 b,float ra,float rb,float aa){
  vec2 line=b-a;
  float h=saturateInk(dot(p-a,line)/dot(line,line));
  return edgeInk(length(p-a-h*line)-mix(ra,rb,h),aa);
}
float pressure(float x){
  x=clamp(x,0.,1.);
  return sqrt(max(.0,4.*x*(1.-x)));
}
vec3 skinInk(float tone){
  vec3 mid=vec3(.844,.492,.273);
  return tone<.44?mix(vec3(.477,.245,.167),mid,pow(max(.0,tone/.44),.77)):
    mix(mid,vec3(1.,.704,.449),smoothstep(.44,1.08,tone));
}
vec3 expressionInk(vec3 p,vec3 skin,bool woman,float power){
  vec3 pen=vec3(.093,.049,.077);
  vec3 sienna=skin*vec3(.66,.412,.42);
  vec3 pale=mix(skin,vec3(1.,.865,.687),.62);
  float aa=clamp(length(fwidth(p.xy))*.402,.36,6.3);
  float x=abs(p.x);
  float y=p.y-1704.;
  float side=p.x>0.?1.:-1.;
  // Turn the drawing with the actor. The near cheek takes the corner
  // of the mouth while the far eye disappears behind the nasal plane.
  float turn=smoothstep(.48,.989,abs(vHeadView.x));
  float nearSide=step(0.,side*vHeadView.x);
  float away=turn*(1.-nearSide);
  float profile=turn*nearSide;
  float rise=vProfile.w;
  float width=vProfile.z;
  float grin=clamp(vFace.y,0.,1.);
  float laugh=smoothstep(.88,.995,grin);
  float smile=smoothstep(.23,.894,grin);
  float focus=1.-smoothstep(.075,.40,grin);
  float close=max(vFace.x,laugh);
  float lady=woman?1.:0.;
  // A single shadow plane under the jaw and one by the temple.
  vec3 c=skin*mix(vec3(.82,.657,.718),vec3(1.),.85+.15*power);
  c*=mix(vec3(.733,.534,.594),vec3(1.),smoothstep(-2.,2.,p.z+.64*y+5.));
  if(p.z<21.)return c;
  float cheeks=length(vec2((x-60.)*.59,y+27.));
  c=mix(c,vec3(1.,.346,.267),(.108+.085*smile)*(1.-smoothstep(2.,24.,cheeks)));
  float browshade=1.-smoothstep(0.,4.,128.-y-44.*smoothstep(5.,108.,x));
  c*=mix(vec3(1.),vec3(.91,.787,.77),browshade);
  float lidAngle=2.59+2.03*rise+.8*lady-2.7*focus;
  float centre=45.62+width*3.5+profile*7.;
  float size=(26.4+3.5*lady+1.8*vProfile.y)*(1.-.131*profile-.77*away);
  float a=(x-centre)/size,b=(a+1.)*.5;
  float v=y-1.-a*lidAngle-1.2*rise;
  float arc=pressure(b);
  float widthMask=(abs(a)-1.)*size;
  float arch=pow(arc,.94)*(1.04-.148*a)+.46*a;
  float aperture=(11.3+6.7*lady+1.33*width)*(1.-.115*smile);
  float upper=arch*aperture,lower=-arc*aperture*(.79+.079*lady);
  // In profile the upper lid sweeps backwards and the iris sits
  // farther from the nose. Keep the front expression uninterrupted.
  float wedge=clamp(min(1.34-1.27*a,3.36*(a+1.)),0.,1.);
  upper=mix(upper,(.69*wedge+.31*arc+.275*a)*aperture,profile);
  lower=mix(lower,-(.72*wedge+.12*arc-.33*a)*aperture,profile);
  float fold=-3.3+arc*(1.52+6.*smile)+a*1.4;
  upper=mix(upper,fold,close);
  lower=mix(lower,fold,close);
  float gap=max(widthMask,max(v-upper,lower-v));
  float white=edgeInk(gap,aa)*(1.-smoothstep(.81,1.,close));
  vec3 china=mix(vec3(.806,.727,.796),vec3(1.,.967,.895),smoothstep(2.2,4.4,upper-v));
  // Large, separately moving pupils. Three graphic colour regions, two
  // highlights. The main catchlight stays on the same side in both eyes.
  float gaze=clamp(vFace.w*2650.,-7.,7.)+1.4*width+1.9*rise;
  if(vFace.z<0.)gaze=0.;
  vec2 e=vec2(((a*size+3.+profile*1.51)*side-gaze)*(1.+profile*.23),y-2.44-1.31*lady-clamp(vLook*1810.,-5.,6.));
  float radius=11.59+4.29*lady+.73*width;
  float iris=length(e*vec2(1.056,.966));
  vec3 eye=mix(vec3(.178,.081,.1),vec3(.466,.185,.086),smoothstep(-.12,.11,-e.y/radius));
  eye=mix(eye,vec3(.756,.382,.144),smoothstep(.615,.79,-e.y/radius));
  eye=mix(eye,pen,edgeInk(radius-2.61-iris,aa));
  eye=mix(eye,vec3(.056,.032,.064),roundInk(e-vec2(0.,1.52),radius*.584,aa));
  china=mix(china,eye,edgeInk(iris-radius,aa));
  float catchLight=roundInk(e-vec2(5.4,6.95),3.51+.65*lady,aa);
  catchLight=max(catchLight,roundInk(e+vec2(6.74,5.55),1.93,aa));
  china=mix(china,vec3(1.,.992,.95),catchLight);
  c=mix(c,china,white);
  float broad=(1.84+lady*1.39+1.31*a)*(.34+.69*arc);
  float line=edgeInk(max(abs(v-upper-.5*broad)-broad,widthMask),aa);
  float wing=strokeInk(vec2(a*size,v),vec2(size-4.9,mix(7.95,5.,close)),vec2(size+5.4+lady*3.1,12.55),2.98,.05,aa);
  float flick=strokeInk(vec2(a*size,v),vec2(size-3.4,5.6),vec2(size+4.8,6.71),1.41,.04,aa);
  vec3 beforeEyes=skin;
  float crease=edgeInk(max(abs(v-upper-8.41)-.76,(abs(a+.1)-.72)*size),aa);
  c=mix(c,sienna,crease*(1.-close)*.73);
  float lash=edgeInk(max(abs(v-lower)-(.43+.38*a+.4*lady),widthMask),aa)*(.17+.69*smoothstep(-.4,.72,a));
  c=mix(c,pen,max(lash,max(line,max(wing*(.5+.5*lady),lady*flick))));
  float bottom=strokeInk(vec2(a*size,v),vec2(size-6.5,-7.),vec2(size-5.,-10.6),1.11,.19,aa);
  c=mix(c,pen,.75*lady*bottom*(1.-close));
  c=mix(c,beforeEyes,smoothstep(.38,.84,away)*smoothstep(-31.,-16.,y));
  // A movable expressive brow with a lifted outer peak.
  float q=(x-14.)/68.;
  float brow=34.+(9.1+rise*2.4)*sin(2.74*q)+2.15*width
    +(2.17+3.*focus+(1.-lady)*4.77*smile)*side+rise*1.35+focus*(q-.5)*21.+4.*smile-5.*close;
  float thick=(7.35-2.02*lady)*(.41+.89*pressure(q)-.45*q)*smoothstep(-.04,.098,q);
  float brows=max(abs(y-brow)-thick,max(-q,q-1.)*62.);
  c=mix(c,pen,edgeInk(brows,aa)*(1.-smoothstep(.36,.82,away)));
  // The bridge is carried by the silhouette. The two marks here just
  // indicate the turn of the plane and the point of the nose.
  vec2 n=vec2(p.x,y);
  c=mix(c,skin*vec3(.882,.583,.49),.75*strokeInk(n,vec2(-1.5,-28.),vec2(2.,-35.),3.5,3.8,aa));
  float mark=strokeInk(n,vec2(1.,-8.),vec2(3.1,-29.),.21,1.13,aa);
  mark=max(mark,strokeInk(n,vec2(3.1,-29.),vec2(-1.3,-35.6),1.31,.39,aa));
  mark=max(mark,.61*strokeInk(n,vec2(-8.,-35.7),vec2(-10.6,-35.1),.9,.21,aa));
  c=mix(c,pen,mark*(1.-turn));
  c=mix(c,pale,.81*roundInk(n-vec2(-2.9,-25.),1.55,aa));
  // Mouth corners and lower lip follow separate curves. Preserve an
  // unbroken smile at rest, with a row of teeth on the stronger beats.
  float halfLip=24.+11.*smile+.9*width-3.*focus;
  float u=(p.x+.65)/(halfLip*(1.+1.07*profile-.68*away));
  float belly=max(.0,1.-u*u);
  float open=(14.1+7.4*(1.-lady))*smoothstep(.517,.86,grin)+10.84*laugh;
  open*=1.-.673*turn;
  float centreLip=-60.4-3.*vProfile.y+(2.97+1.42*width)*u*(1.-.61*turn)
    +(.72+7.41*smile-4.7*focus+8.1*profile)*u*u-2.665*profile*abs(u);
  float top=centreLip+open*.235*belly;
  float base=centreLip-open*.73*belly;
  float end=(abs(u)-1.)*halfLip;
  float lip=max(end,max(y-top,base-y));
  vec3 interior=vec3(.272,.062,.092);
  interior=mix(interior,vec3(.83,.27,.277),edgeInk(length(vec2(p.x*.44,y-base+5.25))-10.5,aa));
  interior=mix(interior,vec3(1.,.976,.88),edgeInk(top-y-1.2-min(9.5,open*.57)*belly,aa));
  c=mix(c,mix(c,vec3(.852,.221,.2),.48),edgeInk(max(end+7.,abs(y-base+3.)-3.71*belly),aa));
  float taper=profile*smoothstep(.604,1.,abs(u));
  c=mix(c,pen,edgeInk(lip-1.37-.32*turn+1.38*taper,aa));
  c=mix(c,interior,edgeInk(lip+1.04,aa)*smoothstep(1.,5.,open));
  float corner=roundInk(vec2(end,y-top-.7),1.91,aa);
  c=mix(c,pen,corner*(1.-.89*profile));
  float lipLight=edgeInk(abs(y-base+5.8)-1.21,aa)*smoothstep(.15,.465,abs(u))*(1.-smoothstep(.54,.7,abs(u)));
  c=mix(c,sienna,profile*lipLight);
  c=mix(c,pale,edgeInk(length(vec2(p.x*.2,y-base+6.31))-1.3,aa)*.7*lady);
  return c;
}
`;
