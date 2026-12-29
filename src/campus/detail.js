import {Box3,Vector3,BufferGeometry,BufferAttribute,Mesh,StaticDrawUsage} from 'three';
import {staticBounds} from './depth-geometry.js';

const minimumPage=768;

function longer(v,a,b,limit){
  const x=v[a]-v[b],y=v[a+1]-v[b+1],z=v[a+2]-v[b+2];
  return x*x+y*y+z*z>limit;
}

function appendFace(part,length){
  const {index,n:v}=part;
  let i=part.i;
  index[i++]=v;index[i++]=v+1;index[i++]=v+2;
  if(length===4){index[i++]=v;index[i++]=v+2;index[i++]=v+3;}
  part.i=i;part.n=v+length;
}

// Copy consecutive faces together. Only long runs justify a temporary
// subarray view. Short spans stay on the same typed path for all channels.
function copyWords(src,a,b,width,pieces,count){
  let ia=0,ib=0,k=0;
  for(let j=0;j<count;j++){
    const x=pieces[j],end=k+(x&127)*width;
    const target=x>127?b:a;
    let at=x>127?ib:ia;
    if(end-k>=240){
      target.set(src.subarray(k,end),at);
      at+=end-k;
      k=end;
    }else while(k<end)target[at++]=src[k++];
    if(x>127)ib=at;else ia=at;
  }
}

function words(array){
  return new Uint16Array(array.buffer,array.byteOffset,array.byteLength/2);
}

// The paint writer emits either three unique corners or a pair of
// triangles sharing the same diagonal. Split only intact faces so
// neither half of a tile or window can disappear independently.
export function splitDetail(g,diameter=.416){
  const p=g.attributes.position,idx=g.index;
  if(!g.attributes.aMark||!g.attributes.aPaint||p.count<1400||!idx||
     g.groups.length||g.drawRange.start!==0||g.drawRange.count!==Infinity||
     Object.values(g.attributes).some(a=>a.isInterleavedBufferAttribute||
       a.count!==p.count||a.usage!==StaticDrawUsage))return null;

  const ix=idx.array,points=p.array,limit=diameter*diameter;
  const pieces=new Uint8Array(Math.ceil(p.count/3));
  let first=0,count=0,trim=0,indices=0;
  for(let i=0;i<ix.length;){
    const quad=ix[i+3]===first&&ix[i+4]===first+2&&ix[i+5]===first+3;
    if(ix[i]!==first||ix[i+1]!==first+1||ix[i+2]!==first+2)return null;
    const length=quad?4:3,items=quad?6:3;
    const v=first*3;
    // Reject most large quads on a diagonal, then check every edge.
    const small=!(longer(points,v,v+6,limit)||
      (quad&&longer(points,v+3,v+9,limit))||
      longer(points,v,v+3,limit)||longer(points,v+3,v+6,limit)||
      (quad&&(longer(points,v+6,v+9,limit)||longer(points,v,v+9,limit))));
    if(small){trim+=length;indices+=items;}
    pieces[count++]=length+(small?128:0);
    first+=length;i+=items;
  }
  if(first!==p.count||trim<Math.max(minimumPage,p.count*.14)||trim===p.count)return null;

  function part(size,num){
    const geometry=new BufferGeometry();
    const index=size>65535?new Uint32Array(num):new Uint16Array(num);
    geometry.setIndex(new BufferAttribute(index,1));
    return {geometry,index,n:0,i:0};
  }
  const base=part(first-trim,idx.count-indices),near=part(trim,indices);
  // Convert per-face flags into contiguous vertex runs in the same scratch
  // space. Low seven bits count vertices, the top bit selects the detail.
  let runs=0;
  for(let j=0;j<count;j++){
    const x=pieces[j],length=x&127,flag=x&128;
    appendFace(flag?near:base,length);
    if(runs&&(pieces[runs-1]&128)===flag&&(pieces[runs-1]&127)+length<=127)pieces[runs-1]+=length;
    else pieces[runs++]=flag+length;
  }
  // Keep the original typed representation (including half-float words).
  // Only the two exclusive batches survive setup. A return to the street
  // reuses those arrays without rebuilding any architecture.
  for(const [name,src] of Object.entries(g.attributes)){
    const w=src.itemSize,from=src.array;
    const create=(batch,n)=>{
      // A base BufferAttribute expects a typed array, while Three's
      // typed subclasses allocate that array from a length.
      const storage=src.constructor===BufferAttribute?new from.constructor(n*w):n*w;
      const copy=new src.constructor(storage,w,src.normalized);
      batch.geometry.setAttribute(name,copy);
      return copy.array;
    };
    const a=create(base,first-trim),b=create(near,trim);
    if(from.BYTES_PER_ELEMENT>=2){
      copyWords(words(from),words(a),words(b),w*from.BYTES_PER_ELEMENT/2,pieces,runs);
    }else{
      copyWords(from,a,b,w,pieces,runs);
    }
  }
  return [base.geometry,near.geometry];
}

// A reflected facade or a roof stopping rain can be useful even while the
// original is behind the viewer. Count these draws against the same page.
const usage=new WeakMap();
export function retainDetail(copy){
  const mark=usage.get(copy.geometry);
  if(mark)copy.onBeforeRender=mark;
}

export function detailCache(phone){
  const pages=[],stats={pages:0,uploads:0,releases:0,resident:0,peak:0};
  const eye=new Vector3(),previous=new Vector3();
  let time=0,lastReach,lastFull,nextCheck=0;
  const retain=phone?5500:9000;
  function watch(mesh,detail){
    const g=mesh.geometry,p=g.attributes.position;
    if(!p||p.count<minimumPage||p.usage!==StaticDrawUsage||p.isInterleavedBufferAttribute)return;
    const bytes=Object.values(g.attributes).reduce((n,attr)=>n+attr.array.byteLength,g.index?.array.byteLength||0);
    staticBounds(g);
    const bounds=new Box3().setFromObject(mesh);
    if(!g.boundingSphere)g.computeBoundingSphere();
    const page={mesh,bounds,detail,bytes,resident:false,last:-1,eye:new Vector3()};
    function mark(){
      page.last=time;page.eye.copy(eye);
      if(page.resident)return;
      nextCheck=Math.min(nextCheck,time+retain);
      page.resident=true;stats.uploads++;stats.resident+=bytes;
      stats.peak=Math.max(stats.peak,stats.resident);
    }
    mesh.onBeforeRender=mark;
    usage.set(g,mark);
    stats.pages++;pages.push(page);
  }
  function add(group){
    // The solar map, walking grid and collision shapes have already been
    // taken from the unsplit geometry. Never divide an animated surface.
    const meshes=[];
    group.traverse(m=>{
      if(m.isMesh&&!m.isInstancedMesh&&!m.isSkinnedMesh&&!m.material.transparent&&
         m.onBeforeRender===Mesh.prototype.onBeforeRender&&
         (m.geometry.attributes.aPaint||m.geometry.attributes.aPart))meshes.push(m);
    });
    for(const mesh of meshes){
      const parts=splitDetail(mesh.geometry);
      if(parts){
        mesh.geometry=parts[0];
        const detail=new Mesh(parts[1],mesh.material);
        detail.name='Near detail';
        detail.renderOrder=mesh.renderOrder;
        detail.matrixAutoUpdate=false;
        mesh.add(detail);
        mesh.updateWorldMatrix(true,true);
        watch(detail,true);
      }
      watch(mesh,false);
    }
  }
  function begin(camera,now=performance.now()){
    time=now;
    eye.copy(camera.position);
  }
  function update(camera,reach,full,now=performance.now()){
    begin(camera,now);
    // An orbit changes the visible groups but leaves facade distances
    // alone. Check idle pages only when the next lease can expire.
    const changed=lastReach!==reach||lastFull!==full||!previous.equals(eye);
    if(!changed&&now<nextCheck)return;
    previous.copy(eye);lastReach=reach;lastFull=full;
    nextCheck=Infinity;
    let released=0;
    for(const p of pages){
      const check=changed&&p.detail;
      // Even a map jump gives recently drawn pages a short grace period.
      if(!check&&(!p.resident||full))continue;
      if(!check&&now-p.last<220){
        nextCheck=Math.min(nextCheck,p.last+220);
        continue;
      }
      const {min,max}=p.bounds;
      const distance2=Math.max(0,min.x-eye.x,eye.x-max.x)**2+
        Math.max(0,min.y-eye.y,eye.y-max.y)**2+Math.max(0,min.z-eye.z,eye.z-max.z)**2;
      // Hysteresis keeps small fixtures steady at the transition. A
      // photo zoom or an aerial view brings the detail back immediately.
      if(check)p.mesh.visible=full||distance2<(reach*(p.mesh.visible?1.11:1))**2;
      if(!p.resident||full||distance2<96**2)continue;
      // Retain the last view through a camera orbit. Evict after actual
      // travel, faster on a long map jump. At a fixed eye a fast monitor
      // must not force the same page to leave and re-enter every turn.
      const moved=p.eye.distanceToSquared(eye);
      const keep=moved>225**2?220:moved>58**2?1600:retain;
      if(now-p.last<keep||released>=5){
        nextCheck=Math.min(nextCheck,p.last+keep);
        continue;
      }
      p.mesh.geometry.dispose();
      p.resident=false;stats.resident-=p.bytes;stats.releases++;released++;
    }
  }
  function invalidate(){
    for(const p of pages)p.resident=false;
    nextCheck=0;lastReach=undefined;
    stats.resident=0;
  }
  return {stats,add,begin,update,invalidate};
}
