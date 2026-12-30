import { foreground } from '../../figure/foreground.js';
import { brushTrail, gardenMotion } from '../../nature/garden-motion.js';
import { plantFlex } from '../../nature/plant-flex.js';
import { PaintedFaces } from './paint-mesh.js';
import { boxwood } from '../architecture/boxwood.js';
import { facadeDetail } from '../architecture/facade.js';
import { laneMotion, poolGleam } from '../basin.js';
// What the campus's things are made of: one painted material for all of them, and a maker that lays boxes, posts,
// tubes and flat shapes into it. A thing says a colour and a finish for what it lays next (tiles, brick, polished
// stone, clipped leaves, a tank's camouflage, the road's own asphalt); the shader draws that finish from the
// face's own metres, in the light or in the sky's shade as the buildings are (buildings/plain.js). Boards with words
// on them are a second material, cut from one sheet of lettering (signs.js).
import * as THREE from 'three';
import { COMMON } from '../../lib/index.js';
import { materialResponse } from '../../experience/materials.js';
import { glsl } from '../world.js';
import { gateAsphalt } from '../architecture/asphalt.js';
import { surfaceFunctions, extraFinishes, contactDetail } from '../architecture/finishes.js';
import { signSheet, signUv } from './signs.js';

export const FINISH = { plain: 0, tile: 1, brick: 2, granite: 3, metal: 4, leaf: 5, paver: 6, camo: 7, glass: 8, lines: 9, blocks: 10, asphalt: 11, footpath: 12, white: 13, mural: 14, jali: 15, windows: 16, rails: 17, lattice: 18, lamp: 19, cement: 20, shutter: 21, enamel: 22, panes: 23, strings: 24, net: 25, aircon: 26, windshield: 27, tread: 28, water: 29, festive: 30, slab: 31, timber: 32, shelves: 33, plaster: 34, roof: 35, hub: 36, masonry: 37, lawn: 38, kota: 39, skylight: 40, avenue: 41, alloy: 42, soil: 43, lane: 44 };

const vertex = /* glsl */ `
${COMMON}
${gardenMotion}
${laneMotion}
${plantFlex}
in vec3 aPaint;
in vec2 aAt;     // metres along the face and up it
in vec3 aMark;   // the finish, a number that finish reads, and how it shines after dark (the maker's glow)
out vec3 vWorld;
out vec3 vNormal;
out vec3 vPaint;
out vec2 vAt;
out vec3 vMark;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  bool shrub=aMark.z< -23.&&(aMark.x==5.||aMark.x==32.);
  bool shoot=shrub&&aMark.z<=-32.;
  vec2 block=shoot?round(aAt*.25):vec2(0.);
  vec2 uvLeaf=aAt-block*4.;
  float pressed=0.;
  vec3 normalShift=vec3(0.);
  // Individual hedge tips use their two local edge distances as a
  // hinge. The leaf base stays fixed to the clipped face in every gust.
  if(aMark.x==5.&&aMark.z< -1.&&!shrub){
    // Potted flowers have a rigid base. Carry the planter's local soil
    // height in the unused emission channel and hinge petals above it.
    float freeEnd=smoothstep(.0,.49,position.y+1.+aMark.z);
    vec3 bend=tipWind(w.xyz,1.7,.005*freeEnd);
    w.xyz+=bend+.39*freeEnd*brushAside(w.xyz);
    normalShift=bend*3.2;
  }else if(aMark.x==5.&&aMark.y< -1.21&&aMark.y> -1.975){
    float freedom=aMark.y< -1.7?step(.5,uvLeaf.y):
      aMark.y< -1.4?uvLeaf.y:min(1.,6.25*(uvLeaf.x+uvLeaf.y));
    vec3 bend=tipWind(w.xyz,aMark.y*8.,freedom*(aMark.y< -1.7?.011:.006));
    w.xyz+=bend;
    normalShift=bend*4.7;
    if(!shrub)w.xyz+=brushAside(w.xyz)*freedom*freedom;
  }
  if(shrub){
    float code=-32.-aMark.z;
    float soil=shoot?(floor(code/64.)-2.)/64.:-24.-aMark.z;
    vec3 hinge=position;
    if(shoot){
      hinge.xz=(floor(position.xz*1024.+.5)+block)/1024.;
      hinge.y=soil+mod(code,64.)/32.;
    }
    vec3 pivot=(modelMatrix*vec4(hinge,1.)).xyz;
    int role=aMark.x==32.?STEM:aMark.y>=0.?UNDERGROWTH:
      aMark.y< -1.7&&aMark.y> -1.975?FROND:aMark.y== -1.5?BLADE_TIP:BLOSSOM;
    pressed=flexPlant(w.xyz,pivot,modelMatrix[3].y+soil,role,uvLeaf);
    if(role!=UNDERGROWTH&&role!=STEM){
      // A brush can move the free ends even before a branch gives way.
      float tip=role==FROND||role==BLADE_TIP?clamp(uvLeaf.y,0.,1.):smoothstep(0.,.37,hinge.y-soil);
      w.xyz+=brushAside(pivot)*(.486*tip*(1.-pressed));
    }
    normalShift.y+=.691*pressed;
  }
  vWorld = w.xyz;
  // The turnstile is a rigid rotating group. Baked campus batches have
  // identity transforms, so both use the same world-space lighting here.
  vNormal = mat3(modelMatrix) * normal+normalShift;
  vPaint = aPaint;
  vAt = uvLeaf;
  vMark = aMark;
  if(shrub)vMark.z=-24.-pressed;
  if(aMark.x==${FINISH.lane}.){
    w.y+=floatLift(w.xz);
    vWorld=w.xyz;
    vMark.x=aMark.y<0.?${FINISH.blocks}.:aMark.y>0.?${FINISH.tread}.:${FINISH.enamel}.;
  }
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

// Lamps in the open arcades still cast warm light under their roofs.
// Footprint-based lamplight occlusion would treat this space as solid.
const arcadeLight = /* glsl */ `
vec3 arcadeLight(vec3 p) {
  vec3 c=vec3(0.);
  float level=lampsOn();
  if(level<.003) return c;
  vec2 mp=p.xz-vec2(151.77,-108.95);
  if(abs(mp.x)<26. && abs(mp.y)<18. && p.y<5.65) {
    vec2 q=vec2(.98953*mp.x+.14436*mp.y,-.14436*mp.x+.98953*mp.y);
    float dx=(fract(q.x/4.294+.5)-.5)*4.294;
    float slot=hash12(vec2(floor(q.x/4.294+.5),33.));
    vec3 amber=mix(vec3(1.,.6,.245),vec3(1.,.847,.59),slot);
    vec3 from=vec3(dx*.45,p.y-2.81,q.y-4.929);
    float spread=1./(1.+dot(from,from)*.23);
    float deep=(1.-smoothstep(3.,6.,abs(q.y+.85)))*(1.-smoothstep(3.13,3.98,p.y));
    c+=amber*(1.64*spread + deep*.91)*(1.-smoothstep(22.68,24.55,abs(q.x)))*(1.-smoothstep(3.26,5.65,p.y));
  }
  vec2 lp=p.xz-vec2(-93.,62.5);
  if(abs(lp.x)<27. && abs(lp.y)<13. && p.y<4.52) {
    vec2 q=vec2(.153*lp.x-.988*lp.y,.988*lp.x+.153*lp.y);
    float hall=(1.-smoothstep(3.69,4.44,abs(q.x)))*(1.-smoothstep(13.78,14.968,abs(q.y+10.27)));
    vec3 from=vec3(q.x,p.y-2.61,q.y-5.88);
    c+=(hall*.77*vec3(1.,.942,.815)+vec3(1.,.773,.439)*1.25/(1.+dot(from,from)*.12))*(1.-smoothstep(3.461,4.49,p.y));
  }
  vec2 bp=p.xz-vec2(-133.82,-24.49);
  if(abs(bp.x)<43. && abs(bp.y)<14. && p.y<7.99) {
    vec2 q=vec2(.98832*bp.x+.15239*bp.y,-.15239*bp.x+.98832*bp.y);
    float x=mod(q.x-7.571,4.406)-2.203;
    float walk=(1.-smoothstep(1.78,2.63,abs(q.y)))*smoothstep(6.27,8.824,q.x)*(1.-smoothstep(39.11,42.67,q.x));
    float hall=1.-smoothstep(6.48,8.89,max(abs(q.x),abs(q.y)));
    float spot=1./(1.+dot(vec3(x*.47,p.y-2.84,q.y),vec3(x*.47,p.y-2.84,q.y))*.187);
    float lit=1.-smoothstep(2.98,3.7,p.y);
    float u=length(q)-5.822;
    float ceiling=.29+.74/(1.+.23*u*u+.099*(p.y-3.)*(p.y-3.));
    c+=vec3(.884,.942,1.)*(lit*(.471+spot*.884)*walk+hall*ceiling*(.37+.63*lit));
  }
  vec2 hp=p.xz-vec2(28.991,315.855);
  if(abs(hp.x)<44. && abs(hp.y)<36. && p.y<11.17) {
    vec2 q=vec2(.98832*hp.x+.15239*hp.y,-.15239*hp.x+.98832*hp.y);
    float y=mod(p.y-.053,3.621);
    float corridor=(1.-smoothstep(1.759,2.312,abs(q.x-.682)))*smoothstep(12.1,14.9,q.y)*(1.-smoothstep(31.9,34.31,q.y));
    float through=(1.-smoothstep(1.669,2.061,abs(q.y)))*(1.-smoothstep(14.81,15.71,abs(q.x)));
    float gallery=(1.-smoothstep(7.34,7.98,abs(q.x)))*(1.-smoothstep(14.61,15.41,abs(q.y)));
    float glow=1.-.397*smoothstep(.515,2.31,abs(y-2.87));
    c+=vec3(1.,.918,.82)*glow*(gallery*.786+through*.463+corridor*.793);
  }
  return c*level/uEye;
}
`;

const fragment = /* glsl */ `
#define BRUSH_RECEIVER
${COMMON}
layout(location = 0) out vec4 outC;
in vec3 vWorld;
in vec3 vNormal;
in vec3 vPaint;
in vec2 vAt;
in vec3 vMark;
${poolGleam}
uniform sampler2D tAsphalt, tShrub;

${materialResponse}
${gateAsphalt}
${arcadeLight}
${surfaceFunctions}
${facadeDetail}

// The gate drive's last metres flare into the street. Negative param
// carries its length. The broken edge and loose gravel are world-locked,
// without alpha blending or a screen-space dither.
vec3 driveEdge(vec3 asphalt) {
  float radius=-vMark.z;
  float lengthM=-vMark.y;
  float width=radius+.763*clamp((vAt.y/lengthM-.713)/.287,0.,1.);
  float edge=width-abs(vAt.x);
  vec4 stone=texture(tNoise,vWorld.xz*.482);
  float grit=texture(tAsphalt,vWorld.xz*1.12).b;
  float ravel=(stone.r-.5)*.33+(stone.b-.5)*.16+(grit-.23)*.18;
  float gravel=edge+ravel;
  if(gravel<.049 && vAt.y>-.8) discard;
  float shoulder=(1.-smoothstep(.068,.47,gravel))*smoothstep(-1.83,.59,vAt.y);
  vec3 dust=vec3(.66,.533,.363)*(.7+stone.g*.38+grit*.43);
  return mix(asphalt,dust,shoulder*.81);
}


void main() {
  vec3 N = normalize(vNormal);
  int finish = int(vMark.x + 0.5);
  if (finish!=5 && dot(N, uCamPos - vWorld) < 0.0) N = -N;
  float coverage = .4;
  float param = vMark.y;
  if(param<=.0001){
    if(finish==9)param=.14;
    if(finish==15)param=.17;
    if(finish==16)param=3.36;
    if(finish==18)param=.43;
  }
  // (what lies on the ground is drawn from the ground's own metres, so two pieces of it meet without a seam)
  bool lying = finish == 41 || finish == 6 || finish==38 || finish==43 || (finish==31 && param>0.) || (finish >= 11 && finish <= 13);
  vec2 at = (lying && finish != 31 && finish != 41 && finish != 12) ? vWorld.xz : vAt;
  float px = max(length(vec2(dFdx(at.x), dFdy(at.x))), length(vec2(dFdx(at.y), dFdy(at.y))));
  float dabs = texture(tStrokes, at / 2.6 + 0.37).r - 0.5;
  float wash = texture(tNoise, at * vec2(0.19, 0.23)).r - 0.5;
  float fine = texture(tNoise, at / 1.3 + 0.61).a - 0.5;
  float runs = texture(tNoise, vec2(at.x * 0.6, at.y * 0.05)).g;
  vec3 paint = vPaint * (1.0 + dabs * 0.16 + wash * 0.2);
  vec3 response = surfaceProfile(finish);
  float dirt = 1.0;
  // what shines by itself after dark, and how much of the face it takes
  vec4 shine = vec4(0.0);

  if(finish==0 && param< -3.9){
    // Turned clay. Round the normal between the two sides of a facet.
    // The grain follows the vessel and the soil sits below its lip.
    if(param< -4.64){
      vec3 crumb=texture(tNoiseHi,at*.356).rgb;
      float grit=smoothstep(.652,.78,.33*crumb.r+.67*crumb.b);
      paint=(vPaint*(.34+crumb.g+.577*crumb.r)+vec3(.18,.126,.064)*grit)
        *(1.-.62*smoothstep(.601,.94,dot(at,at)));
    }else{
      N=normalize(N+vec3(N.z,0.,-N.x)*at.x);
      float wheel=texture(tNoiseHi,at*vec2(.307,1.29)).b-.5;
      float shade=param> -4.14?.62+.438*smoothstep(.012,.32,at.y)
        -.36*smoothstep(.86,1.,at.y):param< -4.4?
        1.17-.732*smoothstep(.45,1.,at.y):.974+.121*at.y;
      paint*=shade*(1.+wheel*.316);
      response=vec3(.86,0.,.26);
    }
    dirt=.22;
  }else if (finish == 1) {
    // tiles laid in courses, a groove between them, each a touch its own tone
    vec2 t = at / vec2(0.9, 0.45);
    vec2 j = abs(fract(t) - 0.5);
    float seen = 1.0 - smoothstep(0.02, 0.1, px);
    paint *= 0.94 + 0.12 * hash12(floor(t) + 7.0);
    float seam = seen * max(smoothstep(0.482, 0.492, j.x), smoothstep(0.462, 0.482, j.y));
    paint *= 1.0 - 0.3 * seam;
    response=mix(PBR_CUT_STONE,PBR_CAST_PLASTER,seam);
  } else if (finish == 2) {
    paint=laidBrick(paint,at,N,3.,px,true);
    // Brown splash-back, then a thin broken efflorescence line where
    // moisture evaporates. Narrow runs cling to the rough fired surface.
    if (px<.045 && uRealism>.001) {
      float tide=vWorld.y-(.19+.37*runs+.18*wash+.074*fine);
      float damp=1.-smoothstep(-.21,.042,tide);
      float salts=1.-smoothstep(.006,.039,abs(tide));
      float leak=smoothstep(.59,.75,runs+.35*fine+.16*wash);
      vec3 aged=paint*(1.-.28*damp-.21*leak);
      aged=mix(aged,vec3(.44,.39,.31),salts*smoothstep(.42,.58,runs)*.21);
      paint=mix(paint,aged,(1.-smoothstep(.023,.045,px))*uRealism);
    }
  } else if (finish == 3) {
    // polished stone: speckled close to, and the sky lying faintly in it
    float speck = texture(tNoise, at * 2.9).b - 0.5;
    paint *= 1.0 + 0.3 * speck * (1.0 - smoothstep(0.02, 0.12, px));
    paint = mix(paint, uSkyColor * 0.55, 0.07 + 0.09 * N.y);
    if(param<0.){
      shine=wetStone(N,.23*fine,0.,speck+.41*fine);
      paint*=.886+.159*fine;
    }
    dirt = 0.5;
  } else if (finish == 4 || finish == 42) {
    // Brushed metal has a direction to its wear. Oxide returns to the
    // diffuse lobe, as does the enamel paint on the red barrier slats.
    float oxide=clamp(smoothstep(.62,.82,runs+fine*.5)*param,0.,1.);
    response=PBR_ENAMEL;
    if(finish==42) {
      float brush=(texture(tNoise,at*vec2(.14,3.14)).r-.5)*(1.-smoothstep(.003,.055,px));
      paint=vPaint*(1.+brush*.19+wash*.08);
      response=PBR_STEEL;
      response.x+=brush*.22+param*.18;
    }
    paint=mix(paint,vec3(.3,.17,.1),oxide);
    response=mix(response,PBR_CAST_PLASTER,oxide);
    dirt = 0.3;
  } else if (finish == 5) {
    // Project along the dominant axis so that a curved hedge does not
    // stretch the texture into long stripes. A negative parameter marks a
    // single leaf on the silhouette. Its shape is already in the mesh.
    if(param< -1.975){
      // Five soft lobes on a shallow folded cup. Evaluate cos(5a) from
      // the radial direction so no polar seam appears under magnification.
      float radius=length(at);
      float c=at.x/max(.001,radius),u=c*c;
      float lobe=c*(5.+u*(16.*u-20.));
      float margin=.59+.389*sqrt(max(0.,.5+.5*lobe))-radius;
      if(margin<0.)discard;
      paint=mix(vPaint*(.672+.27*radius+.141*lobe),vec3(.974,.659,.195),
        1.-smoothstep(.091,.206,radius));
      paint+=vec3(.166,.087,.055)*(1.-smoothstep(.01,.143,margin));
    }else if(param< -1.7&&param> -1.975) {
      float tile=floor(-16.*param+.5)-28.;
      // Rotated sprays must never sample a neighbouring atlas tile.
      vec2 local=clamp(at,.016,.984);
      vec2 leaf=texture(tShrub,.5*(local+vec2(mod(tile,2.),floor(tile*.5)))).ba;
      if(leaf.x<.329)discard;
      float tone=leaf.y/leaf.x+.103*(at.y-.47);
      N=normalize(N+vec3(.74*(tone-.53),.27+.12*tone,.28*(.53-tone)));
      vec3 shadow=vPaint*vec3(.32,.437,.811)+vec3(.002,.009,.014);
      vec3 sun=vPaint*vec3(1.623,1.428,1.131)+vec3(.042,.047,.008);
      vec3 young=mix(shadow,sun,smoothstep(.183,.873,tone));
      paint=young*(.682+.509*at.y)+vec3(.089,.061,.007)*smoothstep(.812,.983,tone);
    } else if(abs(param+1.5)<.01) {
      float close=1.-smoothstep(.053,.31,px);
      float t=at.y,fold=at.x;
      float rim=smoothstep(.22,.96,t);
      float vein=(1.-smoothstep(.009,.079,abs(fold)))*close*smoothstep(.0,.3,t);
      paint=vPaint*(.821+.336*rim+.123*fold+.187*max(.0,N.y));
      paint+=vec3(.035,.061,.007)*rim+vec3(.071,.087,.018)*vein;
    } else if(param<0.) {
      paint=vPaint*(.89+.28*N.y+.27*fine);
    } else {
      vec3 side=abs(N);
      vec2 point=side.y>max(side.x,side.z)?vWorld.xz:
        side.x>side.z?vWorld.zy:vWorld.xy;
      vec2 cluster=texture(tNoise,point*.71).rg-.5;
      vec4 leaf=texture(tShrub,(point+.032*cluster)/.865);
      // The clipped beds have a recessed layer behind the outer leaves.
      // Let small gaps reach the branches rather than sealing the profile.
      if(vMark.z< -1.&&leaf.r+.24*leaf.b+.12*cluster.y<.221)discard;
      float tone=.78+.38*cluster.y+.21*cluster.x;
      float light=.81+.42*clamp(N.y,-.36,1.);
      paint=vPaint*(.37+leaf.r*1.86+leaf.g*.107)*tone*light;
      paint.r+=.051*leaf.g*leaf.g;
      paint=mix(paint,vec3(.65,.066,.032),smoothstep(.847,.911,leaf.g)*param);
      if(uCastInk>0.){
        // Group the individual leaves in cool pockets and strokes of
        // young growth. Preserve the pigments of red and purple beds.
        vec2 marks=texture(tStrokes,point*.71+.14*cluster).ga;
        vec4 spray=texture(tShrub,point*.56+vec2(.31,.471)+.07*cluster);
        float value=.473*leaf.r+.127*spray.r+.212*marks.y+.197*marks.x+
                    .142*cluster.x+.134*cluster.y+.087*max(.0,N.y);
        vec3 recess=vPaint*vec3(.31,.47,.69)+vec3(.005,.018,.031);
        vec3 mid=vPaint*vec3(.78,.888,1.43)+vec3(.001,.009,.018);
        vec3 litTip=vPaint*vec3(1.387,1.173,1.47)+vec3(.017,.012,.013);
        vec3 ink=mix(recess,mid,smoothstep(.273,.462,value));
        ink=mix(ink,litTip,smoothstep(.511,.647,value));
        float tips=marks.y*smoothstep(.597,.82,spray.g+.53*leaf.g);
        ink+=tips*vec3(.082,.097,.019)+leaf.g*vec3(.022,.026,.013);
        float bloom=smoothstep(.786,.926,leaf.g)*min(1.,1.832*param);
        ink=mix(ink,vec3(.833,.094,.083),bloom);
        paint=mix(paint,ink*(.953+.082*N.y),uCastInk);
      }
    }
    paint*=.782+.218*smoothstep(.0,.433,vWorld.y);
    dirt=0.;
  } else if (finish == 6) {
    // pavers set on the ground in rows, red gone dusty
    vec2 b = vec2(at.x / 0.22 + 0.5 * mod(floor(at.y / 0.11), 2.0), at.y / 0.11);
    vec2 j = abs(fract(b) - 0.5);
    float seen = 1.0 - smoothstep(0.02, 0.08, px);
    paint *= 0.88 + 0.24 * hash12(floor(b) + 11.0);
    paint *= 1.0 - 0.3 * seen * max(smoothstep(0.45, 0.49, j.x), smoothstep(0.42, 0.48, j.y));
    paint = mix(paint, vec3(0.5, 0.42, 0.34), smoothstep(0.1, 0.4, wash + fine * 0.6) * 0.4);
    if(param<-.1) paint=driveEdge(paint);
  } else if (finish == 7) {
    // camouflage: patches of four paints with hard edges
    float n = texture(tNoise, at / 5.5 + param).r * 0.7 + texture(tNoise, at.yx / 2.3 + 0.3 + param).g * 0.3;
    paint = n < 0.5 ? vec3(0.5, 0.74, 0.62) : n < 0.55 ? vec3(0.8, 0.76, 0.58) : n < 0.66 ? vec3(0.76, 0.43, 0.5) : vec3(0.19, 0.3, 0.2);
    paint *= vPaint * (1.0 + dabs * 0.12 + wash * 0.14);
    dirt = 0.6;
  } else if (finish == 8) {
    // glass in panes, the sky in the top of it
    float pane = abs(fract(at.x / max(param, 0.1)) - 0.5);
    paint = mix(vec3(0.04, 0.07, 0.07), vPaint + uSkyColor * 0.22, smoothstep(0.0, 1.0, fract(at.y / 1.2)) * 0.6);
    float bars = smoothstep(0.47, 0.485, pane) * (1.0 - smoothstep(0.03, 0.15, px));
    paint = mix(paint, vec3(0.3, 0.3, 0.28), bars);
    response=mix(PBR_GLASS,PBR_ENAMEL,bars);
    // with a light on behind it (the glow is how many of its rooms have one; 1 is a room that is never dark), the
    // bars stand dark against the room, which is brightest up by the tube
    vec4 room = vMark.z >= 1.0 ? vec4(vec3(0.8, 0.95, 1.0) * 0.62 / uEye, lampsOn()) : roomLight(vec2(floor(at.x / 3.4), floor(at.y / 3.6)) + vPaint.xy * 97.0, vMark.z, vMark.z * 0.3);
    shine = vec4(room.rgb * (1.0 - 0.8 * bars) * (0.72 + 0.28 * smoothstep(0.0, 1.0, fract(at.y / 1.2))), room.a * step(0.001, vMark.z));
    dirt = 0.0;
  } else if (finish == 9) {
    // a board whose words cannot be read from where it was seen: rows of dabs where the lettering is
    float row = at.y / param;
    float word = step(0.22, hash12(vec2(floor(at.x / (param * 1.9)), floor(row)) + 5.0));
    float ink = step(0.28, fract(row)) * step(fract(row), 0.72) * word * step(0.08, fract(at.x / (param * 1.9)));
    paint = mix(paint, vPaint * 0.16, ink * (1.0 - smoothstep(0.3, 0.9, px / param)) * 0.85);
    dirt = 0.4;
  } else if (finish == 10) {
    // blocks along it, the thing's colour and black by turns: a kerb, a bollard's bands
    // (a number below nought stacks them up the thing instead)
    float way = param < 0.0 ? at.y : at.x;
    float block = fract(way / abs(param));
    float w = max(fwidth(way / abs(param)), 1e-4);
    float on = clamp((block - 0.5) / w + 0.5, 0.0, 1.0) * clamp((1.0 - block) / w + 0.5, 0.0, 1.0) + clamp(0.5 - block / w, 0.0, 1.0);
    on = mix(on, 0.5, smoothstep(0.35, 0.8, w));
    paint = mix(vec3(0.06, 0.055, 0.05), vPaint, on) * (1.0 + dabs * 0.2 + fine * 0.3);
    dirt = 0.0;
  } else if (finish == 11) {
    // asphalt, by the roads' own recipe (roads.js)
    float d2 = texture(tStrokes, at / 6.0).r - 0.5;
    float w2 = texture(tNoise, at / 83.0).r * 0.6 + texture(tNoise, at.yx / 29.0 + 0.37).b * 0.4 - 0.5;
    float mended = smoothstep(0.6, 0.63, texture(tNoise, at / 131.0 + 0.3).b * 0.55 + texture(tNoise, at.yx / 37.0 + 0.11).g * 0.45);
    paint = mix(${glsl('asphalt')}, ${glsl('asphalt_new')}, mended) * (1.0 + d2 * 0.12 + w2 * 0.12);
    float fine2=texture(tNoise,at/7.3).g*.6+texture(tNoise,at.yx/3.1+.61).a*.4-.5;
    if(param<-.1) paint=driveEdge(paint);
    outC=gatePavement(vWorld,paint,w2,fine2);
    return;
  } else if (finish == 12) {
    // Main gate only. Nine ivory tiles, a second border along the
    // garden, then a five-tile inlay between successive red crossbands.
    vec2 t = at / vec2(.258,.258);
    vec2 cell=abs(vec2(floor(t.x)-4.,mod(floor(t.y),19.)-9.));
    float diamond=1.-step(.5,min(length(cell),length(cell-1.)));
    float border=max(step(4.5,cell.x),step(8.5,cell.y));
    vec3 red=vec3(.397,.118,.109)*(.92+.18*wash);
    float clear=1.-smoothstep(.082,.30,px);
    float inlay=mix(.042,diamond,clear);
    float band=max(border,inlay);
    if(param>.5)paint=mix(paint,red,band);
    vec2 j = abs(fract(t) - 0.5);
    float seen = 1.0 - smoothstep(0.06, 0.25, px);
    paint *= 0.93 + 0.14 * hash12(floor(t) + 3.0);
    paint *= .95 + .11*fine;
    float joint=seen*max(smoothstep(.455,.475,j.x),smoothstep(.455,.475,j.y));
    paint *= 1.0 - 0.22 * joint;
    response=mix(vec3(.59,0.,.49),PBR_CAST_PLASTER,joint);
    paint = mix(paint, vec3(0.42, 0.37, 0.28), smoothstep(0.45, 0.8, texture(tNoise, at / 3.3).a + wash * 0.5) * 0.4);
    if(param<0.){
      shine=wetStone(N,wash+.70*fine+.32*dabs,joint,fine+.46*dabs);
      paint*=1.-.53*shine.a;
    }
  } else if (finish == 13) {
    // paint on the road, worn by wheels
    paint = vPaint * (0.82 + 0.3 * fine) * (1.0 - 0.25 * smoothstep(0.15, 0.4, wash + dabs * 0.5));
  } else if (finish == 14) {
    // a wall painting seen too far off to read: its ochre ground, orange shapes, dark figures, pale squares
    float n1 = texture(tNoise, at / 1.7 + 0.2).r;
    float n2 = texture(tNoise, at / 0.6 + 0.7).g;
    paint = vec3(0.7, 0.54, 0.36) * (1.0 + dabs * 0.2 + wash * 0.2);
    paint = mix(paint, vec3(0.72, 0.32, 0.14), smoothstep(0.6, 0.63, n1));
    paint = mix(paint, vec3(0.78, 0.74, 0.6), step(0.9, hash12(floor(at / 0.26) + 2.0)) * step(n1, 0.55));
    paint = mix(paint, vec3(0.2, 0.14, 0.11), smoothstep(0.73, 0.76, n2) * step(n1, 0.6));
    dirt = 0.5;
  } else if (finish == 15) {
    // a pierced screen of small squares, dark behind
    vec2 j = abs(fract(at / param) - 0.5);
    float hole = step(max(j.x, j.y), 0.3) * (1.0 - smoothstep(0.2, 0.6, px / param));
    paint = mix(paint, vPaint * 0.25, hole);
  } else if (finish == 16) {
    // a plastered wall with a window to each bay of each storey, as the plain buildings have them, the plaster
    // peeling in patches; the number is how high a storey is
    float bay = 3.4;
    float bx = (fract(at.x / bay) - 0.5) * bay;
    float sy = at.y / param;
    float wy = (fract(sy) - 0.55) * param;
    float seen = 1.0 - smoothstep(0.5, 1.4, px);
    paint = mix(paint, vPaint * 0.62, step(abs(bx), 0.85) * step(abs(wy), 0.8) * seen);
    float glass = step(abs(bx), 0.75) * step(abs(wy), 0.7) * seen;
    response=mix(PBR_CAST_PLASTER,PBR_GLASS,glass);
    paint = mix(paint, mix(vec3(0.04, 0.08, 0.07), vec3(0.12, 0.22, 0.2), smoothstep(-0.6, 0.7, wy)), glass);
    // after dark a few have a light on (the glow is how many); a bar across each, dark against the room
    vec4 room = roomLight(vec2(floor(at.x / bay), floor(sy)) + vPaint.xy * 97.0, vMark.z, vMark.z * 0.35);
    shine = vec4(room.rgb * (1.0 - 0.7 * step(abs(wy - 0.1), 0.04)) * (0.75 + 0.25 * smoothstep(-0.7, 0.7, wy)), room.a * glass * step(0.001, vMark.z));
    paint *= 1.0 - 0.3 * step(abs(bx), 1.05) * step(0.8, wy) * step(wy, 0.95) * seen;
    paint = mix(paint, paint * vec3(0.76, 0.72, 0.68), smoothstep(0.6, 0.64, texture(tNoise, at * vec2(0.11, 0.09) + 0.4).b) * 0.6);
    paint *= 1.0 - 0.14 * (1.0 - smoothstep(0.03, 0.07, abs(fract(sy + 0.5) - 0.5) * param)) * (1.0 - smoothstep(0.05, 0.2, px));
    dirt = 1.6;
  } else if (finish == 17 || finish == 18) {
    // open work, the sky showing through: a railing's bars between two rails (the number is its height), or a
    // truss's chords and the braces zig-zagging between them (the number is how deep it is). Too far off to draw
    // bar by bar, as much of it is left as there is steel in it.
    float keep;
    float cover;
    float far;
    if (finish == 17) {
      keep = max(step(abs(fract(at.x / 0.14) - 0.5), 0.13), max(step(at.y, 0.07), step(param - 0.07, at.y)));
      cover = 0.32;
      far = smoothstep(0.035, 0.1, px);
    } else {
      float t = at.y / param;
      float cell = at.x / (param * 1.15);
      keep = max(max(step(t, 0.085), step(0.915, t)), step(abs(abs(fract(cell) - 0.5) * 2.0 - t), 0.075));
      cover = 0.36;
      far = smoothstep(0.05, 0.16, px / param);
    }
    if (mix(keep, step(hash12(floor(gl_FragCoord.xy)), cover), far) < 0.5) discard;
    dirt = 0.3;
  } else if (finish == 19) {
    // a lamp's glass: pale by day; lit, it is the light's own colour and brighter than white (the number is how bright)
    paint = mix(vPaint, vec3(0.9), 0.7);
    shine = vec4(vPaint * param / uEye, lampsOn());
    dirt = 0.2;
  } else if (finish == 20) {
    // cement plaster left bare: black runs down it from its top wherever rain comes off the coping, as many as the
    // thing says, and a paler patch here and there where it was mended
    float run = texture(tNoise, vec2(at.x * 0.37, 0.3)).g * 0.45 + texture(tNoise, vec2(at.x * 0.071, 0.71)).r * 0.35 + texture(tNoise, vec2(at.x * 1.9, at.y * 0.08)).b * 0.2;
    paint = mix(paint, paint * 1.14, smoothstep(0.62, 0.66, texture(tNoise, at * vec2(0.043, 0.21) + 0.5).r));
    paint = mix(paint, vec3(0.035, 0.034, 0.03), smoothstep(0.52, 0.66, run) * (0.35 + 0.5 * smoothstep(0.2, 0.9, fine + 0.5)) * param);
    dirt = 1.2;
${extraFinishes}
  }
  if(finish==23) {
    vec2 size=param>1.5?vec2(1.08,1.2):param>.5?vec2(.72,.71):vec2(.52,.57);
    paint=oldGlass(paint,at+size*.5,size,N,normalize(uCamPos-vWorld),px,.87);
  }
  // what a floodlight plays on after dark (the maker's wash): the face in the lamp's amber, as strong as it says
  if (finish != 8 && finish != 16 && finish != 19 && finish != 23 && vMark.z > 0.0) shine = vec4(mix(paint, vec3(1.0), 0.12) * vec3(1.0, 0.72, 0.48) * 0.8 * vMark.z / uEye, lampsOn());

  ${contactDetail}
  vec3 col;
  float lit=sunAt(vWorld);
  if (lying) {
    vec3 day=meadowLight(lit);
    if(uCastInk>0.){
      day=mix(day,paintedDaylight(leafDapple(vWorld.xz,lit)),uCastInk);
      // Keep the intentional red inlays and lime edging. Their existing
      // local UVs follow the bend in the footpath.
      if(finish!=38 && finish!=41){
        vec3 dab=pigment(at*vec2(1.7,1.13));
        paint=mix(paint,gouache(paint*vec3(1.131,1.041,.917),dab,.467),uCastInk);
      }
    }
    col = paint * (indirectLight(vWorld,lit,day) + lampsAt(vWorld.xz, vWorld.y));
  } else {
    // weather: grey down from the top in runs, green-black up from the ground
    paint = mix(paint, paint * vec3(0.5, 0.46, 0.44), smoothstep(0.5, 0.75, runs) * 0.3 * dirt);
    paint = mix(paint, vec3(0.22, 0.21, 0.15), (1.0 - smoothstep(0.0, 0.45, vWorld.y + wash * 0.5)) * 0.4 * dirt);
    lit *= smoothstep(0.02, 0.14, dot(N, uSunDir));
    vec3 sun = uSunColor * 0.42 + uSkyColor * 0.3;
    vec3 sky = mix(uSkyColor, vec3(dot(uSkyColor, vec3(0.333))), 0.55) * vec3(0.84, 0.9, 0.96) + 0.12;
    // (lamplight is read a step out from the face: the map's texel under a wall is the wall's)
    col = paint * (facadeLight(vWorld,N,lit,sky,sun) + lampsAt(vWorld.xz + N.xz * 0.6, vWorld.y, N));
  }
  col=pbrFinish(col,paint,N,vWorld,at,response,lit);
  // Thin bracts transmit more sky light than the dark leaves below.
  if(finish==5 && param< -1.975) col+=vPaint*(.11+uSkyColor*.26)*(1.-.92*uNight);
  else if(finish==5){
    float top=smoothstep(.015,.58,vWorld.y);
    float edge=1.-abs(dot(N,normalize(uCamPos-vWorld)));
    float light=.159+.132*max(N.y,0.)+.221*edge*edge;
    col+=mix(.71,1.,uCastInk)*top*paint*light*(uSkyColor*vec3(.66,.97,.91)+.12*uSunColor*lit);
  }
  if((finish==12||finish==41||finish==31||finish==6||(finish==28&&abs(param-2.309)<.004)) && uWet>.025 && N.y>.98)
    coverage=pbrPaving(col,vWorld,.5+wash+.24*fine,px,response.x);
  if (response.x<=0. && (lying || N.y > .68)) {
    vec3 E = normalize(uCamPos - vWorld);
    float gloss = max(0.,dot(reflect(-uSunDir,N),E));
    col += uWet*.18*pow(gloss,22.)*uSunColor*lit*(1.-uCloudiness);
  }
  col += arcadeLight(vWorld)*paint;
  if((finish==3 || finish==12) && param<0.)shine.rgb*=.48+.52*lit;
  col = mix(col, shine.rgb, shine.a);
  if(finish==5){
    if(vMark.z< -23.){
      float flatness=clamp(-24.-vMark.z,0.,1.);
      if(param< -1.21)col+=vPaint*flatness*(.14+.087*uCastInk)*(1.-.91*uNight);
      else col*=1.-.26*flatness;
    }
    coverage=plantMask();
  }
  outC = vec4(applyFog(col, vWorld), coverage);
}
`;

const signVertex = /* glsl */ `
${COMMON}
in float aLit;   // 1 for a board with a light of its own behind it
out vec3 vWorld;
out vec3 vNormal;
out vec2 vUv;
out float vLit;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  vNormal = normal;
  vUv = uv;
  vLit = aLit;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const signFragment = /* glsl */ `
${COMMON}
layout(location = 0) out vec4 outC;
in vec3 vWorld;
in vec3 vNormal;
in vec2 vUv;
in float vLit;
uniform sampler2D tSigns;
${arcadeLight}
${materialResponse}
void main() {
  vec4 s = texture(tSigns, vUv, -.62);
  // Keep light letters open when the mip footprint straddles several strokes.
  s.rgb=clamp((s.rgb-.5)*1.083+.5,0.,1.);
  // (letters standing on a wall with nothing behind them are cut out of the sheet)
  if (s.a < (vLit>2.5 ? .31 : .45)) discard;
  vec3 N = normalize(vNormal);
  if (dot(N, uCamPos - vWorld) < 0.0) N = -N;
  vec2 at = vWorld.xz + vWorld.y;
  // sign paint fades and chalks in the weather
  vec3 paint = pow(s.rgb, vec3(2.2)) * 0.86 * (0.92 + 0.16 * texture(tNoise, at / 1.7).r + (texture(tStrokes, at / 1.1).r - 0.5) * 0.12);
  float lit = smoothstep(0.02, 0.14, dot(N, uSunDir)) * sunAt(vWorld);
  vec3 sun = uSunColor * 0.42 + uSkyColor * 0.3;
  vec3 sky = mix(uSkyColor, vec3(dot(uSkyColor, vec3(0.333))), 0.55) * vec3(0.84, 0.9, 0.96) + 0.12;
  vec3 col = paint * (facadeLight(vWorld,N,lit,sky,sun) + lampsAt(vWorld.xz + N.xz * 0.6, vWorld.y, N));
  // a lit box shows its face by its own light after dark; one whose letters are the lamps (2) shows them burning
  // red and the board between them dim in their glow
  vec3 own = paint * vec3(1.0, 0.97, 0.9) * 1.25;
  if (vLit > 1.5) own = mix(vec3(0.5, 0.045, 0.03), vec3(1.0, 0.2, 0.12) * 2.6, smoothstep(0.15, 0.4, s.r - max(s.g, s.b)));
  if(vLit>2.5) {
    // Retain the deep bevel inside each letter even as the rolled face
    // picks up the sky. At night the sign catches the upward wall wash.
    float raised=smoothstep(.32,.69,s.g);
    vec3 alloy=mix(paint,vec3(.91,.826,.674),raised*.69);
    vec3 body=alloy*(.89+.31*lit);
    vec3 face=pbrFinish(body,alloy,N,vWorld,at,PBR_STEEL,lit);
    col=mix(body,face,.53*raised);
    own=mix(vec3(.038,.026,.018),vec3(1.19,.96,.698),raised);
  }
  col += arcadeLight(vWorld)*paint;
  col = mix(col, own / uEye, min(vLit, 1.0) * lampsOn());
  // Lettering should keep its own stroke widths through the paint pass.
  outC = vec4(applyFog(col, vWorld), uCastInk>0.?.5625:.4);
}
`;

let materials = null;
function materialsFor(field) {
  if(materials)return materials;
  const uniforms = { ...field.uniforms, uBrushLag:brushTrail(field.uniforms), tShrub:{value:boxwood()}, tAsphalt:field.roadUniforms?.tAsphalt ?? field.uniforms.tFacade,
    tRoughness:field.roadUniforms?.tRoughness ?? field.uniforms.tFacade };
  materials = {
    paint: new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vertex, fragmentShader: foreground(fragment,{potted:true}), uniforms, side: THREE.DoubleSide }),
    // Transparent strands leave the depth of the court and players intact.
    net: new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vertex, fragmentShader: foreground(fragment), uniforms, side: THREE.DoubleSide, transparent: true, depthWrite: false, forceSinglePass:true }),
    // what lies on the ground is drawn as if a hair above the roads' sheet, which is itself a hair above the ground
    ground: new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vertex, fragmentShader: fragment, uniforms, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -16 }),
    // a board's face stands a few centimetres off what carries it, and is drawn as if nearer still
    sign: new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: signVertex, fragmentShader: foreground(signFragment), uniforms: { ...field.uniforms, tSigns: { value: signSheet() } }, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }),
  };
  return materials;
}

// Standard pipes, posts and chair legs share the same unit circles.
const circles=new Map();
function circle(sides){
  let ring=circles.get(sides);
  if(ring)return ring;
  ring=[];
  for(let i=0;i<sides;i++){
    const a=i/sides*Math.PI*2,b=(i+1)/sides*Math.PI*2,mid=(a+b)/2;
    ring.push({a,b,c:Math.cos(a),s:Math.sin(a),d:Math.cos(b),t:Math.sin(b),mc:Math.cos(mid),ms:Math.sin(mid)});
  }
  circles.set(sides,ring);
  return ring;
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

/**
 * Something to lay a thing's shapes into. Set `colour`, `finish` and `param`, then lay; `at` turns and moves what
 * is laid inside it. `build()` gives the thing as an Object3D; what is solid in it goes in `solids`, for the walker:
 * { box: [x, z, wide, deep, high, turn] } or { post: [x, z, radius, high] }, in the thing's own metres.
 */
export function maker(field) {
  const sets = {paint:new PaintedFaces(),ground:new PaintedFaces(),net:new PaintedFaces()};
  // Reuse four corners. The face writer copies the completed vertices into
  // its own page before this scratch space is touched again.
  const corners=Array.from({length:4},()=>new Float64Array(5)),normal=new Float64Array(3);
  const tri=corners.slice(0,3),upward=[0,1,0];
  function corner(i,x,y,z,u,v){
    const q=corners[i];
    q[0]=x;q[1]=y;q[2]=z;q[3]=u;q[4]=v;
  }
  function quad(ax,ay,az,bx,by,bz,cx,cy,cz,dx,dy,dz,u,v){
    const x=bx-ax,y=by-ay,z=bz-az,p=dx-ax,q=dy-ay,r=dz-az;
    const w=Math.hypot(x,y,z),h=Math.hypot(p,q,r);
    const nx=y*r-z*q,ny=z*p-x*r,nz=x*q-y*p;
    const len=Math.hypot(nx,ny,nz)||1;
    normal[0]=nx/len;normal[1]=ny/len;normal[2]=nz/len;
    corner(0,ax,ay,az,u,v);
    corner(1,bx,by,bz,u+w,v);
    corner(2,cx,cy,cz,u+w,v+h);
    corner(3,dx,dy,dz,u,v+h);
    m.face(corners,normal);
  }
  const signs = { pos: [], nor: [], uv: [], lit: [] };
  const roots=[];
  let T = { c: 1, s: 0, x: 0, z: 0 };
  const place = ([x, y, z]) => [T.x + x * T.c + z * T.s, y, T.z - x * T.s + z * T.c];
  const turn = ([x, y, z]) => [x * T.c + z * T.s, y, -x * T.s + z * T.c];
  const m = {
    colour: [1, 1, 1],
    finish: FINISH.plain,
    param: 0,
    /** How what is laid next shines after dark: for glass and windows, how many of the rooms behind have a light on (1: all, always); for anything else, how strongly a floodlight washes it. */
    glow: 0,
    bud: null,
    solids: [],
    lights: [],
    planting(x,y,z,w,d,h,kind){
      roots.push([...place([x,y,z]),T.c,T.s,w,d,h,kind]);
    },
    /** A light hangs here (lights.js says what one is): `at` is [x, y, z] in what is being laid. */
    light(at, light) {
      m.lights.push({ ...light, at: place(at) });
    },
    /** Lays what `fn` lays turned `by` radians about the upright (three's way: +z towards +x) and moved to (x, z). */
    at(x, z, by, fn) {
      const was = T;
      const c = Math.cos(by);
      const s = Math.sin(by);
      T = { c: was.c * c - was.s * s, s: was.s * c + was.c * s, x: was.x + x * was.c + z * was.s, z: was.z - x * was.s + z * was.c };
      fn();
      T = was;
    },
    /** A flat face of three or four corners, each [x, y, z, u, v] with u and v in metres on the face. */
    face(pts, n, hinge) {
      const lying = m.finish === FINISH.avenue || m.finish === FINISH.paver || m.finish===FINISH.lawn || (m.finish === FINISH.slab && m.param > 0) || (m.finish >= FINISH.asphalt && m.finish <= FINISH.white);
      // Nets and decorative light curtains must not cast solid rectangular shadows.
      const cutout = m.finish === FINISH.strings || m.finish === FINISH.festive;
      const to = m.finish===FINISH.net ? sets.net : lying || cutout ? sets.ground : sets.paint;
      to.face(T,m,pts,n,m.glow< -23?(hinge??m.bud):null);
    },
    /** Four corners in order, a to b along the face and a to d up it; it faces the way b - a crossed with d - a does. */
    quad(a, b, c, d, u0 = 0, v0 = 0) {
      quad(a[0],a[1],a[2],b[0],b[1],b[2],c[0],c[1],c[2],d[0],d[1],d[2],u0,v0);
    },
    /** A box by its corners. `skip` names faces to leave out, of 'b' (bottom, left out unless asked), 't', 'n', 's', 'e', 'w' (-z, +z, +x, -x). */
    box(x0, y0, z0, x1, y1, z1, skip = 'b') {
      if (!skip.includes('s')) quad(x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1, x0, y0);
      if (!skip.includes('n')) quad(x1, y0, z0, x0, y0, z0, x0, y1, z0, x1, y1, z0, -x1, y0);
      if (!skip.includes('e')) quad(x1, y0, z1, x1, y0, z0, x1, y1, z0, x1, y1, z1, -z1, y0);
      if (!skip.includes('w')) quad(x0, y0, z0, x0, y0, z1, x0, y1, z1, x0, y1, z0, z0, y0);
      if (!skip.includes('t')) quad(x0, y1, z1, x1, y1, z1, x1, y1, z0, x0, y1, z0, x0, -z1);
      if (!skip.includes('b')) quad(x0, y0, z0, x1, y0, z0, x1, y0, z1, x0, y0, z1, x0, z0);
    },
    /** An upright round post, or a cone when the two radii differ, closed on top. */
    post(x, z, r0, r1, y0, y1, sides = 8, cap = true) {
      const ring=circle(sides);
      for(let i=0;i<ring.length;i++){
        const {a,b,c,s,d,t,mc,ms}=ring[i];
        const ax=x+c*r1,az=z+s*r1,bx=x+d*r1,bz=z+t*r1;
        corner(0,x+d*r0,y0,z+t*r0,b*r0,y0);
        corner(1,x+c*r0,y0,z+s*r0,a*r0,y0);
        corner(2,ax,y1,az,a*r0,y1);
        corner(3,bx,y1,bz,b*r0,y1);
        normal[0]=mc;normal[1]=0;normal[2]=ms;
        m.face(corners,normal);
        if(cap){
          corner(0,x,y1,z,0,0);
          corner(1,bx,y1,bz,r1,0);
          corner(2,ax,y1,az,r1,r1);
          m.face(tri,upward);
        }
      }
    },
    /** A round bar from one point to another. */
    tube(a, b, r, sides = 5) {
      const along = unit(sub(b, a));
      const side = unit(cross(along, Math.abs(along[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
      const up = cross(along, side);
      const L = Math.hypot(...sub(b, a)),ring=circle(sides);
      for(let i=0;i<ring.length;i++){
        const q=ring[i];
        for(let j=0;j<3;j++){
          const lo=(side[j]*q.c+up[j]*q.s)*r,hi=(side[j]*q.d+up[j]*q.t)*r;
          normal[j]=side[j]*q.mc+up[j]*q.ms;
          corners[0][j]=a[j]+lo;corners[1][j]=a[j]+hi;
          corners[2][j]=b[j]+hi;corners[3][j]=b[j]+lo;
        }
        corners[0][3]=corners[3][3]=q.a*r;
        corners[1][3]=corners[2][3]=q.b*r;
        corners[0][4]=corners[1][4]=0;
        corners[2][4]=corners[3][4]=L;
        m.face(corners,normal);
      }
    },
    /** A flat shape lying at a height: `ring` is its outline as [x, z], `holes` what is cut out of it. */
    flat(ring, y, holes = []) {
      const points = [ring, ...holes].flat();
      for (const tri of THREE.ShapeUtils.triangulateShape(ring.map(([x, z]) => new THREE.Vector2(x, z)), holes.map((hole) => hole.map(([x, z]) => new THREE.Vector2(x, z))))) {
        m.face(tri.map((k) => [points[k][0], y, points[k][1], points[k][0], points[k][1]]), [0, 1, 0]);
      }
    },
    /** An outline raised from one height to another, with a lid. */
    prism(ring, y0, y1, lid = true) {
      let area = 0;
      ring.forEach(([ax, az], i) => {
        const [bx, bz] = ring[(i + 1) % ring.length];
        area += ax * bz - bx * az;
      });
      const way = area > 0 ? ring : [...ring].reverse();
      let run = 0;
      way.forEach(([ax, az], i) => {
        const [bx, bz] = way[(i + 1) % way.length];
        m.quad([bx, y0, bz], [ax, y0, az], [ax, y1, az], [bx, y1, bz], run, y0);
        run += Math.hypot(bx - ax, bz - az);
      });
      if (lid) m.flat(ring, y1);
    },
    /** An upright wall from (ax, az) to (bx, bz), so thick, with its top. */
    wall(ax, az, bx, bz, y0, y1, thick) {
      const L = Math.hypot(bx - ax, bz - az);
      m.at(ax, az, Math.atan2(-(bz - az), bx - ax), () => m.box(0, y0, -thick / 2, L, y1, thick / 2));
    },
    /** A board's lettering from the sheet (signs.js), on four corners: bottom left, bottom right, top right, top left. `lit` for a box with a light in it, 2 for one whose letters are themselves lit. */
    sign(name, a, b, c, d, lit = false) {
      const [u0, v0, u1, v1] = signUv(name);
      const n = turn(unit(cross(sub(b, a), sub(d, a))));
      const corners = [[a, u0, v0], [b, u1, v0], [c, u1, v1], [d, u0, v1]];
      for (const k of [0, 1, 2, 0, 2, 3]) {
        signs.pos.push(...place(corners[k][0]));
        signs.nor.push(...n);
        signs.uv.push(corners[k][1], corners[k][2]);
        signs.lit.push(Number(lit));
      }
    },
    build() {
      const group = new THREE.Group();
      const mats = materialsFor(field);
      for (const [name, set] of Object.entries(sets)) {
        if(set.count)group.add(new THREE.Mesh(set.build(),mats[name]));
      }
      if (signs.pos.length) {
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(signs.pos, 3));
        geometry.setAttribute('normal', new THREE.Float32BufferAttribute(signs.nor, 3));
        geometry.setAttribute('uv', new THREE.Float32BufferAttribute(signs.uv, 2));
        geometry.setAttribute('aLit', new THREE.Float32BufferAttribute(signs.lit, 1));
        group.add(new THREE.Mesh(geometry, mats.sign));
      }
      if(roots.length)group.userData.plantRoots=roots;
      group.userData.solids = m.solids;
      group.userData.lights = m.lights;
      return group;
    },
  };
  return m;
}
