// Keep the same noise across the ground, raised athletic surfaces and
// the clipped blades. Coordinates are campus metres, independent of view.
const PATCHES=/* glsl */ `
float pitchPatches(vec2 scuff,vec2 curl,float chips){
  mat2 offset=mat2(.932,.362,-.362,.932);
  // Reuse the other channels to displace the fine grain. Thresholding
  // repeated chips directly makes a regular grid in steep overhead views.
  vec3 tufts=texture(tNoise,(scuff+6.25*curl.yx)*.071).rgb;
  float torn=texture(tNoise,offset*scuff*.193+.61*(tufts.gb-.5)).g;
  return texture(tNoise,offset*scuff*.019).g*.389+tufts.r*.302+torn*.282+chips*.027;
}
`;

// In the aerial views, a narrow beaten path runs through a much wider
// band of thinning grass. The 1 m planting mask alone loses that shape.
// Follow the three worn runs in world.js without expanding their meshes.
export const SPORTS_MARGIN=/* glsl */ `
vec3 sportsMargin(vec2 a,vec2 curl,float patches,float chips,float grit){
  float dry=smoothstep(.315,.79,patches+.21*curl.y+.16*grit);
  vec3 fringe=mix(vec3(.091,.142,.056),vec3(.191,.159,.086),dry);
  fringe*=.976+.15*curl.x+.079*(chips-.5);
  vec2 v=a+curl*.76+(chips-.5)*.34;
  float north=max(abs(v.y+327.1-.106*max(0.,v.x-63.)),abs(v.x-68.)-55.);
  float south=max(abs(v.y+216.9-.056*(v.x-38.)),abs(v.x-70.)-42.);
  float east=max(abs(v.x-119.+.073*(v.y+309.)-.84*max(0.,v.y+214.)),abs(v.y+260.)-61.);
  float trail=min(min(north,south),east);
  float dust=1.-smoothstep(.04,1.58,trail+.36*grit+.74*(patches-.5));
  return mix(fringe,vec3(.306,.234,.149),dust*(.32+.52*dry));
}
`;

export const SPORTS_TRAILS=PATCHES+SPORTS_MARGIN;
// The same local coordinates control markings and plant loss at any altitude.
export const PITCH_WEAR=PATCHES+/* glsl */ `
float pitchBox(vec2 p,vec2 b){
  vec2 d=abs(p)-b;
  return min(max(d.x,d.y),0.)+length(max(d,vec2(0.)));
}
vec4 pitchWear(vec2 p,vec2 curl,float patches,float chips,float grit){
  vec2 q=abs(p);
  float court=pitchBox(p,vec2(30.,51.));
  vec2 g=vec2(p.x,q.y-51.);
  float pen=pitchBox(g+vec2(.0,8.25),vec2(20.16,8.25));
  float six=pitchBox(g+vec2(.0,2.75),vec2(9.16,2.75));
  float spot=length(g+vec2(0.,11.));
  float centre=length(p);
  float atGoal=length((g+vec2(.17,1.20)+curl)*vec2(.228,.32));
  float goalmouth=1.-smoothstep(.28,1.64,atGoal+(patches-.5)*.9+grit*.26);
  float tracks=1.-smoothstep(.15,1.241,abs(q.x-29.94+.31*sin(q.y*.863)+patches));
  float touch=1.-smoothstep(.38,2.1,min(spot,centre)+.632*grit);
  // Local overflights 0004 and 0009. More wear than on the oval, with
  // a broken strip of hard soil running along the middle of the pitch.
  float wear=smoothstep(.39,.74,patches+grit*.37);
  float middle=1.-smoothstep(1.2,14.,abs(p.x+5.*curl.x+.086*p.y));
  float faded=1.-smoothstep(-3.4,1.43,court+curl.x*2.1+(patches-.5)*1.27);
  float scuffs=smoothstep(.502,.729,patches+.058*(chips-.5)+.27*grit);
  // Two unequal bare spots on the long axis and a wider broken patch
  // towards the oval, triangulated from 0004 02:04 and 0009 00:54.
  // Use the same mask on the grass blades and the ground beneath them.
  vec2 drag=p+curl*1.36;
  vec2 north=(drag+vec2(.39,12.45))*vec2(.47,.26);
  vec2 mid=(drag+vec2(1.78,-4.89))*vec2(.69,.43);
  vec2 flank=(drag+vec2(21.9,-32.6))*vec2(.176,.225);
  float ragged=(.5-patches)*1.28+(.5-chips)*.16-grit*.56;
  float hard=1.-smoothstep(.14,1.45,min(dot(north,north),dot(mid,mid))+ragged);
  float broken=(1.-smoothstep(.17,1.71,dot(flank,flank)+ragged))*scuffs;
  float soil=clamp(goalmouth*(.46+.41*wear)+.14*tracks*wear+.27*touch+
    faded*((.13+.34*middle)*scuffs+.058+middle*.069)+.71*hard+.64*broken,0.,.89);
  float d=min(abs(court),min(abs(p.y),abs(centre-9.15)));
  d=min(d,min(abs(pen),abs(six)));
  if(g.y< -16.5)d=min(d,abs(spot-9.15));
  d=min(d,abs(length(q-vec2(30.,51.))-1.));
  return vec4(soil,min(d,min(spot,centre)-.091),scuffs,faded);
}
`;
