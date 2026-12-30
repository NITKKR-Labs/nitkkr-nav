// A campus-wide sun pass must keep the exact outlines, including eaves
// behind the camera. The colour attributes of those buildings do not
// belong on the GPU until the corresponding street is actually seen.
import {Box3,Vector3,Sphere,BufferGeometry,BufferAttribute,StaticDrawUsage} from 'three';

// Static, unnormalized xyz values. Use exactly the same box centre and
// farthest vertex as Three, without decoding each corner through Vector3.
export function staticBounds(g){
  if(g.boundingBox&&g.boundingSphere)return;
  const p=g.attributes.position;
  if(!p||!p.count||p.isInterleavedBufferAttribute||p.itemSize!==3||p.normalized||
     p.usage!==StaticDrawUsage||!(p.array instanceof Float32Array)||g.morphAttributes?.position)return;
  const v=p.array;
  let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity;
  for(let i=0;i<v.length;i+=3){
    const x=v[i],y=v[i+1],z=v[i+2];
    x0=Math.min(x0,x);x1=Math.max(x1,x);
    y0=Math.min(y0,y);y1=Math.max(y1,y);
    z0=Math.min(z0,z);z1=Math.max(z1,z);
  }
  g.boundingBox??=new Box3(new Vector3(x0,y0,z0),new Vector3(x1,y1,z1));
  if(g.boundingSphere)return;
  const cx=(x0+x1)*.5,cy=(y0+y1)*.5,cz=(z0+z1)*.5;
  let radius2=0;
  for(let i=0;i<v.length;i+=3){
    const x=v[i]-cx,y=v[i+1]-cy,z=v[i+2]-cz;
    radius2=Math.max(radius2,x*x+y*y+z*z);
  }
  g.boundingSphere=new Sphere(new Vector3(cx,cy,cz),Math.sqrt(radius2));
}

// Reuse scratch space while a synchronous batch of casters is built.
// No scratch buffer is part of an output, or retained during play.
let scratch;
function workspace(size,clear){
  if(!scratch)queueMicrotask(()=>{scratch=undefined;});
  if(!scratch||scratch.length<size)scratch=new Uint32Array(size);
  else scratch.fill(0,0,clear);
  return scratch;
}

// WebGL reserves index 65535 for primitive restart in a 16-bit element buffer.
function remap(input,ids,count){
  const index=count<65536?new Uint16Array(input.length):new Uint32Array(input.length);
  for(let i=0;i<index.length;i++)index[i]=ids[input[i]];
  return index;
}

// Window frames, roof edges and brick piers repeat a corner for each
// material and face normal. In the depth pass coincident corners are
// interchangeable. Weld by exact Float32 coordinates, with no rounding.
export function depthGeometry(source){
  const p=source.attributes.position,ix=source.index;
  if(!p||p.isInterleavedBufferAttribute||p.itemSize!==3||p.normalized||
     p.usage!==StaticDrawUsage||!(p.array instanceof Float32Array)||
     Object.keys(source.attributes).length<2)return source;
  const g=new BufferGeometry();
  const leaves=source.userData.sprigs;
  // Use the leaf envelope inside each quad. Its four edge midpoints
  // occupy half the area and need no extra draw, vertices or texture
  // uploads to either of the sun maps. Always leave the colour mesh alone.
  function trim(dst,ids){
    if(!leaves)return;
    for(const i of leaves)for(let j=0;j<4;j++){
      const a=3*(i+j),b=3*(i+(j+1)%4),v=ids?3*ids[i+j]:a;
      for(let k=0;k<3;k++)dst[v+k]=.5*(p.array[a+k]+p.array[b+k]);
    }
  }
  g.drawRange={...source.drawRange};
  if(p.count<192||!ix){
    const positions=leaves?p.array.slice():p.array;
    trim(positions);
    g.setAttribute('position',new BufferAttribute(positions,3));
    if(ix)g.setIndex(new BufferAttribute(ix.array,1));
    return g;
  }
  const total=p.count,v=p.array;
  const word=new Uint32Array(v.buffer,v.byteOffset,v.length);
  const capacity=2**Math.ceil(Math.log2(1.5*total));
  // Only the lookup table needs clearing. Every id is overwritten.
  const temp=workspace(capacity+total,capacity);
  const slots=temp.subarray(0,capacity);
  const mask=slots.length-1;
  const ids=temp.subarray(capacity,capacity+total);
  let count=0,cursor=0,next=leaves?.[0]??total;
  for(let i=0,k=0;i<total;i++,k+=3){
    if(i===next){
      // A corner of a sprig can coincide with solid wood. Keep their
      // indices independent so tapering the sprig never bends the wood.
      for(let j=0;j<4;j++)ids[i+j]=count++;
      next=leaves[++cursor]??total;
      i+=3;k+=9;
      continue;
    }
    let hash=Math.imul(word[k],73856093)^Math.imul(word[k+1],19349663)^Math.imul(word[k+2],83492791);
    hash^=hash>>>16;
    let h=hash&mask,s=slots[h];
    while(s){
      const j=(s-1)*3;
      if(v[j]===v[k]&&v[j+1]===v[k+1]&&v[j+2]===v[k+2])break;
      h=(h+1)&mask;s=slots[h];
    }
    if(s)ids[i]=ids[s-1];
    else{slots[h]=i+1;ids[i]=count++;}
  }
  const compact=new Float32Array(3*count);
  for(let i=0;i<total;i++){
    const j=3*ids[i],k=3*i;
    compact[j]=v[k];compact[j+1]=v[k+1];compact[j+2]=v[k+2];
  }
  const index=remap(ix.array,ids,count);
  g.setAttribute('position',new BufferAttribute(compact,3));
  g.setIndex(new BufferAttribute(index,1));
  staticBounds(g);
  // Welding removes duplicates only. Reuse the exact bounds for the
  // original mesh before the scene computes its world-space bounds.
  if(!source.morphAttributes?.position){
    source.boundingBox??=g.boundingBox.clone();
    source.boundingSphere??=g.boundingSphere.clone();
  }
  trim(compact,ids);
  return g;
}
