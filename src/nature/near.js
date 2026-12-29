import { foreground } from '../figure/foreground.js';
// Only the nearest metres need individual folded leaves. The small stems
// grow from the exact centres of existing leaf sprays, keeping each tree's
// pose, seed, species and wind response. Ground debris follows the survey.
import * as THREE from 'three';
import { COMMON } from '../lib/index.js';
import { mulberry } from '../lib/noise.js';
import { LAND, MIN, EXTENT, landAt, roadEdge } from '../campus/map.js';
import { dryAtIndex, woodAtIndex } from '../campus/world.js';
import { leafMesh } from './batch.js';
import { CANOPY_WIND, LEAF_LIGHTING } from './foliage.js';
import { paintedCanopy } from './painted-foliage.js';

const twigVertex=/* glsl */ `
${COMMON}
${CANOPY_WIND}
in vec4 aStart;
in vec4 aDir;
in vec4 aTint;
uniform float uReach;
out vec3 vWorld;
out vec3 vNormal;
out vec2 vVein;
flat out vec4 vMeta;
void main() {
  vec3 base=aStart.xyz;
  float seed=aTint.x;
  float dist=distance(cameraPosition,base);
  float visible=1.-smoothstep(uReach*.61,uReach,dist);
  if(visible<=.0) {gl_Position=vec4(2.,2.,2.,1.);return;}
  vec3 f=normalize(vec3(aDir.x,.61*aDir.y-.19,aDir.z));
  vec3 s=normalize(cross(f,vec3(.001,1.,.001)));
  vec3 t=cross(s,f);
  float gust=gustAt(vec2(aTint.w,aDir.w));
  float U=min(8.,uWind.z);
  float sway;
  base+=canopyWind(normalize(aDir.xyz),aTint.xy,base.y,gust,sway);
  float roll=(seed-.5)*1.86+.055*U*sin(uTime*(2.6+seed)+seed*61.)*(.4+gust);
  float a=cos(roll),b=sin(roll);
  mat3 frame=mat3(f,t*a+s*b,s*a-t*b);
  vec3 local=frame*position;
  local.xz+=uWind.xy*U*.017*position.x*position.x*(gust+sway*.43);
  vWorld=base+local*(aStart.w*visible);
  vNormal=frame*normal;
  vVein=uv;
  float dye=hash12(vec2(aTint.w,aDir.w)*.1379+.42);
  vMeta=vec4(aTint.z,aTint.x,dye,fract(aTint.x*12.917+aTint.y*2.));
  gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
}`;

const twigFragment=/* glsl */ `
${COMMON}
${LEAF_LIGHTING}
${paintedCanopy}
layout(location=0) out vec4 outC;
in vec3 vWorld;
in vec3 vNormal;
in vec2 vVein;
flat in vec4 vMeta;
void main() {
  vec3 n=normalize(vNormal);
  if(n.y<0.) n=-n;
  float lit=sunAt(vWorld);
  vec3 color;
  if(vVein.x<-.5) {
    color=vec3(.109,.081,.032)*(.68*uSkyColor+.37*uSunColor*lit);
  } else {
    float side=abs(vVein.y);
    float midrib=1.-smoothstep(.008,.066,side);
    float ribs=abs(fract((vVein.x-.085*side)*8.)-.5);
    float width=max(.008,fwidth(ribs));
    float vein=(1.-smoothstep(.02,.035+width,ribs))*(1.-smoothstep(.11,.48,width));
    float pale=.185*midrib+.124*vein+.091*smoothstep(.74,1.,side);
    float value=.29+.34*vMeta.w+.17*vVein.x+pale;
    if(uCastInk<1.)color=sunLeaf(n,lit,vMeta.x,vMeta.y,vMeta.z,value,.54+.36*vVein.y,vec3(0.),vWorld);
    else color=vec3(0.);
    if(uCastInk>0.){
      float rim=pow(max(0.,dot(normalize(vWorld-uCamPos),uSunDir)),3.);
      vec3 ink=leafWash(n.y,dot(n,uSunDir),lit,vMeta.x,vMeta.z,value,.54+.36*vVein.y,rim,0.,
        vec3(0.),lampsAt(vWorld.xz,vWorld.y));
      color=mix(color,ink,uCastInk);
    }
  }
  outC=vec4(applyFog(color,vWorld),vVein.x<-.5?1.:plantMask());
}`;

const groundVertex=/* glsl */ `
${COMMON}
in vec4 aStart; // x,z,length,width
in vec4 aKind;  // cosine,sine,phase,kind
uniform float uReach;
out vec3 vWorld;
out vec2 vVein;
flat out vec2 vMeta;
void main() {
  vec2 root=aStart.xy;
  float kind=aKind.w;
  float dist=distance(cameraPosition,vec3(root.x,0.,root.y));
  float f=1.-smoothstep(.58*uReach,uReach,dist);
  // Seasonal petals and extra amber leaves settle in small drifts.
  if(kind>2.5) f*=kind>3.5?max(0.,uSeason):max(0.,-uSeason);
  f*=1.-smoothstep(.12,.69,uSnow-aKind.z*.24);
  if(f<.01) {gl_Position=vec4(2.,2.,2.,1.);return;}
  vec3 q=position;
  q.x-=.5;
  if(kind>1.5 && kind<2.5) {
    // Low, chipped pebbles with a different profile from the leaves.
    q.y=(.006+.204*smoothstep(.02,.46,1.-2.*abs(q.x)))*(1.-abs(q.z));
    q.z*=1.18;
  }
  vec2 p=root+mat2(aKind.x,aKind.y,-aKind.y,aKind.x)*(q.xz*aStart.zw*f);
  float height=.004+max(-.002,q.y*aStart.z*f);
  vWorld=vec3(p.x,height,p.y);
  vVein=uv;
  vMeta=aKind.zw;
  gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
}`;

const groundFragment=/* glsl */ `
${COMMON}
layout(location=0) out vec4 outC;
in vec3 vWorld;
in vec2 vVein;
flat in vec2 vMeta;
void main() {
  float dye=vMeta.x,kind=vMeta.y;
  float side=abs(vVein.y);
  vec3 n=normalize(cross(dFdx(vWorld),dFdy(vWorld)));
  vec3 c;
  if(kind>1.5 && kind<2.5) c=mix(vec3(.063,.047,.029),vec3(.307,.236,.154),dye);
  else if(kind>.5 && kind<1.5) c=vec3(.107,.053,.018)*(.69+.61*dye);
  else {
    c=mix(vec3(.104,.049,.009),vec3(.338,.219,.033),dye);
    if(dye<.22)c=vec3(.084,.132,.018);
    c=mix(c,mix(vec3(.271,.051,.008),vec3(.66,.283,.024),dye),max(.0,uSeason));
    if(kind>2.5 && kind<3.5)c=mix(vec3(.402,.057,.093),vec3(.848,.563,.523),dye);
    float vein=1.-smoothstep(.002,.079,side);
    float rib=abs(fract((vVein.x-.072*side)*7.)-.5);
    float fold=(1.-smoothstep(.02,.076,rib))*(1.-smoothstep(.03,.34,fwidth(rib)));
    c*=.74+.19*vVein.x+.31*vein+.11*fold+.093*vVein.y;
  }
  c*=.53+.44*smoothstep(.02,.34,1.-side);
  float direct=max(.0,dot(n,uSunDir));
  float light=groundSun(vWorld.xz);
  vec3 bounced=mix(uBounceColor,uSkyColor,.27+.49*n.y);
  vec3 color=c*(bounced+uSunColor*direct*light+lampsAt(vWorld.xz,.0))*(1.-.39*uWet);
  outC=vec4(applyFog(color,vWorld),1.);
}`;

function localBatch(field,twig,capacity,reach) {
  const geometry=leafMesh(twig);
  const names=twig?['aStart','aDir','aTint']:['aStart','aKind'];
  const stride=4*names.length;
  const data=new THREE.InstancedInterleavedBuffer(new Float32Array(capacity*stride),stride);
  data.setUsage(THREE.DynamicDrawUsage);
  names.forEach((name,i)=>geometry.setAttribute(name,new THREE.InterleavedBufferAttribute(data,4,i*4)));
  const material=new THREE.ShaderMaterial({
    glslVersion:THREE.GLSL3,
    uniforms:{...field.uniforms,uReach:{value:reach}},
    vertexShader:twig?twigVertex:groundVertex,
    fragmentShader:twig?foreground(twigFragment):groundFragment,
    side:THREE.DoubleSide,
    polygonOffset:!twig,polygonOffsetFactor:-3,polygonOffsetUnits:-12,
  });
  const mesh=new THREE.Mesh(geometry,material);
  mesh.name=twig?'Folded leaves':'Dry leaves, petals and pebbles';
  mesh.frustumCulled=false;
  let count=0;
  function submit() {
    geometry.instanceCount=count;
    if(count) {
      data.clearUpdateRanges();
      data.addUpdateRange(0,count*stride);
      data.needsUpdate=true;
    }
    count=0;
  }
  return {mesh,reach,submit,
    full:()=>count>=capacity,
    copy(source,offset) {
      if(count>=capacity)return;
      const target=stride*count++;
      for(let i=0;i<stride;i++)data.array[target+i]=source[offset+i];
    },
  };
}

// Index the immutable shadow-caster transforms. They contain the exact
// surveyed positions and include the per-instance vertical scale.
function treeCells(trees) {
  const grid=new Map();
  for(const mesh of trees.casters?.children??[]) {
    const {position,aDab,aRand,aBall}=mesh.geometry.attributes;
    if(!aDab?.count) continue;
    const branches=[];
    for(let j=0;j<aDab.count;j+=4) {
      if(aDab.getW(j)>=2||aRand.getZ(j)<.38||aRand.getW(j)>7.2) continue;
      // The ends of the diagonal meet at the twig, even on a bent card.
      const x=(position.getX(j)+position.getX(j+2))*.5;
      const y=(position.getY(j)+position.getY(j+2))*.5;
      const z=(position.getZ(j)+position.getZ(j+2))*.5;
      branches.push([x,y,z,aBall.getX(j),aBall.getY(j),aBall.getZ(j),aRand.getX(j),aRand.getY(j),aRand.getZ(j)]);
    }
    const random=mulberry(position.count);
    for(let i=branches.length-1;i>0;i--) {
      const j=Math.floor(random()*(i+1));
      [branches[i],branches[j]]=[branches[j],branches[i]];
    }
    const m=mesh.instanceMatrix.array;
    for(let row=0;row<mesh.count;row++) {
      const offset=row*16;
      const x=m[offset+12],z=m[offset+14];
      const key=Math.floor(x/12)+2048*Math.floor(z/12);
      if(!grid.has(key))grid.set(key,[]);
      grid.get(key).push({x,z,offset,m,branches});
    }
  }
  return grid;
}

export function nearPlants(field,trees,small) {
  const grid=treeCells(trees);
  const sprigs=localBatch(field,true,small?64:182,small?6.6:9.4);
  const floor=localBatch(field,false,small?425:1450,small?7.4:12.2);
  const group=new THREE.Group();
  group.add(sprigs.mesh,floor.mesh);
  const close=[];
  const floorLimit=(floor.reach+1.8)**2;
  // Retain only entries touched by the current two-metre cell. Adjacent
  // cells share most of their trees and soil, even on a diagonal walk.
  let tipCache=new Map(),soilCache=new Map();
  function scatter(out,x,z,r,number,underTree) {
    const edge=roadEdge(x,z),zone=landAt(x,z);
    if(edge<-.55||zone===LAND.built||zone===LAND.water||zone===LAND.sports||zone===LAND.apron) return;
    const k=Math.floor(x-MIN[0])+Math.floor(z-MIN[1])*EXTENT;
    const dry=dryAtIndex(k)/255;
    const wood=woodAtIndex(k)/255;
    const gutter=edge<.78;
    if(!underTree&&!gutter&&r()>.04+.28*dry+.67*wood)return;
    // Ground leaves disappear under a thick lawn. Skip most before they
    // take a place in the local buffer, leaving room for exposed soil.
    if(!gutter&&field.growthAt(x,z)>.65&&r()>.23)return;
    const pile=underTree||gutter||wood>.56;
    for(let i=0;i<number;i++) {
      const a=r()*Math.PI*2;
      const d=(pile?.74:.43)*r();
      const u=x+Math.cos(a)*d,v=z+Math.sin(a)*d;
      const angle=r()*Math.PI*2;
      const kind=r()<(pile?.12:.73)?2:r()<.12?1:r()<.22?r()>.5?3:4:0;
      const length=kind===2?.023+r()**2*.062:kind===1?.083+r()*.22:kind===3?.035+.043*r():.071+r()*.107;
      const half=length*(kind===2?.27+.26*r():kind===1?.022:kind===3?.31:.136+.085*r());
      const dye=r();
      out.push(u,v,length,half,Math.cos(angle),Math.sin(angle),dye,kind);
    }
  }
  function gather(x,z) {
    close.length=0;
    const cellX=Math.floor(x/12),cellZ=Math.floor(z/12);
    for(let i=-2;i<=2;i++) for(let j=-2;j<=2;j++) {
      const cell=grid.get(cellX+i+2048*(cellZ+j));
      if(!cell)continue;
      for(const tree of cell) {
        const distance=(tree.x-x)**2+(tree.z-z)**2;
        if(distance>21**2)continue;
        tree.distance=distance;
        close.push(tree);
      }
    }
    close.sort((a,b)=>a.distance-b.distance);
  }
  function tips({x:tx,z:tz,offset:o,m,branches}) {
    const scale=Math.hypot(m[o],m[o+2]);
    const random=mulberry(Math.floor(tx*711+tz*961745));
    const data=[];
    for(const b of branches) {
      const f=.28+.174*random();
      if(random()>.24)continue;
      const [px,py,pz,dx,dy,dz,tone,phase,open]=b;
      const u=tx+px*m[o]+py*m[o+4]+pz*m[o+8];
      const v=tz+px*m[o+2]+py*m[o+6]+pz*m[o+10];
      const h=m[o+13]+py*m[o+5];
      const length=f*(.84+.29*Math.min(1.3,scale));
      const axisX=dx*m[o]+dy*m[o+4]+dz*m[o+8];
      const axisZ=dx*m[o+2]+dy*m[o+6]+dz*m[o+10];
      data.push(u,h,v,length,axisX/scale,dy*m[o+5]/scale,axisZ/scale,tz,tone,phase,open,tx);
    }
    return data;
  }
  function foliage(x,z) {
    const limit=(sprigs.reach+1.93)**2;
    const next=new Map();
    for(const tree of close) {
      if(sprigs.full())break;
      const data=tipCache.get(tree)??tips(tree);
      next.set(tree,data);
      let used=0;
      const max=small?35:77;
      for(let j=0;j<data.length && used<max;j+=12) {
        if((x-data[j])**2+(data[j+1]-1.7)**2+(z-data[j+2])**2>limit)continue;
        sprigs.copy(data,j);
        used++;
      }
    }
    tipCache=next;
    sprigs.submit();
  }
  function ground(x,z) {
    const next=new Map();
    function add(key,u,v) {
      let data=soilCache.get(key);
      if(!data) {
        data=[];
        if(typeof key==='number') {
          const r=mulberry(key*47121);
          for(let t=0;t<5;t++)scatter(data,(u+r())*2,(v+r())*2,r,1+Math.floor(5*r()),false);
        } else {
          const r=mulberry(Math.floor(key.x*129591+key.z*77198));
          for(let i=0;i<5;i++) {
            const a=r()*Math.PI*2,d=.57+r()**2*3.12;
            scatter(data,key.x+d*Math.cos(a),key.z+d*Math.sin(a),r,4+Math.floor(9*r()),true);
          }
        }
      }
      next.set(key,data);
      for(let i=0;i<data.length;i+=8) {
        if((data[i]-x)**2+(data[i+1]-z)**2<floorLimit)floor.copy(data,i);
      }
    }
    for(const tree of close) {
      if(tree.distance>(floor.reach+5)**2 || floor.full())break;
      add(tree);
    }
    const n=Math.ceil((floor.reach+2)/2);
    for(let row=0;row<=n&&!floor.full();row++) {
      for(let i=-row;i<=row;i++)for(let j=-row;j<=row;j++) {
        if(Math.max(Math.abs(i),Math.abs(j))!==row)continue;
        const u=Math.floor(x/2)+i,v=Math.floor(z/2)+j;
        add(u+v*32768,u,v);
      }
    }
    soilCache=next;
    floor.submit();
  }
  let previous=Infinity;
  function update(camera) {
    const {x,y,z}=camera.position;
    group.visible=y<14&&field.uniforms.uRealism.value>.45;
    if(!group.visible)return;
    const u=Math.floor(x/2),v=Math.floor(z/2);
    const key=u+v*4096;
    if(key!==previous) {
      previous=key;
      // Deterministic cell centres keep a return visit identical even
      // when approaching a densely planted patch from another side.
      const focusX=2*u+1,focusZ=2*v+1;
      gather(focusX,focusZ);
      foliage(focusX,focusZ);
      ground(focusX,focusZ);
    }
    for(const {mesh,reach} of [floor,sprigs])mesh.visible=mesh.geometry.instanceCount>0&&y<reach+3;
  }
  return {group,update};
}
