// One draw across the grounds. The pool already has its own mesh and
// depth settings, so its water program can omit the soil and court maps.
import * as THREE from 'three';
import { COMMON } from '../../lib/index.js';
import { COURTS, fieldPoint } from './sports-layout.js';
import { poolUniforms, poolWater } from '../../nature/pool-water.js';
import { rect } from './kit.js';
import { PITCH_WEAR, SPORTS_MARGIN } from './pitch-wear.js';
import { FOURS } from '../../activities/fours.js';
import { BASKETBALL_PAINT } from './court-paint.js';
import { puddleWaves } from '../../experience/puddle-waves.js';

const vertex = /* glsl */ `
  in vec3 court;
  out vec3 vCourt;
  out vec3 vWorld;
  void main() {
    vCourt = court;
    vWorld = position;
    gl_Position = projectionMatrix * viewMatrix * vec4(position,1.);
  }
`;

const distances = /* glsl */ `
${COMMON}
layout(location=0) out vec4 outC;
in vec3 vCourt;
in vec3 vWorld;
float px;
float mark(float d, float width) {
  float t = max(px,.0001);
  return smoothstep(-t, t, d + width) - smoothstep(-t, t, d - width);
}
float boxD(vec2 p, vec2 b) {
  vec2 d = abs(p)-b;
  return min(max(d.x,d.y),.0) + length(max(d,.0));
}
float inside(float d) { return 1. - smoothstep(-px,px,d); }
float line(float d) { return mark(d, .038); }
float stripe(float d, float period) { return (fract(d/period+.5)-.5)*period; }
float max3(float x,float y,float z) { return max(x,max(y,z)); }
`;

const poolFragment = /* glsl */ `
${distances}
${poolUniforms}
void main(){
  vec2 p=vCourt.xy, a=vWorld.xz;
  px=clamp(max(length(dFdx(p)),length(dFdy(p))),.0001,.8)*.72;
  vec3 eye=normalize(uCamPos-vWorld),N;
  ${poolWater}
}
`;

// Both ground treatments conserve the survey lines and use the court's
// existing texture units. Detail falls away before the grains alias.
const looseGround = /* glsl */ `
vec3 driftedSnow(vec3 base,vec2 xz,float patches,float grit,float chalk,float traffic){
  vec2 axis=mat2(.792,-.611,.611,.792)*xz;
  vec2 wind=texture(tNoise,axis*vec2(.073,.221)+patches*.21).rg-.5;
  vec2 drift=texture(tNoise,axis*vec2(.381,1.24)+wind*.29).ba-.5;
  float disturbed=clamp(traffic*.73+.26*chalk,0.,1.);
  float sweep=.62*wind.y+.57*drift.x+.28*grit+.36*(patches-.5)-.143*disturbed;
  float bank=smoothstep(.014,.19,sweep);
  float trough=1.-smoothstep(-.268,-.071,sweep-.14*drift.y);
  float coverage=.82+.142*bank-.19*trough-.139*disturbed;
  vec3 powder=mix(vec3(.467,.591,.765),vec3(.822,.891,.966),.62+.36*bank-.53*trough);
  powder*=1.+.14*grit+.23*drift.y-.082*disturbed;
  if(px<.006){
    // Tiny facets have independent positions and fade out below pixel size.
    vec2 cell=axis*137.;
    vec4 crystal=hash42(floor(cell));
    float r=length(fract(cell)-.5-(crystal.rg-.5)*.49);
    float fleck=(1.-smoothstep(.07,.269,r))*smoothstep(.68,.94,crystal.b);
    float close=1.-smoothstep(.0012,.006,px);
    powder+=close*(.067*(crystal.a-.5)*(1.-smoothstep(.0,.46,r))+.28*fleck)*vec3(.8,.97,1.);
  }
  float depth=smoothstep(.086,.74,uSnow+.264*sweep-.117*uPond)*smoothstep(0.,.14,uSnow);
  return mix(base,powder,mix(uSnow,depth,.83)*clamp(coverage,0.,1.));
}

vec3 rakedSand(vec2 p,vec3 base,float patches,float grit,float traffic,
               inout vec3 normal,inout float lowSpot,inout float shine){
  vec2 axis=mat2(.928,-.372,.372,.928)*p;
  vec2 field=texture(tNoise,axis*.111+patches*.34).gb-.5;
  vec2 loose=texture(tNoise,axis*vec2(.42,1.23)+.39*field).ra-.5;
  float compact=smoothstep(.16,.83,traffic+.91*field.x+.47*loose.x+.16*grit);
  // Short comb marks in the less disturbed sand at the sides. Break
  // them up at the take-off spots either side of the net.
  float wash=(.11+.83*smoothstep(-.084,.209,loose.y+.47*field.y))*(1.-.96*compact);
  float wave=axis.y*51.+15.7*field.y+3.5*loose.x+.83*sin(axis.x*3.);
  float drift=sin(wave)*wash*(1.-smoothstep(.011,.07,px));
  float dune=dot(loose,vec2(.39,.23))+.19*field.x+.053*drift;
  vec3 tint=mix(vec3(.88,.82,.775),vec3(1.07,1.088,1.122),smoothstep(-.18,.16,dune));
  base*=tint*(1.+.066*drift-.067*compact);
  if(px<.07){
    // Sparse quartz and dark chips in a finer bed, each in its own
    // jittered cell. A single repeated noise tile reads like woven cloth.
    vec2 cell=axis*88.;
    vec4 stone=hash42(floor(cell));
    vec2 local=fract(cell)-.5-(stone.rg-.5)*.41;
    float edge=length(local*vec2(.85,1.27));
    float chip=(1.-smoothstep(.019,.087+.29*stone.w,edge))*smoothstep(.55,.81,stone.w);
    float zoom=1.-smoothstep(.002,.009,px);
    float tooth=zoom*(stone.z>.53?.36:-.44)*chip;
    float fine=1.-smoothstep(.00051,.0034,px);
    vec2 grainsAt=mat2(.823,.568,-.568,.823)*p*414.;
    vec4 grains=hash42(floor(grainsAt));
    vec2 centre=fract(grainsAt)-.5-(grains.gb-.5)*.54;
    float speck=1.-smoothstep(.016,.21+.234*grains.a,length(centre));
    base*=1.+tooth+(.55*grains.r-.275)*fine*speck;
    vec2 facet=centre*speck*fine+local*chip*zoom;
    vec2 rake=vec2(.372,.928)*drift*.093;
    vec2 slope=rake+facet*(1.-.48*uCastInk);
    normal=normalize(normal+vec3(slope.x,0.,slope.y));
  }
  if(uWet>.001){
    // A tamped landing has a quiet damp sheen. The loose shoulders
    // darken without taking on the mirror finish of the acrylic courts.
    float soak=smoothstep(-.16,.33,-dune+.196*compact);
    base*=1.-uWet*(vec3(.071,.108,.16)+.174*soak);
    lowSpot=max(lowSpot,.201+.192*soak);
    shine+=.067*soak*uWet;
  }
  return base;
}
`;

const fragment = /* glsl */ `
${distances}
${PITCH_WEAR}
${SPORTS_MARGIN}
uniform int uSportsPlay;
${puddleWaves}
${looseGround}
${BASKETBALL_PAINT}
// Brown and green blades in the same sward. A rotated, second scale
// and the slower patches avoid repeating squares down the whole pitch.
uniform sampler2D tTurf,tTurfN,tLoam,tLoamN;
vec2 turfSlope;
vec3 grass(vec2 p, float grit, float patches) {
  mat2 rot=mat2(.813,.582,-.582,.813);
  // Domain-warp the low frequencies across an area wider than the field.
  // High-frequency blade maps can repeat, but dry stretches and worn
  // areas should never line up in a checkerboard when seen from above.
  vec3 broad=texture(tNoise,rot*p*.00539).rab;
  vec2 bent=rot*p+(broad.rg-.5)*23.2;
  vec3 eddies=texture(tNoise,bent*.0139).gba;
  vec2 tufts=bent+(eddies.xy-.5)*7.39;
  vec3 scatter=texture(tNoise,(rot*tufts)*.0476).rbg;
  float soil=dot(vec3(broad.b,eddies.r,scatter.g),vec3(.26,.437,.303));
  float worn=smoothstep(.534,.792,soil+grit*.09+(patches-.5)*.237);
  vec3 g=mix(vec3(.089,.148,.048),vec3(.214,.164,.086),worn);
  g=mix(g,g*vec3(1.35,1.105,1.17),smoothstep(.31,.79,eddies.b));
  float stripe=smoothstep(-.65,.65,sin((p.y+.017*p.x)*.613+3.1*eddies.g+1.8*broad.g));
  if(uRealism>0.&&uCastInk<1.){
    // Decouple the fine weave from the large areas of dead and mown
    // grass. Smooth world-space distortion breaks the read of the tile
    // without swimming over the field when the camera moves.
    vec2 drift=vec2(sin(.47*p.x+.192*p.y)+.66*cos(.23*p.y),
                    sin(.303*p.y-.365*p.x)+.71*sin(.37*p.x));
    vec2 u=(p+.51*drift)*.5049+vec2(.31,-.403);
    vec2 v=(rot*(p-.83*drift.yx))*.311+vec2(.21,.816);
    float w=.26+.52*smoothstep(.29,.74,broad.r*.56+broad.b*.44);
    vec3 m=texture(tTurf,u).rgb,n=texture(tTurf,v).rgb;
    vec3 hay=mix(m,n,w);
    vec2 slope=mix(texture(tTurfN,u).rg-.5,(texture(tTurfN,v).rg-.5)*rot,w);
    turfSlope=slope*(.89-.51*smoothstep(.017,.083,px));
    float luma=clamp(dot(hay,vec3(1.12,2.38,1.13)),.22,1.82);
    float fallow=(broad.g-.5)*.35+(broad.b-.5)*.087;
    vec3 fibre=clamp(vec3(.263)+hay*vec3(2.28,3.21,6.21),.47,1.72);
    vec3 detail=mix(vec3(luma),fibre,.51);
    float micro=.94-.76*smoothstep(.014,.072,px);
    g*=mix(vec3(1.),mix(vec3(.884,1.021,.972),detail,micro)+vec3(fallow,fallow*.6,.0),uRealism);
  }
  g*=.946+.044*stripe+.23*grit;
  if(uCastInk>0.){
    // Keep the worn runs, but lose the photographic weave. Irregular
    // patches of olive, warm straw and cool green read at player height.
    float group=smoothstep(.41,.55,eddies.b+.21*(scatter.g-.5));
    vec3 summer=mix(vec3(.074,.169,.077),vec3(.174,.261,.071),group);
    float dry=smoothstep(.536,.692,soil+.09*(scatter.b-.5)+.235*(patches-.5));
    vec3 field=mix(summer,vec3(.31,.24,.111),dry);
    g=mix(g,field*(.907+.068*stripe+.19*(patches-.5)),uCastInk);
  }
  return g;
}

// Shared by the adjacent fields. Bring up pebbles and grit only
// beside the player, with an independent normal on exposed earth.
vec3 exposedEarth(vec2 a,vec2 curl,float patches,float chips,float grit,float soil) {
  vec3 earth=vec3(.333,.245,.147)*(.85+.22*patches+.18*grit+.06*chips);
  if(uRealism>0.&&px<.092&&uCastInk<1.){
    mat2 rot=mat2(.845,.535,-.535,.845);
    vec2 u=(a+curl*.119)*.553;
    vec2 v=rot*(a-.475*curl.yx)*.328;
    float zoom=1.-smoothstep(.018,.065,px);
    float split=.24+.38*patches;
    float speck=mix(texture(tLoam,u).r,texture(tLoam,v).r,split);
    vec2 slope=mix(texture(tLoamN,u).rg-.5,(texture(tLoamN,v).rg-.5)*rot,split);
    earth*=mix(1.,clamp(speck*4.7,.44,1.69),zoom*.85*uRealism);
    turfSlope=mix(turfSlope,slope*(.52+.73*zoom),smoothstep(.18,.71,soil));
  }
  vec3 clay=vec3(.407,.276,.155)*(.9+.187*smoothstep(.44,.59,patches)+.08*grit);
  return mix(earth,clay,uCastInk);
}

void main() {
  turfSlope=vec2(0.);
  int kind = int(vCourt.z+.5);
  vec2 p=vCourt.xy, q=abs(p);
  vec2 a=vWorld.xz;
  px = clamp(max(length(dFdx(p)), length(dFdy(p))),.0001,.8) * .72;
  vec3 eye = normalize(uCamPos-vWorld);
  vec3 N = vec3(0.,1.,0.);
  vec2 curl=texture(tNoise,a*.0112).ga-.5;
  vec2 scuff=a+curl*6.81;
  // Offset the grain at two independent scales. A single noise period
  // projected for 100 m produces a visible grid at a shallow angle.
  vec2 sand=scuff;
  if(kind==2) sand+=(texture(tNoise,scuff*.219).gb-.5)*.31;
  vec2 grains=mat2(.899,.438,-.438,.899)*sand;
  float fine=texture(tNoise,sand*2.42).r-.5;
  float chips=texture(tNoise,scuff*.85).g;
  float grain=texture(tNoise,grains*4.8).a-.5;
  float patches=pitchPatches(scuff,curl,chips);
  float grit = grain * .83 + .6 * fine;
  if(kind==0){
    outC=basketballPaint(p,eye,patches,grit,chips,curl);
    return;
  }
  if(kind==2)grit*=.73-.46*smoothstep(.01,.082,px);
  float wear = smoothstep(.39,.74,patches + grit*.37);
  float stripeWhite = 0.;
  float traffic = 0.;
  vec4 facade = texture(tFacade,a*.37);
  float shine = .0;
  float lowSpot=0.;
  float pad=100.;
  vec3 base;
  if (kind == 16) {
    // Traces of old paint on the separate residential court.
    float court = boxD(p,vec2(7.5,14.));
    vec2 goal = q - vec2(.0,${COURTS.basketball.rimZ});
    float hoop = length(goal);
    float arc = min(hoop - 6.75, max(q.x-6.6,-goal.y));
    float three = goal.y > -1.415 ? q.x-6.60 : hoop-6.75;
    float key = boxD(vec2(p.x,q.y-11.1), vec2(2.45,2.9));
    float circle = length(vec2(p.x,q.y-8.2))-1.8;
    float centre = length(p)-1.8;
    // July 2024 drone and the September 2026 aerial. Muted brick-red
    // runoff and circles, powder blue ground, butter yellow arc zones.
    vec3 red = vec3(.36,.102,.105);
    base = mix(red, vec3(.167,.342,.528),inside(court));
    base = mix(base, vec3(.721,.566,.139), inside(max(arc,court)));
    base = mix(base, vec3(.173,.311,.457), inside(key));
    base = mix(base, red, inside(min(centre,max(q.y-8.2,circle))));
    stripeWhite = max3(line(court),line(centre),line(p.y));
    stripeWhite = max(stripeWhite,max3(line(three),line(circle),line(key)));
    stripeWhite = max(stripeWhite,line(hoop-1.25) * inside(goal.y));
    stripeWhite *= inside(court-.063);
    float ticks=abs(stripe(q.y-9.61,.911));
    stripeWhite=max(stripeWhite,mark(ticks,.026)*inside(abs(q.x-2.556)-.106)*inside(abs(q.y-10.83)-1.731));
    float crack=abs(stripe(p.x+.211*sin(p.y*2.82)+.062*grain,6.14));
    base*=1.-.247*mark(crack,.011)*smoothstep(.47,.731,patches);
    float seam = min(abs(stripe(p.x,3.16)),abs(stripe(p.y+.55,4.)));
    base *= 1.-mark(seam,.007)*.22;
    base = mix(base,vec3(.31,.31,.28),wear*wear*.42);
    vec3 stone=mix(vec3(.286,.253,.197),vec3(.459,.433,.356),chips+.31*grain);
    base=mix(stone,base,.148-.13*wear);
    base*=1.-mark(seam,.009)*.31;
    stripeWhite*=.722-.48*wear;
    shine = .05 + .67 * uWet;
  } else if (kind == 1) {
    // Dust on hard clay. Creases are laid to the same scale as the stumps.
    float ends = q.y-${COURTS.cricket.wicketZ};
    float width = abs(p.x);
    float wicket = max(line(ends)*inside(width-1.32),line(ends+1.22));
    stripeWhite = max(wicket, line(width-1.32)*inside(abs(ends-.0)-1.22));
    base = mix(vec3(.43,.28,.115),vec3(.23,.17,.085), patches+.17*grit);
    vec4 clay=texture(tFacade,scuff*.413);
    float streak=texture(tNoise,scuff*vec2(.712,.0118)).r;
    float band=smoothstep(.477,.83,streak+.326*grit);
    traffic=exp(-abs(ends+1.08)*1.716)*inside(width-.912);
    base *= (.814+.224*smoothstep(.34,.8,chips+grit))*(.826+clay.b*.326+.126*band-.19*traffic);
    base*=1.-.134*smoothstep(.722,.875,clay.b+.27*wear);
    // The run-ups fade into grass. Keep the crease
    // clean and let the wear narrow and drift away from each end.
    float run=smoothstep(2.5,17.6,ends);
    float path=abs(p.x+run*(patches-.5)*1.16);
    float border=smoothstep(1.274-run*.74,1.825-run*.395,path+patches*.235+grit*.076);
    border=max(border,smoothstep(.06,.98,run+run*(1.-run)*((chips-.5)*.86+(patches-.5)*.78)));
    base = mix(base,grass(a,grit,patches),border);
  } else if (kind == 2) {
    // Football. Penalty arcs are trimmed to the area and the six yard box.
    pad=min(32.-q.x,53.-q.y);
    base = grass(a,grit,patches)*vec3(1.085,.933,1.12);
    vec4 detail=pitchWear(p,curl,patches,chips,grit);
    float soil=detail.x;
    base*=mix(vec3(1.),vec3(1.038,.981,1.076),detail.w);
    base=mix(base,exposedEarth(a,curl,patches,chips,grit,soil),soil);
    lowSpot=soil*.57;
    // Leave faint chalk fragments in an overhead survey. Keep a clear
    // guide during lessons and penalties, and mark the portable pitch
    // along the actual cone line during a 4v4, including tactics replay.
    float field=inside(detail.y-.061)*inside(pitchBox(p,vec2(30.,51.))-.075);
    float pigment=.9-.41*soil-.13*detail.z;
    float nearby=1.-smoothstep(14.,51.,distance(vWorld,uCamPos));
    float remnants=.028+.23*smoothstep(.48,.797,patches+.23*curl.y+.11*grit);
    float chalk=uSportsPlay==1?1.:mix(remnants,.65+.28*wear,nearby)*min(1.,.131/px);
    stripeWhite=field*pigment*chalk;
    if(uSportsPlay==3){
      vec2 small=p-vec2(${FOURS.x.toFixed(1)},${FOURS.z.toFixed(1)});
      float limit=boxD(small,vec2(${(FOURS.width/2).toFixed(1)},${(FOURS.length/2).toFixed(1)}));
      stripeWhite=max(stripeWhite*.33,mark(limit,.065)*(.98-.198*soil));
    }else if(uSportsPlay==0){
      // Short pale dash next to the H beside the middle mast.
      float dash=boxD(p-vec2(-16.47,16.11),vec2(.293,1.66));
      stripeWhite=max(stripeWhite,inside(dash+.069*grit)*(.133+.31*wear));
    }
  } else if (kind == 3) {
    // The actual practice oval is a patchy bare-earth path.
    vec2 axes = vec2(${COURTS.track.width/2},${COURTS.track.length/2}.0);
    float k = length(p/axes);
    float u = (k-1.)*max(k,.02)/max(length(p/(axes*axes)),1.e-5);
    float halfW = ${COURTS.track.laneWidth*COURTS.track.lanes/2};
    float edge = abs(u)-halfW + (patches-.5)*1.44+.47*curl.x;
    if (u-halfW>.83) discard;
    pad=halfW+.83-u;
    float lane = stripe(u,${COURTS.track.laneWidth});
    vec3 crust=mix(vec3(.185,.134,.089),vec3(.382,.287,.187),patches+.25*grit);
    float ruts=1.-smoothstep(.095,.48,abs(lane+.046*curl.y));
    float swept=smoothstep(.319,.71,patches+.24*grit+curl.x*.42);
    float erosion=(.19+.58*swept+.105*ruts)*(1.-smoothstep(-1.52,.64,edge+.42*grit));
    vec3 turf=grass(a,grit,patches)*vec3(1.12,.947,1.16);
    base=mix(turf,crust,erosion);
    // A light patch breaks through on the inner shoulder of the east
    // bend, then fades out towards the middle lamp.
    vec2 scar=(a-vec2(24.3,-286.)+curl*2.4)*vec2(.46,.143);
    float dust=1.-smoothstep(.08,1.55,dot(scar,scar)+1.36*(patches-.5)+.57*grit);
    base=mix(base,vec3(.387,.313,.216),dust*(.37+.47*wear));
    stripeWhite = mark(lane,.042) * (.51 + .25*chips);
    if (p.x<0.) stripeWhite=max(stripeWhite,mark(p.y,.105));
    stripeWhite *= inside(abs(u)-halfW-.1);
    // In the walkthrough a narrow chalk edge survives at the inside of
    // the track, while dust conceals most of the outer lane divisions.
    // In wet views from the stands, the compressed lanes hold water
    // in long, disconnected depressions on the outside of the oval.
    lowSpot=(1.-smoothstep(2.8,5.,abs(u)))*(.48+.27*abs(lane))*
      (.82+.18*sin(.32*p.y+.42*curl.x));
    float eroded=smoothstep(.328,.77,patches+.19*(chips-.5)+.18*grit);
    float insideRim=mark(u+halfW-.229,.051);
    stripeWhite=uSportsPlay==2?max(.87*stripeWhite,.94*insideRim):
      max(stripeWhite*(.033+.15*eroded),insideRim*(.21+.47*eroded));
    base*=.931+.069*smoothstep(.04,.31,abs(u+halfW-.461));
    // The two weathered H marks inside the oval are also visible in
    // the aerial image. The cricket strip runs between them.
    vec2 stroke=a.y< -256.?a-vec2(-12.3,-296.4):a-vec2(-15.,-222.9);
    stroke=abs(stroke+(a.y< -256.?-.083:.096)*vec2(stroke.y,-stroke.x));
    float bars=boxD(stroke-vec2(1.09,0.),vec2(.279,1.87));
    float bridge=boxD(stroke,vec2(1.11,.256));
    stripeWhite=max(stripeWhite,inside(min(bars,bridge)+.054*grit)*(.41+.39*eroded));
  } else if (kind == 5 || kind == 10) {
    float court = boxD(p,vec2(5.485,11.885));
    float singles = boxD(p,vec2(4.115,11.885));
    float service = boxD(p,vec2(4.115,6.4));
    base = mix(vec3(.265,.265,.224),vec3(.174,.264,.235),inside(court));
    if(kind==10){
      base=grass(a,grit,patches+.043);
      float scuff=length(vec2(q.x*.28,q.y-11.58));
      base=mix(base,vec3(.274,.201,.114),.593*(1.-smoothstep(.14,2.31,scuff))*(.74+chips*.387));
    }
    stripeWhite=max3(line(court),line(service),line(singles));
    stripeWhite=max(stripeWhite,line(p.x)*inside(service));
  } else if (kind == 6) {
    float court = boxD(p,vec2(4.5,9.));
    base = mix(vec3(.43,.30,.173),vec3(.62,.43,.211),patches+.1*grit);
    stripeWhite=max3(line(court),line(p.y),line(q.y-3.))*inside(court-.04);
  } else if(kind==17){
    // Foot traffic has worn a lighter strip either side of the net. Keep
    // the irregular, darker shoulders in the same geometry as the mask.
    vec2 sandUv=mat2(.91,.417,-.417,.91)*p*.478+.22*curl;
    vec3 sandTint=texture(tLoam,sandUv).rgb;
    vec2 sandN=texture(tLoamN,sandUv).rg-.5;
    float edge=boxD(p,vec2(4.33,8.63));
    float crossing=.96*(chips-.5)+1.17*(patches-.43)+.46*grit;
    // Break into patches of the actual underlying ground at the boundary.
    // The 9 x 18 centre stays completely clear of grass.
    float rim=boxD(p,vec2(4.52,9.03));
    if(rim>.02 && rim+crossing*.66>.451)discard;
    float pale=1.-smoothstep(-.98,1.71,edge+crossing+.44);
    base=mix(vec3(.173,.158,.1),vec3(.518,.413,.288),pale);
    float dirt=dot(sandTint,vec3(.83,1.32,.74));
    base*=mix(1.,clamp(.618+.664*dirt,.69,1.31),uRealism);
    turfSlope=sandN*.82;
    lowSpot=.33+.097*(1.-pale);
  } else if(kind==12){
    // Kabaddi clay, centre line, lobbies, baulk and bonus lines.
    float court=boxD(p,vec2(5.,6.5));
    base=mix(vec3(.322,.137,.062),vec3(.597,.349,.161),patches+.18*grit);
    base*=.89+.13*inside(q.x-4.);
    float across=min(abs(q.y-3.75),abs(q.y-4.75));
    stripeWhite=max3(line(court),line(q.x-4.),max(line(across),line(p.y)))*inside(court-.05);
  } else if(kind==13){
    float court=boxD(p,vec2(8.,13.5));
    pad=min(8.84-q.x,15.5295-q.y);
    float rib=abs(stripe(p.y+1.373,2.746));
    // The mown ground in front of Golden Jubilee stays green east of
    // the bare run. Only wear down the lanes and turns for virtual play.
    base=grass(a,grit,patches+.081);
    float turn=length(vec2(p.x,q.y-11.771)+curl);
    float pace=min(q.x,rib+smoothstep(9.,11.4,q.y));
    float soil=max(1.-smoothstep(.34,1.71,turn),.114*(1.-smoothstep(.1,.61,pace+.14*grit)));
    soil*=inside(court)*(.33+.46*wear);
    base=mix(base,exposedEarth(a,curl,patches,chips,grit,soil),soil);
    stripeWhite=max3(line(court),line(q.y-11.771),line(q.x-.162));
    stripeWhite=max(stripeWhite,line(rib-.151)*inside(q.y-10.14))*inside(court-.041);
    stripeWhite*=.83-.29*wear;
  } else if(kind==14){
    float court=boxD(p,vec2(6.,12.));
    base=grass(a,grit,patches+.143);
    stripeWhite=max3(line(court),line(q.y-1.),max(line(p.y),line(p.x)*inside(1.-q.y)))*inside(court-.067);
  } else if(kind==15){
    // Handball pitch with six-metre goal arc and broken free-throw arc.
    pad=min(10.7725-q.x,20.888-q.y);
    float court=boxD(p,vec2(10.,20.));
    vec2 rel=vec2(max(q.x-1.5,0.),q.y-20.);
    float arc=length(rel);
    float dash=step(.5,fract((atan(rel.x,max(.0001,-rel.y))*9.+min(q.x,1.5))/.336));
    base=grass(a,grit,patches+.128);
    // One narrow, winding strip on this axis.
    float run=abs(p.x+.44*sin(.51*p.y)+1.39*curl.x+.41*(chips-.5));
    float width=1.21+.059*q.y+2.51*(patches-.5)+.96*grit;
    float soil=1.-smoothstep(width-.68,width+1.16,run);
    soil=max(soil,1.-smoothstep(.81,4.18,arc+.42*grit));
    soil*=(.58+.36*wear)*(1.-smoothstep(18.6,20.88,q.y));
    base=mix(base,exposedEarth(a,curl,patches,chips,grit,soil)*1.16,soil);
    lowSpot=soil*.52;
    stripeWhite=max3(line(court),line(arc-6.),line(arc-9.)*dash);
    stripeWhite=max3(stripeWhite,line(q.y-13.)*inside(q.x-.51),line(p.y))*inside(court-.055);
    stripeWhite*=.58-.24*soil-.21*wear;
  } else {
    float court=boxD(p,vec2(3.05,6.7));
    base = mix(vec3(.312,.293,.24),vec3(.103,.263,.265),inside(court)*.8);
    if(kind==11){
      base=mix(vec3(.417,.395,.376),vec3(.306,.317,.341),patches+grit*.139);
      float joints=min(abs(stripe(p.x,2.813)),abs(stripe(p.y,3.294)));
      base*=1.-.23*mark(joints,.008);
    }
    if (kind==9) base=mix(vec3(.077,.243,.431),vec3(.168,.519,.423),inside(court));
    if (kind==8) base=mix(vec3(.23,.164,.096),vec3(.47,.337,.18),patches+grit*.18);
    float singles=boxD(p,vec2(2.59,6.7));
    stripeWhite=max3(line(court),line(singles),line(q.y-1.98));
    stripeWhite=max3(stripeWhite,line(q.y-5.94),line(p.x)*inside(1.98-q.y))*inside(court-.05);
    if (kind==8) stripeWhite*=.54;
  }
  if ((kind==5 || kind==7 || kind==9) && uRealism>.0) {
    vec2 slope = facade.rg*2.-1.;
    N=normalize(N+uRealism*.266*vec3(slope.x,.0,slope.y));
    base*=mix(1.,.43+facade.b*1.14,uRealism);
  }
  if(kind==13||kind==15){
    float remnants=.023+.161*smoothstep(.48,.77,patches+.21*curl.x+.18*grit);
    stripeWhite*=mix(.84,remnants,smoothstep(6.,29.,distance(vWorld,uCamPos)));
  }
  // Match the same metre of exposed ground on the other side of each
  // surface edge. Keep variation all the way to the last centimetre.
  if(pad<5.4){
    // Fray the circular edge. The other fields blend into the earth
    // on a shallow ramp. Cutting into it would leave a visible step.
    if(kind==3&&pad<.68&&pad<.19+.45*(patches-.5)+.19*grit+.15*curl.x)discard;
    float feather=1.-smoothstep(.04,2.45+1.88*patches+curl.x,pad);
    base=mix(base,sportsMargin(a,curl,patches,chips,grit),feather);
    lowSpot*=1.-feather;
    turfSlope*=1.-.79*feather;
  }
  float slant=1.-smoothstep(.061,.291,px);
  N=normalize(N+vec3(turfSlope.x,0.,turfSlope.y)*.798*slant*uRealism*(1.-uCastInk));
  if(uCastInk>0.){
    vec3 mark=pigment(mat2(.731,.682,-.682,.731)*a*1.23);
    // Dry-brush along the ground, before the stripes. The same field
    // and goalmouth measurements drive all looks and play modes.
    float green=smoothstep(-.117,.056,base.g-base.r);
    vec3 wash=turfBrush(base,a,mark,green,slant);
    base=mix(base,wash,uCastInk);
    grit=mix(grit,.11*mark.y,uCastInk);
  }
  if(kind==6||kind==17){
    traffic=(1.-smoothstep(3.24,5.94,q.x))*
      (1.-smoothstep(.36,2.95,abs(q.y-1.5)+.91*curl.y));
    base=rakedSand(p,base,patches,grit,traffic,N,lowSpot,shine);
  }
  float chalk=clamp(stripeWhite*(.94-.32*wear+.17*grit),0.,1.);
  vec3 paint = mix(base,vec3(.84,.829,.748),chalk);
  paint *= 1.+.24*grit + .27*(patches-.5) - .25*uWet;
  if(uSnow>0.)paint=driftedSnow(paint,a,patches,grit,chalk,traffic+.36*wear);
  if(uWet>.01&&lowSpot>.12){
    vec2 wave=puddleSlope(a);
    N=normalize(N+vec3(wave.x,0.,wave.y));
    paint*=1.+2.46*dot(wave,eye.xz);
  }
  float open = sunAt(vWorld);
  vec3 glow=lampsAt(vWorld.xz,vWorld.y);
  float lightAngle=clamp(1.+(dot(uSunDir,N)-uSunDir.y)*1.32*open,.23,1.62);
  vec3 day=meadowLight(open)*lightAngle;
  if(uCastInk>0.)day=mix(day,paintedDaylight(leafDapple(vWorld.xz,open)),uCastInk);
  vec3 col=paint*(day+glow);
  float spec = pow(max(.0,dot(reflect(-uSunDir,N),eye)), 140.);
  col += spec*shine*uSunColor*open*(1. - uCloudiness);
  col += shine*glow*.24;
  float puddle=0.;
  if(lowSpot>.12&&uWet>.05){
    float depth=lowSpot+.4*(patches-.53)+.146*curl.x+.046*grit;
    puddle=uPond*(1.-uSnow)*smoothstep(.497,.596,depth-.217*(1.-uPond));
    float rim=.052+.79*pow(1.-max(.0,eye.y),4.);
    col*=1.-.34*puddle;
    col+=puddle*((.44*uFogColor+.23*uSkyColor)*rim+glow*(.13+rim*.55));
    col+=puddle*.74*spec*uSunColor*open;
  }
  outC=vec4(applyFog(col,vWorld),puddle>.1?.26+.082*puddle:.4);
}`;

export function courtSurfaces(field, courts) {
  field.uniforms.uSportsPlay??={value:0};
  field.uniforms.tCourtGrit??=field.roadUniforms?.tAsphalt??field.uniforms.tFacade;
  const water=courts.filter(c=>c[1]===4);
  if (water.length && water.length< courts.length) {
    const group=new THREE.Group();
    group.name='Sports surfaces';
    group.add(courtSurfaces(field,courts.filter(c=>c[1]!==4)),courtSurfaces(field,water));
    return group;
  }
  const positions = [], local = [];
  for (const [layout, kind, wide, deep, y] of courts) {
    // Taper the grass beyond the painted lines into the surrounding
    // soil. Both the walker and ambient occlusion see this same surface.
    const taper = kind===2 ? 1.68 : kind===13 || kind===15 ? .65 : 0;
    const centre = rect(0, 0, wide-2*taper, deep-2*taper);
    const vertexAt = ([x,z], height) => {
      const p = fieldPoint(layout, x, z);
      positions.push(p.x, height, p.z);
      local.push(x, z, kind);
    };
    for (const i of [0, 2, 1, 0, 3, 2]) vertexAt(centre[i], y);
    if (taper) {
      const rim = rect(0, 0, wide, deep);
      for (let i=0; i<4; i++) {
        const j = (i+1)%4;
        vertexAt(rim[i], .003); vertexAt(centre[i], y); vertexAt(centre[j], y);
        vertexAt(rim[i], .003); vertexAt(centre[j], y); vertexAt(rim[j], .003);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('court', new THREE.Float32BufferAttribute(local, 3));
  const material = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms: field.uniforms, vertexShader: vertex,
    fragmentShader: water.length ? poolFragment : fragment,
    polygonOffset: !water.length, polygonOffsetFactor: -5, polygonOffsetUnits: -20,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = water.length?'Pool surface':'Courts and running track';
  return mesh;
}
