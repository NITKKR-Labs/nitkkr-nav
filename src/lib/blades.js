// Instanced grass follows the camera in rings. Tile buffers store occupied
// cell numbers. The shader derives each blade's shape and pigment from its
// world cell, so the same plant is there when the visitor comes back.
import * as THREE from 'three';
import { COMMON, FIRE_RAMP, LEAF_LIGHT } from './glsl.js';
import { grassWindow,groupCells,grassBatch,MAX_STEM } from './grass-window.js';
import {shadowShape} from '../social/shadow-shape.js';
import {cycleShape} from '../social/cycle-shape.js';
import { mulberry } from './noise.js';

/** cell: metres between blades. tile × tiles: the square of ground a ring covers. fade: in from, to; out from, to. */
export const RINGS = [
  { name: 'near', cell: 0.05, tile: 3, tiles: 6, rows: 4, sub: 2, fade: [-2, -1, 2.8, 6], width: 1, tops: 0 },
  { name: 'mid', cell: 0.09, tile: 7.2, tiles: 8, rows: 4, sub: 1, fade: [2.8, 6, 13, 21.6], width: 2.0, tops: 0.05 },
  { name: 'wide', cell: 0.2, tile: 16, tiles: 8, rows: 3, sub: 1, fade: [13, 21.6, 34, 48], width: 4.6, tops: 0.22 },
  { name: 'far', cell: 0.625, tile: 40, tiles: 8, rows: 3, sub: 3, fade: [34, 48, 96, 120], width: 10, tops: 0.4 },
];

const vertex = /* glsl */ `
${COMMON}
in vec2 aCell;
uniform float uCell;
uniform vec4 uFade;
uniform float uWidth;
uniform float uSalt;
uniform float uRows, uPocket;
uniform sampler2D tFans,tTrim;
uniform vec4 uPose[8],uCastBounds,uPoseSun;
uniform vec4 uCycle[8];
${shadowShape}
${cycleShape}
float grassShadow(vec3 p) {
  if(uPoseSun.y<=0.)return 0.;
  vec2 at=p.xz+uPoseSun.zw*p.y;
  if(any(lessThan(at,uCastBounds.xy))||any(greaterThan(at,uCastBounds.zw)))return 0.;
  float d=outlineDistance(at,uPoseSun.x,uPose[0],uPose[1],uPose[2],uPose[3],
                          uPose[4],uPose[5],uPose[6],uPose[7]);
  if(uCycle[7].x>0.)d=min(d,cycleDistance(at,uCycle[7].x,uCycle[0],uCycle[1],
                          uCycle[2],uCycle[3],uCycle[4],uCycle[5],uCycle[6]));
  return (1.-smoothstep(-.032,.082,d))*uPoseSun.y;
}
float lawnTop(vec2 xz){
  int n=textureSize(tTrim,0).x;
  if(n<32)return 0.;
  vec2 tile=(xz-uExtentMin)/8.;
  if(any(lessThan(tile,vec2(0.)))||any(greaterThanEqual(tile,vec2(n))))return 0.;
  ivec2 id=ivec2(texelFetch(tTrim,ivec2(tile),0).rg*255.+.5);
  int slot=id.x+id.y*256-1;
  if(slot<0)return 0.;
  ivec2 corner=ivec2(slot%(n/32),slot/(n/32))*32+ivec2(0,n);
  ivec2 cell=ivec2(fract(tile)*128.);
  uvec3 m=uvec3(texelFetch(tTrim,corner+cell/4,0).rgb*255.+.5);
  uint bit=uint(cell.x%4+4*(cell.y%4));
  return ((m.x+(m.y<<8u))&(1u<<bit))!=0u ? .001*float(m.z) : 0.;
}
uniform float uHeight;      // metres, a tall blade in good ground
uniform float uTops;        // 0 for a ring of single blades; more where one blade stands for many and you mostly see their tops

out vec3 vWorld;
out vec3 vNormal;
out vec3 vAcross;
out vec3 vAlbedo;
out vec4 vMisc;   // side, up, gloss, heat
out vec2 vLight;  // cloud shade, fire light

// where a seed stalk's rows sit: most of them in the head
float stalkRow(float t) {
  float k = t * (uRows - 1.0);
  if (uRows > 6.5) {
    float r[8] = float[8](0.0, 0.3, 0.55, 0.74, 0.8, 0.87, 0.94, 1.0);
    return r[int(k + 0.5)];
  }
  if (uRows > 3.5) {
    float r[4] = float[4](0.0, 0.76, 0.88, 1.0);
    return r[int(k + 0.5)];
  }
  return t;
}

void main() {
  float side = position.x;
  float t = position.y;
  float sub = position.z;
  vec2 origin = modelMatrix[3].xz;
  vec2 cell = floor(origin / uCell + 0.5) + aCell;
  vec4 r = cellRand(cell, uSalt + sub * 7.0);
  vec4 q = cellRand(cell, uSalt + 31.0 + sub * 7.0);
  vec2 xz = (cell + r.xy) * uCell;
  // A second shoot from the same tuft starts a few millimetres away.
  if (uWidth<1.5 && sub>.5) {
    vec2 root=cellRand(cell,uSalt).xy;
    xz=(cell+mix(root,r.xy,.36))*uCell;
  }
  float ink=uCastInk;
  vec3 bed=lawnShape(xz);
  // All detail levels share the same rooted tufts. Their shape is
  // independent of time, including while switching illustration styles.
  vec4 tuftField=textureLod(tFans,xz*.173+bed.xy*.143,0.);
  vec2 outward=tuftField.xy*2.-1.;
  float crest=tuftField.z;
  float shade=tuftField.w;
  float swath=smoothstep(.32,.68,bed.y+.287*(shade-.5)+.22*(crest-.5));
  // Draw selected shoots towards a shared centre. Restrict this to
  // local coordinates, then test the planted root against hardscape.
  float thicket=smoothstep(.313,.718,bed.z+.27*(shade-.5));
  xz-=outward*(.011+.017*thicket)*mix(.45,1.,ink)*(1.-smoothstep(.16,.4,uTops));
  float dist = distance(xz, uCamPos.xz);
  float keep = (uFade.y < 0.0 ? 1.0 : smoothstep(uFade.x, uFade.y, dist)) * (1.0 - smoothstep(uFade.z, uFade.w, dist));
  float live = smoothstep(0.0, 0.18, keep - q.x * 0.82);
  vec4 m = planting(xz);
  float surface=uPaving?lawnTop(xz):0.;
  float garden=step(.001,surface);
  float growth = mix(m.g,.832,garden);
  // Road margins and the dry bank carry occasional short groups of
  // shoots. A shared seed keeps a tuft together as density falls away.
  if(uRealism>.5 && growth<.62) {
    float bunch=hash12(floor(xz*4.7));
    growth*=mix(.28+.79*bunch,1.,smoothstep(.17,.62,growth));
  }
  live *= smoothstep(.024*uRealism, 0.22, growth - q.y * 0.78);
  if (live <= 0.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }

  vec2 suv = stateUv(xz);
  vec4 st = texture(tState, suv);
  vec4 fr = texture(tFire, suv);
  vec2 bend = (st.rg * 255.0 - 128.0) / 127.0;
  float flat_ = min(length(bend), 1.0);
  float cutH = st.b + (q.y - 0.5) * 0.024;
  // stubble is too short and stiff to tread flat: trodden, mown ground was showing as pale combed stripes
  bend *= smoothstep(0.08, 0.26, st.b);
  flat_ = min(length(bend), 1.0);
  float charred = smoothstep(0.12, 0.7, fr.g + (q.x - 0.5) * 0.3);
  float heat = fr.r;

  // neighbours share a look: a clump is one texel of white noise, its edge broken up blade by blade
  vec4 cl = texture(tWhite, (xz + (r.zw - 0.5) * 0.34) / (0.44 * 256.0));
  float dry = smoothstep(0.3, 0.7, m.r + (q.z - 0.5) * 0.5 + (cl.g - 0.5) * 0.26);
  float patchT = (textureLod(tStrokes, xz.yx / 27.0 + 0.37, 0.0).r - 0.5) * 0.7 + (textureLod(tStrokes, xz / 95.0 + 0.11, 0.0).r - 0.5) * 0.9;
  float tuft=mix(1.,smoothstep(.02,.51,growth),uRealism);
  float sweep=smoothstep(.368,.674,bed.y);
  float h=0.;
  if(ink<1.){
    h = uHeight * mix(0.5, 1.0, cl.r) * mix(0.7, 1.22, r.z) * mix(0.7, 1.0, growth) * (1.0 + 0.7 * m.b) * mix(0.55, 1.0, live);
    h *= tallAt(xz) * mix(1.32, 0.78, clamp(0.5 + patchT * 1.5, 0.0, 1.0));
    h *= 1.0 + 0.3 * uTops;
    h *= 1.0 - 0.8 * charred;
    h *= mix(1.0,.37+.25*dry+cl.b*.16,uRealism) * (1.0-.75*uSnow);
    h*=.21+.79*tuft;
    h*=mix(1.,.858+.318*crest+.302*swath,uRealism);
  }
  float accent=smoothstep(.947,.985,q.z)*smoothstep(.365,.628,bed.z);
  float fan=smoothstep(.143,.844,crest);
  float meadow=clamp(.311+.87*growth-.419*garden,.224,1.);
  float body=.518+.154*swath+.247*crest+.138*accent;
  float stroke=mix(.68,1.066,r.z);
  float width=mix(.013,.027,r.x)*(.81+.349*fan)*(1.-.48*accent)*mix(.703,1.,smoothstep(.5,2.5,dist));
  float curve=1.09+.383*sweep;
  // Ripe pale heads rise in little groups over the longer, uncut sward.
  float head=0.;
  bool clover=false;
  if(uRows>3.5&&garden<.5&&growth>.61&&uSnow<.06){
    float ripe=smoothstep(.39,.83,.52*crest+.39*swath+.256*(shade-.5)+.153*bed.z);
    float spacing=min(4.,uWidth*uWidth);
    head=step(q.w,(.00021+.0081*ripe*ripe)*spacing);
    // An occasional white clover head uses the same four rows as one
    // seed stalk. Its neighbours share a patch of warm, sheltered soil.
    clover=uPaving&&growth>.73&&cl.r>.58&&cl.g>.878&&q.w<.067*spacing;
    if(clover)head=1.;
  }
  bool stalk=head>.5;
  float shoulder=smoothstep(.089,.712,tuft)*(.56+.44*growth);
  float tuftH=uHeight*body*stroke*(.851+.223*bed.z)*meadow;
  tuftH*=shoulder*(.32+.68*live)*(1.-.91*uSnow)*(1.-.8*charred);
  h=mix(h,tuftH,ink);
  // Short, open runs between longer tufts. The long arcs read against
  // the shorter lawn, even when the grass ring is thin on mobile.
  float drift=smoothstep(.345,.731,.49*crest+.33*swath+.18*bed.z);
  float verge=mix(.64,1.,smoothstep(.41,.948,growth));
  h*=mix((.501+.244*drift)*verge,1.,garden);
  if(stalk){
    h=max(h*1.25,uHeight*(.63+.256*r.z)*(.62+.38*live))*(1.-.78*charred);
    if(clover)h*=.822+.195*r.w;
  }
  h*=1.-.132*uWet;
  // Keep the occasional tall outlier inside the conservative envelope
  // used when the CPU removes invisible patches from the instance list.
  if(uPaving)h=min(h,uHeight*${MAX_STEM});
  float gy = groundAt(xz)+surface;
  vec3 base = vec3(xz.x, gy, xz.y);

  // which way it leans, and how far, as an angle from upright
  float yaw = (cl.b * 0.45 + r.w * 0.55) * TAU;
  vec2 L = vec2(cos(yaw), sin(yaw)) * mix(0.22, 0.85, q.z) * (stalk ? 0.3 : 1.0);
  vec2 wave;
  float gust=gustAt(xz,wave);
  float lee=windExposure(xz);
  float U = uCanopyFlow.w*lee;
  float moving=smoothstep(.075,1.51,U);
  float flutter = sin(r.w * 40.0 + uCanopyFlow.z * (5.0 + 4.0 * r.z)) * (0.028 + 0.013 * U);
  flutter*=moving*(1.-.52*ink);
  float front=windFace(gust)*lee;
  // A travelling crest bends the stalk first, then exposes its bright
  // lip. Both profiles are evaluations of the same continuous airflow.
  float swell=smoothstep(.392,.742,wave.x+.136*(bed.z-.5))*smoothstep(.11,2.63,U);
  float glitter=smoothstep(.41,.51,wave.x)*(1.-smoothstep(.53,.624,wave.x))*swell;
  front=mix(front,.54*front+.46*swell,ink);
  vec2 crossWind=vec2(-uWind.y,uWind.x);
  // Bend a group as a single arc first. Variation at the tips stays
  // smaller than the leading edge travelling through the stand.
  float exposure=.69+.209*swath+.19*fan;
  vec2 spread=crossWind*((shade-.5)*.553+.677*(bed.z-.51)+.426*(wave.y-.52));
  vec2 sweepDir=uWind.xy*((.446+.167*swath)*moving+.254*swell+.532*front);
  // Old, shorter blades surround each taller fan at a slight angle.
  // This closes the channels between gusts without an extra grass ring.
  vec2 blade=spread*moving+sweepDir+outward*(.201+.242*fan)+L*mix(.746,mix(.376,.224,ink),moving);
  if(sub>.5&&uWidth<1.5){
    blade=.741*blade+.366*L+.143*crossWind*moving;
    if(!stalk)h*=.697+.274*q.w;
  }
  L=blade*curve*(.948+.24*r.z)*(1.-.084*head);
  if(clover)L*=.279;
  L+=exposure*(uWind.xy*(U*mix(.018,.061,gust)+flutter*.52)+crossWind*flutter*.37);
  float pressure=0.,rim=0.;
  for (int i = 0; i < 6; i++) {
    vec4 p = uPushers[i];
    if (p.w <= 0.0) continue;
    vec2 d = xz - p.xz;
    float dd = length(d);
    float standing=1.-smoothstep(gy+.07,gy+.473,p.y-p.w);
    float dRadius=max(.176,p.w);
    float inner=1.-smoothstep(.78,2.696,dd/dRadius);
    float impact=inner*standing;
    pressure=max(pressure,impact);
    rim=max(rim,standing*(1.-smoothstep(.08,.76,abs(dd/dRadius-2.097))));
    L+=d/max(dd,.001)*impact*1.783;
  }
  h*=1.-.635*pressure-.142*(1.-pressure)*flat_;
  float contact=max(flat_,pressure);
  L = L * (1.0 - 0.86 * flat_) + bend * 1.78;
  L *= 1.0 + 0.9 * charred;
  float lean = length(L);
  vec2 dir = L / max(lean, 1e-4);
  lean = min(lean, 1.615);
  float theta0 = lean * mix(0.27, 0.862, contact);
  float A = lean - theta0;

  // cut: the blade stops where the edge went through it
  float top = A > 1e-3 ? h * (sin(theta0 + A) - sin(theta0)) / A : h * cos(theta0);
  float sCut = clamp(cutH / max(top, 1e-3), 0.0, 1.0);
  bool isCut = sCut < 0.995;
  float s = (stalk ? stalkRow(t) : t) * sCut;
  if(clover)s=(t<.1?0.:t<.5?.873:t<.9?.954:1.)*sCut;

  float w = uWidth * 0.0115 * mix(0.72, 1.3, r.x) * (uWidth < 1.5 ? 2.1 : uWidth < 3.0 ? 1.45 : 1.0);
  // A few broader tapering strokes carry a margin at walking speed.
  // Leave the surveyed roots, lawn height and hardscape mask unchanged.
  w *= mix(1.0, (.364+.124*cl.a+.32*uTops)*(1.-.34*s), uRealism*(1.-.49*uCastInk));
  w*=.46+.54*tuft;
  // A long, pointed end with a broad foot. Individual blades are
  // readable at shoe height without filling distant lawns with spikes.
  if(!stalk) {
    w *= min(1.0, (1.0 - s) * 3.2) * (0.72 + 0.28 * (1.0 - s));
    float distanceScale=mix(1.,min(3.2,.776*uWidth),step(1.5,uWidth));
    distanceScale*=1.+.34*uPocket;
    float bodyWidth=mix(.819,.925,fan)+.213*s;
    float line=bodyWidth*(1.-s)*(.995+.284*s);
    w=mix(w,width*distanceScale*line*(.41+.59*tuft)*(.52+.48*live),ink);
    float dense=mix(1.132-.138*ink,.621-.048*ink,smoothstep(.0,.67,s));
    w*=mix(dense,1.,smoothstep(2.,6.,dist));
    // A blade seen above a worn patch keeps a narrow root. Without
    // this, a very short shoot covers its neighbours like a square.
    w*=mix(.58+.39*smoothstep(.033,.137,h),1.,smoothstep(2.,5.,dist));
  }else{
    float ear=max(0.,1.-abs((s-.88)*8.333));
    w=(.0017+.0068*ear)*min(1.56,uWidth);
    if(clover)w=.0017+.016*max(0.,1.-abs(s-.954)*14.);
  }
  w *= (1.0 - 0.45 * charred) * mix(0.5, 1.0, live);
  // stubble is the thick foot of the blade
  if (isCut) w *= 1.0 + 0.7 * (1.0 - sCut);

  float phi = theta0 + A * s;
  float along = A > 1e-3 ? h * (cos(theta0) - cos(phi)) / A : h * s * sin(theta0);
  float rise = A > 1e-3 ? h * (sin(phi) - sin(theta0)) / A : h * s * cos(theta0);
  vec3 tangent = vec3(dir.x * sin(phi), cos(phi), dir.y * sin(phi));
  vec3 across = vec3(-dir.y, 0.0, dir.x);
  // turned partly to face the camera, so a blade seen edge on doesn't vanish
  vec3 toCam = normalize(uCamPos - base);
  vec3 facing = cross(tangent, toCam);
  float fl = length(facing);
  if (fl > 1e-3) {
    facing /= fl;
    across = normalize(mix(across, facing * (dot(facing, across) < 0.0 ? -1.0 : 1.0), .68+.24*ink));
  }
  // Roll only the top half across the axis of the clump. The lower
  // stem stays attached and the motion dies away under a foot.
  float roll=max(.0,s-.35)*(.159*(r.w-.5)+.227*(shade-.5))*(1.-contact);
  vec2 curl=vec2(-dir.y,dir.x)*(h*roll*s);
  vec3 world=base+vec3(dir.x*along+curl.x,rise,dir.y*along+curl.y)+across*side*w*.5;

  vWorld = world;
  vAcross = across;
  vNormal = cross(across, tangent);

  float open = max(1.0 - smoothstep(0.1, 0.4, st.b), charred);
  float up = mix(clamp(rise / (uHeight * 0.85), 0.0, 1.0), 0.8, open * 0.8);
  // a tuft stands for many blades, and of those you mostly see the tops
  float sc = mix(s, 1.0, uTops);
  up = max(up, uTops * 1.2);
  vec3 col=vec3(0.);
  float rel = slopeRel(landNormal(xz));
  if(ink<1.){
    // each blade is a stroke of the brush and takes the tone of the dab it stands in: light dabs yellower, dark bluer
    float dab = (textureLod(tStrokes,xz/6.,0.).r-.5)*.5 + patchT;
    // only some blades are drawn: one in a dozen is a darker stroke, one in fifteen catches the light
    float tone = 0.58 + dab * 0.7 + (cl.a - 0.5) * 0.08 + (sc - 0.6) * 0.1 + 0.1 * gust * min(U / 6.0, 1.0);
    tone += q.z < 0.045 ? -0.26 : q.z > 0.965 ? 0.18 : 0.0;
    tone += (rel - 0.5) * 0.6;
    // the grass nearest you is the picture's foreground, and a tone deeper
    tone -= 0.2 * (1.0 - smoothstep(1.5, 9.0, dist));
    col = meadowGreen(tone) * mix(vec3(1.0), meadowTint(xz), 0.5);
    col = mix(col, uStraw, dry * 0.45);
    if (stalk) col = mix(col, mix(vec3(0.46, 0.52, 0.18), vec3(0.4, 0.46, 0.2), step(0.72, cl.g)), smoothstep(0.75, 0.82, s));
    // far off, a few tufts carry the colour of the flowers among them
    if (uTops > 0.35 && q.w < m.a * 0.1) col = mix(col, mix(vec3(0.75, 0.72, 0.6), vec3(0.7, 0.5, 0.05), step(0.5, q.z)), smoothstep(0.4, 1.0, s));
    if (isCut) col = mix(col, col * 1.35 + vec3(0.025, 0.028, 0.008), smoothstep(0.7, 1.0, t) * 0.7);
    col = mix(col, col * 1.2 + 0.008, flat_ * 0.7);
    col = mix(col, vec3(0.011, 0.010, 0.009), charred);
    // Cool rooted greens open into long, translucent lime tips. Keep
    // pairs of blades together in value, even as the wind turns them.
    float lift=smoothstep(.27,.97,sc);
    float flush=smoothstep(.24,.85,.38*shade+.31*crest+.19*front+.21*swath);
    vec3 natural=col*mix(vec3(.25,.51,.31),vec3(.73,.942,.36),lift);
    natural*=.81+.132*q.z+.36*bed.x+.31*swath+.37*flush;
    natural+=vec3(.091,.096,.027)*lift*flush*(.37+.91*glitter);
    natural*=1.-.16*uWet;
    if(stalk)natural=mix(natural,vec3(.658,.544,.221)*(.81+.32*shade),smoothstep(.72,.90,s));
    natural=mix(natural,natural*vec3(1.64,.86,.58),max(.0,uSeason)*.72);
    col = mix(col,natural,uRealism);
  }
  if(ink>0.){
    // Make a few deliberate long strokes visible through the wider
    // blocks of colour. Picking them by root keeps them still on pans.
    float key=smoothstep(.36,.68,bed.z);
    float detail=1.-smoothstep(2.,17.,dist);
    float light=(sc-.548)*(.218-.037*uPocket)+.069*patchT+.146*(crest-.5)+.159*(shade-.5)+.136*glitter;
    float golden=smoothstep(.348,.798,m.r+.066*(bed.g-.5));
    vec3 painted=lawnInk(bed,front,golden,light);
    float sunTip=smoothstep(.64,.93,s);
    float gleam=sunTip*(accent*.756+.119*front+.282*glitter+.122*rim+.158*fan*shade*crest);
    painted+=vec3(.218,.177,.076)*gleam*(.518+.482*key)*detail;
    painted*=(1.-.514*contact)*(1.-.092*uWet);
    vec3 basePaint=mix(vec3(.619,.751,.853),vec3(.774,.861,.897),uPocket);
    painted*=mix(basePaint,vec3(1.165,1.086,.933),smoothstep(.26,.996,sc));
    if(stalk)painted=mix(painted,vec3(.817,.752,.402)*(.729+.346*r.z),smoothstep(.734,.904,s));
    if(isCut)painted*=1.+.17*smoothstep(.69,1.,t);
    painted=mix(painted,vec3(.011,.01,.009),charred);
    col=mix(col,painted,ink);
  }
  vAlbedo = mix(col,vec3(.73,.79,.88),uSnow*(.66+.28*q.z))*(1.-pressure*.42*(1.-ink));
  float gloss = 0.015 + 0.05 * gust * min(U / 8.0, 1.0) + 0.05 * flat_;
  vMisc = vec4(side, up, gloss * (1.0 - charred), heat * (1.0 - 0.5 * charred) * (0.35 + 0.65 * s));
  // a low sun lights the tall clumps and leaves the short ones behind them in shade
  float among = mix(mix(0.45, 1.0, smoothstep(0.15, 0.75, cl.r)), 1.0, clamp(uSunDir.y * 2.5, 0.0, 1.0));
  vLight = vec2(groundSun(xz) * mix(among, 1.0, open) * slopeSun(rel), texture(tGlow, suv).g + lampAt(world));
  float exposed=smoothstep(.27,.78,vLight.x);
  float day=smoothstep(.017,.265,uSunDir.y)*(1.-uSnow)*(1.-.65*uCloudiness);
  vec3 hollow=mix(vec3(1.126,1.036,1.334),vec3(.69,.726,1.083),ink);
  vec3 brush=mix(vec3(1.45,1.163,.938),vec3(1.9,1.074,.761),ink);
  vAlbedo*=mix(vec3(1.),mix(hollow,brush,exposed),day);
  // Catch the sun only at the upper edge of the gust.
  float gold=day*exposed*smoothstep(.575,.983,sc)*(.17+.83*crest);
  vAlbedo+=vec3(.349,.188,.048)*gold*(.29+.44*swath+.34*front+.814*glitter)*(1.-charred);
  // A few sky-facing folded tips catch the light in the blue shade.
  float bladeTip=smoothstep(.53,.99,sc)*smoothstep(.26,.83,shade*.52+crest*.48);
  vAlbedo+=(vec3(.082,.071,.053)*bladeTip+vec3(.018,.022,.013)*sc)*
           (1.-exposed)*day*(1.-contact)*(1.-charred);
  if(clover&&s>.866&&!isCut){
    vec3 cup=mix(vec3(.334,.321,.142),vec3(1.,.932,.717),smoothstep(.866,.948,s));
    vAlbedo=mix(cup,vec3(.99,.662,.116),smoothstep(.956,1.,s));
  }
  if(uTops<.2){
    float shadow=grassShadow(world);
    vAlbedo*=1.-.165*shadow*vLight.x;
    vLight.x*=1.-.913*shadow;
  }
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
`;

const fragment = /* glsl */ `
${COMMON}
${LEAF_LIGHT}
${FIRE_RAMP}
layout(location = 0) out vec4 outC;
in vec3 vWorld;
in vec3 vNormal;
in vec3 vAcross;
in vec3 vAlbedo;
in vec4 vMisc;
in vec2 vLight;

void main() {
  vec3 day=meadowLight(vLight.x);
  if(uCastInk>0.)day=mix(day,paintedDaylight(vLight.x),uCastInk);
  vec3 c = vAlbedo * day * mix(0.84+.093*uCastInk, 1.0, vMisc.y) + vAlbedo * uFireColor * vLight.y * 0.5 + vAlbedo * lampsAt(vWorld.xz, 0.0) * 0.4;
  if(uRealism>0.0&&uCastInk<1.) {
    vec3 V = normalize(uCamPos - vWorld);
    vec3 N = normalize(vNormal);
    if (dot(N, V) < 0.0) N = -N;
    // a blade is folded along its middle, not flat
    N = normalize(N + normalize(vAcross) * vMisc.x * 0.5);
    float blade = 1.-smoothstep(.02,.21,abs(vMisc.x));
    float light = (.77+.38*max(dot(N,uSunDir),.0))*(.84+.18*blade+.22*step(.0,vMisc.x));
    float glow = pow(max(dot(-V,uSunDir),.0),3.0) * (.12+.43*vMisc.y);
    vec3 rim = vAlbedo * vec3(1.28,1.06,.68) * glow;
    vec3 halfDir=normalize(uSunDir+V+1e-5);
    float sheen=pow(max(dot(halfDir,N),0.0),22.0);
    vec3 spec = vec3(.009+.039*uWet)*sheen;
    c = mix(c, c*light + (rim + spec) * uSunColor * vLight.x, uRealism*(1.-uCastInk));
  }
  if(uCastInk>0.) {
    float side=abs(vMisc.x);
    float tip=pow(max(.0,dot(normalize(vWorld-uCamPos),uSunDir)),4.)*vLight.x;
    float fold=1.-smoothstep(-.13,.33,vMisc.x);
    float detail=1.-smoothstep(2.,8.,distance(uCamPos,vWorld));
    c*=1.+uCastInk*detail*((.53-fold)*.103+.07*side*side-.025);
    c+=c*vec3(.317,.227,.091)*uCastInk*tip;
  }
  c += fireRamp(0.3 + 0.55 * vMisc.w) * vMisc.w * 1.5;
  // Mark opaque blades so the illustration pass outlines the tuft,
  // without drawing a black line around each pixel inside it.
  outC = vec4(applyFog(c, vWorld), plantMask());
}
`;

// Overlapping patches of outward-facing blades. One filtered lookup
// gives an irregular local direction, height and pigment. The close,
// medium and far rings all grow from the same roots.
function fanMap(){
  const n=128, data=new Uint8Array(n*n*4);
  const rand=mulberry(18838);
  for(let i=0;i<data.length;i+=4){
    data[i]=data[i+1]=data[i+3]=128;
  }
  for(let t=0;t<132;t++){
    const x=n*rand(),z=n*rand(),r=4+rand()*5.4;
    const stretch=1.13+rand()*.69,angle=rand()*Math.PI;
    const cs=Math.cos(angle),sn=Math.sin(angle);
    const shade=31+rand()*201,R=Math.ceil(r*stretch);
    for(let j=-R;j<=R;j++)for(let k=-R;k<=R;k++){
      const u=(cs*k+sn*j)/stretch,v=cs*j-sn*k;
      const fall=1.-(u*u+v*v)/(r*r);
      if(fall<=0)continue;
      const a=4*((((x+k+n)|0)%n)+n*(((z+j+n)|0)%n));
      if(data[a+2]>=fall*255)continue;
      data[a]=128+112*(u*cs-v*sn)/r;
      data[a+1]=128+112*(u*sn+v*cs)/r;
      data[a+2]=fall*255;
      data[a+3]=shade;
    }
  }
  const t=new THREE.DataTexture(data,n,n,THREE.RGBAFormat);
  t.magFilter=t.minFilter=THREE.LinearFilter;
  t.wrapS=t.wrapT=THREE.RepeatWrapping;
  t.needsUpdate=true;
  return t;
}

function ringGeometry(ring, random, pointed) {
  const { rows, sub, tile, cell } = ring;
  const positions = [];
  const indices = [];
  for (let b = 0; b < sub; b++) {
    const first = positions.length / 3;
    for (let j = 0; j < rows; j++) {
      const t = j / (rows - 1);
      // Distant blades taper to zero width. Keep the same right-hand
      // tip for fold lighting and skip the coincident vertex and face.
      // Close seed heads and cuttable fields keep the full strip.
      if(pointed&&j===rows-1){positions.push(1,1,b);break;}
      positions.push(-1, t, b, 1, t, b);
      if (j < rows - 1) {
        const a = first + j * 2;
        if(pointed&&j===rows-2)indices.push(a,a+1,a+2);
        else indices.push(a, a + 1, a + 3, a, a + 3, a + 2);
      }
    }
  }
  const n = Math.round(tile / cell);
  // Local cell coordinates are integers in [0,80). Use byte pairs for
  // the static sequences and every camera-local patch.
  const cells = new (n<=256?Uint8Array:Uint16Array)(n * n * 2);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      cells[(i + j * n) * 2] = i;
      cells[(i + j * n) * 2 + 1] = j;
    }
  }
  // shuffled, so drawing fewer instances thins the grass evenly
  for (let i = n * n - 1; i > 0; i--) {
    const k = Math.floor(random() * (i + 1));
    for (let c = 0; c < 2; c++) {
      const tmp = cells[i * 2 + c];
      cells[i * 2 + c] = cells[k * 2 + c];
      cells[k * 2 + c] = tmp;
    }
  }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.setAttribute('aCell', new THREE.InstancedBufferAttribute(cells, 2));
  geometry.instanceCount = n * n;
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(tile / 2, 0.3, tile / 2), tile * 0.75 + 2.5);
  return { geometry, count: n * n };
}

/**
 * @param shared the uniforms every material of the field binds (shared.js)
 * @param o.height metres, a tall blade
 * @param o.density 0 to 1, the share of blades drawn
 * @param heightAt the CPU's ground, for placing each tile so it's culled properly
 */
export function createBlades(shared, { height = 0.52, density = 1, seed = 1, reach = Infinity } = {}, heightAt) {
  const group = new THREE.Group();
  const campus=!!shared.uPaving?.value;
  const fans=fanMap();
  const pocket=campus&&reach<Infinity;
  const trim={value:null};
  let rootShadows;
  const pose=new Float32Array(32),bounds=new THREE.Vector4(),sun=new THREE.Vector4(0,0,0,0);
  const cycle=new Float32Array(32);
  const random = mulberry(seed * 977 + 3);
  // (`reach`: a ring that only begins that far off is not made at all, for a screen too small to show its blades)
  const rings = RINGS.filter((ring) => ring.fade[0] < reach).map((ring, index) => {
    const { geometry, count } = ringGeometry(ring, random, campus&&ring.rows===3);
    const uniforms = {
      ...shared,
      tFans:{value:fans},tTrim:trim,
      uPose:{value:pose},uPoseSun:{value:sun},uCastBounds:{value:bounds},
      uCycle:{value:cycle},
      uCell: { value: ring.cell },
      uFade: { value: new THREE.Vector4(...ring.fade) },
      uWidth: { value: ring.width },
      uSalt: { value: index * 101 + seed },
      uRows: { value: ring.rows },
      uPocket: { value: pocket?1:0 },
      uHeight: { value: height },
      uTops: { value: ring.tops },
    };
    const material = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vertex, fragmentShader: fragment, uniforms, side: THREE.DoubleSide });
    const compact=campus||ring.name==='near'||ring.name==='mid';
    const tiles = [];
    for (let j = 0; j < ring.tiles; j++) {
      for (let i = 0; i < ring.tiles; i++) {
        // The small tiles form a pool. Their cells get packed once when a
        // tile enters the camera neighbourhood, then reused as we walk.
        const patch=compact?new THREE.InstancedBufferGeometry():geometry;
        if(compact) {
          patch.setAttribute('position',geometry.attributes.position);
          patch.setIndex(geometry.index);
          patch.setAttribute('aCell',new THREE.InstancedBufferAttribute(new geometry.attributes.aCell.array.constructor(count*2),2).setUsage(THREE.DynamicDrawUsage));
          patch.boundingSphere=geometry.boundingSphere;
        }
        const mesh = new THREE.Mesh(patch, material);
        mesh.matrixAutoUpdate = false;
        tiles.push({ mesh, i: i - ring.tiles / 2, j: j - ring.tiles / 2 });
        if(!campus)group.add(mesh);
      }
    }
    const batch=campus?grassBatch(geometry,material):null;
    if(batch)group.add(batch);
    return { ring, geometry, material, uniforms, compact, tiles, count, batch, at: [NaN, NaN], revision:0 };
  });

  const {data: map, width: resolution} = shared.tMap.value.image;
  const origin = shared.uExtentMin.value;
  const metres = resolution*shared.uExtentInv.value;
  // Whole patches lie inside building footprints, on avenues, or in water.
  // Skip them before the vertex shader would have to visit every blade.
  function hasGrowth(x,z,size) {
    const x0 = Math.max(0,Math.floor((x-origin.x)*metres-1));
    const x1 = Math.min(resolution-1, Math.ceil((x+size-origin.x)*metres+1));
    const z0 = Math.max(0, Math.floor((z-origin.y)*metres-1));
    const z1 = Math.min(resolution-1, Math.ceil((z+size-origin.y)*metres+1));
    for(let j=z0;j<=z1;j++) {
      const end = (j*resolution+x1)*4+1;
      for(let i=(j*resolution+x0)*4+1;i<=end;i+=4) if(map[i]) return true;
    }
    return false;
  }

  // Keep a cell when any possible bilinear lookup could see grass.
  // Ignore roads, roofs and ponds before doing the per-blade wind math.
  function pack(r,geometry,ox,oz) {
    const target=geometry.attributes.aCell;
    const source=r.geometry.attributes.aCell.array;
    const step=r.ring.cell*metres;
    const baseX=(ox-origin.x)*metres-.5,baseZ=(oz-origin.y)*metres-.5;
    let n=0;
    for(let i=0;i<2*r.geometry.instanceCount;i+=2) {
      const x=baseX+source[i]*step,z=baseZ+source[i+1]*step;
      const ix=Math.max(0,Math.floor(x)),iz=Math.max(0,Math.floor(z));
      const u=Math.min(resolution-1,Math.floor(x+step)+1);
      const v=Math.min(resolution-1,Math.floor(z+step)+1);
      let alive=false;
      for(let j=iz;j<=v && !alive;j++) {
        const p=j*resolution;
        for(let k=ix;k<=u;k++) if(map[(p+k)*4+1]) {alive=true;break;}
      }
      if(alive) {
        target.array[2*n]=source[i];
        target.array[2*n+1]=source[i+1];
        n++;
      }
    }
    geometry.instanceCount=n;
    if(n&&!campus) {
      target.clearUpdateRanges();
      target.addUpdateRange(0,2*n);
      target.needsUpdate=true;
    }
    return n>0;
  }

  const windowing=campus?grassWindow(shared,rings,(r,tile)=>{
    if(!pack(r,tile.mesh.geometry,tile.mapX,tile.mapZ))return false;
    groupCells(tile,r.ring);
    return true;
  }):null;
  return {
    group,
    rings,
    ...windowing,
    // At most one projected pose. The CPU has already posed the limbs
    // for the pavement. No bone transforms or shadow map renders here.
    cast(x0,z0,x1,z1,width,presence,dx,dz,attrs,offset){
      cycle[28]=0;
      bounds.set(x0,z0,x1,z1);
      sun.set(width,presence,dx,dz);
      for(let j=0;j<8;j++){
        const src=attrs[j+1].array;
        for(let i=0;i<4;i++)pose[4*j+i]=src[offset+i];
      }
    },
    castCycle(x0,z0,x1,z1,width,attrs,offset){
      bounds.set(Math.min(x0,bounds.x),Math.min(z0,bounds.y),Math.max(x1,bounds.z),Math.max(z1,bounds.w));
      for(let j=0;j<7;j++){
        const src=attrs[j+1].array;
        for(let i=0;i<4;i++)cycle[4*j+i]=src[offset+i];
      }
      cycle[28]=width;
    },
    clearCast(){sun.y=0;},
    setRootShadows(shadows){
      if(!shadows)return;
      rootShadows=shadows;
      group.add(shadows.mesh);
    },
    setTrim({data,width,height}) {
      trim.value?.dispose();
      const tex=new THREE.DataTexture(data,width,height,THREE.RGBAFormat);
      tex.needsUpdate=true;
      trim.value=tex;
    },
    /** Fewer blades, evenly: 1 is all of them. */
    setDensity(d,gradual=false) {
      for (const r of rings) {
        // On a narrow portrait view, keep the saved budget from the far
        // ring close to the avatar so the grass still reads in clumps.
        const thinning = (pocket?{near:2.86,mid:1.44,wide:.45}:{near:.97,mid:.74,wide:.51,far:.29})[r.ring.name];
        const count=Math.max(1,Math.round(r.count*Math.min(1,thinning*Math.max(.05,d))));
        if(gradual&&count===r.geometry.instanceCount)continue;
        r.geometry.instanceCount=count;
        // A quality change should not repack every lawn in one frame.
        // Refresh visible patches first. Roots retain their world
        // coordinates until their turn, even if the camera stops.
        r.refresh=gradual&&campus?r.tiles.slice().sort((a,b)=>Number(!!a.drawn)-Number(!!b.drawn)):null;
        r.at[0]=NaN;
        if(!r.refresh)for(const t of r.tiles)t.mapX=NaN;
      }
    },
    setHeight(h) {
      for (const r of rings) r.uniforms.uHeight.value = h;
    },
    /** Keeps each ring's tiles under the camera. Only does anything when the camera crosses into a new tile. */
    follow(x, z) {
      if(rootShadows)rootShadows.mesh.visible=rootShadows.near(x,z);
      const high=shared.uCamPos.value.y-heightAt(x,z);
      group.visible=high<85;
      if(!group.visible) return;
      for (const r of rings) {
        const {tile:size,fade}=r.ring;
        if(r.refresh?.length){
          r.refresh.pop().mapX=NaN;
          r.at[0]=NaN;
        }
        const sx = Math.floor(x / size);
        const sz = Math.floor(z / size);
        const moved = sx !== r.at[0] || sz !== r.at[1];
        if(!moved&&r.lastX===x&&r.lastZ===z&&r.lastHigh===high)continue;
        r.lastX=x;r.lastZ=z;r.lastHigh=high;r.revision++;
        r.at[0]=sx; r.at[1]=sz;
        for (const tile of r.tiles) {
          if(moved) {
            const n=r.ring.tiles;
            // Move only the departing row or column to the opposite side.
            const ox=(tile.i+n*Math.ceil((sx-n/2-tile.i)/n))*size;
            const oz=(tile.j+n*Math.ceil((sz-n/2-tile.j)/n))*size;
            if(tile.mapX!==ox || tile.mapZ!==oz) {
              tile.mapX=ox; tile.mapZ=oz;
              tile.alive=hasGrowth(ox,oz,size) && (campus||!r.compact||pack(r,tile.mesh.geometry,ox,oz));
              // Do not touch a new block's cells until a camera sees it.
              tile.pending=campus&&tile.alive;
              // A density refresh invalidates the cells but leaves the
              // tile in place. Its bounds survive that refresh too.
              const mesh=tile.mesh;
              if(!tile.placed||mesh.position.x!==ox||mesh.position.z!==oz){
                tile.placed=true;
                mesh.position.set(ox,heightAt(ox+size/2,oz+size/2),oz);
                mesh.updateMatrix();
                mesh.updateMatrixWorld(true);
                if(campus){
                  tile.bounds??=new THREE.Sphere();
                  tile.bounds.copy(mesh.geometry.boundingSphere).applyMatrix4(mesh.matrixWorld);
                }
              }
            }
          }
          const dx=Math.abs(x-tile.mapX-size/2),dz=Math.abs(z-tile.mapZ-size/2);
          const inner=Math.max(0,dx-size/2)**2+Math.max(0,dz-size/2)**2;
          const outer=(dx+size/2)**2+(dz+size/2)**2;
          tile.mesh.visible=tile.alive && high<21+fade[3]*.72
            && inner<fade[3]**2 && outer>Math.max(0,fade[0])**2;
        }
      }
    },
    init() {
      this.setDensity(density);
    },
  };
}
