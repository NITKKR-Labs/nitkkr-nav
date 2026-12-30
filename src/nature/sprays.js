import { foreground } from '../figure/foreground.js';
import { boxwood } from '../campus/architecture/boxwood.js';
import { brushTrail, gardenMotion } from './garden-motion.js';
import { plantFlex } from './plant-flex.js';
// Fine leaves break the silhouettes of clipped hedges, lake-bank grasses,
// climbing vines and young palms. Keep only the patches near this eye in
// the instance buffer. A five-metre fade hides the edge of the active area.
import * as THREE from 'three';
import { COMMON } from '../lib/index.js';
import { mulberry } from '../lib/noise.js';
import { LOOKS, woodAtIndex } from '../campus/world.js';
import { LAND, MIN, EXTENT, landAt, roadEdge } from '../campus/map.js';
import {cores,growHedge} from './hedge-shoots.js';
import {floweringBand} from '../campus/hedges.js';
import { mainLake } from './water.js';
import { fieldScrub } from '../campus/field-margin.js';
import { paintedGarden } from './painted-foliage.js';

const vertex=/* glsl */ `
${COMMON}
${gardenMotion}
${plantFlex}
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
  float press=0.;
  if(aU.w==5.){
    press=flexPlant(q,aBase.xyz,0.,FROND,uv);
    q+=brushAside(aBase.xyz)*uv.y*(1.-press);
  }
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
  if(aU.w==5.){
    if(vNormal.y<0.)vNormal=-vNormal;
    vNormal=normalize(vNormal+vec3(0.,press*2.,0.));
  }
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
// One terminal bunch, attached to a single stem as it moves. The
// nearest of three hearts supplies a five-lobed outline and inner cup.
vec4 flowers(float aa){
  vec2 p=(vUv-vec2(.5,.745))*vec2(1.041,.798);
  p.x*=vType.y>.5?1.:-1.;
  vec2 q=p+vec2(.062,.016),b=(p-vec2(.067,.026))*1.16;
  vec2 c=(p-vec2(.016,-.109))*1.42;
  if(dot(b,b)<dot(q,q))q=b;
  if(dot(c,c)<dot(q,q))q=c;
  float d=max(.0001,length(q));
  float lobes=florets(q,d,vType.y);
  float edge=.065+.013*lobes-.009*lobes*lobes*step(lobes,0.);
  float cup=smoothstep(.009,.039,d);
  vec3 petal=mix(vec3(.72,.024,.034),vec3(.844,.355,.003),vColor.w-1.);
  float vein=smoothstep(.81,1.,lobes)*smoothstep(.013,.035,d);
  petal=mix(vec3(.532,.118,.006),petal,cup)*(.39+.51*cup+.139*lobes-.18*vein+q.y*1.8);
  petal=mix(petal,vec3(.929,.619,.057),1.-smoothstep(.008,.011+aa,d));
  return vec4(petal,1.-smoothstep(edge-aa,edge+aa,d));
}
vec3 clippedLeaf(vec2 card,vec4 petal){
  float fold=card.y/max(.01,card.x);
  float open=vColor.r;
  float tip=clamp(.962*fold+.167*vUv.y+.247*open-.241,0.,1.);
  float young=smoothstep(.47,.98,tip+.205*(vColor.g-.5));
  vec3 n=normalize(vNormal+vec3(1.07*(fold-.48),.27,.49*vType.y-.243-.84*(fold-.48)));
  float direct=sunAt(vWorld)*(.26+.74*abs(dot(n,uSunDir)));
  vec3 sky=uSkyColor*(.548+.199*n.y)+uBounceColor*.638;
  vec3 sun=uSunColor*direct;
  vec3 lamps=lampsAt(vWorld.xz,vWorld.y);
  vec3 colour=mix(vec3(.011,.047,.026),vec3(.091,.232,.051),smoothstep(.13,.662,tip));
  colour=mix(colour,vec3(.485,.533,.039),young*mix(.16,1.,vColor.g));
  vec3 copper=vec3(.611,.161,.034)*(.32+.86*fold);
  float tipCopper=max(vColor.b,.48*smoothstep(.754,.96,vColor.g)*open);
  colour=mix(colour,copper,tipCopper*smoothstep(.581,.877,vUv.y));
  colour*=.454+.483*open+.18*vUv.y;
  colour=mix(colour,petal.rgb,petal.a);
  colour*=1.-.25*uWet;
  colour=mix(colour,vec3(.81,.86,.9),leafSnow(n.y,tip)*smoothstep(.18,.83,n.y));
  vec3 lit=colour*(sky+.53*sun+lamps);
  vec3 eye=normalize(cameraPosition-vWorld);
  vec3 halfway=normalize(eye+uSunDir);
  float gloss=max(0.,dot(n,halfway));
  gloss*=gloss;gloss*=gloss;gloss*=gloss;
  lit+=sun*gloss*gloss*(.034+.041*uWet)*tip*(1.-petal.a);
  if(uCastInk>0.){
    vec3 ink=leafBed(vWorld.y,tip+.192*(open-.687),n.y,direct,petal.a,petal.rgb,lamps);
    float flush=smoothstep(.647,.976,tip+.11*(open-.5));
    vec3 lip=mix(vec3(.413,.422,.853),vec3(.972,.788,.836),flush);
    ink*=mix(lip,vec3(1.),max(petal.a,uSnow));
    ink=mix(ink,copper*(sky+.46*sun+lamps),tipCopper*smoothstep(.478,.81,vUv.y)*(1.-petal.a)*(1.-uSnow));
    lit=mix(lit,ink,uCastInk);
  }
  return lit*mix(.56,1.,smoothstep(.025,.34,vWorld.y));
}
void main() {
  bool rush=vType.x==4.;
  vec2 tile=vec2(mod(vType.x,2.),floor(vType.x*.5));
  vec3 sprig;
  bool hedge=vType.x==5.;
  bool leafy=uCastInk>0.&&vType.x<1.5;
  vec2 brushCoord=vec2(.5*(vUv.x+tile.x),vUv.y);
  if(hedge){
    float cut=floor(vType.y*4.);
    vec2 card=texture(tShrub,.5*(vUv+vec2(mod(cut,2.),floor(cut*.5)))).ba;
    float incidence=abs(dot(vNormal,normalize(cameraPosition-vWorld)));
    float cover=smoothstep(.044,.304,incidence);
    vec4 petal=vec4(0.);
    if(vColor.w>.5){
      petal=flowers(min(.049,.001+.24*max(fwidth(vUv.x),fwidth(vUv.y))));
      petal.a*=smoothstep(.223,.504,incidence);
    }
    if(max(card.x*mix(.54+.46*card.y,1.,cover),petal.a*cover)<mix(1.01,.32,cover))discard;
    outC=vec4(applyFog(clippedLeaf(card,petal),vWorld),plantMask());
    return;
  }else if(leafy&&uCastInk>=1.)sprig=texture(tBrushLeaf,brushCoord).rgb;
  else{
    sprig=rush?texture(tReed,vUv).rgb:texture(tCanopy,.5*(tile+vUv)).rgb;
    if(leafy)sprig=mix(sprig,texture(tBrushLeaf,brushCoord).rgb,uCastInk);
  }
  if(sprig.g<.34-.18*smoothstep(11.,66.,distance(cameraPosition,vWorld))) discard;
  float leaf=sprig.r/sprig.g;
  float fold=sprig.b/sprig.g;
  vec3 n=normalize(vNormal*float(gl_FrontFacing?1:-1)+vec3(leaf-.4,.39,fold-.53));
  float lit=sunAt(vWorld);
  float direct=max(.0,dot(n,uSunDir)*.54+.26);
  vec3 view=normalize(cameraPosition-vWorld);
  float glow=max(.0,dot(-view,uSunDir));
  glow*=glow;glow*=glow;
  vec3 color=vColor.rgb*(.46+.92*leaf)*(.74+.24*fold);
  vec3 lamps=lampsAt(vWorld.xz,vWorld.y);
  vec3 ink=vec3(0.);
  if(leafy){
    float patchTone=.65*leaf+.18*fold+.12*vType.y+.33*(vColor.g-.082);
    ink=leafBed(vWorld.y,patchTone,abs(n.y),direct*lit,0.,vec3(0.),lamps);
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
        // The worn path turns around the southeast corner. Taper the
        // high outer row into short plants where the two verges meet.
        const verge=i===1?THREE.MathUtils.smoothstep(length-s,5.5,11):1;
        const h=(.56+1.37*random())*(1.+.28*Math.sin(s*.28))*(.108+.892*verge);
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
        part(x,z).hedges.push({x,z,dx,dz,along:s,end:Math.min(length-s,1),
          last:s+1>=length,low,seed:random()*2147483647});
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
    glslVersion:THREE.GLSL3,vertexShader:vertex,fragmentShader:foreground(fragment,{canopy:true,border:true}),side:THREE.DoubleSide,
    uniforms:{...field.uniforms,uBrushLag:wake,tCanopy:{value:trees.canopy},tBrushLeaf:{value:trees.brushLeaf},
      tShrub:{value:boxwood()},tReed:{value:grassTexture()},uReach:{value:new THREE.Vector2(reach-6,reach-1)}},
  }));
  mesh.name='Nearby garden leaves';
  mesh.frustumCulled=false;
  const material=new THREE.ShaderMaterial({
    glslVersion:THREE.GLSL3,vertexShader:vertex,fragmentShader:foreground(fragment,{canopy:true,border:true}),side:THREE.DoubleSide,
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
        for(const h of cell.hedges) used=growHedge(data.array,used,h,cores[Number(h.low)],small);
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
