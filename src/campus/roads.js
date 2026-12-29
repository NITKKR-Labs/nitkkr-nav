// Everything on the campus's ground that is not grass: asphalt with its white lines, the hostels' roads of cast
// concrete, kerbs in black and white blocks, the tiled footpath by the gate, the paver path set back from the main
// road, tracks, bare earth, ponds.
// One sheet laid on the ground and painted in the shader from the map's fields (map.js), which say for every metre
// how far the nearest road's edge is and where along that road you are. Its colours and the sizes of its patterns
// are the measured ones (data/palette.json, by way of world.js).
//
// Why a sheet of its own and not the field's ground maps: those hold what grows (a metre to the texel, four
// numbers) and the ground under the grass turns to the grass's colour two hundred metres off, so a road painted
// there has no lines, soft edges and is gone from the air. Here a line is drawn from distances, which stay true
// between texels: a kerb is as sharp from the walker's eye as from sixty metres up. And why not a strip of mesh to
// each road: where two meet, strips overlap and their lines cross; a field of "the nearest road" has no overlaps,
// so a kerb turns the corner by itself and a centre line stops at the junction.
import { roadFinish } from './architecture/asphalt.js';
import fixtures from './data/things.json';
import { roadMaps } from '../experience/materials.js';
import * as THREE from 'three';
import { poolOpening } from './basin.js';
import { SPORTS_TRAILS } from './architecture/pitch-wear.js';
import { COMMON } from '../lib/index.js';
import { CENTRE, DASH, EXTENT, LAND, PATH, land, roadBuffers } from './map.js';
import { SIZE, earth, glsl, litter, retainTerrain } from './world.js';
import {uploadFrom} from './static-grid.js';
import {distances,classes,pavement} from './road-blocks.js';

const vertex = /* glsl */ `
${COMMON}
out vec3 vWorld;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

/** A measured length made to go a whole number of times into the dash's round, which is all the shader knows of "along". */
const fitted = (metres) => DASH / Math.max(1, Math.round(DASH / metres));
const KERB = 0.3;

const fragment = /* glsl */ `
${COMMON}
${SPORTS_TRAILS}
${roadFinish}
layout(location = 0) out vec4 outC;
in vec3 vWorld;
uniform sampler2D tAsphalt,tPaving,tRoughness,tDirt;
uniform sampler2D tRoad;      // metres to the nearest road's edge; from its owner's centre line to here (x, z); metres to the nearest wall's foot
uniform sampler2D tRoadKind;  // the owner's style; whether another road crosses here (128) and what the owner has beside it on this side (map.js, PATH)
uniform sampler2D tSurface;   // bare earth; the floor under trees (to 0.4) or water (1); where along the road, as a turn of the dash (cos, sin)

const float DASH = ${DASH.toFixed(1)};
const float DASH_ON = ${SIZE.dash.toFixed(2)};
const float CENTRE_LINE = ${SIZE.centre_line.toFixed(3)};
const float EDGE_LINE = ${SIZE.edge_line.toFixed(3)};
const float LINE_IN = ${SIZE.line_to_kerb.toFixed(3)};      // from the kerb to the edge line's outer edge, on a road with a gutter
const float GUTTER = ${SIZE.gutter.toFixed(3)};
const float KERB = ${KERB.toFixed(2)};
const float KERB_PAIR = ${fitted(SIZE.kerb_block * 2).toFixed(4)};   // a black block and a white one
const float FOOTPATH = ${SIZE.footpath.toFixed(2)};
const float BORDER = ${SIZE.footpath_border.toFixed(2)};
const float PANEL = ${fitted(SIZE.footpath_panel).toFixed(4)};
const float TILE = ${fitted(SIZE.footpath_tile).toFixed(4)};
const float PAVERS_OFF = ${SIZE.paver_path_off.toFixed(2)};
const float PAVERS = ${SIZE.paver_path.toFixed(2)};
const float SLAB = ${fitted(SIZE.road_slab).toFixed(4)};            // a concrete road's slabs, joint to joint along it

// The sun on the ground, as the field has it (COMMON's groundSun), but with the spots of light under a tree drawn
// from two layers of noise laid askew: the field's own repeat every 2.7 m, which from the air shows as a weave.
float sunOn(vec2 xz) {
  vec2 p = (xz - uWindScroll * 2.6) / 3400.0;
  float c = texture(tNoiseHi, p).b * 0.7 + texture(tNoiseHi, p * 2.7 + 0.19).a * 0.3;
  float open = 1.0 - uCloudShade * smoothstep(0.47, 0.6, c);
  float tree = texture(tShade, extentUv(xz)).r;
  if (tree > 0.004) {
    vec2 askew = vec2(xz.x * 0.8 + xz.y * 0.6, xz.y * 0.8 - xz.x * 0.6);
    float s = texture(tNoise, xz / 2.7 + uTime * vec2(0.011, 0.008)).g * 0.45 + texture(tNoise, askew / 4.3 - uTime * vec2(0.013, 0.017)).a * 0.35 + texture(tNoise, askew.yx / 31.0).r * 0.2;
    float spot = mix(smoothstep(0.52, 0.62, s), 0.3, smoothstep(50.0, 150.0, distance(xz, uCamPos.xz)));
    open *= 1.0 - tree * (0.88 - 0.8 * spot);
  }
  return resolveSun(vec3(xz.x,.017,xz.y), open * (1.0 - builtShade(xz))) * walkerShade(xz);
}

// how much of a pixel a band from a to b of some measure covers, where the measure changes by w across the pixel
float band(float x, float a, float b, float w) {
  return clamp((x - a) / w + 0.5, 0.0, 1.0) * clamp((b - x) / w + 0.5, 0.0, 1.0);
}

// the joints of a paving laid in squares of one unit: 1 on a joint, seen only while a square is more than a few pixels
float joints(vec2 p, float w) {
  vec2 j = abs(fract(p) - 0.5);
  return (1.0 - smoothstep(0.08, 0.3, w)) * max(1.0 - smoothstep(0.455, 0.475, j.x), 1.0 - smoothstep(0.455, 0.475, j.y));
}

void main() {
  vec2 uv = extentUv(vWorld.xz);
  ${poolOpening}
  vec4 road = texture(tRoad, uv);
  vec4 what = texture(tRoadKind, uv);
  vec4 surface = texture(tSurface, uv);
  float edge = road.r;
  float mid = length(road.gb);
  vec2 atGate=gateLocal(vWorld.xz);
  int kind = int(what.r * 255.0 + 0.5);
  int beside = int(what.g * 255.0 + 0.5);
  bool crossed = beside >= 128;
  bool gutter = (beside & ${PATH.gutter}) != 0;
  bool slabbed = (beside & ${PATH.concrete}) != 0;
  bool kerbless = (beside & ${PATH.bare}) != 0;
  int path = beside & 7;
  bool tiled = path == ${PATH.footpath} || path == ${PATH.old};
  float dist = distance(vWorld, uCamPos);
  // metres along the road, as far as the dashes need it: where in the round of one dash
  float along = fract(atan(surface.a - 0.5, surface.b - 0.5) / TAU) * DASH;
  float wEdge = max(fwidth(edge), 1e-4);
  float wAlong = max(length(vec2(dFdx(surface.b), dFdy(surface.b))) + length(vec2(dFdx(surface.a), dFdy(surface.a))), 1e-5) * 2.0 * DASH / TAU;

  // (the far lawn's strokes are measured here, before anything is left out: a pixel's neighbours must all have them)
  float sx = strokeCoord(vWorld);
  float sy = strokeCoord2(vWorld.xz);
  vec2 hq = heroAngle(vWorld);
  vec3 wStroke = vec3(fwidth(sx), fwidth(sy), 0.0);
  vec2 wHero = fwidth(hq);

  float dabs = texture(tStrokes, vWorld.xz / 6.0).r - 0.5;
  // (slow washes, from two sizes of the same noise laid across each other so that neither is seen to repeat)
  float wash = texture(tNoise, vWorld.xz / 83.0).r * 0.6 + texture(tNoise, vWorld.zx / 29.0 + 0.37).b * 0.4 - 0.5;
  float fine = texture(tNoise, vWorld.xz / 7.3).g * 0.6 + texture(tNoise, vWorld.zx / 3.1 + 0.61).a * 0.4 - 0.5;
  float kerb = (kind == 1 || kind == 2) && !kerbless ? KERB : 0.0;
  float crisp = 0.0;   // 1 where something is drawn that the paint finish should leave sharp
  float athletic = 0.;
  vec3 paint;

  if (edge < 0.0 && kind != 4 && slabbed) {
    // a road cast in concrete: slabs half the road wide, a tarred joint down the middle and one across at every
    // slab's end, each slab a little its own grey, dirt along its edges and rust-brown stains where water stands
    float slab = floor(along / SLAB) + 2.0 * step(0.0, road.g * 0.7 + road.b);
    paint = ${glsl('concrete_road')} * (0.94 + 0.12 * hash12(vec2(slab, 3.0))) * (1.0 + dabs * 0.1 + wash * 0.16);
    paint = mix(paint, paint * vec3(0.8, 0.74, 0.66), smoothstep(0.08, 0.3, fine + wash * 0.6) * 0.5);
    float seen = 1.0 - smoothstep(0.1, 0.5, max(wEdge, wAlong));
    float across = abs(fract(along / SLAB + 0.5) - 0.5) * SLAB;
    float joint = max(1.0 - smoothstep(0.02, 0.05, mid + fine * 0.02), 1.0 - smoothstep(0.02, 0.05, across + fine * 0.02)) * (crossed ? 0.0 : 1.0);
    paint *= 1.0 - 0.55 * joint * seen;
    paint = mix(paint, ${glsl('earth')} * 0.7, (1.0 - smoothstep(0.05, 0.5 + 0.5 * (wash + 0.5), -edge)) * 0.5);
    crisp = joint * seen;
  } else if (edge < 0.0 && kind != 4) {
    // asphalt: worn to a pale grey, darker where it was relaid, and along the kerb either a strip of concrete
    // (the main road's gutter) or the dust that lies there
    float mended = smoothstep(0.6, 0.63, texture(tNoise, vWorld.xz / 131.0 + 0.3).b * 0.55 + texture(tNoise, vWorld.zx / 37.0 + 0.11).g * 0.45);
    paint = mix(${glsl('asphalt')}, ${glsl('asphalt_new')}, mended) * (1.0 + dabs * 0.12 + wash * 0.12);
    if (gutter) paint = mix(paint, ${glsl('gutter')} * (1.0 + dabs * 0.2 + fine * 0.2), 1.0 - smoothstep(GUTTER - 0.05, GUTTER + 0.03, -edge + fine * 0.08));
    else paint = mix(paint, ${glsl('earth')} * 0.75, (1.0 - smoothstep(0.05, 0.6 + 0.5 * (wash + 0.5), -edge)) * (0.3 + 0.4 * step(2.5, float(kind))));
    if (kind == 3) paint = mix(paint, ${glsl('gutter')} * 0.72, 0.3 + 0.3 * smoothstep(-0.1, 0.2, wash));
    if (kind == 1) {
      // a white line down each side and dashes down the middle
      float in_ = gutter ? LINE_IN : 0.31;
      float line = kerbless ? 0.0 : band(-edge, in_ - EDGE_LINE, in_, wEdge);
      float dash = band(mid, -1.0, CENTRE_LINE * 0.5, max(fwidth(mid), 1e-4)) * band(along, 0.0, DASH_ON, wAlong) * (crossed ? 0.0 : 1.0);
      // Keep the flared entrance to the gate clear of the last sliver
      // of a lane marking clipped by the edge of the apron.
      float entrance=(1.-smoothstep(8.,11.,abs(atGate.x)))*(1.-smoothstep(2.,3.3,abs(atGate.y-26.)));
      line = max(line, dash) * (0.82 + 0.3 * fine)*(1.-entrance);
      paint = mix(paint, ${glsl('line')}, clamp(line, 0.0, 1.0));
      crisp = line;
    }
  } else if (edge < 0.0) {
    // a track: two ruts in earth, grass coming back between them
    paint = ${glsl('earth')} * 0.85 * (1.0 + dabs * 0.2 + wash * 0.2);
    paint = mix(paint, ${glsl('lawn_thin')}, smoothstep(0.1, 0.3, fine) * (1.0 - smoothstep(0.2, 0.5, mid)) * 0.7);
  } else if (edge < kerb) {
    // the kerb: blocks black and white by turns, the white gone grey and the black gone brown
    float block = fract(along / KERB_PAIR);
    float white = band(block, 0.0, 0.5, wAlong / KERB_PAIR);
    // (too far off to tell the blocks apart, it is the grey of both)
    white = mix(white, 0.5, smoothstep(0.35, 0.8, wAlong / KERB_PAIR));
    paint = mix(${glsl('kerb_black')}, ${glsl('kerb_white')}, white) * (1.0 + dabs * 0.2 + fine * 0.3);
    // its top catches the light and its face is in shade: the road side is drawn a shade darker
    paint *= 0.72 + 0.28 * smoothstep(0.06, 0.12, edge);
    crisp = 1.0;
  } else if (tiled && edge < kerb + FOOTPATH) {
    // the footpath: panels of pale tiles, a red border down both edges and across between panels, and in the
    // middle of each panel five red tiles set as on a die. Further from the gate the same, weathered grey.
    float across = edge - kerb;
    bool old = path == ${PATH.old};
    vec3 tile = old ? ${glsl('tile_old')} : ${glsl('tile')};
    vec3 red = old ? mix(${glsl('tile_red')}, ${glsl('tile_old')}, 0.6) : ${glsl('tile_red')};
    paint = tile * (1.0 + dabs * 0.12 + wash * 0.12);
    vec2 at = vec2(across, along) / TILE;
    float seen = 1.0 - smoothstep(0.08, 0.3, max(wEdge, wAlong));
    paint *= 1.0 - 0.18 * joints(at, max(wEdge, wAlong));
    paint *= 0.94 + 0.12 * hash12(floor(at) + 3.0);
    float inPanel = mod(along, PANEL);
    vec2 die = vec2(across - FOOTPATH * 0.5, inPanel - PANEL * 0.5) / TILE + 1.5;
    if (die.x > 0.0 && die.x < 3.0 && die.y > 0.0 && die.y < 3.0 && mod(floor(die.x) + floor(die.y), 2.0) < 0.5) paint = mix(paint, red, seen);
    float border = max(max(band(across, 0.0, BORDER, wEdge), band(across, FOOTPATH - BORDER, FOOTPATH, wEdge)), band(abs(inPanel - PANEL * 0.5), PANEL * 0.5 - BORDER * 0.5, PANEL, wAlong));
    paint = mix(paint, red * (1.0 + dabs * 0.2), border);
    // dirt lies in from its outer edge
    paint = mix(paint, ${glsl('earth')} * 0.7, smoothstep(0.4, 0.75, texture(tNoise, vWorld.xz / 3.3).a + 0.3 * across / FOOTPATH - 0.2) * 0.4);
    crisp = seen;
  } else if (path == ${PATH.pavers} && edge > kerb + PAVERS_OFF && edge < kerb + PAVERS_OFF + PAVERS) {
    // the paver path: grey concrete blocks, a hand long and half as wide, a line of them on edge down each side
    float across = edge - kerb - PAVERS_OFF;
    paint = ${glsl('paver')} * (1.0 + dabs * 0.14 + wash * 0.14);
    vec2 at = vec2(along / 0.2, across / 0.1);
    at.x += 0.5 * mod(floor(at.y), 2.0);
    paint *= 1.0 - 0.16 * joints(at, max(wEdge / 0.1, wAlong / 0.2));
    paint *= 0.92 + 0.16 * hash12(floor(at) + 7.0);
    paint *= 1.0 - 0.2 * max(band(across, 0.0, 0.1, wEdge), band(across, PAVERS - 0.1, PAVERS, wEdge));
    paint = mix(paint, ${glsl('earth')} * 0.7, smoothstep(0.45, 0.8, texture(tNoise, vWorld.xz / 3.3).a + 0.25 * abs(across / PAVERS - 0.5)) * 0.4);
    crisp = 1.0 - smoothstep(0.08, 0.3, max(wEdge, wAlong));
  } else if (surface.g > 0.5) {
    // a pond: the sky lying in dark green water, lighter at the bank where the bottom shows
    vec3 deep = mix(vec3(0.05, 0.11, 0.09) + uSkyColor * 0.34,vec3(.047,.146,.082),uRealism);
    paint = mix(vec3(0.24, 0.27, 0.16), deep, smoothstep(0.5, 0.95, surface.g + wash * 0.2));
    // a breath of wind on it, in a few long pale strokes
    paint *= 1.0 + 0.12 * smoothstep(0.16, 0.2, texture(tNoise, vWorld.xz / vec2(190.0, 23.0) + uTime * 0.002).r - 0.5);
  } else {
    // bare earth, its edge ragged; where there is none, the grass is left to show
    float bare = surface.r + (texture(tStrokes, vWorld.xz / 9.0).r - 0.5) * 0.35 + fine * 0.2;
    if (bare < 0.5) discard;
    // pale sandy earth in the open; under trees darker, with their fallen leaves on it
    float under = clamp(surface.g / 0.4, 0.0, 1.0);
    paint = mix(${glsl('earth')}, ${glsl('earth_tree')}, smoothstep(0.25, 0.7, under + fine * 0.5)) * (1.0 + dabs * 0.22 + wash * 0.3);
    // thin dry grass on it, in patches, and green coming in at its edge
    paint = mix(paint, ${glsl('lawn_dry')} * 0.8, smoothstep(0.02, 0.14, fine) * 0.4 * (1.0 - under));
    paint = mix(paint, ${glsl('lawn_thin')}, (1.0 - smoothstep(0.5, 0.62, bare)) * 0.6);
    // The playing fields exclude tall grass across their entire padding.
    // Only the walkers' trails inside that margin are worn through to soil.
    vec2 a=vWorld.xz;
    if(a.x> -70.&&a.x<129.&&a.y> -354.&&a.y< -162.&&edge>3.){
      vec2 fringe=abs(a-vec2(66.,-251.))-vec2(53.,81.);
      float track=length((a-vec2(-14.5,-256.))/vec2(48.,87.));
      athletic=1.-smoothstep(0.,1.,min(max(fringe.x*.1,fringe.y*.125),10.*(track-1.)));
      if(athletic>0.){
        vec2 curl=texture(tNoise,a*.0112).ga-.5;
        vec2 scuff=a+curl*6.81;
        float chips=texture(tNoise,scuff*.85).g;
        float patches=pitchPatches(scuff,curl,chips);
        vec3 margin=sportsMargin(a,curl,patches,chips,fine);
        // A third, faded H stands just beyond the oval near the middle
        // mast. Its left edge disappears into the surrounding grass.
        vec2 h=a-vec2(39.9,-259.2);
        if(dot(h,h)<8.){
          h=abs(h+.081*vec2(h.y,-h.x));
          float bars=max(abs(h.x-1.09)-.271,h.y-1.83);
          float bridge=max(h.x-1.13,h.y-.249);
          float paintH=1.-smoothstep(-.087,.136,min(bars,bridge)+fine*.178);
          margin=mix(margin,vec3(.68,.65,.554),paintH*(.29+.47*patches));
        }
        margin*=1.+.24*fine+.27*(patches-.5)-.25*uWet;
        paint=mix(paint,mix(margin,vec3(.8,.84,.9),uSnow),athletic);
        crisp=athletic;
      }
    }
  }
  // where a wall meets the ground: a dark seam, widest where damp and dirt gather, and the ground stained out from it
  float foot = road.a + fine * 0.25;
  paint *= 1.0 - 0.5 * (1.0 - smoothstep(0.05, 0.4, foot)) - 0.18 * (1.0 - smoothstep(0.3, 1.5, foot));
  // Fractional aggregate, modified by the tilt of the sun. Independent
  // spatial frequencies break up repetitive cracks and the firefly-like
  // sparkle caused by subpixel specular normals.
  float lit=sunOn(vWorld.xz);
  vec3 base=paint;
  vec3 extra = vec3(0.);
  float water=0.,grain=0.;
  bool asphalt = !slabbed && kind!=4 && edge<0.;
  float tyre=0.;
  if(asphalt&&!crossed&&dist<78.){
    // The distance field changes owner at a junction. Let the tracks
    // break up here instead of following its sharp bisector.
    float crossing=(1.-smoothstep(9.,18.,abs(atGate.x)))*smoothstep(15.,23.,atGate.y)*(1.-smoothstep(31.,39.,atGate.y));
    tyre=wheelTrack(vWorld.xz,mid,1.9,wash,fine,dist)*smoothstep(.11,.76,-edge)*(1.-crisp)*(1.-crossing);
  }
  vec3 lamps=lampsAt(vWorld.xz,0.);
  if (edge<kerb+2.2 && uRealism>.001 && dist<165.) {
    vec2 uvA=(vWorld.xz+vec2(wash,fine)*.35)/4.5;
    vec2 uvC=vec2(vWorld.x*.91+vWorld.z*.414, vWorld.z*.91-vWorld.x*.414)/6.1;
    vec2 rough=texture(tRoughness,asphalt ? uvA : uvC).rg;
    float r=asphalt?rough.r:rough.g;
    float gutterPool=gutter&&asphalt?1.-smoothstep(.12,.65,abs(edge+.34)):0.;
    float wet=rainFilm(vWorld.xz,asphalt?r:r+.135,wash,fine,dist,tyre+.92*gutterPool);
    water=wet*(1.-.72*crisp)*(asphalt?1.:.54);
    vec3 samp = asphalt ? texture(tAsphalt,uvA).rgb : texture(tPaving,uvC).rgb;
    grain=clamp(asphalt ? samp.b*4.365 : samp.b*2.38, .34,1.84)-1.;
    if(uCastInk<1.){
      float near=1.-smoothstep(55.,165.,dist);
      float aged = asphalt ? 1. : .27+.65*smoothstep(-.1,.18,wash);
      paint*=1.+grain*near*uRealism*aged;
      float grit=texture(tAsphalt,vWorld.xz/1.8).b*4.365;
      paint*=1.+.24*(grit-1.)*near*uRealism;
      if (asphalt) {
        paint *= mix(vec3(1.),vec3(.78,.77,.73),uRealism);
        paint*=1.-.085*tyre;
      }
      extra=wetRoad(vWorld,paint,samp.rg*2.-1.,r,near*uRealism,lit,water,lamps);
    }
  } else if (uCastInk<1. && surface.g<.5 && dist<100. && uRealism>0.) {
    float detail=clamp(texture(tDirt, vWorld.xz/3.).r*4.7,.51,1.45);
    paint *= mix(1.,detail,uRealism*(.74-.46*athletic)*(1.-smoothstep(17.,95.,dist)));
  }
  vec3 col=vec3(0.);
  if(uCastInk<1.)col=paint*(indirectLight(vWorld,lit,meadowLight(lit))+lamps)+extra;
  if(uCastInk>.0){
    if(asphalt)base*=1.-.083*tyre;
    if(edge>=0. && edge<kerb){
      float chip=smoothstep(.07,.28,dabs+.32*fine);
      base*=1.-.29*(1.-smoothstep(.0,.039,edge));
      base+=vec3(.115,.098,.074)*chip*(1.-smoothstep(.028,.062,edge));
    }
    vec3 ink=paintedStreet(vWorld,base,lamps,lit,asphalt?1.:0.,crisp,wash,fine,water,grain);
    col=mix(col,ink,uCastInk);
  }
  if(uSnow>0. && surface.g<.5){
    float kerbstone=step(0.,edge)*(1.-step(kerb,edge));
    col=snowRoad(vWorld,col,lamps,lit,crisp,tyre,wash,fine,grain,dist,kerbstone);
  }
  // A continuous reflectivity mask in an otherwise unused alpha band.
  float mat=roadMask(water,dist,crisp);
  outC = vec4(applyFog(col, vWorld),mat);
}
`;

/** The road field as textures: the distances at 16 bits, read smoothly; the kinds as they are; earth, water and the dash's turn. */
function textures({grid,half=null,kinds=null,surface=null}) {
  const N=EXTENT;
  if(!grid){
    for (let k=0;k<N*N;k++) {
      surface[k*4]=earth[k];
      surface[k*4+1]=land[k]===LAND.water ? 255 : Math.round(litter[k]*.4);
    }
    retainTerrain(kinds,surface);
  }
  const tRoad = new THREE.DataTexture(half, N, N, THREE.RGBAFormat, THREE.HalfFloatType);
  tRoad.minFilter = tRoad.magFilter = THREE.LinearFilter;
  const tRoadKind = new THREE.DataTexture(kinds, N, N, THREE.RGFormat, THREE.UnsignedByteType);
  tRoadKind.minFilter = tRoadKind.magFilter = THREE.NearestFilter;
  tRoadKind.unpackAlignment = 1;
  const tSurface = new THREE.DataTexture(surface, N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
  tSurface.minFilter = tSurface.magFilter = THREE.LinearFilter;
  if(grid){
    uploadFrom(tRoad,()=>distances(grid));
    uploadFrom(tRoadKind,()=>classes(grid));
    uploadFrom(tSurface,()=>pavement(grid,earth,litter,land,LAND.water));
  }
  for (const t of [tRoad, tRoadKind, tSurface]) t.needsUpdate = true;
  return { tRoad: { value: tRoad }, tRoadKind: { value: tRoadKind }, tSurface: { value: tSurface } };
}

export async function createRoads(field) {
  const materials=roadMaps(field); // Available to all builders before yielding to the worker.
  // Use the surveyed gate frame for the lanes around its central
  // island, where the road field blends into the public intersection.
  const gate=fixtures.things.find(t=>t.kind==='gate');
  const angle=Math.PI-gate.turn*Math.PI/180;
  field.uniforms.uGateApproach={value:new THREE.Vector4(gate.x,gate.z,Math.cos(angle),Math.sin(angle))};
  const maps=textures(await roadBuffers());
  const material = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: vertex,
    fragmentShader: fragment,
    uniforms: { ...field.uniforms, ...maps, ...materials },
    // it lies in the ground's own plane, and is drawn as if a hair above it
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -8,
  });
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(EXTENT, EXTENT), material);
  sheet.rotation.x = -Math.PI / 2;
  sheet.position.set(CENTRE[0], 0, CENTRE[1]);
  sheet.frustumCulled = false;
  return sheet;
}
