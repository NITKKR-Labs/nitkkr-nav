// Close-up façade details in physical units. These helpers use only the
// texture set bound by COMMON, for both the bespoke and the repeated blocks.
export const facadeDetail = /* glsl */ `
vec3 laidBrick(vec3 base, vec2 at, vec3 N, float seed, float px, bool exposed) {
  const vec2 unitSize=vec2(.24,.084);
  // All high frequencies are removed progressively as the eye backs away.
  if(px>.052) return base;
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
  return mix(base,c,visible);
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
  float sky=smoothstep(.035,.45,R.y+.15*(age-.5));
  glass=mix(glass,mix(vec3(.039,.062,.033),uFogColor*.84,sky),
    (.083+.31*pow(1.-clamp(tint,0.,1.),4.))*(.72+paneSalt.z*.28));
  float film=smoothstep(.61,.76,dirt*.69+age*.31);
  glass=mix(glass,vec3(.36,.329,.281),.26*film);
  glass*=.70+.3*smoothstep(.014,.082,edge);
  float bevel=1.-smoothstep(.003,.012+px*.65,abs(edge-.024));
  glass+=bevel*vec3(.081,.087,.088)*(1.-smoothstep(.009,.035,px));
  return mix(paint,glass,amount);
}
`;
