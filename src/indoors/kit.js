import * as THREE from 'three';
import {alignment} from './neighbourhood.js';
import {textiles} from './textiles.js';
import vertexShader from './room.vert?raw';
import room from './room.frag?raw';
import {SURFACE_MARKS} from '../lib/pigment.js';

const fragmentShader=room.replace('/* Surface marks */',SURFACE_MARKS);

export const plaster=0,paint=1,wood=2,fabric=3,terrazzo=4,glass=5,emit=6,steel=7,stone=8,brick=9,stripe=10,leaf=11,tile=12,checks=13,blockPrint=14,curtain=15,rubber=19;
export const pi=Math.PI, right=pi/2;
const kindOf=Object.freeze({
  ...textiles,
  box:()=>new THREE.BoxGeometry(),
  panel:()=>new THREE.PlaneGeometry(),
  bowl:()=>new THREE.CylinderGeometry(.5,.34,1,12),
  tube:()=>new THREE.CylinderGeometry(.5,.5,1,12),
  hex:()=>new THREE.CylinderGeometry(.5,.5,1,6),
  oval:()=>new THREE.SphereGeometry(.5,10,7),
  leaf:()=>new THREE.IcosahedronGeometry(.55,0),
  ring:()=>new THREE.TorusGeometry(.5,.032,5,25),
});
export const seeded=s=>{
  let x=31;
  for(let i=0;i<s.length;i++)x=(Math.imul(x,31)+s.charCodeAt(i))|0;
  return ()=>{x=(Math.imul(x,1664525)+1013904223)|0;return (x>>>0)/4294967296;};
};
const wrap=texture=>{texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.anisotropy=4;texture.colorSpace=THREE.NoColorSpace;return texture;};
let maps=null;
export function roomTextures(field) {
  if(maps)return maps;
  const loader=new THREE.TextureLoader();
  maps={};
  const jobs=[];
  for(const [key,name] of Object.entries({tWood:'wood',tStone:'granite',tTerrazzo:'terrazzo',tCloth:'weave'})){
    const ref=maps[key]={value:field.uniforms.tFacade.value};
    jobs.push(loader.loadAsync((field.liteMaps?'./world/lite/':'./world/')+name+'.jpg').then(t=>{ref.value=wrap(t);}).catch(()=>{}));
  }
  maps.ready={value:Promise.all(jobs)};
  return maps;
}
function canvas(width,height){
  const c=document.createElement('canvas');c.width=width;c.height=height;
  const ctx=c.getContext('2d',{alpha:false});
  const tex=new THREE.CanvasTexture(c);
  tex.anisotropy=4;
  return {ctx,tex};
}
export function createKit({scene,renderer,field,phone,key,bounds,entry,directory,section,sit,height=3.28,tiles=[4,0,3.3],strip=.62}){
  const rng=seeded(key),color=new THREE.Color(),quat=new THREE.Quaternion(),rot=new THREE.Euler();
  const trans=new THREE.Vector3(),scale=new THREE.Vector3();
  const {x0,x1,z0,z1}=bounds,spanX=x1-x0,spanZ=z1-z0;
  const group=new THREE.Group(),casings=new THREE.Scene();
  group.name='Inside '+key;
  const matrices=new Map(),solids=[],seats=[],interactions=[],markers=[],movements=[],masks=[];
  const page=phone?1536:2048;
  const ink=canvas(page,page),shade=canvas(phone?336:640,phone?640:1024);
  ink.tex.colorSpace=THREE.SRGBColorSpace;
  const ids=new Map();
  // Label atlas is scoped to a scene. All room numbers, notices, switches and
  // directional signs share one draw call regardless of corridor length.
  function typeset(t,bg,fg){
    const name=t.draw?'art-'+t.name:t+'|'+bg+fg;
    if(ids.has(name))return ids.get(name);
    if(ids.size>=64)return 0;
    const i=ids.size;
    ids.set(name,i+1);
    const c=ink.ctx;
    c.save(); c.translate(i%4*page/4,Math.floor(i/4)*page/16);c.scale(page/2048,page/2048);
    if(t.draw){t.draw(c);c.restore();return i+1;}
    c.fillStyle=bg;c.fillRect(0,0,512,128);
    c.lineWidth=2.25;c.strokeStyle=fg;c.strokeRect(7,7,498,114);
    c.fillStyle=fg;c.textAlign='center';c.textBaseline='middle';
    const lines=String(t).split('|');
    for(let j=0;j<lines.length;j++){
      const text=lines[j],fs=lines.length>1?(j===0?55:34):76;
      c.font='bold '+fs+'px Manrope, Arial, sans-serif';
      c.fillText(text,256,lines.length>1?(j===0?44:93):66,458);
    }
    c.restore();return i+1;
  }
  // The second row of a double-loaded corridor is rotated, never reflected.
  // This keeps signs readable and the handedness of animated hinges intact.
  let back=null;
  function opposite(z,build){
    back=z;
    try{return build();}finally{back=null;}
  }
  function obstacle(x,z,w,d,yaw=0,active=true,h=2.3,y=h/2,world=false) {
    if(back!==null&&!world){x=-x;z=2*back-z;yaw+=pi;}
    const c=Math.cos(yaw),s=Math.sin(yaw);
    const ob={x,z,c,s,hw:w/2,hd:d/2,r:Math.hypot(w,d)/2,active,h,y};
    solids.push(ob);return ob;
  }
  const outer=new THREE.Matrix4(),delta=new THREE.Matrix4(),origin=new THREE.Matrix4();
  let animation=null,last=null;
  function animated(x,y,z,fn,axis='y') {
    if(back!==null){x=-x;z=2*back-z;}
    const motion={x,y,z,angle:0,items:[],age:0};
    animation=motion;fn(motion);animation=null;
    motion.turn=(v)=>{
      if(Math.abs(v-motion.angle)<.0001)return;
      motion.angle=v;
      origin.makeTranslation(-x,-y,-z);
      if(axis==='z')delta.makeRotationZ(v);
      else if(axis==='x')delta.makeRotationX(v);
      else delta.makeRotationY(v);
      delta.multiply(origin);
      outer.makeTranslation(x,y,z).multiply(delta);
      for(const item of motion.items){
        if(!item.mesh)continue;
        temp.multiplyMatrices(outer,item.matrix);
        item.mesh.setMatrixAt(item.ix,temp);item.mesh.instanceMatrix.needsUpdate=true;
      }
    };
    return motion;
  }
  const temp=new THREE.Matrix4();
  function form(type,x,y,z,a,b,c,tone,kind=1,solid=false,yaw=0,tilt=0,lean=0,info=1){
    if(back!==null){x=-x;z=2*back-z;yaw+=pi;}
    const id=type+(animation?':animated':'');
    if(!matrices.has(id))matrices.set(id,[]);
    const items=matrices.get(id);
    quat.setFromEuler(rot.set(lean,yaw,tilt,'YXZ'));
    const matrix=new THREE.Matrix4().compose(trans.set(x,y,z),quat,scale.set(a,b,c));
    const obj={matrix,tone,kind,tag:0,info,ix:items.length,seed:rng()};
    items.push(obj);last=obj;
    if(animation)animation.items.push(obj);
    if(solid)obj.solid=obstacle(x,z,a,c,yaw,true,b,y,true);
    if(!animation && type!=='panel' && y-b*.5<.95 && y>0 && y<2.8 && a*c<15)masks.push([x,z,a,c,yaw,y-b*.5]);
    return obj;
  }
  const box=(...args)=>form('box',...args);
  const tube=(x,y,z,r,h,co,k=steel,yaw=0,tilt=0,lean=0)=>form('tube',x,y,z,2*r,h,2*r,co,k,false,yaw,tilt,lean);
  const oval=(x,y,z,a,b,c,co,k=fabric,yaw=0,tilt=0,lean=0)=>form('oval',x,y,z,a,b,c,co,k,false,yaw,tilt,lean);
  function sign(x,y,z,yaw,width,text,bg='#193952',fg='#f4f0df',height=width*.25){
    const obj=form('panel',x,y,z,width,height,1,'#fff',paint,false,yaw);
    obj.tag=typeset(text,bg,fg);
    return obj;
  }
  function line(x0,y0,z0,x1,y1,z1,r,co,k=steel){
    const dir=trans.set(x1-x0,y1-y0,z1-z0);
    if(back!==null){dir.x*=-1;dir.z*=-1;}
    const len=dir.length();
    quat.setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize());
    const q=quat.clone();
    const o=tube((x0+x1)/2,(y0+y1)/2,(z0+z1)/2,r,len,co,k);
    o.matrix.compose(trans,q,scale);return o;
  }
  const action=(x,z,title,run,r=2.05,icon='Hand',details={})=>{
    if(back!==null){x=-x;z=2*back-z;}
    const item={x,z,title,run,r,icon,...details};interactions.push(item);return item;
  };
  // Store the physical surface under the hips. Standing and sight lines are
  // resolved separately, so ending a sit can always return to a clear aisle.
  function seat(x,y,z,yaw=0,title='Take a seat'){
    if(back!==null){x=-x;z=2*back-z;yaw+=pi;}
    const anchor={x,y,z,yaw:Math.atan2(Math.sin(yaw),Math.cos(yaw))};
    const s={title,anchor,icon:'Armchair',run:()=>sit(anchor)};
    seats.push(s);
    return s;
  }
  function bakeContact(){
    const ctx=shade.ctx;
    ctx.fillStyle='#ffffff';ctx.fillRect(0,0,ctx.canvas.width,ctx.canvas.height);
    const w=ctx.canvas.width/spanX,h=ctx.canvas.height/spanZ;
    ctx.scale(w,h);ctx.translate(-x0,-z0);
    for(const [x,z,a,b,angle,bottom] of masks){
      const power=.11/Math.max(1,1+bottom*1.35);
      ctx.save();ctx.translate(x,z);ctx.rotate(-angle);
      for(let i=0;i<5;i++){
        const k=i*i*.014+.004;
        ctx.fillStyle='rgba(0,0,0,'+power*(1-i*.14)+')';
        ctx.fillRect(-a*.5-k,-b*.5-k,a+2*k,b+2*k);
      }
      ctx.restore();
    }
    shade.tex.flipY=false;
    shade.tex.needsUpdate=true;
  }
  const res=phone?1024:2048;
  const shadowMap=new THREE.WebGLRenderTarget(res,res,{depthBuffer:true,depthTexture:new THREE.DepthTexture(res,res,THREE.UnsignedIntType)});
  const projection=new THREE.Matrix4(), lastSun=new THREE.Vector3(0,-1,0);
  const heading=entry.profile?alignment(entry,section):0;
  const localSun=new THREE.Vector3(),up=new THREE.Vector3(0,1,0);
  const uniforms={...field.uniforms,...roomTextures(field),uSunDir:{value:localSun},tInk:{value:ink.tex},tAO:{value:shade.tex},
    tIndoor:{value:shadowMap.depthTexture},roomProjection:{value:projection},texelSize:{value:1/res},
    floorSet:{value:new THREE.Vector4(height,...tiles)},bounds:{value:new THREE.Vector4(x0,z0,spanX,spanZ)},
    fixture:{value:new THREE.Vector4(0,0,0,0)},tubeRows:{value:new THREE.Vector4(0,0,0,0)},strip:{value:strip},person:{value:new THREE.Vector3()},clock:{value:0}};
  const material=new THREE.ShaderMaterial({uniforms,vertexShader,fragmentShader,glslVersion:THREE.GLSL3,name:'Room materials'});
  const depth=new THREE.MeshDepthMaterial({side:THREE.DoubleSide});
  const sunCam=new THREE.OrthographicCamera(-1,1,1,-1,.1,155);
  const centre=new THREE.Vector3((x0+x1)/2,.5,(z0+z1)/2);
  let dirty=true,shadows=0;
  function cast(){
    const light=localSun.copy(field.uniforms.uSunDir.value).applyAxisAngle(up,heading);
    if(!dirty && lastSun.distanceToSquared(light)<.00011)return;
    dirty=false;shadows++;
    // Tight light bounds follow the active floor rather than the whole site.
    lastSun.copy(light);
    sunCam.position.copy(centre).addScaledVector(light,71);
    sunCam.lookAt(centre);sunCam.updateMatrixWorld(true);
    const box=new THREE.Box3().setFromPoints([new THREE.Vector3(x0-.6,-.35,z0-.6),new THREE.Vector3(x1+.6,height+.6,z1+.6)]);
    box.applyMatrix4(sunCam.matrixWorldInverse);
    Object.assign(sunCam,{left:box.min.x,right:box.max.x,bottom:box.min.y,top:box.max.y});
    sunCam.updateProjectionMatrix();
    projection.multiplyMatrices(sunCam.projectionMatrix,sunCam.matrixWorldInverse);
    const prev=renderer.getRenderTarget();
    renderer.setRenderTarget(shadowMap);renderer.render(casings,sunCam);renderer.setRenderTarget(prev);
  }
  function finish(){
    bakeContact();
    for(const [id,items] of matrices){
      const [type,dynamic]=id.split(':');
      const geom=kindOf[type]();
      const mesh=new THREE.InstancedMesh(geom,material,items.length);
      const data=new Float32Array(4*items.length);
      mesh.frustumCulled=false;
      for(const item of items){
        mesh.setMatrixAt(item.ix,item.matrix);mesh.setColorAt(item.ix,color.set(item.tone));
        data.set([item.kind,item.seed,item.tag,item.info],item.ix*4);
        item.mesh=mesh;
      }
      geom.setAttribute('surface',new THREE.InstancedBufferAttribute(data,4));
      if(dynamic)mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      group.add(mesh);
      if(type!=='panel'){
        const caster=new THREE.InstancedMesh(geom,depth,items.length);
        caster.instanceMatrix=mesh.instanceMatrix;caster.frustumCulled=false;
        casings.add(caster);
      }
    }
    scene.add(group);cast();
    return kit;
  }
  function update(dt,p){
    uniforms.person.value.set(p.x,p.y,p.z);
    uniforms.clock.value+=dt;
    for(const fn of movements) fn(dt,p);
    cast();
  }
  function dispose(){
    group.removeFromParent();
    for(const mesh of group.children){mesh.geometry.dispose();mesh.dispose();}
    for(const mesh of casings.children)mesh.dispose();
    depth.dispose();material.dispose();ink.tex.dispose();shade.tex.dispose();shadowMap.dispose();
    matrices.clear();
  }
  const kit={entry,heading,directory,seat,seats,opposite,box,form,tube,oval,line,action,animated,obstacle,sign,solids,interactions,markers,movements,uniforms,shadowMap,
    bounds,height,group,rng,update,finish,dispose,redraw:()=>{dirty=true;},get last(){return last;},get shadowUpdates(){return shadows;}};
  return kit;
}
