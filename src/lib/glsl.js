// GLSL shared by everything that draws the field: where a point is on the maps, the ground under it, the wind,
// the light. Every material includes COMMON and binds the same uniform objects (shared.js), so one change to the
// wind or the sun moves the whole picture.

import { PIGMENT } from './pigment.js';
import { gustField } from './gust.js';
import {tile,side,grid,header} from './shelter-grid.js';

export const COMMON = /* glsl */ `
precision highp float;
precision highp sampler2D;

uniform float uTime;
uniform highp sampler2DShadow tCloseLight;
uniform mat4 uCloseProject;
uniform vec3 uCloseLight;  // texel in UV, texel in light depth, spare
uniform float uRealism, uWet, uRain, uCloudiness, uSnow, uFestival, uSeason;
uniform vec3 uEvening;
uniform float uPond, uSnowFall;
uniform vec2 uSnowAxis;
uniform float uFlash;
uniform vec3 uFlashDir;
uniform sampler2D tFacade;
uniform vec4 uWind;          // direction x, z (unit), speed m/s, gust 0..1
uniform vec2 uWindScroll;    // how far the gust field has travelled, metres
uniform sampler2D tWindShelter;
uniform vec4 uWindSides;
uniform vec2 uExtentMin;     // corner of the ground the field knows (height, growth)
uniform float uExtentInv;    // 1 / its side
uniform float uHeightRes;    // texels across tHeight
uniform vec2 uStateMin;      // corner of the part that reacts and remembers
uniform float uStateInv;     // 1 / its side
uniform sampler2D tHeight;   // R32F, metres
uniform sampler2D tMap;      // dry, growth, wet or surface bits, flowers
uniform bool uPaving;
uniform sampler2D tState;    // bend x, bend z (128 = none), cut height in metres (255 = uncut), spare
uniform sampler2D tFire;     // heat, char, smoulder, ash
uniform sampler2D tGlow;     // where fire is (2 m cells, spread out), its light, spare, spare
uniform sampler2D tNoise;    // smooth, tiling: four different fields
uniform sampler2D tNoiseHi;  // the same fields at 16 bits, for reading stretched wide (wind, clouds)
uniform sampler2D tWhite;    // white noise, tiling, nearest

uniform vec3 uSunDir;        // towards the sun
uniform vec3 uSunColor;
uniform float uKeyVisibility; // geometric and phase falloff of the direct source
uniform vec3 uSkyColor;      // light from above
uniform vec3 uBounceColor;   // light from below
uniform vec3 uFogColor;
uniform vec3 uFogSunColor;   // the haze towards the sun
uniform float uFogDensity;
uniform vec3 uFireColor;     // the colour fire throws on things, times its flicker
uniform vec3 uCamPos;
uniform vec4 uPushers[6];    // things standing in the grass: centre xyz, radius (0 for none)
uniform sampler2D tShade;      // shade: of trees in red, 0 to 1. A place with buildings adds theirs (builtShade, below)
uniform sampler2D tShelter;    // diffuse wall return and overhead obstruction, in sparse 16 metre pages
uniform sampler2D tFloor;      // painted farmland; alpha where there is any
uniform vec3 uHeroEye;
uniform sampler2D tSlope;      // the ground's slope: see index.js
uniform sampler2D tStrokes;    // brushwork: tone in red (half is none), stones in blue
uniform float uCastInk;         // strength of the hand-painted material layer
// In the floating point scene target the mask remains near full coverage,
// including on the multisampled path where alpha also controls the cutout.
float plantMask(){return uCastInk>0.?.984375:1.;}
uniform vec4 uFloor;
uniform float uFloorInv;
uniform float uCloudShade;   // how dark a cloud's shadow is, 0 for none
uniform vec4 uWalker;        // someone walking in the open: x, z, how dark their shadow, how long (0 for nobody)
uniform vec4 uLamp;          // a flame carried through the field: where it is, how bright (0 for none)
uniform float uNight;        // the dark: 0 by day, 1 at full night
uniform float uAwake;        // of the rooms that have a light on in the evening, how many still do: few in the small hours
uniform float uEye;          // the eye's exposure (the frame's). What shines by itself is written divided by it, to be seen as it was mixed
uniform sampler2D tLamps;    // lamplight on the ground, over the same ground as tMap: its colour, and how many metres up the lamp hangs
uniform vec3 uMeadow[3];     // the meadow's three greens: in deep shade, between, in full light
uniform vec3 uStraw;         // and its dry grass

// The carried flame's light at p, in the same measure as tGlow's.
float lampAt(vec3 p) {
  vec3 d = p - uLamp.xyz;
  return uLamp.w / (1.0 + dot(d, d) * 0.9);
}

const float TAU = 6.28318531;

vec4 hash42(vec2 p) {
  vec4 p4 = fract(vec4(p.xyxy) * vec4(0.1031, 0.1030, 0.0973, 0.1099));
  p4 += dot(p4, p4.wzxy + 33.33);
  return fract((p4.xxyz + p4.yzzw) * p4.zywx);
}

uvec3 pcg3d(uvec3 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return v;
}

// Four random numbers for a cell of the world, the same every frame and on every machine.
vec4 cellRand(vec2 cell, float salt) {
  uvec3 a = pcg3d(uvec3(ivec3(int(cell.x) + 65536, int(cell.y) + 65536, int(salt))));
  uvec3 b = pcg3d(a + 7u);
  return vec4(vec3(a >> 8u), float(b.x >> 8u)) / 16777216.0;
}

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec2 extentUv(vec2 xz) { return (xz - uExtentMin) * uExtentInv; }
// Hardscape uses the same packed subcells as the CPU. Fast path in
// untouched ground, including all four distant vegetation rings.
vec4 planting(vec2 xz){
  vec2 uv=extentUv(xz);
  vec4 m=texture(tMap,uv);
  if(uPaving){
    if(m.g>0. && m.b>0.){
      vec2 t=uv*vec2(textureSize(tMap,0));
      ivec2 q=ivec2(fract(t)*vec2(4.,2.));
      uint packedSurface=uint(texelFetch(tMap,ivec2(t),0).b*255.+.5);
      if((packedSurface & (1u<<uint(q.x+4*q.y)))!=0u)m.ga=vec2(0.);
    }
    m.b=0.;
  }
  return m;
}
vec2 stateUv(vec2 xz) { return (xz - uStateMin) * uStateInv; }

// The ground's height, read the same way the CPU reads it (field.heightAt): bilinear between texel centres.
float groundAt(vec2 xz) {
  if (uHeightRes < 1.5) return texelFetch(tHeight, ivec2(0), 0).r;
  vec2 p = extentUv(xz) * uHeightRes - 0.5;
  vec2 i = floor(p);
  vec2 f = p - i;
  ivec2 lo = ivec2(0);
  ivec2 hi = ivec2(int(uHeightRes) - 1);
  ivec2 a = clamp(ivec2(i), lo, hi);
  ivec2 b = clamp(ivec2(i) + 1, lo, hi);
  float h00 = texelFetch(tHeight, a, 0).r;
  float h10 = texelFetch(tHeight, ivec2(b.x, a.y), 0).r;
  float h01 = texelFetch(tHeight, ivec2(a.x, b.y), 0).r;
  float h11 = texelFetch(tHeight, b, 0).r;
  return mix(mix(h00, h10, f.x), mix(h01, h11, f.x), f.y);
}

${gustField}

float windExposure(vec2 p) {
  return uPaving ? dot(textureLod(tWindShelter,extentUv(p),0.),uWindSides) : 1.;
}

// Upward, sheltered cups whiten before the edges. A spray retains the
// openings between leaves even at full cover.
float leafSnow(float up,float fleck) {
  float delay=.29*(1.-clamp(up,0.,1.))+.19*(.5-fleck);
  return mix(uSnow,smoothstep(.121,.728,uSnow-delay),.81);
}

// Project both bark and ground through the same moving crown. A patch
// of light shifts with the bough and returns to its place.
vec2 dapplePoint(vec2 xz,out vec2 bend) {
  bend=texture(tNoiseHi,(xz-uCanopyFlow.xy)/61.).rg-.5;
  vec2 shift=(bend.x+.26)*uWind.xy+vec2(-uWind.y,uWind.x)*.36*bend.y;
  return xz-shift*(.134*min(8.,uCanopyFlow.w));
}

// 1 in the open, less under a cloud or a tree: tree is the trees' shade there (tShade's red). The clouds drift
// with the wind, slowly.
float openUnder(vec2 xz, float tree) {
  // (summer cumulus: shadows the size of fields, crossing the valley at the wind's pace)
  vec2 p = (xz - uWindScroll * 2.6) / 3400.0;
  float c = texture(tNoiseHi, p).b * 0.7 + texture(tNoiseHi, p * 2.7 + 0.19).a * 0.3;
  float open = 1.0 - uCloudShade * smoothstep(0.47, 0.6, c);
  if (tree > 0.004) {
    // under a tree the light comes through the leaves in spots, and the spots move as the leaves do
    // Ripple successive leaf masks at unrelated scales and directions.
    // With a repeated 3:1 tile ratio the football field and avenue cast
    // a checkerboard at low sun. Widen the penumbra in the distance.
    vec2 bend;
    vec2 leaves=dapplePoint(xz,bend);
    float s1=texture(tNoise,leaves*.353).g;
    float s2=texture(tNoise,mat2(.61,.793,-.793,.61)*leaves*.971+bend*.064).a;
    float dist=distance(xz,uCamPos.xz);
    float soft=uRealism*(.031+.073*smoothstep(3.,28.,dist));
    float spot=smoothstep(.492-soft,.616+soft,s1*.62+s2*.38+.088*bend.y);
    spot=mix(spot,.30,smoothstep(15.,74.,dist)*uRealism+
      smoothstep(50.,150.,dist)*(1.-uRealism));
    open *= 1.0 - tree * (0.88 - 0.8 * spot);
  }
  return open;
}
float openAt(vec2 xz) {
  return mix(1.,openUnder(xz,texture(tShade,extentUv(xz)).r),uKeyVisibility);
}

// The shadow of someone walking: a body's width, lying away from the sun as long as the hour makes it, with the
// clean edge a painted shadow has.
float walkerShade(vec2 xz) {
  if (uWalker.w <= 0.0) return 1.0;
  vec2 d = xz - uWalker.xy;
  vec2 away = -normalize(uSunDir.xz + vec2(1e-5));
  float along = clamp(dot(d, away), 0.0, uWalker.w);
  float r = length(d - away * along);
  // (narrower towards the head)
  float wide = mix(0.36, 0.2, along / uWalker.w);
  return 1.0 - uWalker.z * uKeyVisibility * (1.0 - smoothstep(wide, wide + 0.1, r));
}

// What the ground gets of the sun: the open sky, less anyone's shadow.
float cloudAt(vec2 xz) {
  return openAt(xz) * walkerShade(xz);
}

// Where buildings stand (src/campus/shade.js), tShade holds their shade as well. Green: the shade solid things
// throw on the ground, drawn finer than the map and brought down to it, so that the edge found here between
// texels is the clean edge a painted shadow has. Blue: how high the highest solid thing stands on the sun's ray
// through that spot of ground, as a part of 64 m. Red is then the trees' shade as it falls on the first solid
// thing on that ray, so a roof takes no shade from a tree lower than itself. All of it nothing where nothing is
// cast (the valley), and these are then cloudAt.
float builtShade(vec2 xz) {
  return uKeyVisibility*smoothstep(0.4, 0.6, texture(tShade, extentUv(xz)).g);
}

#ifdef BRUSH_RECEIVER
uniform vec4 uBranchGaps[6];
// Soft contact under the two piles as the cast shadow opens up. Evaluate
// in the impact frame so it stays on the ground through an orbit.
float branchContact(vec2 p){
  if(uBranchGaps[0].w<=0.)return 1.;
  float shade=0.;
  for(int i=0;i<6;i+=2){
    vec4 bed=uBranchGaps[i],path=uBranchGaps[i+1];
    vec2 d=p-bed.xy;
    if(path.z<=0.||dot(d,d)>2.35*bed.z*bed.z)continue;
    float wide=smoothstep(.48,1.24,path.z);
    vec2 s=d+uSunDir.xz*mix(.206,.073,wide);
    float along=dot(s,path.xy);
    float across=abs(s.x*path.y-s.y*path.x);
    float delta=across-mix(.621,.509,wide);
    float q=delta*delta*4.37+along*along*mix(1.27,2.63,wide);
    shade=max(shade,path.w*(1.-smoothstep(.029,1.,q)));
  }
  return 1.-.54*shade;
}
// A cached shadow map still contains the upright shrub. Look along
// the same sun ray just beyond the torn section. A wall or tree above
// it still blocks the light. No new shadow render during recovery.
float openedSun(vec3 p,vec3 q,float light){
  if(uBranchGaps[0].w<=0.||p.y>1.82||light>.998)return light;
  for(int i=0;i<6;i+=2){
    vec4 bed=uBranchGaps[i],path=uBranchGaps[i+1];
    if(bed.w<=p.y||path.w<=0.)continue;
    float reach=(bed.w-p.y)/max(.063,uSunDir.y);
    vec2 ray=uSunDir.xz*reach,d=p.xz-bed.xy;
    vec2 at=d+ray*clamp(-dot(ray,d)/max(.00001,dot(ray,ray)),0.,1.);
    float gap=max(length(at)-bed.z,abs(at.x*path.y-at.y*path.x)-abs(path.z));
    if(gap>.06)continue;
    float amount=path.w*(1.-smoothstep(-.217,.063,gap));
    float upper=texture(tCloseLight,q-vec3(0.,0.,reach/306.));
    light=mix(light,max(light,upper),amount);
  }
  return light;
}
#else
#define openedSun(p,q,light) light
#endif

// Four bilinear depth comparisons. The cached sun view tracks the
// walker. Crossfade over its outer border into the full-campus field.
float resolveSun(vec3 p,float outside) {
  if(uCloseLight.x<=0.)return outside;
  vec3 q=(uCloseProject*vec4(p,1.)).xyz*.5+.5;
  vec2 r=abs(q.xy-.5);
  float edge=max(r.x,r.y);
  if(edge>=.494||q.z>=.998||q.z<=.002)return outside;
  q.z-=.0016/306.+uCloseLight.y*.658;
  if(uCloseLight.z>.5){
    // The small map already filters a 2x2 footprint in hardware.
    float w=(1.-smoothstep(.284,.477,edge))*smoothstep(.035,.139,uSunDir.y);
    return mix(outside,openUnder(p.xz,0.)*openedSun(p,q,texture(tCloseLight,q)),w);
  }
  vec3 d=vec3(uCloseLight.x*.565,uCloseLight.x*.213,0.);
  float lit=texture(tCloseLight,q+d)+texture(tCloseLight,q-d);
  d=vec3(-d.y,d.x,0.);
  lit+=texture(tCloseLight,q+d)+texture(tCloseLight,q-d);
  float w=(1.-smoothstep(.346,.494,edge))*smoothstep(.035,.139,uSunDir.y);
  return mix(outside,openUnder(p.xz,0.)*openedSun(p,q,(lit*.25)),w);
}
// The sun on the ground, with the shadows of buildings in it.
float groundSun(vec2 xz) {
  if(uKeyVisibility<=0.)return 1.;
  vec4 s = texture(tShade, extentUv(xz));
  float under=openUnder(xz,s.r)*(1.-smoothstep(.4,.6,s.g));
  float close=resolveSun(vec3(xz.x,.018,xz.y),under);
  // A solid shadow texel can cover many leaves. Recover the light
  // through their gaps, but never open a building or a player's shadow.
  float tree=smoothstep(.20,.72,s.r)*(1.-smoothstep(.08,.37,s.g));
  float broken=smoothstep(.17,.84,under)*tree;
  float detail=mix(.687,.612,uCastInk)*broken;
  return mix(1.,mix(close,max(close,under),detail),uKeyVisibility)*walkerShade(xz);
}

// The sun on a place that stands above the ground (a wall, a roof, a hedge's top): it is in shade if something on
// its ray to the sun is higher than itself. (By enough to be sure of: a texel of the map is half a metre, and along
// a steep ray that is most of a metre of height.) What lies on the ground itself is asked as the ground is.
vec2 sunFoot(vec3 p) {
  return p.xz - uSunDir.xz * (max(p.y, 0.0) / max(uSunDir.y, .05));
}
float projectedSun(vec3 p,vec2 q) {
  if(uKeyVisibility<=0.)return 1.;
  vec4 s = texture(tShade, extentUv(q));
  float sure = 0.3 + 0.6 * min(uSunDir.y / max(length(uSunDir.xz), 0.05), 3.0);
  float built = p.y < 0.05 ? smoothstep(0.4, 0.6, s.g) : smoothstep(p.y + sure, p.y + sure + 0.4, s.b * 64.0);
  return mix(1.,resolveSun(p,openUnder(q,s.r)*(1.-built)),uKeyVisibility);
}
float sunAt(vec3 p) {
  vec2 q=sunFoot(p);
  return projectedSun(p,q)*walkerShade(q);
}

// Only the street level is sampled. A wall takes its reading a little
// out from the face. The same map follows a pedestrian through a porch.
vec4 shelterAt(vec3 p) {
  if(!uPaving||p.y>=6.75)return vec4(0.);
  vec2 xz=p.xz-uExtentMin;
  if(any(lessThan(xz,vec2(0.)))||any(greaterThanEqual(xz,vec2(1./uExtentInv))))return vec4(0.);
  vec2 size=vec2(textureSize(tShelter,0));
  if(size.y<=${header}.)return vec4(0.);
  vec2 page=floor(xz/${tile}.);
  ivec2 cell=ivec2(page);
  ivec2 address=ivec2(cell.x+(cell.y&7)*${grid},cell.y>>3);
  vec2 slot=floor(texelFetch(tShelter,address,0).rg*255.+.5);
  if(slot.x<1.)return vec4(0.);
  vec2 at=vec2(1.,${header+1}.)+${side}.*(slot-vec2(1.,0.))+(xz-page*${tile}.);
  return textureLod(tShelter,at/size,0.)*(1.-smoothstep(2.1,6.75,p.y));
}
vec3 indirectLight(vec3 p,float sun,vec3 daylight) {
  vec4 bounce=shelterAt(p);
  float occlusion=bounce.a*(1.-.72*sun)*(1.-.76*uNight);
  vec3 light=daylight*(1.-.537*occlusion);
  return light+bounce.rgb*(.45*uSkyColor+.053*uSunColor)*(1.-.79*uNight);
}

// Diffuse skylight depends on the face orientation. Preserve the
// material's own treatment of deep window recesses and covered slabs.
vec3 facadeLight(vec3 p,vec3 n,float visible,vec3 sky,vec3 direct) {
  float incident=clamp(dot(n,uSunDir),0.,1.);
  float top=.5+.5*n.y;
  float warm=.12+.88*max(0.,dot(n.xz,uSunDir.xz));
  float t=smoothstep(.0,.38,p.y+.06);
  vec3 skylight=sky*mix(vec3(.406,.336,.298),vec3(.95,1.,1.064),sqrt(top));
  skylight+=uBounceColor*vec3(.792,.642,.454)*(.15+warm*.48)*(1.-top);
  skylight*=mix(.79,1.,t);
  float ndl=incident*(.82+.18*incident);
  vec3 sunlight=uSunColor*(.58*ndl+.028)*visible;
  float blend=uRealism*(1.-smoothstep(.29,.91,uNight));
  vec3 colour=mix(mix(sky,direct,visible),skylight+sunlight,blend);
  if(uCastInk>0.){
    float clear=1.-.63*uCloudiness;
    float lit=mix(visible,smoothstep(.29,.676,visible),.81*clear);
    float across=smoothstep(.015,.391,incident);
    vec3 directPaint=uSunColor*(.061*across+.152*smoothstep(.0,.087,incident)+.357*incident);
    vec3 shade=skylight*mix(vec3(.804,.779,.941),vec3(.897,.94,1.071),top);
    vec3 reflected=vec3(.098,.052,.027)*uBounceColor*(.46+.54*t)*(1.-top);
    vec3 paint=shade+reflected+directPaint*lit*vec3(1.061,.994,.902);
    colour=mix(colour,paint,uCastInk*(1.-smoothstep(.28,.85,uNight)));
  }
  return indirectLight(p+vec3(n.x,.0,n.z)*.41,visible,colour);
}
// Are the lamps lit: they come on at sunset, and tell more as the eye opens to the dark.
float lampsOn() {
  return smoothstep(0.03, 0.12, uNight) * mix(0.45, 1.0, uNight);
}

// What the lamps give a place after dark, to be added to its paint: under each lamp a pool in three tones with a
// clean edge to each, the edges wandering a little as a brush's do. h is how high above the ground the place is:
// nothing above a lamp is lit by it. Nothing by day.
// upright is how nearly the place stands on end, 0 for what lies flat. The map is of light falling on level ground;
// on a thing that stands up in the heart of a strong lamp's pool, right under the lamp, the same light slides down
// its sides, so it is lit near the lamp's head and little at its foot. (How far out from under the lamp a place is,
// in lamp heights, is told from how bright the ground is there.) Further out an upright thing faces the lamp, and
// is lit as the ground is.
vec3 lampsLit(vec2 xz, float h, float upright) {
  if (uNight <= 0.0) return vec3(0.0);
  vec4 l = texture(tLamps, extentUv(xz));
  // (the map holds the light's square root, and the lamp's height as a part of 32 m)
  l.rgb *= l.rgb;
  float i = max(l.r, max(l.g, l.b));
  if (i < 0.02) return vec3(0.0);
  float v = i * (1.0 + 0.14 * (texture(tNoise, xz / 5.3).r - 0.5) + 0.07 * (texture(tNoise, xz / 1.1 + 0.4).g - 0.5));
  if (upright > 0.0) {
    float out2 = pow(1.0 / min(i, 1.0), 0.667) - 1.0;
    float down = max(l.a * 32.0 - h, 0.0) / max(l.a * 32.0, 0.5);
    float graze = sqrt(out2 / (out2 + down * down + 1e-4));
    v *= mix(1.0, graze * sqrt(graze), upright * smoothstep(0.6, 0.8, i));
  }
  float tone = 0.2 * smoothstep(0.08, 0.1, v) + 0.3 * smoothstep(0.27, 0.31, v) + 0.35 * smoothstep(0.58, 0.66, v);
  // White floodlights wash a continuous field. Keep the inked
  // three-step falloff for stylized skies and ordinary street lamps.
  float highMast=smoothstep(11.6,13.1,l.a*32.)*smoothstep(.012,.043,l.b-l.r);
  tone=mix(tone,clamp(1.11*v,0.,.95),uRealism*highMast);
  tone *= 1.0 - smoothstep(l.a * 32.0 - 1.2, l.a * 32.0 + 0.4, h);
  return l.rgb / i * tone * lampsOn() / uEye;
}
vec3 lampsAt(vec2 xz, float h) {
  return lampsLit(xz, h, 0.0);
}
// The same for a place that knows which way it faces.
vec3 lampsAt(vec2 xz, float h, vec3 N) {
  return lampsLit(xz, h, 1.0 - abs(N.y));
}

// A window after dark: is there a light on in the room behind it, and what light. room is numbers of the room's
// own (its bay and its storey, say), evening how many such rooms are lit in the evening and late how many keep
// a light on through the small hours. Comes back as the light in the pane, written to be seen as it is mixed, and
// in alpha whether it is on. A tube's cold white in most rooms and a bulb's yellow in the rest; a curtain drawn in
// some, which dims it to the curtain's colour. Nothing by day.
vec4 roomLight(vec2 room, float evening, float late) {
  if (uNight <= 0.0) return vec4(0.0);
  vec4 r = hash42(room + 0.5);
  // each is switched on at its own moment of the dusk, and off at its own hour of the night
  float on = step(r.x, mix(late, evening, uAwake)) * smoothstep(0.0, 0.06, uNight - 0.1 - 0.5 * r.y);
  vec3 light = r.z < 0.62 ? vec3(0.78, 0.93, 1.0) : vec3(1.0, 0.7, 0.34);
  if (r.w > 0.74) light *= mix(vec3(0.8, 0.34, 0.24), vec3(0.62, 0.66, 0.42), step(0.87, r.w)) * 0.8;
  return vec4(light * 0.92 / uEye, on);
}

// Haze is warmer towards the sun. A second, cooler air layer separates
// distant tree lines and building silhouettes. The first 30 metres keep
// their local colours. Dense weather and night already have their own fog.
vec3 applyFog(vec3 c, vec3 world) {
  vec3 d = world - uCamPos;
  float dist = length(d);
  float thin = mix(1.0, 0.3, smoothstep(250.0, 2400.0, world.y));
  float toSun = pow(max(dot(d / max(dist, 1e-3), uSunDir), 0.0), 6.0);
  vec3 haze = mix(uFogColor, uFogSunColor, toSun*uKeyVisibility);
  float layer = (1.0 - smoothstep(.00036, .00185, uFogDensity)) * (1.0 - uNight);
  float farAir = layer * smoothstep(30.0, 405.0, dist);
  float span = clamp(dist - 32.0, 0.0, 860.0);
  float opticalDepth = (dist * uFogDensity + layer * span * .00025) * thin;
  float grey = dot(c, vec3(.2126, .7152, .0722));
  c = mix(c, vec3(grey), .175 * farAir);
  haze *= 1.0 + vec3(-.143, -.074, .077) * (farAir * (1.0 - toSun));
  return mix(c, haze, 1.0 - exp(-opticalDepth));
}

// What grass is, as colour: green where it's lush, straw where it's dry. s is 0 at the root and 1 at the tip.
vec3 grassColor(float dry, float s) {
  vec3 green = mix(vec3(0.035, 0.135, 0.05), vec3(0.25, 0.43, 0.085), s);
  vec3 straw = mix(vec3(0.085, 0.090, 0.030), vec3(0.420, 0.400, 0.150), s);
  return mix(green, straw, dry);
}

// Broad patches of yellower and bluer green, as a painter lays a meadow in: the same wherever grass is drawn.
vec3 meadowTint(vec2 xz) {
  float a = texture(tNoiseHi, xz / 520.0).a;
  float b = texture(tNoiseHi, xz / 37.0 + 0.23).r;
  float w = smoothstep(0.3, 0.7, a * 0.6 + b * 0.4);
  vec3 t = mix(vec3(0.8, 0.96, 1.1), vec3(1.2, 1.06, 0.76), w);
  // here and there a patch of something darker and bluer: clover, sedge
  float c = texture(tNoiseHi, xz / 13.0 + 0.61).g;
  return t * mix(vec3(1.0), vec3(0.72, 0.87, 0.96), smoothstep(0.6, 0.72, c));
}

// Grass stands taller in some places than in others: 1 is its usual height.
float tallAt(vec2 xz) {
  float a = texture(tNoiseHi, xz / 23.0 + 0.47).b;
  float b = texture(tNoiseHi, xz / 7.0 + 0.11).r;
  return mix(0.72, 1.5, smoothstep(0.34, 0.68, a * 0.7 + b * 0.3));
}

// Which way the ground faces at a place on the field.
vec3 landNormal(vec2 xz) {
#ifdef CAMPUS_PLAIN
  return vec3(0.,1.,0.);
#else
  vec2 s = (texture(tSlope, extentUv(xz)).rg - 0.5) * 0.5;
  return normalize(vec3(-s.x, 1.0, -s.y));
#endif
}

// How a slope stands to the sun, as a painter would have it: 0.5 for level ground, more where it is turned to the
// light and less where it is turned away. Slopes are made three times what they are, or gentle ground shows nothing.
float slopeRel(vec3 N) {
  vec3 n = normalize(vec3(N.x * 3.2, N.y, N.z * 3.2));
  vec3 L = normalize(vec3(uSunDir.x, max(uSunDir.y, 0.3), uSunDir.z));
  return clamp(0.5 + (dot(n, L) - L.y) * 1.5, 0.0, 1.0);
}

// How much of the sun reaches ground that stands so: a hollow is lit by the sky.
float slopeSun(float rel) {
  return mix(0.3, 1.0, smoothstep(0.04, 0.5, rel));
}

// The meadow as it is painted: three greens, chosen by tone (0 in deep shade, 1 where the light is full).
vec3 meadowGreen(float tone) {
  vec3 c = mix(uMeadow[0], uMeadow[1], smoothstep(0.2, 0.5, tone));
  return mix(c, uMeadow[2], smoothstep(0.56, 0.9, tone));
}

// The light on it at this hour. shade is how open the place is to the sun (cloudAt's measure).
vec3 meadowLight(float shade) {
  vec3 sun = mix(uSunColor, vec3(dot(uSunColor, vec3(0.333))), 0.3) * 0.42 + uSkyColor * 0.35;
  float lum = dot(uSkyColor, vec3(0.333));
  vec3 sky = mix(vec3(0.4, 0.74, 0.95), uSkyColor / max(lum, 0.01) * 0.62, 0.35) * (lum * 1.9 + 0.06);
  // With no direct source, the open side must not become darker than
  // the nominal shadow side. Lamp and contact light are added separately.
  vec3 broad=mix(sky * .623,mix(sky * 0.85, sun, smoothstep(0.25, 0.95, shade)),uKeyVisibility);
  vec3 realistic=.623*sky+uSunColor*(.061+.421*max(.0,uSunDir.y))*shade;
  return mix(broad,realistic,uRealism*(1.-smoothstep(.3,.85,uNight)));
}

${PIGMENT}

// A slope turned to the sun is lighter than one turned away, seen from far enough off to read as a slope.
float slopeLight(vec3 N) {
  return mix(0.7, 1.12, smoothstep(-0.1, 0.75, dot(N, uSunDir)));
}

// A meadow seen from off is brushwork: dabs of lighter and darker green at every size, the light ones leaning
// yellow and the dark ones blue, and (where stones is 1) a grey stone here and there.
// Where a point on the land is in the picture seen from the start of the walk: radians right of the valley's line,
// and radians below the level of the eye.
vec2 heroAngle(vec3 world) {
  vec2 d = world.xz - uHeroEye.xz;
  return vec2(atan(dot(d, vec2(-uFloor.y, uFloor.x)), dot(d, uFloor.xy)), atan(uHeroEye.y - world.y, length(d)));
}

// Cells: how far a point is from the edge of the cell it is in, and two numbers that are the cell's own.
vec3 paintCells(vec2 x) {
  vec2 n = floor(x);
  vec2 f = x - n;
  float d1 = 8.0;
  float d2 = 8.0;
  vec2 id = n;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 c = vec2(float(i), float(j));
      vec2 r = c + hash42(n + c).xy - f;
      float d = dot(r, r);
      if (d < d1) { d2 = d1; d1 = d; id = n + c; }
      else if (d < d2) d2 = d;
    }
  }
  vec4 h = hash42(id + 0.37);
  return vec3(sqrt(d2) - sqrt(d1), h.z, h.w);
}

// The far hills' recipe (backdrop.js), on the meadow. q is heroAngle there and w how much it changes across a
// pixel (a fragment shader's fwidth of it).
vec3 heroPaint(vec3 g, vec3 world, vec2 q, vec2 w, float dist) {
  float r = distance(world.xz, uHeroEye.xz);
  // not at your feet, where the blades are the brushwork; not past the plain; not behind the start, where the
  // picture's two edges meet
  float k = smoothstep(70.0, 150.0, dist) * (1.0 - smoothstep(2200.0, 3600.0, r)) * (1.0 - smoothstep(2.1, 2.8, abs(q.x)));
  if (k <= 0.0) return g;
  float px = max(w.x, w.y);
  // soft patches of three greens at two sizes, and long strokes of them lying level
  float soft = k * (1.0 - smoothstep(0.0015, 0.005, px));
  float v = texture(tNoiseHi, q / 0.42 + 0.2).r * 0.4 + texture(tNoiseHi, q / 0.15 + 0.6).g * 0.3 + texture(tNoiseHi, vec2(q.x / 0.5, q.y / 0.07) + 0.4).b * 0.3;
  g *= mix(vec3(1.0), vec3(0.7, 0.87, 1.0), (1.0 - smoothstep(0.42, 0.48, v)) * soft * 0.9);
  g *= mix(vec3(1.0), vec3(1.34, 1.15, 0.8), smoothstep(0.53, 0.59, v) * soft * 0.9);
  // clumps of rough grass, gathered into masses as the woods on the hills are
  float coarse = k * (1.0 - smoothstep(0.3, 0.7, px * 70.0)) * smoothstep(0.016, 0.03, px * 70.0);
  vec3 t = paintCells(q * 70.0);
  float mass = smoothstep(0.48, 0.56, texture(tNoiseHi, q / 0.3 + 0.7).a);
  g *= mix(vec3(1.0), vec3(0.62, 0.82, 0.9), smoothstep(0.1, 0.2, t.x) * step(t.y, 0.34 * mass + 0.04) * coarse);
  // dabs: a darker tuft, a fleck of sun, a few flowers
  float fine = k * (1.0 - smoothstep(0.3, 0.7, px * 220.0)) * smoothstep(0.05, 0.09, px * 220.0);
  vec3 c = paintCells(q * 220.0);
  float dab = smoothstep(0.1, 0.22, c.x) * fine;
  g *= mix(vec3(1.0), vec3(0.72, 0.85, 0.92), dab * step(0.8, c.y));
  g *= mix(vec3(1.0), vec3(1.26, 1.13, 0.84), dab * step(c.y, 0.15));
  g = mix(g, c.z > 0.985 ? vec3(0.88, 0.86, 0.78) : vec3(0.86, 0.8, 0.4), smoothstep(0.3, 0.42, c.x) * fine * step(0.965, c.z) * 0.6);
  return g;
}

// Where the long strokes on the land lie: lines of level ground, wandered a little so they are not a map's.
float strokeCoord(vec3 world) {
  return (world.y + 7.0 * texture(tNoiseHi, world.xz / 270.0 + 0.4).g) / 5.5;
}

// On level ground there is no lie of the land to follow, so a second set of strokes lies across the valley, wandering.
float strokeCoord2(vec2 xz) {
  return (dot(xz, uFloor.xy) + 70.0 * texture(tNoiseHi, xz / 430.0 + 0.7).a) / 31.0 + 57.0;
}

// Long thin strokes that follow the lie of the land, a few of them, some lighter than the grass and some deeper:
// what a painter draws on a far meadow to show how it lies. x is strokeCoord there and w how much it changes
// across a pixel (a fragment shader's fwidth of it), which keeps a stroke the same few pixels thick anywhere.
vec3 landStrokes(vec3 g, vec2 xz, float dist, float x, float w) {
  float far = smoothstep(70.0, 170.0, dist) * (1.0 - smoothstep(2600.0, 4600.0, dist));
  float line = 1.0 - smoothstep(1.5, 3.2, abs(fract(x) - 0.5) / max(w, 1e-5));
  float id = floor(x);
  // only here and there, and each for a different length
  float here = smoothstep(0.45, 0.53, texture(tNoiseHi, xz / 340.0 + id * 0.37).b);
  float k = line * here * far;
  // most are pale, as a track or a line of sunlit grass is; some are a deeper green
  return fract(id * 0.618) < 0.62 ? mix(g, vec3(0.5, 0.64, 0.22), k * 0.6) : g * mix(vec3(1.0), vec3(0.62, 0.8, 0.86), k);
}

vec3 paintGround(vec3 g, vec2 xz, float dist, float stones) {
  // at your feet, the brush's dabs, the same the blades take their tone from; gone by a hundred metres
  float nearK = 1.0 - smoothstep(40.0, 110.0, dist);
  float t = ((texture(tStrokes, xz / 6.0).r - 0.5) * 0.5 + 0.7 * (texture(tStrokes, xz.yx / 27.0 + 0.37).r - 0.5) + 0.9 * (texture(tStrokes, xz / 95.0 + 0.11).r - 0.5)) * 0.7 * nearK;
  float farK = 1.0 - nearK;
  // beyond, one slow change of green across the land,
  t += (texture(tNoiseHi, xz / 1100.0 + 0.2).r - 0.5) * 0.5 * farK;
  g *= (1.0 + t * 0.5) * mix(vec3(0.9, 1.0, 1.1), vec3(1.1, 1.03, 0.84), clamp(0.5 + t * 1.4, 0.0, 1.0));
  // and on it, as on the far hills, soft patches at two sizes: a sunlit yellower green here, a deeper bluer one
  // there. They differ in colour more than in tone and their edges are soft, which is what keeps them paint and
  // not blotches.
  float v = texture(tNoiseHi, xz / 520.0 + 0.2).g * 0.58 + texture(tNoiseHi, xz / 170.0 + 0.61).b * 0.42;
  g *= mix(vec3(1.0), vec3(1.26, 1.13, 0.76), smoothstep(0.5, 0.62, v) * farK * 0.4);
  g *= mix(vec3(1.0), vec3(0.76, 0.92, 1.06), (1.0 - smoothstep(0.36, 0.48, v)) * farK * 0.4);
  // a few tufts of longer grass standing darker in it: short dashes lying across the view, on the nearer ground only
  vec2 q = vec2(dot(xz, vec2(-uFloor.y, uFloor.x)) / 130.0, dot(xz, uFloor.xy) / 64.0);
  float tuft = 1.0 - smoothstep(0.13, 0.2, texture(tStrokes, q).r);
  g *= mix(vec3(1.0), vec3(0.7, 0.86, 0.9), tuft * farK * (1.0 - smoothstep(350.0, 800.0, dist)) * 0.6);
  // (a far meadow in the sun is a lighter, yellower green than the grass at your feet, which you see into)
  return g * mix(vec3(1.0), vec3(1.16, 1.1, 0.9), 1.0 - nearK);
}

vec3 paintGroundOld(vec3 g, vec2 xz, float dist, float stones) {
  float a = texture(tStrokes, xz / 6.0).r - 0.5;
  float b = texture(tStrokes, xz.yx / 27.0 + 0.37).r - 0.5;
  float c = texture(tStrokes, xz / 121.0 + 0.71).r - 0.5;
  float e = texture(tStrokes, xz.yx / 470.0 + 0.13).r - 0.5;
  float t = a * (1.0 - smoothstep(50.0, 200.0, dist)) + b * 0.9 * (1.0 - smoothstep(500.0, 1700.0, dist)) + c * 1.5 + e * 1.3;
  // past the blades the meadow is a painting: mid is how much of one
  float mid = smoothstep(40.0, 120.0, dist) * (1.0 - smoothstep(2500.0, 5000.0, dist));
  // its greens are laid in as separate paints with an edge between one and the next, not blended
  float s = t * 3.0 + 0.5;
  t = mix(t, (floor(s) + smoothstep(0.38, 0.62, fract(s)) - 0.5) / 3.0, mid * 0.85);
  g *= (1.0 + t * 0.85) * mix(vec3(0.86, 1.0, 1.16), vec3(1.14, 1.04, 0.78), clamp(0.5 + t * 1.4, 0.0, 1.0));
  // Flat ground seen from a hill is squeezed twentyfold from front to back, so a mark must be long and lie across
  // the view to be seen at all: the meadow is painted in bands, as it is in the films. Broad bands of deeper and
  // of sunlit grass, thin dark and light streaks along them, and drifts of flowers lying the same way.
  vec2 across = vec2(-uFloor.y, uFloor.x);
  vec2 q1 = vec2(dot(xz, across) / 1300.0, dot(xz, uFloor.xy) / 250.0);
  vec2 q2 = vec2(dot(xz, across * 0.86 + uFloor.xy * 0.5) / 900.0, dot(xz, uFloor.xy * 0.86 - across * 0.5) / 170.0) + 0.43;
  float l1 = texture(tStrokes, q1).r;
  float l2 = texture(tStrokes, q2).r;
  float reach = mid * (1.0 - smoothstep(1400.0, 3000.0, dist));
  float lo = min(l1, l2);
  float hi = max(l1, l2);
  g *= mix(vec3(1.0), vec3(0.8, 0.9, 0.96), (1.0 - smoothstep(0.42, 0.46, lo)) * reach);
  g *= mix(vec3(1.0), vec3(0.72, 0.84, 0.9), (1.0 - smoothstep(0.26, 0.32, lo)) * reach);
  g *= mix(vec3(1.0), vec3(1.08, 1.06, 0.94), smoothstep(0.55, 0.59, hi) * reach);
  g *= mix(vec3(1.0), vec3(1.12, 1.08, 0.9), smoothstep(0.7, 0.76, hi) * reach);
  float bloom = texture(tStrokes, q1 * vec2(1.7, 1.3) + 0.61).r;
  float drift = smoothstep(0.46, 0.58, texture(tNoiseHi, xz / 310.0 + 0.3).g);
  vec3 petal = mix(vec3(0.85, 0.82, 0.62), vec3(0.86, 0.66, 0.2), step(0.5, texture(tNoiseHi, xz / 170.0).a));
  g = mix(g, petal, max(smoothstep(0.55, 0.6, bloom) * 0.3, smoothstep(0.7, 0.76, bloom) * 0.7) * drift * reach * (1.0 - smoothstep(350.0, 800.0, dist)));
  float rock = texture(tStrokes, xz / 31.0 + 0.19).b * stones * (1.0 - smoothstep(500.0, 1100.0, dist));
  return mix(g, vec3(0.5, 0.5, 0.47), smoothstep(0.35, 0.6, rock));
}

// The farmland's paint at a place, and in alpha how much of the ground there is farmland.
vec4 floorAt(vec2 xz) {
#ifdef CAMPUS_PLAIN
  return vec4(0.);
#else
  vec2 uv = (vec2(dot(xz, uFloor.xy), dot(xz, vec2(-uFloor.y, uFloor.x))) - uFloor.zw) * uFloorInv;
  return texture(tFloor, clamp(uv, 0.0, 1.0));
#endif
}
`;

// The light on a thin leaf. N faces the viewer; light from behind it comes through, yellower.
export const LEAF_LIGHT = /* glsl */ `
// up: 0 at the ground to 1 at the top of the sward. shade: cloudAt there. glow: tGlow's light there.
vec3 leafLight(vec3 albedo, vec3 N, vec3 V, float up, float gloss, float shade, float glow) {
  float ndl = dot(N, uSunDir);
  // low sun reaches the tips and little else: the blades in front stand in the way
  float reach = pow(clamp(up, 0.0, 1.0), mix(3.0, 0.55, clamp(uSunDir.y * 2.2, 0.0, 1.0)));
  float sun = shade * mix(0.05, 1.0, reach);
  vec3 through = albedo * vec3(1.0, 1.16, 0.36) + vec3(0.012, 0.02, 0.0);
  vec3 c = albedo * uSunColor * max(ndl, 0.0) * sun;
  c += through * uSunColor * max(-ndl, 0.0) * 0.72 * sun;
  vec3 H = normalize(uSunDir + V);
  c += uSunColor * pow(abs(dot(N, H)), 42.0) * gloss * sun;
  float ao = mix(0.22, 1.0, clamp(up, 0.0, 1.0));
  c += albedo * mix(uBounceColor, uSkyColor, N.y * 0.5 + 0.5) * ao;
  c += albedo * uFireColor * glow * (0.35 + 0.65 * up);
  return c;
}
`;

export const FIRE_RAMP = /* glsl */ `
// dark red, red, orange, yellow, white-hot, in linear light (from Patch's fire block)
vec3 fireRamp(float T) {
  vec3 c = mix(vec3(0.05, 0.002, 0.0), vec3(0.42, 0.028, 0.002), smoothstep(0.0, 0.25, T));
  c = mix(c, vec3(1.1, 0.13, 0.008), smoothstep(0.25, 0.45, T));
  c = mix(c, vec3(1.6, 0.34, 0.018), smoothstep(0.45, 0.65, T));
  c = mix(c, vec3(2.25, 0.9, 0.07), smoothstep(0.65, 0.85, T));
  c = mix(c, vec3(5.0, 3.6, 1.6), smoothstep(0.85, 1.1, T));
  return c;
}
`;
