import {immersion} from '../../nature/immersion.js';
// Two tiled basins holding what is left of their water. The mesh is one flat
// sheet at the mirror's level: dry tile, damp margin and shallow water are all
// drawn on it, so the reflection needs a single plane and nothing is dug out
// of the opaque ground a few centimetres below.
import * as THREE from 'three';
import { COMMON } from '../../lib/index.js';
import { rippleProjection } from '../../nature/water-view.js';
import { waterContacts } from '../../nature/water-contact.js';
import { aeTurn, waterLine, gardenPools, bridge, gardenCoping as coping } from './ae-layout.js';

// Top of the tiled coping built by rim() in academic-garden.js. It throws a
// shadow across the exposed floor.
const num=x=>x.toFixed(4);

const vertex=/* glsl */ `
in vec4 aWall;
out vec4 vWall;
out vec3 vWorld;
out vec2 vPool;
void main(){
  vWall=aWall;
  vPool=position.xz;
  vec4 at=modelMatrix*vec4(position,1.);
  vWorld=at.xyz;
  gl_Position=projectionMatrix*viewMatrix*at;
}
`;

const fragment=/* glsl */ `
${COMMON}
${rippleProjection}
${waterContacts}
${immersion}
uniform float uGardenReflect;
uniform mat4 uPoolProjection,modelMatrix;
uniform sampler2D tPoolReflection;
in vec4 vWall;
in vec3 vWorld;
in vec2 vPool;
layout(location=0) out vec4 outC;

vec2 drop(vec2 q){
  vec4 seed=hash42(floor(q));
  vec2 p=fract(q)-.5+(seed.xy-.5)*.26;
  float r=length(p);
  float t=fract(.97*uTime*(1.17+.35*seed.w)+seed.z);
  float travel=r-t*.383;
  return p/max(r,.001)*sin(travel*89.)*(1.-smoothstep(.015,.114,abs(travel)))*(1.-t);
}
// Sunlight gathered on the floor. Three equal swells 120 degrees apart sum to
// 3 inside a cell, -1 on the strands between cells and -1.5 where strands
// meet, so the troughs are a joined web. Bend the position rather than the
// phases and it stays joined while it moves.
float poolWeb(vec2 p,float breath){
  vec3 phase=vec3(dot(p,vec2(9.11,1.28)),dot(p,vec2(-5.66,7.25)),dot(p,vec2(-3.45,-8.53)));
  phase.x+=breath;
  float sum=dot(cos(phase),vec3(1.));
  return 1.-smoothstep(mix(-1.42,-1.16,uCastInk),mix(-.24,-.7,uCastInk),sum);
}
void main(){
  vec3 eye=uCamPos-vWorld,V=normalize(eye);
  mat3 toPool=transpose(mat3(modelMatrix));
  // Metres of floor under a pixel, kept per axis. From the bank a tile is
  // squeezed along the view long before it is across it.
  vec2 gx=dFdx(vPool),gy=dFdy(vPool);
  vec2 foot=sqrt(gx*gx+gy*gy);
  float pixel=max(foot.x,foot.y);
  float fine=1.-smoothstep(.026,.117,pixel);
  float mid=1.-smoothstep(.07,.34,pixel);

  vec3 live=waterContact(vWorld.xz);
  vec2 wind=normalize(uWind.xy+vec2(.003,.001)),across=vec2(-wind.y,wind.x);
  vec2 r=vec2(dot(vWorld.xz,wind),dot(vWorld.xz,across));
  vec4 slow=texture(tNoise,r*vec2(.104,.057)-vec2(.023*uTime,0.));
  vec4 quick=texture(tNoiseHi,r*vec2(.61,.27)+(slow.rg-.5)*.22-vec2(.11,.012)*uTime);

  // Depth over a settled, dished floor: positive is water, negative is bare
  // tile. It runs out before the walls, and the short arm stands drier. Rain
  // brings both up. The edge drifts a few centimetres with the breeze.
  vec2 inset=min(vPool-vWall.xy,vWall.zw-vPool)-.189;
  float bank=min(inset.x,inset.y);
  float arm=step(-4.75,vWall.x);
  float soak=min(uWet,1.);
  vec4 broad=texture(tNoiseHi,vPool*.031+vec2(.17,.61));
  vec4 grain=texture(tNoise,vPool*.19);
  vec2 dish=smoothstep(vec2(-.2),vec2(6.),inset);
  float depth=.139*dish.x*dish.y-mix(.046,.072,arm)+.04*soak;
  depth+=.183*(broad.r-.5)+.017*(grain.r-.5)+.008*(slow.b-.5)+.008*live.z;
  // Keep the shallow centre of the long basin continuous beneath the
  // footbridge. Narrow, exposed margins show the original tile bed.
  float cover=smoothstep(mix(.69,.87,arm),mix(1.73,2.35,arm),bank);
  depth=mix(min(-.015,depth),max(mix(.041,.003,arm),depth),cover);
  float body=max(depth,0.);
  float afloat=smoothstep(.002,.06,depth);

  // Fine ripples live inside drifting cat's-paws. Between them the sheet is
  // calm. A thin film at the margin hardly moves at all.
  float gust=smoothstep(.45,.66,slow.b)*(.4+.2*min(3.,uWind.z));
  vec2 chop=(quick.rg-.5)*fine;
  vec2 breeze=(slow.rg-.5)*.031+chop*.062*gust;
  vec2 pulse=live.xy/(1.+1.4*length(live.xy));
  if(uRain>.01)pulse+=uRain*fine*(drop(vWorld.xz*1.73)+drop(vWorld.xz*1.08+8.33))*.142;
  vec2 tilt=(wind*breeze.x+across*breeze.y+pulse)*afloat;
  // At this depth true refraction moves a joint by millimetres. Sway is the
  // same motion in metres, enlarged until it can be seen from the path.
  vec2 bend=(slow.rg-.5)*.05+chop*(.05+.06*gust);
  vec2 sway=(wind*bend.x+across*bend.y-pulse*.684)*afloat;
  vec3 down=toPool*refract(-V,vec3(0.,1.,0.),.751);
  vec2 p=vPool+body*down.xz/max(.3,-down.y)+(toPool*vec3(sway.x,0.,sway.y)).xz;

  // Alternating glazed squares, laid from the wall at the coping's pitch.
  // Joints and squares are averaged over the pixel, so they settle into one
  // cyan in the distance instead of crawling.
  vec2 q=(p-vWall.xy-.189)/.383,wide=max(foot/.383,.004);
  vec2 joint=.5-abs(fract(q)-.5);
  vec2 cut=max(min(joint+.5*wide,.021)-max(joint-.5*wide,-.021),0.)/wide;
  float grout=1.-(1.-cut.x)*(1.-cut.y);
  vec2 square=clamp((abs(fract(q*.5)-.5)-.25)/max(.25*wide,.004),-1.,1.);
  square*=1.-smoothstep(.6,1.6,wide);
  float shade=(hash12(floor(q))-.5)*fine;
  vec3 paint=mix(vec3(.174,.361,.392),vec3(.317,.464,.483),.5+.5*square.x*square.y);
  paint*=.91+.18*broad.g+.13*shade;

  // Sun and dust take the glaze off what stands dry. Wear comes in patches
  // metres across, not as an even speckle.
  float dry=1.-smoothstep(-.05,-.012,depth);
  float worn=smoothstep(.5,.6,.45*grain.g+.55*broad.b+.1*shade)*(.2+.8*dry);
  paint=mix(paint,vec3(.446,.428,.382)*(.93+.14*grain.b),.74*worn);
  paint=mix(paint,vec3(.58,.56,.512),grout*(.4+.42*smoothstep(.4,.56,grain.b)));
  float lime=smoothstep(-.042,-.031,depth)*(1.-smoothstep(-.027,-.016,depth));
  paint=mix(paint,vec3(.69,.675,.585),.46*lime*smoothstep(.42,.58,grain.a)*mid*(1.-soak));
  // The iron outlets weep a little. Same places as pools() in academic-garden.js.
  float row=p.y<4.49?-1.2:p.y<15.87?10.18:p.y<29.21?21.57:36.85;
  vec2 valve=arm>.5?vec2(5.66,-1.25):vec2(-12.475,row);
  float weep=1.-smoothstep(.34,1.35,distance(p,valve)-.2*arm+.9*(grain.g-.5));
  float rust=.28*weep+.32*dry*smoothstep(.59,.72,.6*grain.a+.4*broad.a);
  paint=mix(paint,vec3(.395,.185,.085),rust);
  float silt=smoothstep(.05,.13,depth)*smoothstep(.42,.6,broad.g);
  paint=mix(paint,vec3(.13,.235,.185),.24*silt*(1.-.5*uCastInk));
  float corner=1.-smoothstep(0.,.3,bank+.22*(grain.r-.5));
  paint=mix(paint,vec3(.3,.272,.2),.34*corner);

  // Wet tile is deeper in colour. Water then takes the red out of it. The
  // painted look gathers that into a few soft-edged washes of aqua.
  float damp=max(smoothstep(-.024,-.004,depth),.8*soak);
  paint*=mix(vec3(1.),vec3(.76,.86,.88),damp);
  float shelf=body/.044;
  shelf=.044*(floor(shelf)+smoothstep(.3,.7,fract(shelf)));
  paint*=exp(-mix(body,shelf,.7*uCastInk)*vec3(6.4,1.5,.9));

  // The coping's shadow: how high has the ray to the sun climbed by the time
  // it reaches a wall? Minimum, since the close shadow map may hold it too.
  vec3 sunward=toPool*uSunDir;
  vec2 ahead=mix(p-vWall.xy,vWall.zw-p,step(0.,sunward.xz))-.189;
  vec2 reach=max(ahead,0.)/max(abs(sunward.xz),.001);
  float climb=min(reach.x,reach.y)*sunward.y;
  float blur=.02+.4*pixel;
  float clear=smoothstep(${num(coping-waterLine)}-blur,${num(coping-waterLine)}+blur,climb);
  float light=min(sunAt(vWorld),mix(1.,clear,smoothstep(.015,.07,uSunDir.y)));

  // A crest gathers light below it and a trough spreads it, so rings from the
  // simulation cross the floor as well as the surface.
  float lens=0.;
  if(live.z>.004&&depth>0.&&mid>.01){
    float dx=waterContact(vWorld.xz+vec2(.1,0.)).x-live.x;
    float dz=waterContact(vWorld.xz+vec2(0.,.1)).y-live.y;
    lens=clamp(-3.5*(dx+dz),-.4,1.);
  }
  vec2 warped=p+(slow.gr-.5)*.95+(quick.ab-.5)*.3+uTime*vec2(.045,-.031);
  float net=poolWeb(warped,.6*sin(.53*uTime+4.*slow.a))*smoothstep(.38,.6,slow.a);
  vec3 direct=meadowLight(light)+lampsAt(vWorld.xz,vWorld.y);
  direct+=uSunColor*(light*mid*smoothstep(.012,.07,depth))*(.34*net-.04+.4*lens);
  float deck=(1.-arm)*(1.-smoothstep(${num(bridge.width*.5-.3)},${num(bridge.width*.5+.5)},abs(p.y-${num(bridge.z)})));
  vec3 bed=paint*direct*(.8+.2*smoothstep(0.,.42,bank))*(1.-.42*deck);

  vec3 N=normalize(vec3(tilt.x,1.,tilt.y)),refl=reflect(-V,N);
  float facing=clamp(dot(V,N),0.,1.);
  float glass=(.12+.77*pow(1.-facing,3.27))*(1.-.09*uCastInk);
  vec3 air=mix(uFogColor*.9,uSkyColor*1.3,smoothstep(0.,.41,refl.y));

  // The last of the water runs along the joints and stops tile by tile.
  float edge=depth+.011*grout*fine+.01*shade;
  float soft=.0022+.03*pixel;
  float sheet=smoothstep(-soft,soft,edge);
  vec3 mirror=air;
  if(sheet>.002&&uGardenReflect>.001){
    vec4 clip=uPoolProjection*vec4(vWorld,1.);
    vec3 st=rippleUV(clip,uPoolProjection,eye,refl,.36);
    // Draw the image out vertically, as still water does. In the painted look
    // the lighter neighbour wins, which drops window bars and thin twigs and
    // leaves the large silhouettes.
    vec2 low=uReflectionSpan.zw,high=uReflectionSpan.xy-low;
    vec2 drag=vec2(0.,low.y*mix(2.,5.,uCastInk));
    vec3 a=texture(tPoolReflection,st.xy).rgb;
    vec3 b=texture(tPoolReflection,min(st.xy+drag,high)).rgb;
    vec3 c=texture(tPoolReflection,max(st.xy-drag,low)).rgb;
    vec3 image=mix(.5*a+.25*(b+c),max(a,max(b,c)),.4*uCastInk);
    mirror=mix(air,image,st.z*uGardenReflect);
  }
  // Lift dark reflections towards the sky so trees never punch a black hole
  // in pale tile. A cat's-paw blurs them further, and reads from far away.
  mirror=mix(mirror,air,.14+.2*uCastInk+.2*gust);
  vec3 water=mix(bed,mirror*vec3(.94,.985,1.),glass*(.55+.45*smoothstep(0.,.03,depth)));

  // Rings have a lit and an unlit side from any angle, even from overhead.
  float push=dot(pulse,normalize(uSunDir.xz+vec2(.0001)))*afloat;
  water*=1.+clamp(push*mix(1.5,2.3,uCastInk),-.21,.29);

  // Glints need a reason: the sun's path, a breath of wind or a disturbance.
  vec2 marks=inkRipples(vPool,(slow.rg-.5)*.3+sway*1.4+uTime*.023,.92,pixel);
  float gloss=max(0.,dot(refl,uSunDir));
  float spark=mix(.95,.3,uCastInk)*pow(gloss,420.)+mix(.15,.4,uCastInk)*marks.y*pow(gloss,18.);
  water+=uSunColor*(light*afloat*spark);
  water+=uSkyColor*(afloat*marks.y*(.08*gust+.22*live.z)*(.5+.5*uCastInk));

  // Darken the receding face and light the windward lip. Driven by
  // the signed slope, so crossing wave fronts brighten or cancel in place.
  float crest = dot(live.xy,normalize(V.xz+vec2(.0001)));
  float foam = smoothstep(.011,.085,crest*.84 + .38*live.x);
  water*=1.-.196*smoothstep(.008,.09,-crest);
  water+=waterLight(live,refl)*afloat;
  water+=vec3(.78,.97,1.)*foam*(.052+.071*uCastInk)*afloat*direct;
  water=immersed(water,vWorld,V,live);
  vec3 bare=mix(bed,air,.4*glass*damp);
  outC=vec4(applyFog(mix(bare,water,sheet),vWorld),plantMask());
}
`;

export function gardenWater(field){
  const g=new THREE.BufferGeometry(),pos=[],walls=[],tris=[];
  for(const {x0,x1,z0,z1} of gardenPools){
    const i=pos.length/3;
    for(const [u,v] of [[x0,z0],[x0,z1],[x1,z1],[x1,z0]]){
      pos.push(u,waterLine,v);
      walls.push(x0,z0,x1,z1);
    }
    tris.push(i,i+1,i+2,i+2,i+3,i);
  }
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('aWall',new THREE.Float32BufferAttribute(walls,4));
  g.setIndex(tris);
  const surface=new THREE.Mesh(g,new THREE.ShaderMaterial({
    glslVersion:THREE.GLSL3,uniforms:field.uniforms,vertexShader:vertex,fragmentShader:fragment,
    // A constant bias only, for the aerial view. A slope factor would pull
    // the sheet over the foot of the low coping at walking height.
    polygonOffset:true,polygonOffsetFactor:0,polygonOffsetUnits:-6
  }));
  surface.rotation.y=aeTurn;
  surface.name='AE water gardens';
  surface.userData.waterSurface=true;
  return surface;
}
