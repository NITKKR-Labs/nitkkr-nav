import { foreground } from '../figure/foreground.js';
import { boxwood } from '../campus/architecture/boxwood.js';
import { brushTrail, gardenMotion } from './garden-motion.js';
// Fine leaves break the silhouettes of clipped hedges, lake-bank grasses,
// climbing vines and young palms. Keep only the patches near this eye in
// the instance buffer. A five-metre fade hides the edge of the active area.
import * as THREE from 'three';
import { COMMON } from '../lib/index.js';
import { mulberry } from '../lib/noise.js';
import { LOOKS, woodAtIndex } from '../campus/world.js';
import { LAND, MIN, EXTENT, landAt, roadEdge } from '../campus/map.js';
import { cores, floweringBand } from '../campus/hedges.js';
import { mainLake } from './water.js';
import { fieldScrub } from '../campus/field-margin.js';
import { paintedGarden } from './painted-foliage.js';

const vertex=/* glsl */ `
${COMMON}
${gardenMotion}
${floweringBand}
in vec4 aBase;
in vec4 aU;
in vec4 aV;
in vec4 aColor;
out vec2 vUv;
out vec3 vWorld;
out vec3 vNormal;
flat out vec4 vColor;
flat out vec2 vType;
uniform vec2 uReach;
void main() {
  float d=distance(cameraPosition,aBase.xyz);
  float alive=1.-smoothstep(uReach.x,uReach.y,d);
  if(alive<=0.) {gl_Position=vec4(2.,2.,2.,1.);return;}
  vec3 q=aBase.xyz+(position.x*aU.xyz+position.y*aV.xyz)*alive;
  float bend=aV.w*uv.y*uv.y;
  vec3 lean=tipWind(aBase.xyz,aBase.w,bend);
  q+=lean;
  if(aU.w==5.)q+=brushAside(q)*uv.y;
  if (aU.w==2.) q.y-=.18*abs(position.x)*length(aU.xyz);
  vUv=uv;
  vWorld=q;
  vColor=aColor;
  // Only the roadside flower groups sample the long red/yellow band.
  // Holding one dye per spray also stops petals changing colour in wind.
  if(aColor.w>1.5)vColor.w=1.+yellowFlowers(aBase.xz);
  vNormal=normalize(cross(aU.xyz,aV.xyz+lean));
  // Trimmed faces and shoulders on opposite sides of a run have
  // opposite winding. Light the growing surface, even from below.
  if(aU.w==5.&&vNormal.y<0.)vNormal=-vNormal;
  vType=vec2(aU.w,aBase.w);
  gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);
}
`;

const fragment=/* glsl */ `
${COMMON}
layout(location=0) out vec4 outC;
uniform sampler2D tCanopy,tReed,tBrushLeaf,tShrub;
in vec2 vUv;
in vec3 vWorld;
in vec3 vNormal;
flat in vec4 vColor;
flat in vec2 vType;
${floweringBand}
${paintedGarden}
// Small groups of florets on hand-sized terminal sprays.
// Angled five-lobed petals use cos(5θ) on a unit vector, avoiding a
// trigonometric evaluation per fragment.
vec3 flowers(vec3 foliage,out float flower,out vec3 petals) {
  vec2 bed=(vUv-.5)*4.6+vec2(.5);
  vec2 cell=floor(bed);
  vec2 q=fract(bed)-.5;
  float seed=hash12(cell+vType.y*13.);
  float roll=hash12(cell.yx+vType.y*23.);
  q-=(vec2(seed,roll)-.5)*.34;
  float d=max(.001,length(q));
  float lobes=florets(q,d,seed);
  float radius=(.183+.111*seed)*(1.+.18*lobes);
  float petal=(1.-smoothstep(.68*radius,radius,d))*step(.31,roll);
  float band=vColor.w-1.;
  vec3 dye=mix(vec3(.667,.022,.026),vec3(.84,.516,.027),band);
  dye=mix(dye,vec3(.864,.433,.043),1.-smoothstep(.031,.097,d));
  dye*=.69+.23*roll+.21*seed+.08*lobes;
  float larger=radius*1.267;
  flower=(1.-smoothstep(.82*larger,larger,d))*step(.268,roll);
  petals=mix(vec3(.941,.062,.066),vec3(.929,.625,.051),band);
  petals=mix(petals,vec3(1.,.811,.24),1.-smoothstep(.056,.117,d));
  petals*=.94+.18*roll+.13*lobes;
  return mix(foliage,dye,petal);
}
void main() {
  bool rush=vType.x==4.;
  vec2 tile=vec2(mod(vType.x,2.),floor(vType.x*.5));
  vec3 sprig;
  bool hedge=vType.x==5.;
  bool leafy=uCastInk>0.&&(vType.x<1.5||hedge);
  vec2 brushCoord=vec2(.5*(vUv.x+tile.x),vUv.y);
  if(hedge){
    float cut=floor(vType.y*4.);
    vec2 card=texture(tShrub,.5*(vUv+vec2(mod(cut,2.),floor(cut*.5)))).ba;
    sprig=vec3(card.y,card.x,.73*card.y+.174*card.x);
  }else if(leafy&&uCastInk>=1.)sprig=texture(tBrushLeaf,brushCoord).rgb;
  else{
    sprig=rush?texture(tReed,vUv).rgb:texture(tCanopy,.5*(tile+vUv)).rgb;
    if(leafy)sprig=mix(sprig,texture(tBrushLeaf,brushCoord).rgb,uCastInk);
  }
  if(sprig.g<.34-.18*smoothstep(11.,66.,distance(cameraPosition,vWorld))) discard;
  float leaf=sprig.r/sprig.g;
  float fold=sprig.b/sprig.g;
  vec3 n=vNormal;
  if(hedge){
    // The slope of the shoulder carries through a stand of separate
    // shoots. The fold and the uppermost leaves split its highlight.
    n=normalize(n+vec3(.91*(leaf-.52),.21+.33*fold,.46*(vType.y-.5)-.59*(leaf-.52)));
  }else{
    n=normalize(n*float(gl_FrontFacing?1:-1)+vec3(leaf-.4,.39,fold-.53));
  }
  float lit=sunAt(vWorld);
  float direct=max(.0,dot(n,uSunDir)*.54+.26);
  vec3 view=normalize(cameraPosition-vWorld);
  float glow=max(.0,dot(-view,uSunDir));
  glow*=glow;glow*=glow;
  vec3 color=vColor.rgb*(.46+.92*leaf)*(.74+.24*fold);
  if(hedge){
    float tip=smoothstep(.45,.94,leaf+.12*(vUv.y-.5));
    color=vColor.rgb*mix(vec3(.35,.48,.79),vec3(1.99,1.48,.93),tip);
    color*=(.67+.44*vUv.y)*(.61+.79*leaf);
  }
  float bloom=0.;
  vec3 petals=vec3(0.);
  if(vColor.w>.5)color=flowers(color,bloom,petals);
  vec3 lamps=lampsAt(vWorld.xz,vWorld.y);
  vec3 ink=vec3(0.);
  if(leafy){
    float patchTone=.65*leaf+.18*fold+.12*vType.y+.33*(vColor.g-.082);
    if(hedge)patchTone=.018+.764*leaf+.102*vType.y+.091*vUv.y+.491*(vColor.g-.134);
    ink=leafBed(vWorld.y,patchTone,abs(n.y),direct*lit,bloom,petals,lamps);
    if(uCastInk>=1.){
      outC=vec4(applyFog(ink,vWorld),plantMask());
      return;
    }
  }
  if(rush) color=mix(color,vec3(.57,.404,.156),smoothstep(.85,1.,leaf)*.85);
  color=mix(color,vec3(.78,.83,.92),uSnow*smoothstep(.22,.74,n.y));
  color*=1.-.21*uWet;
  color*=mix(.54,1.,smoothstep(.12,.51,vWorld.y));
  vec3 irradiance=uSkyColor*(.55+.22*n.y)+uSunColor*lit*(.81*direct+.51*glow);
  if(hedge){
    float back=max(.0,-dot(n,uSunDir));
    irradiance+=.124*uSkyColor+uSunColor*lit*(.109*back+.21*glow)*vec3(1.,1.,.58);
  }
  // In the open plot beside the pool these low stems receive diffuse
  // bounce from bare ground. Do not shade them like a bank under a tree.
  if(vColor.w<-.5)irradiance+=.28*uSkyColor+.39*uSunColor*lit;
  color*=irradiance+lamps;
  if(leafy)color=mix(color,ink,uCastInk);
  outC=vec4(applyFog(color,vWorld),plantMask());
}
`;

function grassTexture() {
  const c=document.createElement('canvas');
  c.width=c.height=256;
  const ctx=c.getContext('2d');
  const random=mulberry(52217);
  ctx.fillStyle='#000';
  ctx.fillRect(0,0,256,256);
  for(let i=0;i<74;i++) {
    const x=95+66*random();
    const bend=(random()-.5)*166;
    const side=Math.sign(bend);
    const h=95+random()*148-Math.abs(bend)*.54;
    const wide=1.35+3.15*random();
    const mid=x+bend*.12;
    const y=256-h;
    ctx.beginPath();
    ctx.moveTo(x,256);
    ctx.quadraticCurveTo(mid,256-.88*h,x+bend,y);
    ctx.quadraticCurveTo(mid+side*wide,256-.82*h,x+side*wide*1.8,256);
    ctx.fillStyle='rgb('+Math.floor(63+141*random())+',255,'+Math.floor(35+165*random())+')';
    ctx.fill();
    if(h>172 && random()<.42) {
      ctx.beginPath();
      ctx.ellipse(x+bend,y,2.4,8,side*.32,0,Math.PI*2);
      ctx.fillStyle='rgb(255,255,149)';
      ctx.fill();
    }
  }
  return new THREE.CanvasTexture(c);
}

function shoreline(add,trees) {
  const random=mulberry(80713);
  const wild=[.096,.243,.063];
  for(let i=0;i<mainLake.length;i++) {
    const [ax,az]=mainLake[i];
    const [bx,bz]=mainLake[(i+1)%mainLake.length];
    const length=Math.hypot(bx-ax,bz-az);
    const dx=(bx-ax)/length,dz=(bz-az)/length;
    const edge=(s,b)=>[ax+s*dx+dz*b,az+s*dz-dx*b];
    for(let s=0;s<length;s+=.21+random()*.19) {
      if(i!==2) {
        const [x,z]=edge(s,2.6+1.9*random());
        const h=(.56+1.37*random())*(1.+.28*Math.sin(s*.28));
        const shade=.54+.67*random();
        for(let k=0;k<3;k++) {
          const a=random()*Math.PI;
          add([x,h*.48,z],[Math.cos(a)*h,.19,Math.sin(a)*h],[.26,h,.07],
            [.071*shade,.178*shade,.027*shade],k%2,.02);
        }
      }
      // Path-side grass is kept down. The shaded side grows tall and wild.
      const dense=i!==2 || s>40;
      if(!dense && random()<.41) continue;
      const r=(dense?.55:.18)+(dense?.36:.17)*random();
      const size=r*(.78+.31*Math.cos(s*.73)+.25*Math.sin(s*1.27));
      const [x,z]=edge(s,(dense?.32:.39)+random()*(dense?1.55:.43));
      const g=.63+random()*.45;
      const color=wild.map(c=>c*g);
      for(let k=0;k<3;k++) {
        const angle=random()*Math.PI;
        const scale=.67+random()*.75;
        const h=Math.max(.14,size*scale);
        add([x,h*.45,z],[Math.cos(angle)*h,0,Math.sin(angle)*h],[.081,h,.053],color,4,.053);
      }
      if(dense && random()<.35) {
        const u=.33+random()*.52;
        add([x,size*.4,z],[dx*u,.06,dz*u],[.14,u,.06],wild,0,.012,random()>.72?1:0);
      }
    }
    // Short grass fills the gaps in the stone pitching. At the path it
    // dies back to intermittent, straw-coloured tufts in trampled soil.
    const border=mulberry(771056+i);
    for(let s=0;s<length;s+=.09+.095*border()) {
      const light=.58+.25*Math.sin(s*.81)+.27*Math.cos(s*.47);
      const path=i===2 && s<41;
      if(path && light<.22) continue;
      const [x,z]=edge(s,(path?.35:.17)+border()*(path?.23:.62));
      const h=(path?.13:.19)+light*border()*(path?.22:.43);
      const color=path?[.121,.152,.039]:[.097,.236,.042];
      for(let k=0;k<2;k++) {
        const a=border()*Math.PI;
        const wide=(.61+.61*border())*h;
        add([x,h*.45+.067,z],[Math.cos(a)*wide,0,Math.sin(a)*wide],
          [.056,h,.039],color,4,.019);
      }
    }
    for(let d=9;d<length-2;d+=9+random()*16) {
      if(i===2) continue;
      const [x,z]=edge(d,1.14);
      const radius=.67+random()*.67;
      for(let f=0;f<17;f++) {
        const a=f*2.39996;
        const age=f/17;
        const reach=radius*(.29+.72*age);
        const height=radius*(1.19-.91*age);
        const width=reach*(.44+.32*random());
        const ux=Math.cos(a),uz=Math.sin(a);
        add([x+.45*ux*reach,.17+height*.55,z+.45*uz*reach],
          [reach*ux,height,reach*uz],[-width*uz,.14,width*ux],[.083,.203,.034],2,.011);
      }
    }
  }
  for (const [x,z,k,scale,turn] of trees.trees) {
    const kind=LOOKS[k-9];
    if(!kind||kind.girth<.2||kind.fronds || Math.hypot(x+359,z-548)>84 || random()<.23) continue;
    for(let i=0;i<26;i++) {
      const a=turn+i*.181;
      const h=i*.093;
      const r=kind.girth*scale*(1.13-.26*h/2);
      const size=.29+.32*random();
      add([x+Math.cos(a)*r,h,z+Math.sin(a)*r],[-Math.sin(a)*size,.084,Math.cos(a)*size],
        [.054,size,.01],[.037,.147,.038],0,.004);
    }
  }
}

// Low growth is only inferred in the densest north plantation behind the
// pool. Keep every cluster against a real stem on the mapped forest floor.
// Test the whole footprint, including wind motion, against roads, courts,
// water, structures and the same growth mask used by individual blades.
function northWood(field,trees,small) {
  const out=[];
  const eligible=(x,z)=>{
    if(roadEdge(x,z)<6||landAt(x,z)!==LAND.open)return false;
    const k=Math.floor(x-MIN[0])+Math.floor(z-MIN[1])*EXTENT;
    return woodAtIndex(k)>=128&&field.growthAt(x,z)>.035;
  };
  for(const [x,z,kind,scale,turn] of trees.trees){
    if(x<105||x>380||z< -476||z> -193)continue;
    if(!LOOKS[kind-9]?.name.startsWith('eucalyptus'))continue;
    const r=mulberry(Math.round(x*192813+z*57151));
    if(r()>.54)continue;
    const radius=.3*scale+.17+r()*.53;
    const px=x+radius*Math.cos(turn),pz=z+radius*Math.sin(turn);
    if(!eligible(px,pz))continue;
    const h=.59+.82*r();
    const d=.58*h+.12;
    let clear=true;
    for(let i=0;i<8&&clear;i++){
      const a=i*Math.PI/4;
      clear=eligible(px+d*Math.cos(a),pz+d*Math.sin(a));
    }
    if(!clear)continue;
    const light=.64+.43*r();
    const count=small?3:5;
    for(let i=0;i<count;i++) {
      const a=i*2.39996+turn,u=Math.cos(a),v=Math.sin(a);
      const w=h*(.67+.29*r());
      const tilt=(r()-.5)*h*.38;
      const height=h*(.55+.39*r());
      out.push(px,height*.42,pz,r(),w*u,.14,w*v,i%2,-tilt*v,height,tilt*u,.01,
        .048*light,.103*light,.022*light,0);
    }
  }
  return out;
}

export function sprays(field,trees,hedges,small) {
  const tile=12;
  const reach=small?20:36;
  const key=(x,z)=>Math.floor(x/tile)+2048*Math.floor(z/tile);
  const patches=new Map();
  const random=mulberry(6153);
  function part(x,z) {
    const k=key(x,z);
    if(!patches.has(k))patches.set(k,{hedges:[]});
    return patches.get(k);
  }
  const waterPlants=[];
  function add([x,y,z],u,v,color,kind,flex,flower=0) {
    waterPlants.push(x,y,z,random(),...u,kind,...v,flex,...color,flower);
  }
  if(mainLake) shoreline(add,trees);
  // Store one metre of trimmed hedge as a short descriptor. Only expand
  // it into individual leaves for cells within walking distance.
  for(const [runs,low] of [[hedges?.runs,false],[hedges?.flowering,true]]) {
    for(const [ax,az,bx,bz] of runs??[]) {
      const length=Math.hypot(bx-ax,bz-az);
      const dx=(bx-ax)/length,dz=(bz-az)/length;
      for(let s=0;s<length;s+=1) {
        const x=ax+s*dx,z=az+s*dz;
        part(x,z).hedges.push({x,z,dx,dz,end:Math.min(length-s,1),low,seed:random()*2147483647});
      }
    }
  }
  const wake=brushTrail(field.uniforms);
  const max=small?4200:11200;
  const geometry=new THREE.InstancedBufferGeometry();
  geometry.instanceCount=0;
  const base=new THREE.PlaneGeometry();
  geometry.setAttribute('position',base.attributes.position);
  geometry.setAttribute('uv',base.attributes.uv);
  geometry.setIndex(base.index);
  const data=new THREE.InstancedInterleavedBuffer(new Float32Array(max*16),16);
  data.setUsage(THREE.DynamicDrawUsage);
  for(const [index,name] of ['aBase','aU','aV','aColor'].entries()) {
    geometry.setAttribute(name,new THREE.InterleavedBufferAttribute(data,4,index*4));
  }
  const mesh=new THREE.Mesh(geometry,new THREE.ShaderMaterial({
    glslVersion:THREE.GLSL3,vertexShader:vertex,fragmentShader:foreground(fragment,{canopy:true}),side:THREE.DoubleSide,
    uniforms:{...field.uniforms,uBrushLag:wake,tCanopy:{value:trees.canopy},tBrushLeaf:{value:trees.brushLeaf},
      tShrub:{value:boxwood()},tReed:{value:grassTexture()},uReach:{value:new THREE.Vector2(reach-6,reach-1)}},
  }));
  mesh.name='Nearby garden leaves';
  mesh.frustumCulled=false;
  const material=new THREE.ShaderMaterial({
    glslVersion:THREE.GLSL3,vertexShader:vertex,fragmentShader:foreground(fragment,{canopy:true}),side:THREE.DoubleSide,
    uniforms:{...mesh.material.uniforms,uReach:{value:new THREE.Vector2(121,142)}},
  });
  function patch(name,plants,sphere){
    const geo=new THREE.InstancedBufferGeometry();
    geo.setAttribute('position',base.attributes.position);
    geo.setAttribute('uv',base.attributes.uv);
    geo.setIndex(base.index);
    const buffer=new THREE.InstancedInterleavedBuffer(new Float32Array(plants),16);
    for(const [index,key] of ['aBase','aU','aV','aColor'].entries()){
      geo.setAttribute(key,new THREE.InterleavedBufferAttribute(buffer,4,index*4));
    }
    geo.instanceCount=plants.length/16;
    geo.boundingSphere=sphere;
    const result=new THREE.Mesh(geo,material);
    result.name=name;
    return result;
  }
  const c=new THREE.Vector3(-359,1.4,548);
  const shore=patch('Lake undergrowth',waterPlants,new THREE.Sphere(c,87));
  const woods=patch('North woodland',northWood(field,trees,small),new THREE.Sphere());
  const woodland=new THREE.Box3().setFromBufferAttribute(woods.geometry.attributes.aBase).expandByScalar(2);
  woodland.getBoundingSphere(woods.geometry.boundingSphere);
  const rough=fieldScrub(mulberry(34897),(x,z)=>{
    const surface=landAt(x,z);
    return (surface===LAND.open||surface===LAND.sports)&&roadEdge(x,z)>4&&field.growthAt(x,z)>.04;
  },small);
  const scrub=patch('Pool approach stubble',rough,new THREE.Sphere(new THREE.Vector3(181,.5,-252),108));
  const group=new THREE.Group();
  group.add(mesh,shore,woods,scrub);
  let used=0;
  function hedge({x,z,dx,dz,end,low,seed}) {
    const r=mulberry(seed);
    const {height:h,width}=cores[Number(low)];
    const w=width*.5;
    const num=Math.ceil(end/(small?.354:.223));
    // Five angled sprays per section at much the same instance budget as
    // the old three planes. The centre of each shoulder spray rides
    // outside the slope and its upper leaves reach over the top edge.
    for(let i=0;i<num&&used<max;i++){
      const lift=.008+.045*r();
      const green=.66+.42*r();
      const young=r()>.68;
      for(let slot=0;slot<5&&used<max;slot++) {
        const t=(i+.27+.46*r())*end/num;
        const side=slot===0||slot===3?-1:1;
        const shoulder=slot<2,cap=slot===2;
        const b=cap?(r()-.5)*w*.79:side*(shoulder?w-.097+.048*r():w+.012);
        const y=h+(cap?lift+.019:shoulder?lift-.072-r()*.052:-.196-r()*(h-.349));
        const length=(low?.439:.468)*(.81+.41*r());
        const span=cap?Math.sign(b||1)*(w+.017)*(.84+.37*r()):
          shoulder?-side*(.171+.113*r()):-side*(.027+.047*r());
        const rise=cap?.063+.096*r():shoulder?.271+.101*r():length;
        const twist=(r()-.5)*(shoulder?.189:.146);
        const light=green*(.81+.389*r())*(cap?1.07:shoulder?.968:.8);
        const flower=low&&r()<(cap?.965:shoulder?.91:.42)?2:0;
        data.array.set([
          x+dx*t+dz*b,y,z+dz*t-dx*b,r(),
          dx*length+dz*twist,(r()-.5)*.133,dz*length-dx*twist,5,
          dz*span,rise,-dx*span,.009,
          (young?.089:.05)*light,(young?.161:.131)*light,.033*light,flower,
        ],used++*16);
      }
    }
  }
  let previous=-Infinity;
  function update(camera) {
    wake.update();
    const {x,y,z}=camera.position;
    woods.visible=woods.geometry.instanceCount>0&&woodland.distanceToPoint(camera.position)<142;
    shore.visible=waterPlants.length>0&&c.distanceTo(camera.position)<225;
    scrub.visible=scrub.geometry.instanceCount>0&&scrub.geometry.boundingSphere.distanceToPoint(camera.position)<142;
    mesh.visible=y<reach;
    if(!mesh.visible) return;
    const here=key(x,z);
    if(here!==previous) {
      previous=here;
      used=0;
      const limit=Math.ceil(reach/tile);
      for(let r=0;r<=limit;r++) for(let dx=-r;dx<=r;dx++) for(let dz=-r;dz<=r;dz++) {
        if(Math.max(Math.abs(dx),Math.abs(dz))!==r || used>=max) continue;
        const cell=patches.get(here+dx+dz*2048);
        if(!cell) continue;
        for(const h of cell.hedges) hedge(h);
      }
      geometry.instanceCount=used;
      if(used>0) {
        data.clearUpdateRanges();
        data.addUpdateRange(0,used*16);
        data.needsUpdate=true;
      }
    }
    mesh.visible=used>0;
  }
  return {mesh:group,reflected:shore.clone(),update};
}
