// Shared pigment and light for surfaces in the Anime look. No extra samplers.
export const SURFACE_MARKS = /* glsl */ `

// p is always in surface metres. Avoid time, view direction or projected
// UVs here so a dry mark survives a camera pan and a change of weather.
// x: pooled colour; y: smaller broken strokes; z: dry brush along the edge.
vec3 pigment(vec2 p) {
  vec2 bend=texture(tNoise,p*.0461).rb-.5;
  vec2 q=p+vec2(.97,.4)*bend;
  vec2 broad=texture(tStrokes,q*vec2(.129,.121)).gr-.5;
  vec2 mid=mat2(.944,.33,-.33,.944)*(p-.23*bend);
  vec2 detail=texture(tStrokes,mid*vec2(.322,.295)+.41).gr-.5;
  float drag=texture(tStrokes,p*vec2(.68,1.02)+.18*bend).g-.5;
  return vec3(1.42*broad.x+.43*bend.x+.24*broad.y,
              1.46*detail.x+.27*detail.y,1.61*drag);
}

// Leave stretches of quiet colour between strokes. Keep the very light
// marks rare. Saturated warm lights and blue-violet shade share the same
// value range, so colour can change without painting over the albedo.
vec3 gouache(vec3 base,vec3 mark,float amount) {
  float v=dot(mark,vec3(.36,.247,.104));
  float tip=smoothstep(.27,.57,mark.z+.32*mark.y);
  float glint=smoothstep(.29,.49,mark.x+.26*mark.z);
  vec3 tint=v*vec3(1.23,1.04,.72)+glint*vec3(.133,.09,.047);
  return base*(1.+amount*tint)+vec3(.048,.064,.071)*amount*tip;
}

`;

export const PIGMENT = /* glsl */ `
${SURFACE_MARKS}
// Share a low-frequency layer between the grass roots and every LOD.
// The large shapes stay fixed, while the bright face of each gust travels
// with the same wind as the flowers and the overhanging branches.
vec3 lawnShape(vec2 xz) {
  vec3 broad=textureLod(tNoiseHi,xz*.0265+vec2(.571,.257),0.).rgb;
  vec3 bed=textureLod(tNoiseHi,xz*.103+broad.rg*.21,0.).bra;
  vec2 tufts=textureLod(tNoiseHi,xz*.273+bed.gb*.29,0.).gb;
  return vec3(.69*broad.r+.31*bed.y,.53*broad.g+.47*bed.x,.59*bed.z+.41*tufts.x);
}
float windFace(float gust) {
  float strength=smoothstep(.01,2.7,uCanopyFlow.w);
  return strength*(.61*smoothstep(.42,.66,gust)+.39*smoothstep(.31,.47,gust)*(1.-smoothstep(.54,.76,gust)));
}
vec3 lawnInk(vec3 bed,float wind,float dry,float light) {
  // Deep, cool jade in the hollow. Warm sunlit tips and a few bright
  // streaks ahead of the gust. Dry grass starts golden at the ends.
  float b=.371+1.041*(bed.x-.5)+.267*(bed.y-.5)+.121*wind+light;
  vec3 g=mix(vec3(.021,.098,.069),vec3(.039,.167,.089),smoothstep(.103,.28,b));
  g=mix(g,vec3(.081,.263,.092),smoothstep(.306,.466,b));
  g=mix(g,vec3(.138,.355,.088),smoothstep(.496,.624,b));
  g=mix(g,vec3(.281,.424,.117),smoothstep(.672,.815,b));
  vec3 faded=vec3(.257,.242,.081)*(.59+.85*b);
  g=mix(g,faded,dry*(.062+.439*smoothstep(.573,.817,bed.z+.112*(bed.y-.5))));
  return g*mix(vec3(1.),vec3(1.51,.79,.62),max(.0,uSeason));
}

float lawnContact(vec2 xz) {
  if(distance(xz,uCamPos.xz)>19.)return 1.;
  float shadow=0.;
  for(int i=0;i<6;i++){
    vec4 p=uPushers[i];
    if(p.w<=0.)continue;
    vec2 delta=(xz-p.xz)/p.w;
    float d2=dot(delta,delta);
    float foot=1.-smoothstep(.385,5.1,d2);
    float standing=1.-smoothstep(.1,.74,p.y-p.w);
    shadow=max(shadow,foot*standing);
  }
  return 1.-.596*shadow;
}

// The field and the short sward use the colours of the blade clumps.
// A few yellow-green tips cut across the wider patches even beyond
// blade draw distance. The caller supplies the existing plant mask.
vec3 turfBrush(vec3 base,vec2 p,vec3 stroke,float cover,float scale) {
  vec2 tip=texture(tStrokes,mat2(.502,.865,-.865,.502)*p*.786).ra;
  float split=smoothstep(.56,.73,tip.x+.29*stroke.y+.16*stroke.x);
  float edge=smoothstep(.38,.91,tip.y)*smoothstep(-.07,.18,stroke.z);
  vec3 paint=gouache(base,stroke,.795);
  paint*=1.-.18*smoothstep(.14,.44,-stroke.x-.52*stroke.y);
  paint+=vec3(.114,.131,.029)*(split+.83*edge)*scale*(.17+.83*cover);
  return paint;
}

// Break up only the penumbra cast by a real tree. Sky gaps, a roof,
// the avatar and the deep silhouettes of trunks retain their shape.
// The canopy moves a few centimetres. Nothing scrolls over the ground.
float leafDapple(vec2 p,float visible) {
  float density=texture(tShade,extentUv(p)).r;
  float near=1.-smoothstep(14.,51.,distance(p,uCamPos.xz));
  float under=smoothstep(.021,.49,density)*near;
  if(under<=.002)return visible;
  vec2 bend=texture(tNoise,p*.0327).rg-.5;
  vec2 wave=vec2(sin(uTime*1.35+7.1*bend.x),sin(uTime*1.09+8.2*bend.y));
  vec2 q=p+.78*bend+.015*wave*min(uWind.z,.9);
  float a=texture(tStrokes,q/4.31).a;
  float b=texture(tStrokes,mat2(.803,.596,-.596,.803)*q*.3178+.31).a;
  float clump=max(a,b*.89);
  float open=smoothstep(.17,.82,visible);
  float fleck=smoothstep(.11,.79,clump);
  float edge=smoothstep(.01,.37,visible)*(1.-smoothstep(.47,1.22,visible));
  float filtered=visible+.57*(open-visible);
  filtered+=edge*fleck*(.82*smoothstep(.36,.64,a)-.483);
  filtered+=.125*(a-b)*smoothstep(.08,.47,visible);
  return mix(visible,clamp(filtered,.0,1.),under);
}

vec3 paintedDaylight(float sun) {
  // Two small, softened value breaks retain the direction of the sun.
  // Keep dusk, overcast and artificial light in their own colour space.
  float dry=1.-.61*uCloudiness;
  float key=dry*(1.-smoothstep(.12,.68,uNight));
  float lit=mix(sun,.24*smoothstep(.13,.37,sun)+.76*smoothstep(.52,.76,sun),key*.68);
  vec3 colour=meadowLight(lit);
  vec3 shade=vec3(.856,.928,1.052);
  vec3 light=vec3(1.106,1.037,.946);
  colour*=mix(vec3(1.),mix(shade,light,lit),key);
  colour+=uSkyColor*vec3(.058,.026,.071)*key*(1.-lit);
  return colour;
}
`;
