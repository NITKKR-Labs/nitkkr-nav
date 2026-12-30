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
import { leafFall, reserveDrops, seasonalBuds, sheds } from './leaf-fall.js';
import { growPoint } from './tree-growth.js';
import { treeColours } from './tree-calendar.js';
import { CANOPY_WIND, LEAF_LIGHTING } from './foliage.js';
import { brushTrail } from './garden-motion.js';
import { paintedCanopy } from './painted-foliage.js';

const twigVertex=/* glsl */ `
${COMMON}
${CANOPY_WIND}
${treeColours}
in vec4 aStart;
in vec4 aDir;
in vec4 aTint;
in vec4 aFlush;
in vec2 aStem;
uniform float uReach;
out vec3 vWorld;
out vec3 vNormal;
out vec2 vVein;
out vec4 vMeta;
flat out vec4 vCoat;
void main() {
  vec3 base=aStart.xyz;
  float seed=aTint.x;
  float dist=distance(cameraPosition,base);
  float visible=1.-smoothstep(uReach*.61,uReach,dist);
  if(visible<=.0) {gl_Position=vec4(2.,2.,2.,1.);return;}
  vec3 f=normalize(vec3(aDir.x,.61*aDir.y-.19,aDir.z));
  vec3 s=normalize(cross(f,vec3(.001,1.,.001)));
  vec3 t=cross(s,f);
  vec2 foot=vec2(aTint.w,aDir.w);
  float gust=gustAt(foot);
  float U=min(8.,uCanopyFlow.w);
  float sway;
  vec2 response=stemResponse(aStem.x,aStem.y);
  base.xz+=stemBend(foot,base.y,gust,response);
  base+=branchWind(foot,normalize(aDir.xyz),aTint.xy,base.y,gust,response,sway);
  base+=canopyContact(base);
  float flutter=sin(uCanopyFlow.z*(11.+seed*7.)+seed*61.+sway*1.8);
  float twist=min(1.,U*.87)*(.27+.73*gust);
  float roll=(seed-.5)*1.86+twist*(.37*flutter+.29*sway);
  float a=cos(roll),b=sin(roll);
  mat3 frame=mat3(f,t*a+s*b,s*a-t*b);
  vec3 local=frame*position;
  if(uv.x>0.){
    float flap=sin(uCanopyFlow.z*(13.7+6.*seed)+19.*position.x+4.*position.z+flutter);
    float flex=twist*uv.x*uv.x*flap;
    local+=frame[1]*(.066*flex);
    vNormal=frame*(normal+vec3(.34*flex,0.,.18*flex));
  }else vNormal=frame*normal;
  local.xz+=uWind.xy*U*.017*position.x*position.x*(gust+sway*.43);
  vWorld=base+local*(aStart.w*visible);
  vVein=uv;
  float dye=chlorophyll(aFlush,aTint.y);
  vCoat=leafColour(aFlush,aTint.y,aTint.z,vec3(0.));
  float growth=.68*fract(aTint.x*12.917+aTint.y*2.)+.262*position.x-.25*position.z;
  vMeta=vec4(aTint.z,aTint.x,dye,growth);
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
in vec4 vMeta;
flat in vec4 vCoat;
void main() {
  vec3 n=normalize(vNormal);
  if(n.y<0.) n=-n;
  float lit=crownLight(vWorld);
  vec3 color;
  if(vVein.x<-.5) {
    color=vec3(.109,.081,.032)*(.68*uSkyColor+.37*uSunColor*lit);
  } else {
    float side=abs(vVein.y);
    float midrib=1.-smoothstep(.008,.066,side);
    float paths=(vVein.x-.097*side-.032*side*side+.014*vVein.y)*7.;
    float width=max(.008,fwidth(paths));
    float ribs=abs(fract(paths)-.5);
    float vein=(1.-smoothstep(.02,.035+width,ribs))*(1.-smoothstep(.11,.48,width));
    float pale=.162*midrib+.099*vein+.075*smoothstep(.74,1.,side);
    float value=.235+.365*vMeta.w+.152*vVein.x+.087*vVein.y+pale;
    if(uCastInk<1.)color=sunLeaf(n,lit,vMeta.x,vMeta.y,vMeta.z,value,.54+.36*vVein.y,vCoat,vWorld);
    else color=vec3(0.);
    if(uCastInk>0.){
      float rim=pow(max(0.,dot(normalize(vWorld-uCamPos),uSunDir)),3.);
      vec3 ink=leafWash(n.y,dot(n,uSunDir),lit,vMeta.x,vMeta.z,value,.54+.36*vVein.y,rim,0.,
        vCoat,lampsAt(vWorld.xz,vWorld.y));
      color=mix(color,ink,uCastInk);
    }
  }
  outC=vec4(applyFog(color,vWorld),vVein.x<-.5?1.:plantMask());
}`;

const groundVertex=/* glsl */ `
${COMMON}
in vec4 aStart; // x,z,length,width
in vec4 aKind;  // cosine,sine,phase,kind
in vec4 aDrop;  // centre, current length
in vec4 aSpin;  // midrib, pigment
in vec4 aFold;  // transverse half axis, kind
uniform vec4 uTreeCycle;
uniform vec4 uBrushLag[2];
uniform float uReach;
out vec3 vWorld;
out vec2 vVein;
flat out vec2 vMeta;
void main() {
  if(aDrop.w>.0001){
    vec3 up=normalize(cross(aFold.xyz,aSpin.xyz));
    float curl=.071*position.z*position.z+.086*position.x*position.x;
    vWorld=aDrop.xyz+aSpin.xyz*((position.x-.5)*aDrop.w)+aFold.xyz*position.z+
      up*((position.y+curl)*aDrop.w);
    vVein=uv;
    vMeta=vec2(aSpin.w,aFold.w);
    gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
    return;
  }
  // A dormant flight slot cannot expose an unrelated leaf on the ground.
  if(aStart.z==0.){gl_Position=vec4(2.,2.,2.,1.);return;}
  vec2 root=aStart.xy;
  float kind=aKind.w;
  float dist=distance(cameraPosition,vec3(root.x,0.,root.y));
  float f=1.-smoothstep(.58*uReach,uReach,dist);
  // Seasonal petals and extra amber leaves settle in small drifts.
  if(kind>2.5) f*=step(.5,kind>3.5?uTreeCycle.w:-uTreeCycle.w);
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
  // A gust can catch the tip of a loose dry blade. The passage of
  // a shoe leaves a small travelling disturbance behind the player.
  if((kind<.5||kind>2.5)&&uWet<.96&&uCanopyFlow.w>.01&&dist<6.){
    vec2 lag=uBrushLag[0].xz-uBrushLag[1].xz;
    vec2 delta=root-uBrushLag[1].xz;
    float speed=min(1.,length(lag)*4.7);
    float below=1.-smoothstep(.4,.96,abs(uBrushLag[1].y));
    float hit=(1.-smoothstep(.03,.51,dot(delta,delta)))*speed*below;
    float lift=sin(uCanopyFlow.z*(5.2+3.3*aKind.z)+39.*aKind.z);
    float catchWind=smoothstep(.67,.98,gustAt(root))*min(1.,.24*uCanopyFlow.w);
    float loose=(1.-uWet)*f*(1.-smoothstep(5.,6.,dist));
    height+=loose*(hit*(.047+.052*aKind.z)+.038*catchWind*uv.x*(.5+.5*lift));
    p+=loose*(hit*(lag*.35+delta*.24)+uWind.xy*.042*catchWind);
  }
  vWorld=vec3(p.x,height,p.y);
  vVein=uv;
  vMeta=aKind.zw;
  gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
}`;

const groundFragment=/* glsl */ `
${COMMON}
uniform vec4 uTreeCycle;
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
    c=mix(c,mix(vec3(.271,.051,.008),vec3(.66,.283,.024),dye),max(.0,uTreeCycle.w));
    if(kind>4.5){
      // Olive, fresh green and just a few dry tips in summer. Both
      // faces pick up the sky when a wind-blown blade turns over.
      c=mix(vec3(.068,.137,.018),vec3(.36,.456,.046),dye);
      if(dye>.77)c=mix(vec3(.43,.225,.025),vec3(.716,.416,.06),(dye-.77)*4.35);
      if(kind>5.5)c=mix(vec3(.475,.079,.009),vec3(.876,.471,.023),dye);
    }
    if((kind>2.5 && kind<3.5)||kind>6.5)c=mix(vec3(.63,.121,.174),vec3(1.,.709,.66),dye);
    float vein=1.-smoothstep(.002,.079,side);
    float rib=abs(fract((vVein.x-.072*side)*7.)-.5);
    float fold=(1.-smoothstep(.02,.076,rib))*(1.-smoothstep(.03,.34,fwidth(rib)));
    c*=.74+.19*vVein.x+.31*vein+.11*fold+.093*vVein.y;
  }
  c*=.53+.44*smoothstep(.02,.34,1.-side);
  float direct=max(.0,dot(n,uSunDir));
  float light=groundSun(vWorld.xz);
  vec3 bounced=mix(uBounceColor,uSkyColor,.27+.49*n.y);
  if(kind>4.5){
    float lift=smoothstep(.09,1.3,vWorld.y);
    float back=max(.0,dot(normalize(vWorld-uCamPos),uSunDir));
    float transmitted=back*back*(.38+.47*back);
    direct=.12+.78*abs(dot(n,uSunDir))+lift*transmitted;
    light=mix(light,1.,.43*lift);
    bounced=mix(bounced,uSkyColor,.54*lift);
    c*=1.+lift*(.42+.32*uCastInk+.15*sign(vVein.y));
  }
  vec3 color=c*(bounced+uSunColor*direct*light+lampsAt(vWorld.xz,vWorld.y))*(1.-.39*uWet);
  outC=vec4(applyFog(color,vWorld),1.);
}`;

function localBatch(field,twig,capacity,reach) {
  const geometry=leafMesh(twig);
  const names=twig?['aStart','aDir','aTint','aFlush']:['aStart','aKind'];
  const stride=4*names.length+(twig?2:0);
  const data=new THREE.InstancedInterleavedBuffer(new Float32Array(capacity*stride),stride);
  data.setUsage(THREE.DynamicDrawUsage);
  names.forEach((name,i)=>geometry.setAttribute(name,new THREE.InterleavedBufferAttribute(data,4,i*4)));
  if(twig)geometry.setAttribute('aStem',new THREE.InterleavedBufferAttribute(data,2,16));
  if(!twig){
    const motion=new THREE.InstancedInterleavedBuffer(new Float32Array(capacity*12),12);
    motion.setUsage(THREE.DynamicDrawUsage);
    ['aDrop','aSpin','aFold'].forEach((name,i)=>{
      geometry.setAttribute(name,new THREE.InterleavedBufferAttribute(motion,4,i*4));
    });
  }
  const material=new THREE.ShaderMaterial({
    glslVersion:THREE.GLSL3,
    uniforms:{...field.uniforms,uBrushLag:brushTrail(field.uniforms),uReach:{value:reach}},
    vertexShader:twig?twigVertex:groundVertex,
    fragmentShader:twig?foreground(twigFragment,{canopy:true}):groundFragment,
    side:THREE.DoubleSide,
    polygonOffset:!twig,polygonOffsetFactor:-3,polygonOffsetUnits:-12,
  });
  const mesh=new THREE.Mesh(geometry,material);
  mesh.name=twig?'Folded leaves':'Dry leaves, petals and pebbles';
  mesh.frustumCulled=false;
  let count=0;
  function submit(x,z,limit=0) {
    const slots=limit?reserveDrops(data.array,count,limit,x,z,reach):0;
    geometry.instanceCount=count;
    if(count) {
      data.clearUpdateRanges();
      data.addUpdateRange(0,count*stride);
      data.needsUpdate=true;
    }
    count=0;
    return slots;
  }
  return {mesh,reach,submit,stride,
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
    const {position,aDab,aRand,aBall,aShell}=mesh.geometry.attributes;
    if(!aDab?.count) continue;
    const reach=mesh.geometry.userData.reach;
    const branches=[],buds=[];
    for(let j=0;j<aDab.count;j+=4) {
      if(aDab.getW(j)>=2)continue;
      // The ends of the diagonal meet at the twig, even on a bent card.
      const x=(position.getX(j)+position.getX(j+2))*.5;
      const y=(position.getY(j)+position.getY(j+2))*.5;
      const z=(position.getZ(j)+position.getZ(j+2))*.5;
      if(y>1.09&&y<14&&aBall.getY(j)<.39&&aRand.getZ(j)>.19)
        buds.push([x,y,z,aDab.getW(j)===1,aRand.getY(j),aRand.getZ(j)]);
      const k=3*j/4;
      if(aRand.getZ(j)<.38||(reach?reach[k+1]:aRand.getW(j))>7.2)continue;
      // Use the same exposure as the parent at its shared diagonal.
      const light=.24*aRand.getZ(j)+.38*(aShell.getW(j)+aShell.getW(j+2));
      branches.push([x,y,z,aBall.getX(j),aBall.getY(j),aBall.getZ(j),aRand.getX(j),aRand.getY(j),light,
        reach?reach[k]:x,reach?reach[k+1]:y,reach?reach[k+2]:z]);
    }
    const random=mulberry(position.count);
    for(let i=branches.length-1;i>0;i--) {
      const j=Math.floor(random()*(i+1));
      [branches[i],branches[j]]=[branches[j],branches[i]];
    }
    const m=mesh.instanceMatrix.array,traits=new Uint8Array(mesh.userData.traits.buffer);
    for(let row=0;row<mesh.count;row++) {
      const offset=row*16;
      const x=m[offset+12],z=m[offset+14];
      const key=Math.floor(x/12)+2048*Math.floor(z/12);
      if(!grid.has(key))grid.set(key,[]);
      grid.get(key).push({x,z,offset,m,branches,buds,traits});
    }
  }
  return grid;
}

export function nearPlants(field,trees,small,surface) {
  const grid=treeCells(trees);
  const falling=leafFall(field,small,surface,(x,z)=>{
    const land=landAt(x,z);
    return land===LAND.built||land===LAND.water;
  });
  const sprigs=localBatch(field,true,small?64:182,small?6.6:9.4);
  const floor=localBatch(field,false,small?425:1450,small?7.4:12.2);
  const group=new THREE.Group();
  group.add(sprigs.mesh,floor.mesh);
  const close=[];
  const floorLimit=floor.reach**2;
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
      let kind=r()<(pile?.12:.73)?2:r()<.12?1:r()<.22?r()>.5?3:4:0;
      const length=kind===2?.023+r()**2*.062:kind===1?.083+r()*.22:kind===3?.035+.043*r():.071+r()*.107;
      const half=length*(kind===2?.27+.26*r():kind===1?.022:kind===3?.31:.136+.085*r());
      const dye=r();
      // Choose the pigment after sampling the shape. A change of autumn
      // or spring colour must leave every other piece of litter in place.
      if(underTree&&kind>=3&&!sheds(underTree,kind===3?4:3))kind=0;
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
    falling.setTrees(close);
  }
  function tips({x:tx,z:tz,offset:o,m,branches,traits}) {
    const scale=Math.hypot(m[o],m[o+2]);
    const random=mulberry(Math.floor(tx*711+tz*961745));
    const data=[],p={},i=o/2;
    const inverseHeight=traits[i+3]/255/m[o+5],maturity=traits[i+2]/255;
    for(const b of branches) {
      const f=.28+.174*random();
      if(random()>.24)continue;
      const [px,py,pz,dx,dy,dz,tone,phase,open,sx,sy,sz]=b;
      growPoint(p,px,py,pz,traits,i);
      const u=tx+p.x*m[o]+p.y*m[o+4]+p.z*m[o+8];
      const v=tz+p.x*m[o+2]+p.y*m[o+6]+p.z*m[o+10];
      const h=m[o+13]+p.y*m[o+5];
      const length=f*(.84+.29*Math.min(1.3,scale));
      const axisX=dx*m[o]+dy*m[o+4]+dz*m[o+8];
      const axisZ=dx*m[o+2]+dy*m[o+6]+dz*m[o+10];
      // Select from the surveyed envelope so a change in branch shape
      // never adds instances. The shader fades by actual leaf distance.
      data.push(u,h,v,length,axisX/scale,dy*m[o+5]/scale,axisZ/scale,tz,tone,phase,open,tx,
        traits[i+4]/255,traits[i+5]/255,traits[i+6]/255,traits[i+7]/255,inverseHeight,maturity,
        tx+sx*m[o]+sy*m[o+4]+sz*m[o+8],m[o+13]+sy*m[o+5],tz+sx*m[o+2]+sy*m[o+6]+sz*m[o+10]);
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
      for(let j=0;j<data.length && used<max;j+=sprigs.stride+3) {
        const at=j+sprigs.stride;
        if((x-data[at])**2+(data[at+1]-1.7)**2+(z-data[at+2])**2>limit)continue;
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
            scatter(data,key.x+d*Math.cos(a),key.z+d*Math.sin(a),r,4+Math.floor(9*r()),key);
          }
        }
      }
      next.set(key,data);
      for(let i=0;i<data.length;i+=8) {
        // Nearest possible eye inside this two-metre cache cell. A leaf
        // beyond the shader's reach from here can never be seen.
        const dx=Math.max(0,Math.abs(data[i]-x)-1);
        const dz=Math.max(0,Math.abs(data[i+1]-z)-1);
        if(dx*dx+dz*dz<floorLimit)floor.copy(data,i);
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
    slots=floor.submit(x,z,falling.limit);
  }
  let previous=Infinity,slots=0;
  function update(camera,dt,reduced,mode) {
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
    const g=floor.mesh.geometry;
    falling.update(camera,dt,reduced,mode,g.attributes.aDrop.data,floor.mesh.visible?slots:0);
  }
  return {group,update,falling,seasonal:seasonalBuds(grid)};
}
