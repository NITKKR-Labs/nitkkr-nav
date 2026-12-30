import {BufferGeometry,BufferAttribute} from 'three';

// A single gate, housing block or sports hall may contain thousands of
// little quads. Avoid allocating boxed Numbers and growing JS arrays per
// attribute. Pool only the scratch pages. The returned geometry owns every
// byte, so it is safe to transform a prop and to transfer its buffers.
const pages=[];
const capacity=4096;
const attributes=[
  ['position','pos',3],['normal','nor',3],['aPaint','col',3],['aAt','at',2],['aMark','mark',3]
];
function allocate(){
  const p=pages.pop()||{
    pos:new Float32Array(capacity*3),nor:new Float32Array(capacity*3),
    col:new Float32Array(capacity*3),mark:new Float32Array(capacity*3),
    at:new Float32Array(capacity*2),idx:new Uint32Array(capacity*1.5)
  };
  p.end=0;p.indices=0;
  return p;
}
export class PaintedFaces {
  count=0;
  indices=0;
  current=null;
  chunks=[];
  sprigs=[];
  face(T,m,pts,n,hinge){
    const size=pts.length;
    let page=this.current;
    if(!page||page.end+size>capacity){
      page=this.current=allocate();
      this.chunks.push(page);
    }
    const {pos,nor,col,mark,at,idx}=page;
    const id=this.count,offset=page.indices;
    // Remember cutouts before material compression. The sun pass has
    // only positions and would otherwise cast each transparent corner.
    if(size===4&&m.finish===5&&m.param< -1.7&&m.param> -1.975)this.sprigs.push(id);
    idx[offset]=id;idx[offset+1]=id+1;idx[offset+2]=id+2;
    if(size===4){idx[offset+3]=id;idx[offset+4]=id+2;idx[offset+5]=id+3;}
    page.indices+=size===4?6:3;
    this.indices+=size===4?6:3;
    const nx=n[0]*T.c+n[2]*T.s,ny=n[1],nz=-n[0]*T.s+n[2]*T.c;
    const c=m.colour;
    // Keep the two sides of a folded leaf, or the whole spray, on a
    // common hinge. Pack the horizontal offsets in four-unit UV blocks
    // (local UVs lie inside -2..2). The non-emissive mark holds two
    // small integer heights that survive half-float mesh storage.
    let emissive=m.glow,anchorX,anchorZ;
    if(hinge){
      const soil=-24-m.glow;
      const height=Math.max(0,Math.min(63,Math.round((hinge[1]-soil)*32)));
      emissive=-32-64*(2+Math.round(soil*64))-height;
      anchorX=Math.round(1024*(T.x+T.c*hinge[0]+T.s*hinge[2]));
      anchorZ=Math.round(1024*(T.z+T.c*hinge[2]-T.s*hinge[0]));
    }
    let a=page.end*3,b=page.end*2;
    for(let k=0;k<size;k++,a+=3,b+=2){
      const p=pts[k];
      pos[a]=T.x+p[0]*T.c+p[2]*T.s;pos[a+1]=p[1];pos[a+2]=T.z-p[0]*T.s+p[2]*T.c;
      nor[a]=nx;nor[a+1]=ny;nor[a+2]=nz;
      col[a]=c[0];col[a+1]=c[1];col[a+2]=c[2];
      at[b]=p[3];at[b+1]=p[4];
      if(hinge){
        at[b]+=4*(anchorX-Math.floor(1024*pos[a]+.5));
        at[b+1]+=4*(anchorZ-Math.floor(1024*pos[a+2]+.5));
      }
      mark[a]=m.finish;mark[a+1]=m.param;mark[a+2]=emissive;
    }
    page.end+=size;
    this.count+=size;
  }
  // Seal one batch after its last face. All indices are global in the batch,
  // including faces that start a fresh page midway through a box.
  build(){
    const g=new BufferGeometry();
    if(this.sprigs.length)g.userData.sprigs=new Uint32Array(this.sprigs);
    this.sprigs.length=0;
    for(const [name,key,width] of attributes){
      const v=new Float32Array(this.count*width);
      let offset=0;
      for(const p of this.chunks){
        v.set(p[key].subarray(0,p.end*width),offset);
        offset+=p.end*width;
      }
      g.setAttribute(name,new BufferAttribute(v,width));
    }
    const index=this.count>65535?new Uint32Array(this.indices):new Uint16Array(this.indices);
    let offset=0;
    for(const p of this.chunks){
      index.set(p.idx.subarray(0,p.indices),offset);
      offset+=p.indices;
      if(pages.length<8)pages.push(p);
    }
    g.setIndex(new BufferAttribute(index,1));
    this.chunks.length=0;
    this.indices=this.count=0;
    this.current=null;
    return g;
  }
}

