// A slot on the football roster specifies the cut in bits 0–1, boot
// colourway in 2–4, captain's brassard in 5 and keeper equipment in 6.
// These fields travel only from the local match renderer to the GPU.
export const kitFit=/* glsl */ `
vec3 matchLeg(vec3 p,vec3 fitted,inout vec3 n,int strip,bool fem){
  float y=p.y;
  if(y>.858)return fitted;
  float side=sign(p.x);
  float bend=smoothstep(.376,.751,y);
  vec2 centre=vec2(.121-.016*bend,-.042+.063*bend);
  int cut=strip&3;
  if(cut==3){
    // A track trouser with a close zipped cuff and room at the hip.
    vec2 axis=centre*vec2(side,1.);
    fitted.xz=mix(axis,fitted.xz,.812+.188*smoothstep(.159,.824,y));
    return fitted;
  }
  vec2 delta=vec2(abs(p.x),p.z)-centre;
  vec2 dir=delta/max(.014,length(delta));
  // Keep the ankles inside the boots and taper beneath the calf. The
  // sock top is a raised roll just below the bend of the knee.
  float calf=smoothstep(.133,.344,y)*(1.-smoothstep(.369,.509,y));
  float cuff=smoothstep(.415,.449,y)*(1.-smoothstep(.453,.495,y));
  float knee=smoothstep(.371,.562,y);
  float thick=(cut==2?.002:0.)+(fem?-.002:.0);
  vec2 radius=vec2(.043,.049)+vec2(.018,.022)*calf+vec2(.016,.025)*knee+.004*cuff+thick;
  centre.y+=.006*(knee-calf);
  // The suit has two separate 19-vertex cross-sections per thigh
  // immediately above the kneecap. Turn them back on each other for
  // a solid return on the shorts, with a small vent at the outside.
  float lip=smoothstep(.568,.586,y);
  float fold=smoothstep(.612,.641,y);
  float seam=smoothstep(.748,.854,y);
  float outside=max(dir.x,.0);
  float roll=.005*dir.y+.008*outside*outside;
  float drop=cut==2?.634:.601;
  float hem=drop+roll+.003*sin(51.*p.z+side*2.);
  float flute=.006*sin(p.z*74.+side*.672)+.004*cos(89.*p.x+12.*p.z);
  radius+=lip*vec2(.012,.014);
  radius=mix(radius,vec2(.096,.114)+flute,fold);
  radius.x+=.011*outside*fold;
  centre.y-=.012*fold;
  vec3 q=vec3((centre.x+radius.x*dir.x)*side,y,centre.y+radius.y*dir.y);
  q.y=mix(y,mix(hem+.018,hem,fold),lip*(1.-smoothstep(.667,.735,y)));
  vec3 radial=vec3(side*dir.x,.13*n.y,dir.y);
  n=mix(n,radial,(1.-seam)*.69);
  return mix(q,fitted,seam);
}
`;

export const kitPaint=/* glsl */ `
const vec3 chalk=vec3(.833,.815,.739),ink=vec3(.012,.021,.037);
vec3 competitionLeg(vec3 p,int strip,vec3 tint,vec3 skin,inout float fabric){
  int cut=strip&3;
  float y=p.y;
  float side=smoothstep(.127,.161,abs(p.x));
  float centre=p.z+.042-.057*smoothstep(.388,.739,y);
  vec3 deep=ink+tint*.046;
  if(cut==3){
    float piping=side*(1.-smoothstep(.004,.008,abs(centre-.008)));
    vec3 c=mix(deep,tint,.51*side*(1.-smoothstep(.018,.023,abs(centre+.011))));
    c=mix(c,chalk,piping*.843);
    if(y<.153)c=deep*(.64+.31*repeatBand(centre*176.,.241));
    return c;
  }
  if(y<.464){
    // Ribbed playing socks with a contrast welt and a pair of club hoops.
    float ribbing=repeatBand((p.x+p.z*.59)*161.,.293);
    float ring=1.-smoothstep(.005,.008,abs(abs(y-.426)-.013));
    float welt=smoothstep(.453,.457,y);
    vec3 sock=mix(tint,deep,.31*welt);
    sock=mix(sock,chalk,ring*.902);
    fabric=.386;
    return sock*(.868+.132*ribbing)*(.54+.46*smoothstep(.092,.171,y));
  }
  if(y<.586){
    float occlusion=.67+.33*(1.-smoothstep(.533,.593,y));
    if(cut==1){
      fabric=0.;
      return skin*occlusion*(.73+.27*smoothstep(.463,.479,y));
    }
    fabric=.274;
    float dart=y-.522+.417*p.z;
    return deep*(.49+.43*side+.31*rib(dart,.006))*occlusion;
  }
  // Blue play in stone shorts, amber in ink. All pairs share a curved
  // tape around the outer vent and a shaded inner hem.
  bool stone=tint.b>.23&&tint.r<.105;
  vec3 base=stone?chalk*.718:deep;
  float outside=side*(1.-smoothstep(.016,.024,abs(centre)));
  float edge=y-.653-.011*smoothstep(.155,.188,abs(p.x));
  vec3 c=mix(base,tint,outside);
  c=mix(c,tint,.87*rib(edge-.014,.009));
  c=mix(c,chalk,.81*side*rib(centre-.017,.005));
  c*=.116+.884*smoothstep(-.019,.006,edge);
  return c;
}
vec3 competitionBoot(vec3 p,int strip,int id){
  int shoe=(strip>>2)&7;
  vec3 shell=shoe==1?ink:shoe==2?vec3(.704,.051,.031):shoe==3?vec3(.116,.518,.386):
    shoe==4?vec3(.553,.678,.062):shoe==5?vec3(.129,.082,.382):chalk*.818;
  vec3 piping=shoe==1||shoe==2||shoe==5?chalk:ink;
  if(id==44)return mix(shell,piping,.76);
  if(id==47)return piping;
  // Stacked moulded sole, heel counter and a diagonal inset panel.
  float x=abs(abs(p.x)-.114),z=p.z;
  float welt=p.y-.063-.356*z;
  float panel=smoothstep(.022,.045,x);
  float stripe=(1.-smoothstep(.006,.009,abs(welt)))*panel;
  float toe=smoothstep(.067,.14,z);
  vec3 c=mix(shell,piping,stripe*(1.-toe));
  c*=1.-.22*panel*(1.-smoothstep(-.024,-.011,welt));
  c*=1.-.36*(1.-smoothstep(.016,.026,x))*smoothstep(-.008,.029,z)*(1.-toe);
  c=mix(c,piping,.812*(1.-smoothstep(-.104,-.081,z)));
  c*=1.-.15*toe*repeatBand(98.*z+19.*x,.17);
  if(p.y<.027)c=mix(ink,piping*.612,smoothstep(.012,.019,p.y));
  if(p.y>.099&&z<.014)c=mix(c,ink,.72);
  return c*(.52+.48*smoothstep(.003,.032,p.y));
}
vec3 brassard(vec3 p){
  // A C on the outer face of the left sleeve, bound dark on both edges.
  float edge=abs(p.x-.286);
  vec2 q=vec2(-p.z-.076,.286-p.x);
  float glyph=abs(length(q)-.019)-.0047;
  glyph=max(glyph,q.x-1.12*abs(q.y));
  float aa=max(.001,fwidth(glyph)*.54);
  float mark=(1.-smoothstep(-aa,aa,glyph))*smoothstep(1.514,1.541,p.y);
  return mix(vec3(.983,.704,.042),ink,max(mark,smoothstep(.029,.033,edge)));
}
`;
