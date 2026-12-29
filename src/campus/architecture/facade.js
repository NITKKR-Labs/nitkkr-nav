// Close-up façade details in physical units. These helpers use only the
// texture set bound by COMMON, for both the bespoke and the repeated blocks.
export const facadeDetail = /* glsl */ `
// Panels are roughly 1 by 2 m. The six columns and twelve rows of cells
// should merge into the dark glass before they become sub-pixel stripes.
vec3 solarCells(vec3 glass,vec2 panel,float px){
  if(px>=.048)return glass;
  vec2 grid=panel*vec2(6.,12.);
  vec2 d=abs(fract(grid)-.5);
  float aa=clamp(3.*px,.009,.35);
  float seam=smoothstep(.484-aa,.484+aa,max(d.x,d.y));
  float corner=smoothstep(.912-aa,.912+aa,d.x+d.y);
  float wire=1.-smoothstep(.003,.011+aa,abs(d.x-.26));
  float cell=hash12(floor(grid)+.13);
  vec3 colour=glass*(.926+.148*cell);
  float glint=.13*max(seam,corner)+.081*wire;
  colour+=vec3(.54,.63,.79)*glint*(1.-smoothstep(.005,.022,px));
  return mix(colour,glass,smoothstep(.011,.048,px));
}

// Condensers are modelled at street level and shaded directly into distant
// lab windows. Both share the same fan guard and grille in local metres.
vec3 condenser(vec3 casing,vec2 at,float px) {
  vec2 q=at-vec2(.297,.24);
  float r=length(q),aa=max(.001,px*.59);
  float fine=1.-smoothstep(.01,.048,px);
  float fan=1.-smoothstep(.207-aa,.207+aa,r);
  float rim=1.-smoothstep(.008,.014+aa,abs(r-.21));
  float rings=1.-smoothstep(.08,.146,abs(fract(r/.024)-.5));
  float shadow=1.-smoothstep(.02,.08,r);
  float slots=smoothstep(.56,.59,at.x)*(1.-smoothstep(.18,.224,abs(q.y)));
  float grille=smoothstep(.23,.39,fract(at.y/.031));
  vec3 metal=mix(vec3(.093,.118,.127),casing*.66,max(rings*.78,shadow)*fine);
  vec3 body=casing*(1.-slots*(.16+.31*grille*fine));
  return mix(mix(body,metal,fan),casing*.54,rim*fine);
}
// A wash often spans several units. Draw selected edges, with a chip
// of sun on a few of the top faces, rather than outlining every brick.
vec3 paintedCourse(vec3 base, vec2 at, vec3 N, float seed, float px, bool exposed) {
  vec3 dab=pigment(at*vec2(1.27,1.52)+vec2(seed*.009,seed*.0031));
  float warm=smoothstep(.086,.256,base.r-max(base.b,base.g));
  vec3 terracotta=base*mix(vec3(1.083,.978,.944),vec3(1.08,1.212,.728),warm);
  terracotta+=warm*vec3(.005,.009,.006);
  vec3 ground=gouache(terracotta,dab,.767);
  float visible=1.-smoothstep(.017,.075,px);
  if(visible<=0.)return ground;
  vec2 size=vec2(.24,.084);
  vec2 u=(at+.006*vec2(dab.z,dab.y))/size;
  u.x+=.5*mod(floor(u.y),2.);
  vec2 id=floor(u);
  vec2 uv=fract(u);
  vec4 salt=hash42(id+seed);
  float tone=hash12(floor(id/vec2(3.,2.))+seed);
  vec2 distanceToJoint=min(uv,1.-uv)*size;
  float fade=clamp(px*.65,.001,.041);
  float pooled=.48*dab.x+.39*dab.y+.18*dab.z;
  float selected=smoothstep(.371,.621,salt.y*.49+tone*.26+.53*pooled);
  float across=smoothstep(.258,.577,tone*.37+salt.w*.28+.72*pooled);
  float stain=1.-smoothstep(.008,.032,min(distanceToJoint.x,distanceToJoint.y));
  vec2 edge=1.-smoothstep(vec2(.004-fade),vec2(.004+fade),distanceToJoint);
  float near=1.-smoothstep(.004,.026,px);
  vec2 accent=mix(vec2(selected,across),vec2(1.),near*vec2(.392,.536));
  float joint=max(accent.x*edge.x,accent.y*edge.y)*min(1.,.009/fade);
  float warmFace=smoothstep(.38,.8,salt.x*.51+tone*.22+.16+pooled*.37);
  vec3 c=ground*mix(vec3(.905,.881,.982),vec3(1.13,1.17,1.09),warmFace);
  c*=1.-stain*(.068*(across+selected)+.068*near);
  vec3 line=exposed?mix(ground*vec3(.423,.437,.621),vec3(.49,.351,.227),salt.z*.49):ground*.553;
  c=mix(c,line,.927*joint);
  float chip=smoothstep(.26,.71,dab.z+.39*salt.z+.12*salt.x);
  float crest=1.-smoothstep(.001,.004+fade,abs((1.-uv.y)*size.y-.009));
  float light=.168+.184*max(.0,dot(uSunDir,N));
  c+=vec3(1.,.697,.342)*light*crest*chip*across*min(1.,.007/fade);
  return mix(ground,c,visible);
}
vec3 laidBrick(vec3 base, vec2 at, vec3 N, float seed, float px, bool exposed) {
  const vec2 unitSize=vec2(.24,.084);
  vec3 painted=base;
  if(uCastInk>0.)painted=paintedCourse(base,at,N,seed,px,exposed);
  if(uCastInk>=1.)return painted;
  // All high frequencies are removed progressively as the eye backs away.
  if(px>.052) return mix(base,painted,uCastInk);
  float visible=1.-smoothstep(.014,.052,px);
  float closeUp=(1.-smoothstep(.004,.025,px))*uRealism;
  vec4 dust=texture(tNoise,at*.68+seed*.0237);
  vec4 pore=texture(tFacade,at/1.67+seed*.0489);
  vec2 bend=(dust.rg-.5)*.006+(pore.rg-.5)*.009;
  vec2 b=(at+bend*closeUp)/unitSize;
  b.x+=.5*mod(floor(b.y),2.);
  vec4 tile=hash42(floor(b)+seed);
  vec2 uv=fract(b)-.5;
  vec2 edge=(.5-abs(uv))*unitSize;
  // Chips preferentially expose the mortar at corners, a little extra
  // mortar on the occasional badly seated unit.
  float corner=1.-smoothstep(.006,.018,max(edge.x,edge.y));
  float chip=smoothstep(.64,.83,dust.g*.63+pore.b*.37);
  float gap=.0036+.0018*tile.z+closeUp*(corner*.003+(chip-.05)*.008);
  float d=min(edge.x,edge.y)-gap;
  float aa=max(.001,px*.48);
  float join=(1.-smoothstep(-aa,aa,d))*min(1.,gap*1.95/aa);
  float bevel=1.-smoothstep(.001,.005+aa,abs(d-.0017));
  // Upper lips catch the sky. Dirt and the lower lip remain recessed.
  vec2 towards=edge.y<edge.x?vec2(0.,sign(uv.y)):vec2(sign(uv.x),0.);
  vec3 tangent=abs(N.y)<.95?normalize(vec3(N.z,0.,-N.x)):vec3(1.,0.,0.);
  vec3 tilt=tangent*towards.x+cross(N,tangent)*towards.y;
  float glancing=dot(tilt,uSunDir);
  float lip=.21*tilt.y+.13*glancing-.16;
  float grain=(pore.b-.5)*.56+(dust.a-.5)*.37;
  vec3 c=base*(1.+(tile.x-.5)*(exposed?.32:.23));
  c*=mix(vec3(.91,.94,1.01),vec3(1.09,1.07,.94),tile.w);
  float salts=smoothstep(.64,.805,dust.r*.50+dust.b*.29+pore.b*.21);
  c=mix(c,vec3(.46,.39,.31),salts*closeUp*.23);
  c*=1.+grain*closeUp;
  // The colour of exposed bedding mortar is very different from that of
  // raked joints on walls washed with the same paint as their bricks.
  vec3 mortar=exposed?mix(c*.52,vec3(.36,.31,.251),.5+grain*.58):c*.57;
  mortar*=.79+.17*towards.y+.23*grain;
  c=mix(c,mortar,join);
  c*=1.+bevel*lip*closeUp;
  return mix(mix(base,c,visible),painted,uCastInk);
}

// Slightly different reflection and transmission at each pane. A secondary
// plane behind the glass moves with the viewing direction; a streak on the
// outside stays attached to the glass. A compressed highlight sits along
// the bottom of the pane, above the rubber gasket.
vec3 oldGlass(vec3 paint, vec2 at, vec2 extent, vec3 N, vec3 V, float px, float strength) {
  if(px>.084||uRealism<.001) return paint;
  float amount=(1.-smoothstep(.019,.084,px))*uRealism*strength;
  vec3 tangent=vec3(N.z,0.,-N.x);
  vec2 across=vec2(dot(V,tangent),V.y)/max(.21,dot(V,N));
  vec2 behind=at-across*.235;
  vec2 cell=at/extent+.5;
  vec4 paneSalt=hash42(floor(cell)+.87);
  vec2 dist=(.5-abs(fract(cell)-.5))*extent;
  float edge=min(dist.x,dist.y);
  float dirt=texture(tNoise,at*vec2(.93,.084)).a;
  float age=texture(tNoise,at*vec2(.23,.41)).r;
  float curtain=texture(tNoise,vec2(behind.x*.81,behind.y*.029)).b;
  float tint=dot(N,V);
  vec3 glass=paint*(.86+.18*paneSalt.x+.17*tint);
  float backing=(.47+.49*curtain)*smoothstep(.33,.57,age);
  glass=mix(glass,vec3(.22,.174,.135)*backing,backing*.39*tint);
  vec3 R=reflect(-V,N);
  float sky=smoothstep(-.032,.31,R.y+.16*(age-.5));
  vec3 above=mix(uFogColor*.56,uSkyColor*.87,smoothstep(.04,.46,R.y));
  vec3 reflection=mix(vec3(.039,.063,.043),above,sky)*(1.-.79*uNight);
  glass=mix(glass,reflection,(.17+.31*pow(1.-clamp(tint,0.,1.),4.))*(.72+paneSalt.z*.28));
  float film=smoothstep(.61,.76,dirt*.69+age*.31);
  glass=mix(glass,vec3(.36,.329,.281),.26*film);
  glass*=.70+.3*smoothstep(.014,.082,edge);
  float bevel=1.-smoothstep(.003,.012+px*.65,abs(edge-.024));
  glass+=bevel*vec3(.081,.087,.088)*(1.-smoothstep(.009,.035,px));
  if(uCastInk>0.){
    // The diagonal reflection sits behind the glazing. The gasket,
    // chipped sill and the glints along the bottom stay on the frame.
    float diagonal=behind.y-.41*behind.x+.327*paneSalt.g;
    float streak=abs(fract(diagonal*.579)-.421);
    float w=.011+px*.81;
    float reflectionBand=1.-smoothstep(.059-w,.059+w,streak);
    float glint=1.-smoothstep(.0,w,abs(streak-.091));
    vec3 cold=mix(vec3(.041,.079,.131),vec3(.084,.191,.249),sky);
    vec3 ink=mix(paint*.94,cold*(.91+.24*paneSalt.x),.45);
    ink+=vec3(.116,.161,.182)*(.72*reflectionBand+glint*.57)*(.18+.82*sky);
    ink+=vec3(.089,.101,.095)*bevel*step(fract(cell.y),.5);
    ink*=.564+.436*smoothstep(.016,.064,edge);
    glass=mix(glass,ink,uCastInk*(1.-.53*uNight));
  }
  return mix(paint,glass,amount);
}
`;
