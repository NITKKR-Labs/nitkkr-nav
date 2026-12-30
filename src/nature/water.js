import {immersion} from './immersion.js';
// All water surfaces share one planar mirror. The campus, physics, weather and
// shadow passes run once. Only visible water needs a second colour pass.
import * as THREE from 'three';
import { COMMON } from '../lib/index.js';
import { COURTS, fieldPoint } from '../campus/architecture/sports-layout.js';
import { MAP } from '../campus/map.js';
import { waterFrame, rippleProjection, closeLens } from './water-view.js';
import { waterContacts, waterTouch } from './water-contact.js';
import { bankDistances, waterDetail, waterLenses, leafDrift } from './water-detail.js';
import { prepareReflection } from './reflection-scene.js';
import { parkBasin, parkOutline } from '../campus/architecture/fountain-layout.js';
import { poolOutline, waterLine } from '../campus/architecture/ae-layout.js';
import { senateBasin } from '../campus/architecture/senate-layout.js';

const lake = MAP.water.find(w=>w.id==='way/258375013');
const senateCentre=MAP.water.find(w=>w.id==='traced/pond1')?.centroid??[0,0];
export const mainLake = lake?.polygon;
export const waterY = .075;

// Local metres from the lake's north corner along the two surveyed banks.
export function onLake(u,v) {
  const [a,b,,d]=mainLake;
  const width=Math.hypot(b[0]-a[0],b[1]-a[1]);
  const length=Math.hypot(d[0]-a[0],d[1]-a[1]);
  return [
    a[0]+u*(b[0]-a[0])/width+v*(d[0]-a[0])/length,
    a[1]+u*(b[1]-a[1])/width+v*(d[1]-a[1])/length,
  ];
}

const vertex = /* glsl */ `
in float aLake;
in vec4 aBanks;
out vec4 vBanks;
uniform float uPond, uSenateFlow;
out vec3 vWorld;
flat out float vLake;
void main() {
  vec4 p=modelMatrix*vec4(position,1.);
  // The small forecourt has only a film above the paving when dry.
  // Reach the contact plane before spray and wading can switch on.
  if(aLake<-.5)p.y=mix(.011,p.y,smoothstep(.012,.15,max(uPond,uSenateFlow)));
  vWorld=p.xyz;
  vBanks=aBanks;
  vLake=aLake;
  gl_Position=projectionMatrix*viewMatrix*p;
}
`;

const fragment = /* glsl */ `
${COMMON}
layout(location=0) out vec4 outC;
uniform sampler2D tReflection;
uniform mat4 uReflection;
${rippleProjection}
${waterContacts}
${waterLenses}
${leafDrift}
${immersion}
uniform vec4 uFlock[5]; // centre xz and velocity xz in metres per second
uniform vec3 uSodium[4];
uniform float uReflect;
uniform float uSenateFlow;
in vec3 vWorld;
in vec4 vBanks;
flat in float vLake;

vec2 rain(vec2 p) {
  vec2 cell=floor(p);
  vec4 seed=hash42(cell);
  vec2 d=fract(p)-.5-(seed.rg-.5)*.42;
  float phase=fract(uTime*(.9+seed.b*.64)+seed.a);
  float r=length(d);
  float wave=sin((r-phase*.37)*72.);
  float ring=(1.-smoothstep(.04,.11,abs(r-phase*.37)))*(1.-phase);
  return d/max(r,.001)*ring*wave;
}
void main() {
  vec2 p=vWorld.xz;
  vec3 eye=cameraPosition-vWorld;
  float distanceToEye=length(eye);
  vec3 view=eye/max(.001,distanceToEye);
  float nearby=1.-smoothstep(25.,94.,distanceToEye);
  vec2 wind=uWindScroll;
  vec3 wave=texture(tNoise,p/13.7-wind*.006).rgb;
  vec3 wake=texture(tNoise,p.yx/4.8-wind.yx*.012).rgb;
  vec2 small=texture(tNoise,(p+wind*.041)*.73+wave.zy*.025).rg;
  vec2 slope=(wave.xy-.5)*.09+(wake.yz-.5)*.073+(small-.5)*.11*nearby;
  slope+=vec2(.008,.004)*sin(dot(p,vec2(4.,-8.))+uTime*2.+wake.x*2.);
  slope*=.53+.057*min(uWind.z,8.)+.6*uRain;
  float waterPixel=max(length(dFdx(p)),length(dFdy(p)));
  float bank=min(min(vBanks.x,vBanks.y),min(vBanks.z,vBanks.w));
  float sparkle=0.;
  if(vLake>.5){
    // Two long, shallow cross swells. Fade short waves below the
    // pixel footprint so the far bank stays still in a walking view.
    float close=1.-smoothstep(.053,.51,waterPixel);
    slope*=.47+.47*close;
    float swell=sin(dot(p,vec2(2.78,6.14))-uTime*1.49+wave.z*3.7);
    float crossWave=sin(dot(p,vec2(-5.53,4.33))-uTime*1.76+wake.r*2.92);
    vec2 windBreak;
    float catspaw=gustAt(p,windBreak);
    slope+=(vec2(.006,.014)*swell+vec2(-.009,.007)*crossWave);
    // Shorter fronts run across the long swells. Break up the ridge
    // with the same local field that turns over the leaves on the bank.
    vec2 axis=uWind.xy;
    float crest=sin(dot(p,axis)*21.6-3.53*uCanopyFlow.z+6.1*wake.y+11.*windBreak.x);
    slope+=axis*(.026*close*crest)*(.21+.92*windBreak.y);
    float windSea=smoothstep(.08,2.33,uCanopyFlow.w);
    slope*=(.33+.67*windSea)*(.74+.937*catspaw);
    slope*=.71+.29*smoothstep(0.,1.22,bank);
    // A thin crest breaks up where the two waves meet. Filter it out
    // when the distance would turn highlights into single-pixel noise.
    float crossing=smoothstep(.22,.884,.52*swell+.45*crossWave+.73*(wave.g-.5));
    float lip=smoothstep(.904,.999,crest);
    sparkle=crossing*lip*smoothstep(.519,.794,small.y+.65*(wake.g-.5));
    sparkle*=windSea*(1.-smoothstep(.014,.079,waterPixel));
  }
  slope*=1.-.25*uCastInk;
  if(uRain>.01 && nearby>.01) slope+=uRain*nearby*(rain(p*2.1)+rain(p*1.17+41.02))*.08;
  float foam=0.;
  float contact=1.;
  if(vLake>.5 && nearby>.01) {
    // Bow wave, diverging wake and intermittent rings in the propulsive stroke.
    for(int i=0;i<5;i++) {
      vec2 delta=p-uFlock[i].xy;
      float d2=dot(delta,delta);
      if(d2>10.24) continue;
      float speed=length(uFlock[i].zw);
      if(speed<.001)continue;
      vec2 front=uFlock[i].zw/speed;
      float glide=smoothstep(.095,.49,speed);
      vec2 side=vec2(-front.y,front.x);
      float trail=-dot(delta,front);
      float x=dot(delta,side);
      float d=sqrt(d2);
      float hull=length(vec2(trail*.68,x));
      float s=abs(x)-.13-.43*sqrt(max(0.,trail+.06));
      float stem=exp(-s*s*29.)*smoothstep(-.09,.36,trail)*(1.-smoothstep(.23,1.41+1.53*glide,trail));
      float stroke=sin(6.28*trail-uCanopyFlow.z*3.76+float(i)*.83);
      float curl=sin(35.*s+stroke+.93*wake.r);
      float circle=sin(hull*32.-uCanopyFlow.z*4.1)*exp(-hull*3.33);
      float gain=.66+.61*glide;
      slope+=side*sign(x)*stem*curl*.079*gain+delta/max(d,.01)*circle*.098;
      foam+=stem*smoothstep(.15,.92,curl)*(.312+.128*stroke)*gain+max(0.,circle)*.315;
      contact*=smoothstep(.072,.269,hull);
    }
  }
  float shallow=0.;
  if(vLake<-.5) {
    // In ordinary weather the floor is exposed beneath only a film
    // of water. Only the seasonal display excites the eight outlets.
    shallow=max(uPond,uSenateFlow);
    slope*=.14+.68*shallow;
    if(uSenateFlow>.0) {
      vec2 delta=p-vec2(${senateCentre.map(v=>v.toFixed(4)).join(',')});
      float angle=floor(atan(delta.y,delta.x+.00001)*8./TAU+.5)*TAU/8.;
      vec2 jet=delta-vec2(cos(angle),sin(angle))*${senateBasin.jetRadius};
      if(length(delta)<.8)jet=delta;
      float r=length(jet);
      slope+=jet/max(.035,r)*sin(29.*r-uTime*10.)*.051*(1.-smoothstep(.12,.74,r));
    }
  }
  vec3 ripple=waterContact(p);
  slope+=ripple.xy;
  vec3 N=normalize(vec3(slope.x,1.,slope.y));
  vec3 ray=reflect(-view,N);
  float sun=groundSun(p);
  vec3 sky=mix(uFogColor,uSkyColor*1.46,smoothstep(.02,.87,ray.y));
  float facing=clamp(dot(view,N),0.,1.);
  float fresnel=vLake>.5?.12+.77*pow(1.-facing,3.46):.064+.76*pow(1.-facing,3.85);
  vec3 mirror=sky;
  if(vLake>.5 && uReflect>.01) {
    vec4 clip=uReflection*vec4(vWorld,1.);
    vec3 uv=rippleUV(clip,uReflection,eye,ray,.41);
    mirror=mix(sky,texture(tReflection,uv.xy).rgb,uv.z*uReflect);
  }
  vec3 algae=mix(vec3(.029,.096,.056),vec3(.145,.254,.055),.22+.56*wave.z);
  if(vLake>.5)algae=mix(vec3(.004,.028,.025),vec3(.028,.117,.088),.19+.62*wave.z);
  vec3 water=algae*(uSkyColor*.6+uSunColor*(.17+.45*sun));
  vec3 painted=mix(vec3(.04,.14,.118),vec3(.098,.234,.175),smoothstep(.4,.6,wave.x));
  water=mix(painted*meadowLight(sun),water,uRealism);
  vec2 marks=vec2(0.);
  if(uCastInk>0.){
    marks=inkRipples(p,(wave.rg-.5)*.305+(wake.gb-.5)*.067-wind*.009,.73,waterPixel);
    float deep=.69*wave.z+.31*wake.g+.17*marks.x;
    vec3 cobalt=mix(vec3(.002,.061,.052),vec3(.012,.128,.095),smoothstep(.36,.48,deep));
    cobalt=mix(cobalt,vec3(.023,.199,.125),smoothstep(.557,.65,deep));
    vec3 lake=cobalt*(1.+.52*marks.x)*paintedDaylight(sun);
    water=mix(water,lake,uCastInk);
    // The shore stays registered to the physical mirror. Let a wash of
    // cool green show through, even between dark reflected branches.
    float reflectedWeight=clamp(.159+.782*pow(1.-facing,2.81)+marks.x*.224,.065,.93);
    fresnel=mix(fresnel,reflectedWeight,uCastInk);
  }
  if(vLake>.5){
    // Sun picks out the warm, suspended sediment as the bank shallows.
    // The deeper, colder pools retain a clear reflection between gusts.
    float day=smoothstep(.087,.38,uSunDir.y)*(1.-uRain);
    float wash=smoothstep(.294,.625,wave.z-.087*marks.x);
    water+=uSkyColor*vec3(.031,.022,.014)*day*(.38+wash);
    // Refract the shelf, not the bank. Its edge stays fixed as the
    // reflected canopy and the light on the submerged stones move.
    float shelf=(1.-smoothstep(.51,4.52,bank+1.16*(wave.g-.5)))*nearby;
    shelf*=smoothstep(.083,.45,facing);
    if(shelf>.003){
      vec2 bed=p-view.xz*min(.74,bank*.178)+slope*(.63+bank*.26);
      vec4 rock=textureLod(tWaterDetail,bed*.629+.037*wave.xy,waterMip(waterPixel)+log2(.629));
      vec3 ochre=mix(vec3(.085,.121,.059),vec3(.358,.273,.127),rock.a);
      vec3 floorTint=ochre*(.21+1.05*rock.b);
      // The suspended green tint absorbs more red as the bank drops.
      floorTint=mix(floorTint,vec3(.039,.219,.079),.14+.41*uCastInk);
      float net=lightNet(bed,.77*(wave.gr-.5)+.21*(wake.br-.5),waterPixel);
      vec3 rays=vec3(.225,.249,.072)*net*(.78*sun+.116)*(1.-uRain);
      vec3 daylight=mix(meadowLight(sun),paintedDaylight(sun),uCastInk);
      daylight+=vec3(.424,.398,.116)*uSkyColor*(.52+.31*net);
      water=mix(water,(floorTint+rays)*daylight,.553*shelf);
      fresnel*=1.-.483*shelf;
    }
    float under=smoothstep(.024,.51,bank);
    water*=.47+.53*under;
    // Let cool reflections sit above the green body without turning
    // the lake into a second sky in the painted look.
    mirror*=mix(vec3(.937,.986,1.),vec3(.658,.804,.888),uCastInk);
  }
  if(vLake<-.5){
    // Mottled silt and the old ochre floor show through. Keep a darker
    // film beside the drain and in the low spots after rain.
    marks.y*=smoothstep(.14,.75,shallow)*(1.-uSnow);
    vec3 grain=texture(tNoise,p*.938).rgb;
    float mud=.51*grain.r+.49*texture(tNoise,p*.191).b;
    float dampness=smoothstep(.23,.64,.46*grain.b+.54*mud+.53*shallow);
    vec3 floorTint=mix(vec3(.182,.089,.049),vec3(.413,.224,.121),mud);
    floorTint*=.92+.25*grain.g-.32*dampness;
    vec3 daylight=mix(uSkyColor*.66+uSunColor*(.14+.55*sun),paintedDaylight(sun),uCastInk);
    vec3 tint=mix(floorTint,vec3(.801,.835,.887),uSnow*.91);
    water=mix(tint*daylight,water,shallow*.13);
    fresnel*=mix(.037,.71,dampness*shallow+.17*dampness);
  }
  vec3 color=mix(water,mirror*vec3(.84,.96,.97),fresnel);
  if(vLake>.5){
    // The steep reflections near the bank are mostly cool skylight.
    float twilight=(uEvening.x+.72*uEvening.y)*smoothstep(.067,.32,view.y);
    color=mix(color,color*vec3(.737,.789,1.04)+vec3(.002,.005,.026),twilight);
    color+=sparkle*(sun*uSunColor+.47*uSkyColor)*(.019+.262*fresnel)*(1.-uRain);
  }
  float glint=max(.0,dot(uSunDir,ray));
  float spec=pow(glint,100.)*.18+pow(glint,3400.)*2.;
  if(uCastInk>0.){
    float edge=marks.y*smoothstep(.321,.727,wake.g+.17*wave.x);
    vec3 glimmer=mix(uSkyColor,uFogColor,.46);
    color+=glimmer*vec3(.62,1.,1.09)*edge*(.166+.15*fresnel)*uCastInk;
    spec=mix(spec,pow(glint,163.)*(.184+.95*edge),uCastInk);
  }
  if(vLake<-.5)spec*=.046+.75*shallow;
  // Wind spreads the low sun along a narrow path. Only the faces of
  // passing waves angled towards it carry a hot, horizontal streak.
  if(vLake>.5&&uSunDir.y<.43&&uNight<.16){
    float low=(1.-smoothstep(.12,.43,uSunDir.y))*(1.-uRain)*(1.-smoothstep(.01,.16,uNight));
    vec2 east=normalize(uSunDir.xz);
    float column=dot(-view.xz,vec2(-east.y,east.x));
    float strip=column+.71*dot(slope,vec2(-east.y,east.x));
    float reach=smoothstep(.71,.94,dot(-view.xz,east))*(1.-smoothstep(.06,.38,abs(view.y-uSunDir.y)));
    float fine=1.-smoothstep(.064,.24,waterPixel);
    float crest=sin(22.4*dot(p,east)-3.1*uCanopyFlow.z+wake.r*6.+wave.g*12.);
    float ridge=sin(7.2*dot(p,east)-1.77*uCanopyFlow.z+wave.r*11.);
    float shimmer=smoothstep(.568,.792,.47*wake.g+.53*wave.b+.143*ridge+.192*crest*fine+.485*(small.x-.5)*fine);
    float path=exp(-2816.*strip*strip);
    spec+=low*reach*path*(.022+4.32*shimmer*shimmer);
    float evening=uEvening.x+uEvening.y;
    if(evening>.001){
      // A broken ribbon of glints. Resolve the narrowest wave fronts
      // only when their spacing covers enough pixels. Use the reflected
      // sky to mask the reeds and trees occluding the sinking sun.
      float openSky=smoothstep(.023,.159,dot(mirror,vec3(.429,.471,.1)));
      float span=dot(p,east);
      float width=column+.34*dot(slope,vec2(-east.y,east.x));
      float reachSky=low*evening*openSky*smoothstep(.64,.89,dot(-view.xz,east))
        *(1.-smoothstep(.22,.675,abs(view.y-uSunDir.y)));
      float phase=span*37.8-4.7*uCanopyFlow.z+wave.x*5.+wake.y*3.;
      float flash=sin(phase)*(1.-smoothstep(.041,.112,waterPixel));
      float line=smoothstep(.166,.654,(.421*crest+.44*(small.x-.5))*fine+.26*ridge+.54*flash);
      float along=exp(-394.*width*width);
      float spark=smoothstep(.26,.772,.69*line+.35*(wave.z-.54)+.29*(wake.g-.5));
      float finePath=along*(along*(.038+1.07*line)+.936*spark);
      vec3 glitter=mix(vec3(3.68,1.92,.205),vec3(3.78,1.16,.124),uEvening.y);
      color+=glitter*reachSky*finePath;
    }
  }
  color+=sun*uSunColor*spec;
  color+=foam*(uSkyColor*vec3(1.32,1.23,1.09)+uSunColor*(.08+.18*sun));
  color+=waterLight(ripple,ray);
  if(vLake>.5 && uNight>.002) {
    vec3 lit=vec3(0.);
    for(int i=0;i<4;i++) {
      vec3 street=uSodium[i]-vWorld;
      float b=max(.0,dot(normalize(street),ray));
      float trail=pow(max(.0,dot(normalize(street.xz),normalize(ray.xz+1e-6))),540.);
      float g=1./(1.+.002*dot(street,street));
      lit+=vec3(1.,.49,.102)*(pow(b,2750.)*1.9+trail*g*.48+g*g*.053);
    }
    color+=lit*(1.+uCastInk*(.74*marks.x+.54*marks.y))*lampsOn()/max(.08,uEye);
  }
  color+=(.1+.55*fresnel)*lampsAt(p,.0);
  if(vLake>.5&&bank<7.5){
    vec3 daylight=mix(meadowLight(sun),paintedDaylight(sun),uCastInk);
    color=driftingLeaf(color,vBanks.wz,vec2(8.,7.),waterPixel,daylight,ripple);
  }
  if(vLake<-.5)color=immersed(color,vWorld,view,ripple);
  color*=.32+.68*contact;
  outC=vec4(applyFog(color,vWorld),1.);
}
`;

function basinMesh(material) {
  const p=[],lakeKind=[],banks=[],idx=[];
  for(const body of MAP.water) {
    const {polygon}=body;
    const start=p.length/3;
    const outline=polygon.map(([x,z])=>new THREE.Vector2(x,z));
    const faces=THREE.ShapeUtils.triangulateShape(outline,[]);
    const kind=body===lake?1:body.id==='traced/pond1'?-1:0;
    for (const [x,z] of polygon) {
      p.push(x,waterY,z);
      lakeKind.push(kind);
      if(kind===1&&polygon.length===4)banks.push(...bankDistances([x,z],polygon));
      else banks.push(0,0,0,0);
    }
    for(const [i,j,k] of faces) idx.push(start+i,start+k,start+j);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  geo.setAttribute('aLake',new THREE.Float32BufferAttribute(lakeKind,1));
  geo.setAttribute('aBanks',new THREE.Float32BufferAttribute(banks,4));
  geo.setIndex(idx);
  const mesh=new THREE.Mesh(geo,material);
  mesh.name='Campus ponds and NIT Lake';
  return mesh;
}

function venue(name,outline,level,strength) {
  const mirror=new THREE.Scene(),box=new THREE.Box3();
  mirror.name=name;
  for(const corner of outline)box.expandByPoint(corner);
  return {mirror,outline,level,strength,box,cull:null};
}

export function createWater({buildings,street,field,renderer,trees,sky,phone,quality,flock,sodium}) {
  const frame=waterFrame(),shared=field.uniforms;
  shared.uSenateFlow={value:0};
  shared.tWaterDetail={value:waterDetail(phone||quality==='low')};
  const motion=waterTouch(field,phone||quality==='low',MAP.water,waterY);
  const uniforms={
    ...shared,
    uFlock:{value:flock},uSodium:{value:sodium},
    uReflection:{value:frame.projection},tReflection:{value:null},uReflect:{value:0},
    uReflectionSpan:{value:new THREE.Vector4(1,1,0,0)},
  };
  const mesh=basinMesh(new THREE.ShaderMaterial({
    uniforms,glslVersion:THREE.GLSL3,vertexShader:vertex,fragmentShader:fragment,
    polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-12,
  }));
  // courtSurfaces binds the shared uniforms object. Its GLSL declarations
  // live with the lane shader in pool-water.js.
  shared.uPoolProjection=uniforms.uReflection;
  shared.tPoolReflection=uniforms.tReflection;
  shared.uReflectionSpan=uniforms.uReflectionSpan;
  shared.uPoolReflect={value:0};
  shared.uParkReflect={value:0};
  shared.uGardenReflect={value:0};
  const layout=COURTS.swimming;
  const edge=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>{
    const {x,z}=fieldPoint(layout,u*(layout.width*.5+.01),v*(layout.length*.5+.01));
    return new THREE.Vector3(x,layout.surfaceY,z);
  });
  const pool=venue('Pool reflection',edge,layout.surfaceY,shared.uPoolReflect);
  const basin=venue('Lake reflection',(mainLake??[]).map(([x,z])=>new THREE.Vector3(x,waterY,z)),waterY,uniforms.uReflect);
  const park=venue('Fountain reflection',parkOutline().map(([x,z])=>new THREE.Vector3(x,parkBasin.level,z)),parkBasin.level,shared.uParkReflect);
  const garden=venue('AE garden reflection',poolOutline().map(([x,z])=>new THREE.Vector3(x,waterLine,z)),waterLine,shared.uGardenReflect);
  const small=phone||quality==='low';
  const axis=small?304:640,short=Math.floor(axis*.625);
  const lastPosition=new THREE.Vector3(),lastLens=new THREE.Matrix4();
  const last={cycle:new THREE.Vector4()};
  let target,elapsed=0,active=null;

  function update(dt,camera,reduced=false) {
    motion.update(dt,camera,reduced);
    pool.strength.value=basin.strength.value=park.strength.value=garden.strength.value=0;
    elapsed+=dt;
    const lakeDist=basin.box.distanceToPoint(camera.position);
    const poolDist=pool.box.distanceToPoint(camera.position);
    const parkDist=park.box.distanceToPoint(camera.position);
    const gardenDist=garden.box.distanceToPoint(camera.position);
    const away=Math.min(parkDist,lakeDist,poolDist,gardenDist);
    const site=gardenDist===away?garden:parkDist===away?park:poolDist<lakeDist?pool:basin;
    if(away>113 || camera.position.y<=site.level+.003)return;
    camera.updateMatrixWorld();
    if(!frame.visible(camera,site.outline))return;
    site.strength.value=1-(site===park||site===garden?THREE.MathUtils.smoothstep(away,26,58):THREE.MathUtils.smoothstep(away,72,113));
    if(site.strength.value<=0)return;

    // World-space reprojection handles small turns between updates. Moving
    // along the bank changes the virtual eye, so refresh sooner on foot.
    const travel=lastPosition.distanceToSquared(camera.position);
    const limit=(small?.15:.076)*Math.min(1,.24+.51*(camera.position.y-site.level));
    if(active===site && elapsed<(small?.105:.068) &&
       travel<limit*limit && closeLens(lastLens,camera.projectionMatrix) &&
       Math.abs(last.time-shared.uTime.value)<.135 && Math.abs(last.hour-sky.hour)<.021 &&
       last.cloud===shared.uCloudiness.value && last.season===shared.uSeason.value &&
       last.cycle.equals(shared.uTreeCycle.value) &&
       Math.abs(last.flash-shared.uFlash.value)<.057 &&
       last.style===shared.uCastInk.value && last.realism===shared.uRealism.value &&
       Math.abs(last.snow-shared.uSnow.value)<.032 && Math.abs(last.wet-shared.uWet.value)<.046 && frame.covered())return;

    const portrait=camera.aspect<1;
    const width=portrait?short:axis,height=portrait?axis:short;
    if(!target){
      const hdr=!small&&renderer.extensions.has('EXT_color_buffer_float');
      target=new THREE.WebGLRenderTarget(width,height,{
        type:hdr?THREE.HalfFloatType:THREE.UnsignedByteType,generateMipmaps:false,
      });
      target.texture.name='Water mirror';
      uniforms.tReflection.value=target.texture;
    }else if(target.width!==width)target.setSize(width,height);
    site.cull??=prepareReflection({mirror:site.mirror,box:site.box,buildings,street,sky,trees,small});
    frame.reflect(camera,site.level);
    site.cull(frame);

    // Reuse the allocation. An oblique bank or sliver of pool should cost
    // only the pixels it occupies, even in a tall phone viewport.
    const w=Math.ceil(width*Math.min(1,frame.extent.x*1.08));
    const h=Math.ceil(height*Math.min(1,frame.extent.y*1.08));
    target.viewport.set(0,0,w,h);
    target.scissor.copy(target.viewport);
    target.scissorTest=true;
    uniforms.uReflectionSpan.value.set(w/width,h/height,.5/width,.5/height);

    lastPosition.copy(camera.position);
    lastLens.copy(camera.projectionMatrix);
    last.hour=sky.hour;
    last.time=shared.uTime.value;
    last.season=shared.uSeason.value;
    last.cycle.copy(shared.uTreeCycle.value);
    last.cloud=shared.uCloudiness.value;
    last.flash=shared.uFlash.value;
    last.style=shared.uCastInk.value;
    last.realism=shared.uRealism.value;
    last.wet=shared.uWet.value;
    last.snow=shared.uSnow.value;
    active=null;
    const previous=renderer.getRenderTarget(),position=shared.uCamPos.value,exposure=shared.uEye.value;
    const face=renderer.getActiveCubeFace(),mip=renderer.getActiveMipmapLevel();
    try {
      // Materials use the virtual eye for view-dependent windows, fog and
      // leaf light. At night the scene exposure changes after this pass.
      shared.uCamPos.value=frame.eye.position;
      shared.uEye.value=sky.exposure;
      renderer.setRenderTarget(target);
      if(!renderer.autoClear) renderer.clear();
      renderer.render(site.mirror,frame.eye);
      active=site;
      elapsed=0;
    } finally {
      shared.uCamPos.value=position;
      shared.uEye.value=exposure;
      renderer.setRenderTarget(previous,face,mip);
    }
  }
  return {mesh,reflected:basin.mirror,motion,update,invalidate(){active=null;motion.reset();}};
}
