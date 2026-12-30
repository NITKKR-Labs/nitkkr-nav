import {immersion} from './immersion.js';
// All water surfaces share one planar mirror. The campus, physics, weather and
// shadow passes run once. Only visible water needs a second colour pass.
import * as THREE from 'three';
import { COMMON } from '../lib/index.js';
import { COURTS, fieldPoint } from '../campus/architecture/sports-layout.js';
import { MAP } from '../campus/map.js';
import { waterFrame, rippleProjection, closeLens } from './water-view.js';
import { waterContacts, waterTouch } from './water-contact.js';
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
uniform float uWet, uSenateFlow;
out vec3 vWorld;
flat out float vLake;
void main() {
  vec4 p=modelMatrix*vec4(position,1.);
  // The small forecourt has only a film above the paving when dry.
  // Reach the contact plane before spray and wading can switch on.
  if(aLake<-.5)p.y=mix(.011,p.y,smoothstep(.012,.15,max(uWet,uSenateFlow)));
  vWorld=p.xyz;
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
${immersion}
uniform vec4 uFlock[5]; // centre xz and forward xz in world space
uniform vec3 uSodium[4];
uniform float uReflect;
uniform float uSenateFlow;
in vec3 vWorld;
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
  slope*=.53+.057*min(uWind.z,8.)+.6*uWet;
  float waterPixel=max(length(dFdx(p)),length(dFdy(p)));
  if(vLake>.5){
    // Two long, shallow cross swells. Fade short waves below the
    // pixel footprint so the far bank stays still in a walking view.
    float close=1.-smoothstep(.053,.51,waterPixel);
    slope*=.34+.44*close;
    float swell=sin(dot(p,vec2(2.78,6.14))-uTime*1.49+wave.z*3.7);
    float crossWave=sin(dot(p,vec2(-5.53,4.33))-uTime*1.76+wake.r*2.92);
    slope+=vec2(.004,.009)*swell+vec2(-.005,.004)*crossWave;
  }
  slope*=1.-.39*uCastInk;
  if(uWet>.03 && uCloudiness>.52 && nearby>.01) slope+=uWet*nearby*(rain(p*2.1)+rain(p*1.17+41.02))*.08;
  float foam=0.;
  float contact=1.;
  if(vLake>.5 && nearby>.01) {
    // Bow wave, diverging wake and intermittent rings in the propulsive stroke.
    for(int i=0;i<5;i++) {
      vec2 delta=p-uFlock[i].xy;
      float d=length(delta);
      if(d>3.6) continue;
      vec2 front=uFlock[i].zw;
      vec2 side=vec2(-front.y,front.x);
      float trail=-dot(delta,front);
      float x=dot(delta,side);
      float s=abs(x)-.34*trail-.16;
      float stem=exp(-s*s*44.)*smoothstep(-.13,.35,trail)*(1.-smoothstep(.24,3.5,trail));
      float circle=sin(d*26.-uTime*3.68)*exp(-d*3.);
      slope+=side*sign(x)*stem*sin(s*45.)*.066+delta/max(d,.01)*circle*.061;
      foam+=stem*max(0.,cos(s*45.))*.21;
      contact*=smoothstep(.06,.29,length(vec2(trail*.74,x)));
    }
  }
  float shallow=0.;
  if(vLake<-.5) {
    // In ordinary weather the floor is exposed beneath only a film
    // of water. Only the seasonal display excites the eight outlets.
    shallow=max(uWet,uSenateFlow);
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
  float facing=max(.0,dot(view,N));
  float fresnel=vLake>.5?.12+.77*pow(1.-facing,3.46):.064+.76*pow(1.-facing,3.85);
  vec3 mirror=sky;
  if(vLake>.5 && uReflect>.01) {
    vec4 clip=uReflection*vec4(vWorld,1.);
    vec3 uv=rippleUV(clip,uReflection,eye,ray,.29);
    mirror=mix(sky,texture(tReflection,uv.xy).rgb,uv.z*uReflect);
  }
  vec3 algae=mix(vec3(.029,.096,.056),vec3(.145,.254,.055),.22+.56*wave.z);
  if(vLake>.5)algae=mix(vec3(.011,.057,.066),vec3(.052,.163,.101),.18+.61*wave.z);
  vec3 water=algae*(uSkyColor*.6+uSunColor*(.17+.45*sun));
  vec3 painted=mix(vec3(.04,.14,.118),vec3(.098,.234,.175),smoothstep(.4,.6,wave.x));
  water=mix(painted*meadowLight(sun),water,uRealism);
  vec2 marks=vec2(0.);
  if(uCastInk>0.){
    marks=inkRipples(p,(wave.rg-.5)*.305+(wake.gb-.5)*.067-wind*.009,.73,waterPixel);
    float deep=.69*wave.z+.31*wake.g+.17*marks.x;
    vec3 cobalt=mix(vec3(.018,.103,.118),vec3(.041,.184,.156),smoothstep(.36,.48,deep));
    cobalt=mix(cobalt,vec3(.102,.268,.17),smoothstep(.557,.65,deep));
    vec3 lake=cobalt*(1.+.52*marks.x)*paintedDaylight(sun);
    water=mix(water,lake,uCastInk);
    // The shore stays registered to the physical mirror. Let a wash of
    // cool green show through, even between dark reflected branches.
    float reflectedWeight=clamp(.24+.73*pow(1.-clamp(facing,0.,1.),2.5)+marks.x*.207,.065,.93);
    fresnel=mix(fresnel,reflectedWeight,uCastInk);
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
  float glint=max(.0,dot(uSunDir,ray));
  float spec=pow(glint,100.)*.18+pow(glint,3400.)*2.;
  if(uCastInk>0.){
    float edge=marks.y*smoothstep(.321,.727,wake.g+.17*wave.x);
    vec3 glimmer=mix(uSkyColor,uFogColor,.46);
    color+=glimmer*vec3(.62,1.,1.09)*edge*(.166+.15*fresnel)*uCastInk;
    spec=mix(spec,pow(glint,163.)*(.184+.95*edge),uCastInk);
  }
  if(vLake<-.5)spec*=.046+.75*shallow;
  color+=sun*uSunColor*spec;
  color+=foam*(uSkyColor+uSunColor*sun*.18);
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
  if(vLake<-.5)color=immersed(color,vWorld,view,ripple);
  color*=.32+.68*contact;
  outC=vec4(applyFog(color,vWorld),1.);
}
`;

function basinMesh(material) {
  const p=[],lakeKind=[],idx=[];
  for(const body of MAP.water) {
    const {polygon}=body;
    const start=p.length/3;
    const outline=polygon.map(([x,z])=>new THREE.Vector2(x,z));
    const faces=THREE.ShapeUtils.triangulateShape(outline,[]);
    const kind=body===lake?1:body.id==='traced/pond1'?-1:0;
    for (const [x,z] of polygon) {
      p.push(x,waterY,z);
      lakeKind.push(kind);
    }
    for(const [i,j,k] of faces) idx.push(start+i,start+k,start+j);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  geo.setAttribute('aLake',new THREE.Float32BufferAttribute(lakeKind,1));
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
       last.snow===shared.uSnow.value && last.wet===shared.uWet.value && frame.covered())return;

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
