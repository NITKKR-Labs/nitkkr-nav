// The campus's red brick and cream, which is most of where it teaches: walls of brick-red painted brick between
// piers a bay apart, a cream concrete band at every floor that is the sunshade of the windows under it, ribbons of
// steel windows with a cooler on every third ledge, a tall cream fascia under a flat roof, and grime down from
// every ledge. Raised from any footprint, courtyards left open, as plain.js raises one.
//
// What a building of this kind is told, all of it optional, in its entry (data/overrides.json):
//
//   levels   storeys (2)                       storey   metres to a storey (3.6)
//   bay      metres from pier to pier (3.5)    fins     how far the piers and the bands stand out of the wall, m (0:
//   fascia   the band under the roof, m (1)             they are painted flat on it)
//   wash     'brick' red piers and red under the windows, 'cream' the same wall in cream, 'grid' red panels with a
//            window each in a cream frame, 'blank' a workshop's wall: brick, a high window here and there
//   roof     'flat' screed behind a parapet, 'solar' the same under rows of panels, 'metal' a ribbed sheet lid,
//            'sawtooth' a workshop's north lights: blue sheet falling away from a row of upright glass, `pitch`
//            metres from one row to the next (5.6)
//   faces    which way the building looks, degrees clockwise from north (0): its north lights and its porch face it
//   open     true for a covered way: a slab on posts, `height` metres up (3), nothing between the posts
//   porch    true for an open part that is the way in: no posts, a wedge of a wall under its front and the name
//            boards on it, lettered from the sheet the campus's signs share (things/signs.js). It is walked under:
//            its ground is handed to main.js as `userData.open`, and the wedge and the wall behind it, which the
//            outline does not know for a wall, as `userData.solids`
//   colour   the brick, '#rrggbb'
//   parts    [{ zone: [[x, z], ...], ...any of the above }]: where one footprint is several buildings run together,
//            each convex `zone` of ground (campus metres) is built its own way and the rest as the entry says.
//            Where two parts of different heights meet, the taller gets a wall. The first zone a place is in has
//            it. (A part's `what` is a word for whoever reads the file.)
//   grounds  { paved: [ring, ...], lawns: [ring, ...], mast: { at: [x, z], height, flag: [long, high] } }: the
//            court in front of it in concrete slabs, the lawns kept inside a brick kerb, the flag. map.js reads
//            the same rings to keep grass off the paving and the wood off the lawn.
import * as THREE from 'three';
import { COMMON } from '../../lib/index.js';
import { materialResponse } from '../../experience/materials.js';
import { turning } from '../map.js';
import { maker } from '../things/paint.js';
import { inset } from './plain.js';
import { academicLinks } from './academic-links.js';
import { electricalElevation } from './electrical.js';
import { WEAR } from './wear.js';

const PLINTH = 0.45;
const PARAPET = 0.6;
const THICK = 0.24;
const PIER = 0.56;
const SLAB = 0.3;
const BRICK = [0.53, 0.135, 0.115];
const CREAM = [0.88, 0.72, 0.6];
const BLUE = [0.35, 0.59, 0.85];
const WASH = { brick: 0, cream: 1, grid: 2, blank: 3 };
// what a face is: the shader paints each its own way
const PART = { wall: 0, roof: 1, cream: 2, brick: 3, solar: 4, sheet: 5, glass: 6, paving: 7, flag: 9 };

const vertex = /* glsl */ `
${COMMON}
in vec2 aAt;     // metres along the face and up it
in vec3 aRun;    // the face's whole length, its top, and what the face is (PART)
in vec4 aStyle;  // a wall's storey, bay, wash and how far its piers stand out; other faces use it as they like
in vec3 aPaint;
in float aCell;  // a number of the building's own, 0 to 1
out vec3 vWorld;
out vec3 vNormal;
out vec2 vAt;
out vec3 vRun;
out vec4 vStyle;
out vec3 vPaint;
flat out float vCell;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vNormal = normal;
  if (aRun.z > 8.5) {
    // the flag: every corner is given at the mast, and flies from it down the wind
    vec2 across = vec2(-uWind.y, uWind.x);
    w.xz += uWind.xy * aAt.x + across * sin(aAt.x * 1.1 - uTime * 4.0) * 0.07 * aAt.x;
    w.y -= 0.014 * aAt.x * aAt.x;
    vNormal = vec3(across.x, 0.0, across.y);
  }
  vWorld = w.xyz;
  vAt = aAt;
  vRun = aRun;
  vStyle = aStyle;
  vPaint = aPaint;
  vCell = aCell;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const fragment = /* glsl */ `
${COMMON}
${WEAR}
${materialResponse}
layout(location = 0) out vec4 outC;
in vec3 vWorld;
in vec3 vNormal;
in vec2 vAt;
in vec3 vRun;
in vec4 vStyle;
in vec3 vPaint;
flat in float vCell;
const float PLINTH = ${PLINTH.toFixed(2)};
const vec3 CREAM = vec3(${CREAM.join(', ')});
const vec3 SOOT = vec3(0.5, 0.46, 0.44);

void main() {
  vec3 N = normalize(vNormal);
  // (a thin thing is seen from both sides: its face is whichever looks at the eye)
  float back = step(0.0, dot(N, vWorld - uCamPos));
  N *= 1.0 - 2.0 * back;
  float part = floor(vRun.z + 0.5);
  float px = max(fwidth(vAt.x), fwidth(vAt.y));
  float dabs = texture(tStrokes, vAt / 6.0 + vCell * 3.7).r - 0.5;
  float wash = texture(tNoise, vAt * vec2(0.09, 0.13) + vCell * 5.0).r - 0.5;
  float patches = texture(tNoise, vAt * vec2(0.06, 0.05) + vCell * 2.0 + 0.4).b;
  float grain = texture(tNoise, vAt * vec2(0.3, 0.21)).a;
  // Broken mineral runs following the down-slope. Vary the phase with
  // larger patches so the narrow streaks never repeat across a fascia.
  float runs=texture(tNoise,vec2(vAt.x*1.21+vCell*9.+wash*.46,vAt.y*.045+patches*.22)).g;
  runs=.59*runs+.29*patches+.12*grain;
  // (for a roof or a court, wider than the noise is: two sizes of it laid across each other, so neither is seen to repeat)
  float stains = texture(tNoise, vAt / 71.0 + vCell).r * 0.6 + texture(tNoise, vAt.yx / 23.0 + 0.37).b * 0.4;
  float turned = dot(N, uSunDir);
  // (the sun as it reaches this place: under cloud, in a tree's shade or a building's it does not: ../shade.js)
  float lit = smoothstep(0.02, 0.14, turned) * sunAt(vWorld);
  vec3 paint = vPaint;
  vec3 response=PBR_CAST_PLASTER;
  float deep = 0.0;   // how far out of the sky's light as well as the sun's
  vec4 shine = vec4(0.0);   // what shines by itself after dark, and how much of the place it takes

  if (part == 0.0) {
    float length = vRun.x;
    float top = vRun.y;
    float S = vStyle.x;
    float D = vStyle.w;
    float tone = floor(vStyle.z + 0.5);
    // (the brick's courses, and the foot of the wall further down, are as every wall on the campus has them: wear.js)
    vec3 brick = wearBrick(vPaint * (1.0 + dabs * 0.16 + wash * 0.26), vAt, vCell, px, N);
    vec3 cream = CREAM * (0.96 + 0.08 * vCell) * (1.0 + dabs * 0.12 + wash * 0.2);
    float bays = max(1.0, floor(length / vStyle.y + 0.5));
    float bay = length / bays;
    float bx = (fract(vAt.x / bay) - 0.5) * bay;
    float sy = (vAt.y - PLINTH) / S;
    float n = fract(sy);
    // (a wall too short for a bay is brick and bands, nothing more)
    float bayed = step(2.6, length);
    float walled = step(0.0, sy) * step(vAt.y, top);
    float who = hash12(vec2(floor(vAt.x / bay) + vCell * 91.0, floor(sy)));
    float pier = step(bay * 0.5 - ${(PIER / 2).toFixed(2)}, abs(bx)) * bayed;
    // what a bay is made of, a storey at a time and from the floor up: brick to the sill, a tall light, the ledge
    // the coolers sit on, a low light, and the cream band that shades the storey below from the one above
    vec3 under = brick;
    vec3 post = brick * 0.95;
    float glass = 0.0;
    float band = 0.0;
    float ledge = 0.0;
    if (tone < 1.5) {
      glass = (step(0.26, n) * step(n, 0.57) + step(0.6, n) * step(n, 0.81)) * (1.0 - pier);
      ledge = step(0.57, n) * step(n, 0.6) * (1.0 - pier);
      band = step(0.81, n);
      if (tone > 0.5) {
        under = cream * 0.95;
        post = cream;
      }
    } else if (tone < 2.5) {
      // red panels in a cream frame, a window in the middle of each
      glass = step(abs(bx), 0.6) * step(0.36, n) * step(n, 0.7);
      band = step(0.84, n);
      post = cream;
      pier = step(bay * 0.5 - 0.45, abs(bx)) * bayed;
    } else {
      // a workshop: brick to the eaves, a high window in some bays and a door in a few
      glass = step(0.5, who) * step(abs(bx), 1.0) * step(0.62, n) * step(n, 0.84) + step(who, 0.1) * step(abs(bx), 0.9) * step(n, 0.52) * step(sy, 1.0);
      pier *= 0.35;
    }
    glass *= bayed * walled;
    ledge *= bayed * walled;
    band *= walled;
    paint = mix(under, post, pier);
    paint = mix(paint, cream, max(band * (1.0 - pier * step(tone, 0.5)), ledge));
    // a light: small panes in steel bars, dusty, darker towards the sill; one in four papered over or whitened, a
    // few open on the dark room; a curtain half drawn behind some; a cooler on the ledge of every third bay
    float each = hash12(vec2(floor(bx / 0.5) + floor(vAt.x / bay) * 7.0, floor(sy * 6.0) + vCell * 37.0));
    vec3 pane = mix(vec3(.07,.105,.148),vec3(.195,.338,.468),smoothstep(.21,.83,n));
    pane = mix(pane, vec3(0.5, 0.45, 0.36), step(0.58, who) * step(n, 0.57) * step(fract(bx / 1.3 + who * 5.0), 0.45) * 0.7);
    pane = mix(pane, each > 0.95 ? vec3(0.03, 0.035, 0.05) : vec3(0.5, 0.52, 0.5), step(0.8, each) * 0.7);
    float bars = max(1.0 - smoothstep(0.012, 0.03, abs(fract(bx / 0.5) - 0.5) * 0.5), 1.0 - smoothstep(0.012, 0.03, abs(fract(sy * 6.0) - 0.5) * S / 6.0));
    if(glass>.5) pane=oldGlass(pane,vec2(bx,n*S),vec2(.5,S/6.),N,normalize(uCamPos-vWorld),px,1.);
    float mullion=bars*(1.-smoothstep(.03,.12,px));
    response=mix(PBR_FIRED_BRICK,PBR_CAST_PLASTER,max(band,ledge));
    response=mix(response,mix(PBR_GLASS,PBR_ENAMEL,mullion),glass);
    pane = mix(pane, vec3(0.56, 0.56, 0.52), mullion);
    paint = mix(paint, pane, glass);
    // After dark the teaching blocks are shut: a light left on in a room here and there, and the stairs, where
    // the tubes burn all night, one bay in fourteen lit from the ground to the roof. The bars stand dark against it.
    vec4 room = roomLight(vec2(floor(vAt.x / bay) + vCell * 91.0, floor(sy)), 0.06, 0.03);
    float stairs = step(0.93, hash12(vec2(floor(vAt.x / bay) + vCell * 57.0, 3.0))) * lampsOn();
    shine = vec4(mix(room.rgb, vec3(0.78, 0.93, 1.0) * 0.8 / uEye, step(room.a, 0.5) * step(0.001, stairs)) * (1.0 - 0.75 * bars * (1.0 - smoothstep(0.03, 0.12, px))) * (0.7 + 0.3 * smoothstep(0.2, 0.85, n)), max(room.a, stairs) * glass * (1.0 - 0.55 * smoothstep(0.7, 1.8, px)));
    vec2 unitAt=vec2(bx-(who-.8)*2.4+.4,(n-.6)*S);
    float cooler=step(.62,who)*step(abs(unitAt.x-.4),.4)*step(abs(unitAt.y-.25),.25)*
      step(tone,1.5)*(1.-pier)*walled*bayed*(1.-smoothstep(.15,.4,px));
    if(cooler>0.) {
      paint=mix(paint,condenser(vec3(.8,.81,.78),unitAt,px),cooler);
      response=PBR_ENAMEL;
      shine.a*=1.-cooler;
    }
    // what stands out of the wall throws its shadow on it: a pier to the side away from the sun, a band downwards
    float facing = max(dot(N, uSunDir), 0.15);
    float along = dot(uSunDir, vec3(-N.z, 0.0, N.x)) / facing;
    float out_ = max(D, 0.12);
    float drop = clamp(out_ * 0.8 * uSunDir.y / facing, 0.12, 1.6);
    float shaded = step((0.81 - n) * S, drop) * step(n, 0.81) * step(tone, 1.5);
    shaded = max(shaded, step(bay * 0.5 - ${(PIER / 2).toFixed(2)} - bx * sign(along), min(out_ * abs(along), bay * 0.7)) * (1.0 - pier) * bayed);
    lit *= 1.0 - shaded * walled * step(0.01, D);
    // (painted flat, the same shadows are a darker stroke, whatever the sun)
    paint *= 1.0 - 0.3 * shaded * walled * (1.0 - step(0.01, D)) * step(tone, 2.5);
    // (in between the piers the wall is always a little out of the sky's light)
    deep = 0.35 * walled * step(0.01, D) * (1.0 - band);
    // each bay of each storey a touch its own tone, as walls painted a stretch at a time are
    paint *= 0.95 + 0.1 * who;
    // rain off every band: streaks down the band itself and down the brick under each sill, a drip under a cooler
    paint = mix(paint, paint * SOOT, band * smoothstep(.46,.69,runs)*(.21+.45*grain));
    paint = mix(paint, paint * SOOT, step(n, 0.26) * (1.0 - glass) * walled * smoothstep(.39,.68,runs) * (.26+.36*n/.26) * (.5+grain));
    // and the damp that stands in the brick under the lowest sills
    paint = mix(paint, paint * vec3(0.62, 0.6, 0.55), step(sy, 0.3) * smoothstep(0.35, 0.6, patches + grain * 0.3) * 0.5);
    paint *= 1.0 - 0.3 * step(0.62, who) * step(abs(bx - (who - 0.8) * 2.4), 0.12) * step(n, 0.57) * step(0.2, n) * step(tone, 1.5) * (1.0 - smoothstep(0.1, 0.3, px));
    // far off a storey is one stroke: what its lights and its brick come to
    paint = mix(paint, mix(under, pane, 0.42) * (0.95 + 0.1 * who), smoothstep(0.7, 1.8, px) * (1.0 - band) * step(tone, 1.5));
    // the fascia and the parapet over it: cream gone grey in runs, its paint off in places
    float over = step(top, vAt.y);
    response=mix(response,PBR_CAST_PLASTER,over);
    paint = mix(paint, cream, over);
    paint = mix(paint, vec3(0.5, 0.48, 0.45) * (1.0 + dabs * 0.2), over * smoothstep(0.52, 0.66, patches + grain * 0.25) * 0.6);
    paint = mix(paint, paint * SOOT, over*smoothstep(.46,.73,runs)*(.27+.39*grain));
    paint *= 1.0 - 0.3 * step(top - 0.3, vAt.y) * step(vAt.y, top) * step(D, 0.01);
    // a dark line down each corner
    paint *= 1.0 - 0.25 * (1.0 - smoothstep(0.04, 0.1, min(vAt.x, length - vAt.x))) * (1.0 - smoothstep(0.05, 0.25, px));
    // a grey plinth, green-black up from the ground
    paint = mix(paint, vec3(0.36, 0.35, 0.33) * (1.0 + dabs * 0.2), step(vAt.y, PLINTH) * 0.85);
    paint = wearFoot(paint, vAt, vAt.y, vCell, px, max(-N.z, 0.0));
  } else if (part == 1.0) {
    // the roof: grey screed, black where water stands, patched in brick tile and in white
    paint = vec3(0.5, 0.48, 0.44) * (1.0 + dabs * 0.25 + wash * 0.3);
    paint = mix(paint, vec3(0.16, 0.16, 0.13), smoothstep(0.5, 0.62, stains) * 0.5);
    paint = mix(paint, vec3(0.42, 0.29, 0.24), smoothstep(0.56, 0.6, texture(tNoise, vAt * 0.031 + vCell).r) * 0.55);
    paint = mix(paint, vec3(0.7, 0.69, 0.66), smoothstep(0.66, 0.69, texture(tNoise, vAt * 0.047 + 0.3 + vCell).a) * 0.5);
  } else if (part == 2.0) {
    // painted concrete: a band, a fascia, a slab's edge, a post. Streaked from its top, its paint off in places,
    // and where it lies flat, blackened
    paint = vPaint * (1.0 + dabs * 0.14 + wash * 0.2);
    float down = vRun.y - vAt.y;
    paint = mix(paint, vec3(.5,.48,.45)*(1.+dabs*.2),smoothstep(.57,.74,patches+grain*.23)*.39);
    paint = mix(paint, paint * SOOT, smoothstep(.46,.72,runs)*(.12+.29*(1.-smoothstep(0.,1.4,down)))*(.5+grain));
    paint = mix(paint, vec3(.13,.13,.11), smoothstep(.54,.78,runs+grain*.21)*(1.-smoothstep(0.,.46,down))*.24);
    paint *= 1.0 - 0.35 * (1.0 - smoothstep(0.0, 0.1, vAt.y)) * (1.0 - smoothstep(0.03, 0.2, px));
    paint = mix(paint, vec3(0.2, 0.2, 0.17), step(0.5, abs(N.y)) * smoothstep(0.42, 0.72, patches) * 0.55);
    deep = 0.6 * step(N.y, -0.5);
  } else if (part == 3.0) {
    response=PBR_FIRED_BRICK;
    // painted brick with nothing in it: a pier, a gable, a kerb. Its courses show close to
    paint = wearBrick(vPaint * (1.0 + dabs * 0.16 + wash * 0.26), vAt, vCell, px, N);
    paint *= 0.94 + 0.1 * hash12(vec2(floor(vAt.y / 3.6), vCell * 53.0 + floor(vAt.x / 7.0)));
    paint = mix(paint, paint * SOOT, smoothstep(0.38, 0.66, runs) * (0.25 + 0.45 * smoothstep(vRun.y - 2.4, vRun.y, vAt.y)) * (0.5 + grain));
    paint = mix(paint, vec3(0.22, 0.21, 0.15), (1.0 - smoothstep(0.0, 1.5, vAt.y + wash * 1.6)) * 0.66 * step(1.0, vRun.y));
    paint = mix(paint, vec3(0.2, 0.2, 0.16), step(vRun.y, 1.0) * smoothstep(0.4, 0.7, patches + grain * 0.3) * 0.5);
  } else if (part == 4.0) {
    // solar panels: blue-black glass with the sky in it, in a silver frame, dusty
    vec2 g = vAt / vec2(1.02, 1.94);
    vec2 j = abs(fract(g) - 0.5);
    float frame=max(smoothstep(.465,.485,j.x),smoothstep(.48,.492,j.y))*(1.-smoothstep(.024,.103,px));
    response=mix(mix(PBR_GLASS,PBR_STEEL,frame),PBR_ENAMEL,back);
    paint = (vec3(0.035, 0.055, 0.12) + uSkyColor * 0.07) * (0.9 + 0.2 * hash12(floor(g) + vCell * 31.0)) * (1.0 + dabs * 0.2);
    paint = mix(solarCells(paint,g,px), vec3(.5,.52,.55),frame);
    // seen along its length it is all sky; from under, its back and the frame it stands on
    paint = mix(paint, uSkyColor * 0.45 + 0.2, smoothstep(0.6, 0.92, 1.0 - abs(dot(N, normalize(uCamPos - vWorld)))) * 0.75);
    paint = mix(paint, vec3(0.3, 0.31, 0.32), back);
    lit = max(lit, 0.25 * (1.0 - back));
  } else if (part == 5.0) {
    response=PBR_ENAMEL;
    // ribbed sheet: the ribs run down the slope, each sheet a touch its own tone, dirt lying where the water goes
    float sheet = hash12(vec2(floor(vAt.x / 1.05), vCell * 71.0 + vRun.x));
    paint = vPaint * (0.92 + 0.14 * sheet) * (1.0 + dabs * 0.1 + wash * 0.16);
    paint = mix(paint, vPaint * 1.15 + 0.05, step(0.97, sheet));
    paint *= 0.93 + 0.14 * step(0.25, abs(fract(vAt.x / 0.26) - 0.5)) * (1.0 - smoothstep(0.04, 0.14, px));
    paint *= 1.0 - 0.2 * (1.0 - smoothstep(0.02, 0.05, abs(fract(vAt.x / 1.05) - 0.5) * 1.05)) * (1.0 - smoothstep(0.05, 0.25, px));
    paint = mix(paint, vec3(0.34, 0.36, 0.34), smoothstep(0.45, 0.75, texture(tNoise, vec2(vAt.x * 0.21 + vCell, vAt.y * 0.035)).g) * 0.3);
    paint = mix(paint, vec3(0.3, 0.32, 0.3), smoothstep(vRun.y - 1.1, vRun.y, vAt.y) * 0.45);
    paint = mix(paint, vec3(0.32, 0.31, 0.3), back);
  } else if (part == 6.0) {
    // a north light: small panes in steel, some whitened and some out, brick between every six, a red sill
    float which = hash12(vec2(floor(vAt.x / 0.8), floor(vAt.y / 0.75) + vCell * 13.0));
    paint = which > 0.72 ? vec3(0.46, 0.48, 0.46) : which < 0.06 ? vec3(0.03, 0.03, 0.04) : mix(vec3(0.07, 0.09, 0.11), vec3(0.2, 0.26, 0.3), vAt.y / vRun.y * 0.6);
    vec2 j = abs(fract(vAt / vec2(0.8, 0.75)) - 0.5);
    float bars=smoothstep(.44,.47,max(j.x,j.y))*(1.-smoothstep(.04,.12,px));
    float post=step(abs(fract(vAt.x / 4.8) - .5),.045),sill=step(vAt.y,.16);
    paint = mix(paint,vec3(.42,.42,.4),bars);
    paint = mix(paint, vPaint * (1.0 + dabs * 0.2), post);
    paint = mix(paint, vec3(0.72, 0.27, 0.1), sill);
    response=mix(mix(PBR_GLASS,PBR_ENAMEL,bars),PBR_FIRED_BRICK,max(post,sill));
    paint *= 1.0 - 0.4 * step(vRun.y - 0.22, vAt.y);
  } else if (part == 7.0) {
    // a paved court: concrete slabs three metres square, their joints dark, oil and damp lying on them
    paint = vPaint * (1.0 + dabs * 0.16 + wash * 0.2);
    vec2 slab = vAt / 3.0;
    vec2 j = abs(fract(slab) - 0.5);
    // (each way's joints are lost by that way's own measure: those running from the eye are seen furthest)
    vec2 far = 1.0 - smoothstep(0.02, 0.12, fwidth(slab));
    paint *= 0.9 + 0.2 * hash12(floor(slab) + 9.0);
    float joint=max(smoothstep(.494,.499,j.x)*far.x,smoothstep(.494,.499,j.y)*far.y);
    paint *= .74-(.26+.12*uWet)*joint;
    response=mix(vec3(.6,0.,.63),PBR_CAST_PLASTER,joint);
    paint = mix(paint, vec3(0.22, 0.22, 0.2), smoothstep(0.5, 0.62, stains) * 0.5);
    paint = mix(paint, vec3(0.62, 0.6, 0.55), smoothstep(0.6, 0.75, texture(tNoise, vAt * 0.021 + 0.7).g) * 0.4);
    paint = mix(paint, vec3(0.2, 0.24, 0.13), smoothstep(0.66, 0.8, texture(tNoise, vAt * 0.043 + 0.2).r + grain * 0.2) * 0.4);
  } else {
    // the flag: saffron, white with the wheel, green, its folds lighter and darker down its length
    float y = vAt.y / vRun.y;
    paint = y > 0.667 ? vec3(0.95, 0.42, 0.06) : y > 0.333 ? vec3(0.9, 0.9, 0.88) : vec3(0.04, 0.36, 0.1);
    float r = distance(vAt, vec2(vRun.x * 0.5, vRun.y * 0.5)) / (vRun.y / 6.0);
    paint = mix(paint, vec3(0.05, 0.07, 0.4), step(abs(r - 0.82), 0.14));
    paint *= 0.84 + 0.2 * sin(vAt.x * 1.1 - uTime * 4.0 + 1.2);
    // (cloth lets the sun through)
    response=vec3(0.);
    lit = max(lit, 0.55);
  }

  // sunlight a little warm, shade the sky's grey-blue; under a band or a slab the shade is deeper and warmer:
  // what light is there has come up off the wall
  vec3 sun = uSunColor * 0.42 + uSkyColor * 0.3;
  vec3 sky = mix(uSkyColor, vec3(dot(uSkyColor, vec3(0.333))), 0.55) * vec3(0.84, 0.9, 0.96) + 0.12;
  vec3 under_ = sky * vec3(0.62, 0.5, 0.46) * (1.0 - 0.45 * deep) + uSunColor * vec3(0.05, 0.035, 0.025) * deep;
  sky = mix(sky, under_, deep);
  // (lamplight is read a step out from the face: the map's texel under a wall is the wall's)
  vec3 col = paint * (facadeLight(vWorld,N,lit,sky,sun) + lampsAt(vWorld.xz + N.xz * 0.6, vWorld.y));
  col=pbrFinish(col,paint,N,vWorld,vAt,response,lit);
  float coverage=.4;
  if(part==7. && uWet>.025 && N.y>.98)
    coverage=pbrPaving(col,vWorld,.5+wash+.185*dabs+.36*(grain-.5),px,response.x);
  outC = vec4(applyFog(mix(col, shine.rgb, shine.a), vWorld),coverage);
}
`;

const dot = (p, d) => p[0] * d[0] + p[1] * d[1];

/** Collects flat faces. `look` and `paint` are what the next ones carry until set again. */
function collector(cell) {
  const pos = [],index = [];
  const nor = [];
  const at = [];
  const run = [];
  const look = [];
  const paint = [];
  const m = {
    style: [0, 0, 0, 0],
    colour: [1, 1, 1],
    /** A flat face of any number of corners, each [x, y, z, along, up], round a first corner it can all be seen from. */
    face(corners, n, part, length = 0, top = 0) {
      const count=corners.length;
      if(count<3)return;
      const start=pos.length/3,c=m.colour,s=m.style;
      for(let i=1;i+1<count;i++)index.push(start,start+i,start+i+1);
      for(let i=0;i<count;i++){
        const v=corners[i];
        pos.push(v[0],v[1],v[2]);
        nor.push(n[0],n[1],n[2]);at.push(v[3],v[4]);run.push(length,top,part);
        look.push(s[0],s[1],s[2],s[3]);paint.push(c[0],c[1],c[2]);
      }
    },
    /** A box standing on y0: its four sides and its top. */
    box(x0, z0, x1, z1, y0, y1, part) {
      const w = x1 - x0;
      const d = z1 - z0;
      const h = y1 - y0;
      m.face([[x0, y0, z1, 0, 0], [x1, y0, z1, w, 0], [x1, y1, z1, w, h], [x0, y1, z1, 0, h]], [0, 0, 1], part, w, h);
      m.face([[x1, y0, z0, 0, 0], [x0, y0, z0, w, 0], [x0, y1, z0, w, h], [x1, y1, z0, 0, h]], [0, 0, -1], part, w, h);
      m.face([[x1, y0, z1, 0, 0], [x1, y0, z0, d, 0], [x1, y1, z0, d, h], [x1, y1, z1, 0, h]], [1, 0, 0], part, d, h);
      m.face([[x0, y0, z0, 0, 0], [x0, y0, z1, d, 0], [x0, y1, z1, d, h], [x0, y1, z0, 0, h]], [-1, 0, 0], part, d, h);
      m.face([[x0, y1, z1, 0, 0], [x1, y1, z1, w, 0], [x1, y1, z0, w, d], [x0, y1, z0, 0, d]], [0, 1, 0], part, w, d);
    },
    build() {
      const count = pos.length / 3;
      const g = new THREE.BufferGeometry();
      g.setIndex(index);
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      g.setAttribute('aAt', new THREE.Float32BufferAttribute(at, 2));
      g.setAttribute('aRun', new THREE.Float32BufferAttribute(run, 3));
      g.setAttribute('aStyle', new THREE.Float32BufferAttribute(look, 4));
      g.setAttribute('aPaint', new THREE.Float32BufferAttribute(paint, 3));
      g.setAttribute('aCell', new THREE.Float32BufferAttribute(new Float32Array(count).fill(cell), 1));
      return g;
    },
  };
  return m;
}

/** What is left of a convex outline on one side of a line: where nx * x + nz * z is at least c. */
function keep(poly, nx, nz, c) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const da = nx * a[0] + nz * a[1] - c;
    const db = nx * b[0] + nz * b[1] - c;
    if (da >= 0) out.push(a);
    if (da >= 0 !== db >= 0) out.push([a[0] + ((b[0] - a[0]) * da) / (da - db), a[1] + ((b[1] - a[1]) * da) / (da - db)]);
  }
  return out.length > 2 && Math.abs(turning(out)) > 1e-3 ? out : [];
}

/** A convex ring as the lines that bound it, [nx, nz, c] each: inside is where nx * x + nz * z is at least c. */
function sidesOf(ring) {
  const turned = turning(ring) > 0 ? ring : [...ring].reverse();
  return turned.map(([ax, az], i) => {
    const [bx, bz] = turned[(i + 1) % turned.length];
    const l = Math.hypot(bx - ax, bz - az) || 1;
    return [-(bz - az) / l, (bx - ax) / l, (-(bz - az) * ax + (bx - ax) * az) / l];
  });
}

/** Where from A towards B (a length L apart) the lines of some zones are crossed: metres from A, in order, with 0 and L. */
function crossings(A, B, L, zones, rings = []) {
  const d = [(B[0] - A[0]) / L, (B[1] - A[1]) / L];
  const ts = [0, L];
  for (const sides of zones) {
    for (const [nx, nz, c] of sides) {
      const slope = nx * d[0] + nz * d[1];
      if (Math.abs(slope) < 1e-9) continue;
      const t = (c - nx * A[0] - nz * A[1]) / slope;
      if (t > 1e-6 && t < L - 1e-6) ts.push(t);
    }
  }
  for (const ring of rings) {
    for (let i = 0; i < ring.length; i++) {
      const P = ring[i];
      const Q = ring[(i + 1) % ring.length];
      const ex = Q[0] - P[0];
      const ez = Q[1] - P[1];
      const den = d[0] * ez - d[1] * ex;
      if (Math.abs(den) < 1e-9) continue;
      const t = ((P[0] - A[0]) * ez - (P[1] - A[1]) * ex) / den;
      const s = ((P[0] - A[0]) * d[1] - (P[1] - A[1]) * d[0]) / den;
      if (s >= 0 && s <= 1 && t > 1e-6 && t < L - 1e-6) ts.push(t);
    }
  }
  return ts.sort((a, b) => a - b);
}

function inRing(x, z, ring) {
  let inside = false;
  for (let i = 0; i < ring.length; i++) {
    const [ax, az] = ring[i];
    const [bx, bz] = ring[(i + 1) % ring.length];
    if (az > z !== bz > z && x < ax + ((z - az) * (bx - ax)) / (bz - az)) inside = !inside;
  }
  return inside;
}

/** The rectangle round a ring that lies along its longest side. */
function rectAround(ring) {
  let a = [1, 0];
  let longest = 0;
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (l > longest) [longest, a] = [l, [(q[0] - p[0]) / l, (q[1] - p[1]) / l]];
  });
  const c = [-a[1], a[0]];
  const along = ring.map((p) => dot(p, a));
  const across = ring.map((p) => dot(p, c));
  const [a0, a1, c0, c1] = [Math.min(...along), Math.max(...along), Math.min(...across), Math.max(...across)];
  return [[a0, c0], [a1, c0], [a1, c1], [a0, c1]].map(([s, t]) => [a[0] * s + c[0] * t, a[1] * s + c[1] * t]);
}

/** A part of a building as the walls and the roofs need it: the entry's own words, or one of its `parts`'. */
function partOf(spec, footprint, seed) {
  const open = Boolean(spec.open || spec.porch);
  const roof = spec.roof ?? 'flat';
  const sawtooth = roof === 'sawtooth';
  const levels = Number(spec.levels) > 0 ? Number(spec.levels) : 2;
  const storey = spec.storey ?? 3.6;
  const fascia = sawtooth ? 0 : (spec.fascia ?? 1);
  const top = PLINTH + levels * storey;
  const H = top + fascia;
  const T = open ? (spec.height ?? 3) : sawtooth ? H : H + PARAPET;
  const turn = ((spec.faces ?? 0) * Math.PI) / 180;
  const f = [Math.sin(turn), -Math.cos(turn)];
  const ring = spec.zone ?? rectAround(footprint);
  // (its long way and its short, for whatever is laid on the roof in rows)
  const [p, q, r] = ring;
  const long = Math.hypot(q[0] - p[0], q[1] - p[1]) >= Math.hypot(r[0] - q[0], r[1] - q[1]) ? [p, q] : [q, r];
  const l = Math.hypot(long[1][0] - long[0][0], long[1][1] - long[0][1]) || 1;
  const a = [(long[1][0] - long[0][0]) / l, (long[1][1] - long[0][1]) / l];
  const c = [-a[1], a[0]];
  const part = {
    open,
    porch: Boolean(spec.porch),
    roof,
    sawtooth,
    storey,
    fins: sawtooth ? 0 : (spec.fins ?? 0),
    levels,
    top,
    H,
    T,
    f,
    a,
    c,
    pitch: spec.pitch ?? 5.6,
    rise: 1.6,
    sides: spec.zone ? sidesOf(spec.zone) : null,
    style: [storey, spec.bay ?? 3.5, WASH[sawtooth ? (spec.wash ?? 'blank') : (spec.wash ?? 'brick')] ?? 0, sawtooth ? 0 : (spec.fins ?? 0)],
    brick: spec.colour ? new THREE.Color(spec.colour).toArray() : BRICK.map((v) => v * (0.94 + 0.12 * ((seed % 7) / 6))),
    cream: CREAM.map((v) => v * (0.96 + 0.08 * ((seed % 5) / 4))),
    reach: [],
  };
  if (roof === 'solar') {
    // panels in rows along the roof, two metres in from its edge, tilted to the south
    const inner = inset(turning(ring) > 0 ? ring : [...ring].reverse(), 2);
    const across = inner.map((v) => dot(v, c));
    const c0 = Math.min(...across);
    const rows = Math.max(1, Math.round((Math.max(...across) - c0) / 5));
    part.solar = { sides: sidesOf(inner), c0, rows, pitch: (Math.max(...across) - c0) / rows };
  }
  return part;
}

let material = null;
let ground = null;

export function brick(field, entry) {
  const label = String(entry.label ?? entry.id ?? '');
  let seed = 7;
  for (let i = 0; i < label.length; i++) seed = (seed * 31 + label.charCodeAt(i)) % 9973;
  const m = collector((seed % 997) / 997);
  // the outline turning one way and the courtyards the other, so the building is always on a wall's left
  const rings = [entry.footprint, ...(entry.holes ?? [])].map((ring, i) => ((turning(ring) > 0) === (i === 0) ? ring : [...ring].reverse()));
  const base = partOf(entry, rings[0], seed);
  const parts = (entry.parts ?? []).map((spec) => partOf({ ...entry, parts: null, open: false, porch: false, ...spec }, rings[0], seed));
  const zones = parts.map((part) => part.sides);
  const partAt = (x, z) => parts.find((part) => part.sides.every(([nx, nz, c]) => nx * x + nz * z >= c)) ?? base;
  const within = (x, z) => inRing(x, z, rings[0]) && !rings.slice(1).some((ring) => inRing(x, z, ring));
  // for main.js: what of the outline is open to walk under (a porch), and what is solid beyond the outline's own
  // walls (the piers that stand out of them, a porch's wedge)
  const open = [];
  const solids = [];
  const condensers = [];
  // Flight 12 resolves three double rows of casements on both teaching
  // slabs. Keep the surveyed outline, including cuts at the entrances.
  const elevations=new Map();
  if(label==='B1')for(const part of parts){
    if(part.levels===3&&!part.open&&(part.solar||part.roof==='flat')){
      elevations.set(part,electricalElevation(field,part,collector(.618),vertex,condensers));
    }
  }

  /**
   * One stretch of wall from A to B, the building on its left, built as `part` is. `ends` gives, for an end that is
   * a corner of the outline, where the fascia's and the parapet's corners are: { out, in } at `a` and at `b`.
   */
  const side = (A, B, part, ends = {}) => {
    const L = Math.hypot(B[0] - A[0], B[1] - A[1]);
    const d = [(B[0] - A[0]) / L, (B[1] - A[1]) / L];
    const n = [d[1], 0, -d[0]];
    const P = (t, off, y, u = t, v = y) => [A[0] + d[0] * t + n[0] * off, y, A[1] + d[1] * t + n[2] * off, u, v];
    const { top, H, T } = part;
    m.style = part.style;
    if (part.open) {
      // a covered way: the slab's edge, and a post every few metres under it
      m.colour = part.cream;
      m.face([P(0, 0, T - SLAB, 0, 0), P(L, 0, T - SLAB, L, 0), P(L, 0, T, L, SLAB), P(0, 0, T, 0, SLAB)], n, PART.cream, L, SLAB);
      if (part.porch || label === 'B1') return;
      m.colour = part.brick;
      const posts = Math.max(1, Math.round(L / 3.6));
      for (let i = 0; i < posts; i++) {
        const t = (i * L) / posts;
        const [x, , z] = P(t, -0.2, 0);
        m.box(x - 0.16, z - 0.16, x + 0.16, z + 0.16, 0, T - SLAB, PART.brick);
      }
      return;
    }
    const D = part.fins;
    // Collisions still follow each surveyed edge, including the short
    // returns beside covered walks. Only the visual bays span those cuts.
    if (D) solids.push({ x: P(L / 2, D / 2, 0)[0], z: P(L / 2, D / 2, 0)[2], wide: L, deep: D, high: top, turn: Math.atan2(-d[1], d[0]) });
    if(elevations.get(part)?.collect(A,B,n,ends))return;
    const cream=part.cream;
    m.colour = part.brick;
    m.face([P(0, 0, 0), P(L, 0, 0), P(L, 0, T), P(0, 0, T)], n, PART.wall, L, top);
    if (part.sawtooth) {
      // the gable: brick up to the roof's own line, a tooth at a time
      const tOf = (s) => -(A[0] + d[0] * s) * part.f[0] - (A[1] + d[1] * s) * part.f[1];
      const slope = (tOf(L) - tOf(0)) / L;
      const marks = [0, L];
      if (Math.abs(slope) > 1e-6) for (let k = Math.ceil(Math.min(tOf(0), tOf(L)) / part.pitch); k * part.pitch < Math.max(tOf(0), tOf(L)); k++) marks.push((k * part.pitch - tOf(0)) / slope);
      marks.sort((p, q) => p - q);
      for (let i = 0; i + 1 < marks.length; i++) {
        const [s0, s1] = [marks[i], marks[i + 1]];
        if (s1 - s0 < 1e-4) continue;
        const k = Math.floor(tOf((s0 + s1) / 2) / part.pitch);
        const up = (s) => part.rise * Math.min(1, Math.max(0, 1 - (tOf(s) - k * part.pitch) / part.pitch));
        m.face([P(s0, 0, H), P(s1, 0, H), P(s1, 0, H + up(s1)), P(s0, 0, H + up(s0))], n, PART.brick, L, H + part.rise);
      }
      return;
    }
    const inA = ends.a?.in ?? [P(0, -THICK, 0)[0], P(0, -THICK, 0)[2]];
    const inB = ends.b?.in ?? [P(L, -THICK, 0)[0], P(L, -THICK, 0)[2]];
    const outA = D ? (ends.a?.out ?? [P(0, D, 0)[0], P(0, D, 0)[2]]) : [A[0], A[1]];
    const outB = D ? (ends.b?.out ?? [P(L, D, 0)[0], P(L, D, 0)[2]]) : [B[0], B[1]];
    if (D && L > 2 * PIER) {
      // the piers, standing out of the wall from the ground to the fascia
      const bays = Math.max(1, Math.round(L / part.style[1]));
      for (let i = 0; i <= bays; i++) {
        const t = Math.min(ends.b ? L - PIER / 2 : L, Math.max(ends.a ? PIER / 2 : 0, (i * L) / bays));
        m.face([P(t - PIER / 2, D, 0, 0, 0), P(t + PIER / 2, D, 0, PIER, 0), P(t + PIER / 2, D, top, PIER, top), P(t - PIER / 2, D, top, 0, top)], n, PART.brick, PIER, top);
        m.face([P(t - PIER / 2, 0, 0, 0, 0), P(t - PIER / 2, D, 0, D, 0), P(t - PIER / 2, D, top, D, top), P(t - PIER / 2, 0, top, 0, top)], [-d[0], 0, -d[1]], PART.brick, D, top);
        m.face([P(t + PIER / 2, D, 0, 0, 0), P(t + PIER / 2, 0, 0, D, 0), P(t + PIER / 2, 0, top, D, top), P(t + PIER / 2, D, top, 0, top)], [d[0], 0, d[1]], PART.brick, D, top);
      }
      // the band at each floor, a ledge between them
      m.colour = cream;
      const E = D * 0.8;
      for (let floor = 1; floor < part.levels; floor++) {
        const y1 = PLINTH + floor * part.storey;
        const y0 = y1 - 0.19 * part.storey;
        m.face([P(0, E, y0, 0, 0), P(L, E, y0, L, 0), P(L, E, y1, L, y1 - y0), P(0, E, y1, 0, y1 - y0)], n, PART.cream, L, y1 - y0);
        m.face([P(0, 0, y1, 0, 0), P(L, 0, y1, L, 0), P(L, E, y1, L, E), P(0, E, y1, 0, E)], [0, 1, 0], PART.cream, L, E);
        m.face([P(0, 0, y0, 0, 0), P(L, 0, y0, L, 0), P(L, E, y0, L, E), P(0, E, y0, 0, E)], [0, -1, 0], PART.cream, L, E);
      }
    }
    m.colour = cream;
    if (D) {
      // the fascia, out as far as the piers, and what is seen under it
      m.face([[outA[0], top, outA[1], 0, 0], [outB[0], top, outB[1], L, 0], [outB[0], T, outB[1], L, T - top], [outA[0], T, outA[1], 0, T - top]], n, PART.cream, L, T - top);
      m.face([P(0, 0, top, 0, 0), P(L, 0, top, L, 0), [outB[0], top, outB[1], L, D], [outA[0], top, outA[1], 0, D]], [0, -1, 0], PART.cream, L, D);
    }
    // the parapet's top, and its inner face down to the roof
    m.face([[outA[0], T, outA[1], 0, 0], [outB[0], T, outB[1], L, 0], [inB[0], T, inB[1], L, D + THICK], [inA[0], T, inA[1], 0, D + THICK]], [0, 1, 0], PART.cream, L, D + THICK);
    m.face([[inA[0], H, inA[1], 0, 0], [inB[0], H, inB[1], L, 0], [inB[0], T, inB[1], L, T - H], [inA[0], T, inA[1], 0, T - H]], [-n[0], 0, -n[2]], PART.cream, L, T - H);
  };

  // the walls: each side of the outline and of the courtyards, cut where it passes from one part to the next
  for (const ring of rings) {
    const inner = inset(ring, THICK);
    const outers = new Map();
    const outer = (D) => outers.get(D) ?? outers.set(D, inset(ring, -D)).get(D);
    ring.forEach((A, i) => {
      const j = (i + 1) % ring.length;
      const B = ring[j];
      const L = Math.hypot(B[0] - A[0], B[1] - A[1]);
      if (L < 1e-3) return;
      const ts = crossings(A, B, L, zones);
      const at = (t) => [A[0] + ((B[0] - A[0]) * t) / L, A[1] + ((B[1] - A[1]) * t) / L];
      for (let k = 0; k + 1 < ts.length; k++) {
        if (ts[k + 1] - ts[k] < 0.02) continue;
        const part = partAt(...at((ts[k] + ts[k + 1]) / 2));
        side(at(ts[k]), at(ts[k + 1]), part, {
          a: k === 0 ? { out: outer(part.fins)[i], in: inner[i] } : null,
          b: k === ts.length - 2 ? { out: outer(part.fins)[j], in: inner[j] } : null,
        });
      }
    });
  }
  // and where two parts meet inside the building: the taller has a wall there, and a covered way has none
  const met = new Set();
  parts.forEach((part, index) => {
    const zone = entry.parts[index].zone;
    const ring = turning(zone) > 0 ? zone : [...zone].reverse();
    ring.forEach((A, i) => {
      const B = ring[(i + 1) % ring.length];
      const L = Math.hypot(B[0] - A[0], B[1] - A[1]);
      const n = [(B[1] - A[1]) / L, -(B[0] - A[0]) / L];
      const ts = crossings(A, B, L, zones.filter((sides) => sides !== part.sides), rings);
      const at = (t) => [A[0] + ((B[0] - A[0]) * t) / L, A[1] + ((B[1] - A[1]) * t) / L];
      for (let k = 0; k + 1 < ts.length; k++) {
        if (ts[k + 1] - ts[k] < 0.02) continue;
        const [x, z] = at((ts[k] + ts[k + 1]) / 2);
        if (!within(x - n[0] * 0.03, z - n[1] * 0.03) || !within(x + n[0] * 0.03, z + n[1] * 0.03)) continue;
        const here = partAt(x - n[0] * 0.03, z - n[1] * 0.03);
        const there = partAt(x + n[0] * 0.03, z + n[1] * 0.03);
        const key = `${Math.round(x * 10)},${Math.round(z * 10)}`;
        if (here === there || (here.open && there.open) || met.has(key)) continue;
        const owner = here.open ? there : there.open ? here : here.T > there.T ? here : there.T > here.T ? there : null;
        if (!owner) continue;
        met.add(key);
        if (owner === here) side(at(ts[k]), at(ts[k + 1]), owner);
        else side(at(ts[k + 1]), at(ts[k]), owner);
      }
    });
  });

  /** A convex piece of roof, laid as its part's roof is. */
  const lid = (piece, part) => {
    const { H, T } = part;
    if(elevations.has(part))return elevations.get(part).roof(piece);
    const flat = (y, n, kind, uv = (p) => p) => m.face(piece.map((p) => [p[0], y, p[1], ...uv(p)]), n, kind, 0, y);
    const grid = (p) => [dot(p, part.a), dot(p, part.c)];
    m.style = part.style;
    m.colour = part.cream;
    if (part.open) {
      // a slab: its top, what is seen from under it, and the floor it covers
      part.reach.push(...piece);
      const main = part.porch && elevations.get(parts.find(p=>p.solar));
      if(main)main.roof(piece,T);
      else flat(T, [0, 1, 0], PART.roof);
      flat(T - SLAB, [0, -1, 0], PART.cream, grid);
      m.colour = [0.5, 0.48, 0.45];
      flat(0.04, [0, 1, 0], PART.paving, grid);
      return;
    }
    if (part.sawtooth) {
      const tOf = (p) => -dot(p, part.f);
      const ts = piece.map(tOf);
      const ridge = [-part.f[1], part.f[0]];
      const lean = (part.rise / part.pitch) / Math.hypot(1, part.rise / part.pitch);
      for (let k = Math.floor(Math.min(...ts) / part.pitch); k * part.pitch < Math.max(...ts); k++) {
        const strip = keep(keep(piece, -part.f[0], -part.f[1], k * part.pitch), part.f[0], part.f[1], -(k + 1) * part.pitch);
        if (!strip.length) continue;
        const y = (p) => H + part.rise * (1 - (tOf(p) - k * part.pitch) / part.pitch);
        m.colour = BLUE;
        m.face(strip.map((p) => [p[0], y(p), p[1], dot(p, ridge), tOf(p) - k * part.pitch]), [-part.f[0] * lean, Math.sqrt(1 - lean * lean), -part.f[1] * lean], PART.sheet, k, part.pitch);
        // the north light: upright glass under the sheet's high edge
        m.colour = part.brick;
        strip.forEach((p, i) => {
          const q = strip[(i + 1) % strip.length];
          if (Math.abs(tOf(p) - k * part.pitch) > 1e-4 || Math.abs(tOf(q) - k * part.pitch) > 1e-4) return;
          m.face([[p[0], H, p[1], dot(p, ridge), 0], [q[0], H, q[1], dot(q, ridge), 0], [q[0], H + part.rise, q[1], dot(q, ridge), part.rise], [p[0], H + part.rise, p[1], dot(p, ridge), part.rise]], [part.f[0], 0, part.f[1]], PART.glass, 0, part.rise);
        });
      }
      return;
    }
    // Siemens has its own folded cover above a service roof.
    if (part.roof === 'metal' && label !== 'B1') {
      m.colour = [0.74, 0.76, 0.76];
      m.face(piece.map((p) => [p[0], T + 0.12, p[1], dot(p, part.a), dot(p, part.c)]), [0, 1, 0], PART.sheet, 0, 1e3);
      return;
    }
    flat(H, [0, 1, 0], PART.roof);
    if (!part.solar) return;
    let on = piece;
    for (const [nx, nz, c] of part.solar.sides) on = on.length ? keep(on, nx, nz, c) : on;
    for (let row = 0; on.length && row < part.solar.rows; row++) {
      const from = part.solar.c0 + row * part.solar.pitch + 0.6;
      const wide = part.solar.pitch - 1.2;
      const strip = keep(keep(on, part.c[0], part.c[1], from), -part.c[0], -part.c[1], -(from + wide));
      if (!strip.length) continue;
      // (its high edge is the one further north)
      const up = (p) => H + 0.8 + 0.6 * (part.c[1] > 0 ? 1 - (dot(p, part.c) - from) / wide : (dot(p, part.c) - from) / wide);
      const lean = (part.c[1] > 0 ? 1 : -1) * (0.6 / wide) / Math.hypot(1, 0.6 / wide);
      m.face(strip.map((p) => [p[0], up(p), p[1], dot(p, part.a), dot(p, part.c) - from]), [part.c[0] * lean, Math.sqrt(1 - lean * lean), part.c[1] * lean], PART.solar);
    }
  };

  // the roofs: the outline cut into triangles, courtyards left out, and each triangle shared out among the parts
  const flat = rings.map((ring) => ring.map(([x, z]) => new THREE.Vector2(x, z)));
  const corners = flat.flat();
  for (const face of THREE.ShapeUtils.triangulateShape(flat[0], flat.slice(1))) {
    let rest = [face.map((k) => [corners[k].x, corners[k].y])];
    for (const part of parts) {
      const left = [];
      for (let piece of rest) {
        for (const [nx, nz, c] of part.sides) {
          const out = keep(piece, -nx, -nz, -c);
          if (out.length) left.push(out);
          piece = keep(piece, nx, nz, c);
          if (!piece.length) break;
        }
        if (piece.length) lid(piece, part);
      }
      rest = left;
    }
    for (const piece of rest) lid(piece, base);
  }

  // the way in: under the front of the porch a wedge of a wall, narrow at the ground, and over it the name boards
  const words = maker(field);
  for (const part of [base, ...parts]) {
    if (!part.porch || !part.reach.length) continue;
    const across = [-part.f[1], part.f[0]];
    const front = Math.max(...part.reach.map((p) => dot(p, part.f)));
    const spans = part.reach.map((p) => dot(p, across));
    const mid = (Math.min(...spans) + Math.max(...spans)) / 2;
    const wide = Math.max(...spans) - Math.min(...spans);
    const P = (s, y, off, u, v) => [across[0] * (mid + s) + part.f[0] * (front + off), y, across[1] * (mid + s) + part.f[1] * (front + off), u, v];
    const n = [part.f[0], 0, part.f[1]];
    const foot = wide * 0.13;
    const head = wide * 0.36;
    const high = part.T - SLAB - 0.7;
    m.colour = [0.9, 0.67, 0.58];
    m.style = [0, 0, 0, 0];
    for (const off of [-0.3, -0.8]) {
      m.face([P(-foot, 0, off, head - foot, 0), P(foot, 0, off, head + foot, 0), P(head, high, off, 2 * head, high), P(-head, high, off, 0, high)], n, PART.cream, 2 * head, high);
    }
    for (const s of [-1, 1]) {
      const lean = Math.hypot(head - foot, high);
      m.face([P(s * foot, 0, -0.8, 0, 0), P(s * foot, 0, -0.3, 0.5, 0), P(s * head, high, -0.3, 0.5, lean), P(s * head, high, -0.8, 0, lean)], [(s * across[0] * high) / lean, -(head - foot) / lean, (s * across[1] * high) / lean], PART.cream, 0.5, lean);
    }
    // (white letters on blue, and under it a white board lettered in black: web-refs/findings.md, section 6)
    // A separate cut-out keeps the official lettering crisp up close.
    const seal=(s,y)=>P(s,high*.62+y,-.286).slice(0,3);
    const sy=Math.min(.79,high*.26),sx=sy*221/230;
    words.sign('porchSeal',seal(sx,-sy),seal(-sx,-sy),seal(-sx,sy),seal(sx,sy));
    const B = (s, y) => P(s, y, 0.06).slice(0, 3);
    for (const [name, y0, y1] of [['mainName', part.T - SLAB, part.T + 0.85], ['mainUnder', high, part.T - SLAB]]) words.sign(name, B(wide / 2, y0), B(-wide / 2, y0), B(-wide / 2, y1), B(wide / 2, y1));
    // (and the boards' backs, which is what is seen of them from under the porch)
    m.colour = part.cream;
    m.style = part.style;
    m.face([P(-wide / 2, high, 0.03, 0, 0), P(wide / 2, high, 0.03, wide, 0), P(wide / 2, part.T + 0.85, 0.03, wide, part.T + 0.85 - high), P(-wide / 2, part.T + 0.85, 0.03, 0, part.T + 0.85 - high)], [-n[0], 0, -n[2]], PART.cream, wide, part.T + 0.85 - high);
    // what a walker meets of it: the porch's ground is his, a little past its edges, up to the wall behind it; the
    // wedge stops him (as broad as it is at his head's height), and so does that wall
    const back = Math.min(...part.reach.map((p) => dot(p, part.f)));
    const at = (s, t) => [across[0] * (mid + s) + part.f[0] * t, across[1] * (mid + s) + part.f[1] * t];
    const turn = Math.atan2(-across[1], across[0]);
    open.push([at(-wide / 2 - 0.4, back), at(wide / 2 + 0.4, back), at(wide / 2 + 0.4, front + 0.4), at(-wide / 2 - 0.4, front + 0.4)]);
    const [wx, wz] = at(0, front - 0.55);
    const fins = partAt(...at(0, back - 1)).fins;
    const [bx, bz] = at(0, back + fins / 2);
    solids.push({ x: wx, z: wz, wide: 2 * (foot + ((head - foot) * 1.8) / high), deep: 0.5, high, turn }, { x: bx, z: bz, wide: wide + 0.8, deep: fins + 0.3, high: 6, turn });
  }

  // what the building keeps in front of it: lawns inside a brick kerb, a paved court, the flag
  const grounds = entry.grounds ?? {};
  const lawns = (grounds.lawns ?? []).map((ring) => (turning(ring) > 0 ? ring : [...ring].reverse()));
  m.style = [0, 0, 0, 0];
  m.colour = base.brick;
  for (const ring of lawns) {
    // The flag walk and the entrance island have their own edging.
    if(label==='B1'&&(ring===lawns[0]||ring===lawns[1]))continue;
    const inner = inset(ring, 0.24);
    ring.forEach((A, i) => {
      const j = (i + 1) % ring.length;
      const B = ring[j];
      // The angular notch in the rough lawn outline is covered by the
      // round mast plinth. End the kerb at the straight walkway.
      const mast=grounds.mast;
      if(mast && [A,B].every(([x,z])=>Math.hypot(x-mast.at[0],z-mast.at[1])<4.438))return;
      const L = Math.hypot(B[0] - A[0], B[1] - A[1]);
      const n = [(B[1] - A[1]) / L, 0, -(B[0] - A[0]) / L];
      m.face([[A[0], 0, A[1], 0, 0], [B[0], 0, B[1], L, 0], [B[0], 0.2, B[1], L, 0.2], [A[0], 0.2, A[1], 0, 0.2]], n, PART.brick, L, 0.2);
      m.face([[A[0], 0.2, A[1], 0, 0], [B[0], 0.2, B[1], L, 0], [inner[j][0], 0.2, inner[j][1], L, 0.24], [inner[i][0], 0.2, inner[i][1], 0, 0.24]], [0, 1, 0], PART.brick, L, 0.24);
      m.face([[inner[i][0], 0, inner[i][1], 0, 0], [inner[j][0], 0, inner[j][1], L, 0], [inner[j][0], 0.2, inner[j][1], L, 0.2], [inner[i][0], 0.2, inner[i][1], 0, 0.2]], [-n[0], 0, -n[2]], PART.brick, L, 0.2);
    });
  }
  if (grounds.mast) {
    // a white mast on a round white foot, a gold ball on its tip, and the flag flying from just under it
    const [x, z] = grounds.mast.at;
    const tall = grounds.mast.height ?? 30;
    const [long, high] = grounds.mast.flag ?? [9, 6];
    const round = (r0, r1, y0, y1, steps) => {
      for (let i = 0; i < steps; i++) {
        const [ta, tb] = [(i / steps) * Math.PI * 2, ((i + 1) / steps) * Math.PI * 2];
        const mid = (ta + tb) / 2;
        m.face([[x + Math.cos(tb) * r0, y0, z + Math.sin(tb) * r0, tb * r0, 0], [x + Math.cos(ta) * r0, y0, z + Math.sin(ta) * r0, ta * r0, 0], [x + Math.cos(ta) * r1, y1, z + Math.sin(ta) * r1, ta * r0, y1 - y0], [x + Math.cos(tb) * r1, y1, z + Math.sin(tb) * r1, tb * r0, y1 - y0]], [Math.cos(mid), 0, Math.sin(mid)], PART.cream, 0, y1 - y0);
        if (r0 > 1) m.face([[x, y1, z, 0, 0], [x + Math.cos(tb) * r1, y1, z + Math.sin(tb) * r1, r1, 0], [x + Math.cos(ta) * r1, y1, z + Math.sin(ta) * r1, r1, 1]], [0, 1, 0], PART.cream, 0, r1);
      }
    };
    m.colour = [0.86, 0.86, 0.83];
    // (its stepped plinth is a thing of the forecourt's, things.json: only the mast is the building's)
    round(0.24, 0.13, 0.9, tall, 8);
    m.colour = [0.85, 0.62, 0.15];
    m.box(x - 0.22, z - 0.22, x + 0.22, z + 0.22, tall, tall + 0.44, PART.cream);
    const cuts = 10;
    for (let i = 0; i < cuts; i++) {
      const [s0, s1] = [(i * long) / cuts, ((i + 1) * long) / cuts];
      const y = tall - 0.6 - high;
      m.face([[x, y, z, s0, 0], [x, y, z, s1, 0], [x, y + high, z, s1, high], [x, y + high, z, s0, high]], [0, 0, 1], PART.flag, long, high);
    }
  }

  material ??= new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vertex, fragmentShader: fragment, uniforms: field.uniforms, side: THREE.DoubleSide });
  const walls = new THREE.Mesh(m.build(), material);
  // (the flag is drawn away from where its corners are given)
  walls.frustumCulled = !grounds.mast;
  const building = open.length ? new THREE.Group().add(walls, words.build()) : walls;
  Object.assign(building.userData, { open, solids });
  if (!grounds.paved?.length) return building;

  // the court: slabs laid in the building's own lines, the lawns left out of them. It lies on the ground, where
  // the roads' sheet is, and is drawn as if a hair above that.
  const court = collector(0.5);
  const across = [-base.f[1], base.f[0]];
  for (const ring of grounds.paved) {
    if(label==='B1'&&ring===grounds.paved[1])continue;
    court.colour = label==='B1' && ring===grounds.paved[0] ? [.451,.443,.421] : [0.5, 0.48, 0.45];
    const holes = lawns.filter((lawn) => inRing(lawn[0][0], lawn[0][1], ring));
    const points = [ring, ...holes].flat();
    for (const face of THREE.ShapeUtils.triangulateShape(ring.map(([x, z]) => new THREE.Vector2(x, z)), holes.map((hole) => hole.map(([x, z]) => new THREE.Vector2(x, z))))) {
      court.face(face.map((k) => [points[k][0], 0.02, points[k][1], dot(points[k], across), dot(points[k], base.f)]), [0, 1, 0], PART.paving);
    }
  }
  ground ??= new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vertex, fragmentShader: fragment, uniforms: field.uniforms, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -16 });
  const group = new THREE.Group();
  group.add(building, new THREE.Mesh(court.build(), ground));
  if (label === 'B1') {
    for(const elevation of elevations.values())group.add(elevation.build());
    const links = academicLinks(field,condensers);
    group.add(links);
    open.push(...links.userData.open);
    solids.push(...links.userData.solids);
    const { entrances, lights, elevated, seats } = links.userData;
    Object.assign(group.userData, { entrances, lights, elevated, seats });
  }
  Object.assign(group.userData, { open, solids });
  return group;
}
