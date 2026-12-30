// A grass tile comes with many possible blades. A projected sphere can
// include a tile behind the eye, a patch right under the feet, or a tile
// where only one edge overlaps a ring. Window the instances themselves
// without splitting the tile into dozens of additional draw calls.
import {Frustum,Matrix4,InstancedBufferGeometry,InstancedBufferAttribute,DynamicDrawUsage,Mesh} from 'three';

const SIDE=8, SQUARES=SIDE*SIDE;
// Length of a mature campus seed head relative to the selected grass
// height. Use the *same* bound for the curved blade and its culling hull.
export const MAX_STEM=1.62;
const scratch=new Uint16Array(SQUARES);
const pairs=a=>new Uint16Array(a.buffer,a.byteOffset,a.length/2);

// On entry into a new patch, keep the same pairs of byte coordinates
// grouped by 8×8 geographic cells. Zero-copy entries use native byte order.
// Reordering a patch never changes a seed or a blade position.
export function groupCells(tile,ring) {
  const attr=tile.mesh.geometry.attributes.aCell;
  const count=tile.mesh.geometry.instanceCount;
  const src=attr.array;
  const n=Math.round(ring.tile/ring.cell);
  const scale=SIDE/n;
  const v=tile.blocks??={
    target:pairs(src),runs:[],occupied:new Uint8Array(SIDE),
    cuts:new Uint16Array(SQUARES+1),grid:new Uint8Array(SIDE),last:new Uint8Array(SIDE),
  };
  // Sparse verges and the mobile grid keep only the roots that survived
  // the growth mask. Round up to avoid reallocating for every new patch.
  if(!v.original||v.original.length<count){
    const capacity=Math.min(src.length/2,Math.ceil(count/256)*256);
    v.original=new Uint16Array(capacity);
    v.world=new Int16Array(2*capacity);
  }
  const {original,target,cuts,world,occupied}=v;
  occupied.fill(0);
  cuts.fill(0);
  for(let i=0;i<count*2;i+=2){
    const cell=Math.floor(src[i]*scale)+SIDE*Math.floor(src[i+1]*scale);
    cuts[cell+1]++;
  }
  for(let i=0;i<SQUARES;i++) {
    if(cuts[i+1])occupied[Math.floor(i/SIDE)]|=1<<(i%SIDE);
    scratch[i]=cuts[i];
    cuts[i+1]+=cuts[i];
  }
  // Resolve the origin once, when a patch enters this ring. A turn
  // changes which runs are in view, never the cells in those runs.
  const x=Math.round(tile.mapX/ring.cell),z=Math.round(tile.mapZ/ring.cell);
  for(let i=0;i<count;i++){
    const cell=Math.floor(src[i*2]*scale)+SIDE*Math.floor(src[i*2+1]*scale);
    const to=scratch[cell]++;
    original[to]=target[i];
    world[2*to]=x+src[2*i];
    world[2*to+1]=z+src[2*i+1];
  }
  v.prepared=false;
}

// Each ring shares one material and blade mesh. Keep the small per-tile
// buffers on the CPU for clipping, then submit the visible cells in one
// draw. Signed cell coordinates cover the entire campus at 5 cm spacing.
export function grassBatch(source,material){
  const geometry=new InstancedBufferGeometry();
  geometry.setAttribute('position',source.attributes.position);
  geometry.setIndex(source.index);
  geometry.setAttribute('aCell',new InstancedBufferAttribute(new Int16Array(4096),2).setUsage(DynamicDrawUsage));
  geometry.instanceCount=0;
  const mesh=new Mesh(geometry,material);
  mesh.frustumCulled=false; // Each patch has already been tested.
  mesh.visible=false;
  mesh.matrixAutoUpdate=false;
  return mesh;
}

function submit({tiles,batch}){
  const g=batch.geometry;
  let total=0;
  for(const t of tiles)if(t.drawn)total+=t.mesh.geometry.instanceCount;
  batch.visible=total>0;
  g.instanceCount=total;
  let attr=g.attributes.aCell;
  const grow=total>attr.count;
  if(grow){
    // Grow only on a new high-water mark. Releasing the VAO also
    // releases three's cached upper bound for the instance count.
    g.dispose();
    const capacity=2**Math.ceil(Math.log2(total*1.15));
    attr=new InstancedBufferAttribute(new Int16Array(capacity*2),2).setUsage(DynamicDrawUsage);
    g.setAttribute('aCell',attr);
  }
  const dst=attr.array;
  let offset=0,start=total,end=0;
  for(const t of tiles){
    if(!t.drawn){t.offset=-1;continue;}
    const patch=t.mesh.geometry,count=patch.instanceCount;
    if(grow||t.offset!==offset||t.dirty){
      let k=offset*2;
      const runs=t.blocks.runs;
      for(let i=0;i<runs.length;i++){
        const run=runs[i];
        dst.set(run,k);
        k+=run.length;
      }
      start=Math.min(start,offset);
      end=offset+count;
      t.offset=offset;
      t.dirty=false;
    }
    offset+=count;
  }
  if(end>start){
    attr.clearUpdateRanges();
    attr.addUpdateRange(start*2,(end-start)*2);
    attr.needsUpdate=true;
  }
}

export function grassWindow(shared,rings,prepare){
  const frustum=new Frustum(),matrix=new Matrix4();
  const planes=frustum.planes;
  const planeData=new Float64Array(6*3);
  const crossing=new Uint8Array(6);
  let full=false,lastFull=false,lastX,lastZ;
  const previous=new Matrix4();

  function clip(tile,ring,eye){
    const v=tile.blocks;
    const {original,target,cuts,grid,last,occupied}=v;
    const geometry=tile.mesh.geometry;
    const width=ring.tile/SIDE,r=width*.5;
    const {x:ex,z:ez}=eye;
    const inside=Math.max(0,ring.fade[0])**2,outside=ring.fade[3]**2;
    // Extra cell width covers subdivisions on non-integer grid edges.
    const margin=r+ring.cell+.002;
    // Test the four extreme cell centres once. Only planes that cut the
    // patch require further tests. Keep the exact cell arithmetic at edges.
    const x0=tile.mapX+r,x1=tile.mapX+(SIDE-.5)*width;
    const z0=tile.mapZ+r,z1=tile.mapZ+(SIDE-.5)*width;
    let active=0,away=false;
    if(!full)for(let p=0;p<18;p+=3){
      const nx=planeData[p],nz=planeData[p+1],d=planeData[p+2];
      if((nx>0?x0:x1)*nx+(nz>0?z0:z1)*nz+d>=0)continue;
      if((nx>0?x1:x0)*nx+(nz>0?z1:z0)*nz+d<0){away=true;break;}
      crossing[active++]=p;
    }
    let changed=!v.prepared;
    for(let j=0;j<SIDE;j++){
      const z=tile.mapZ+(j+.5)*width;
      const dz=Math.abs(z-ez);
      const near2=Math.max(dz-margin,0)**2,far2=(dz+margin)**2;
      let mask=0;
      if(full)mask=255;
      else if(!away&&near2<outside) {
        // Visit only occupied columns, from the lowest set bit up.
        cell: for(let bits=occupied[j];bits;bits&=bits-1){
          const i=31-Math.clz32(bits&-bits);
          const x=tile.mapX+(i+.5)*width,dx=Math.abs(x-ex);
          if((dx+margin)**2+far2<=inside||Math.max(dx-margin,0)**2+near2>=outside)continue;
          for(let a=0;a<active;a++){
            const p=crossing[a];
            if(x*planeData[p]+z*planeData[p+1]+planeData[p+2]<0)continue cell;
          }
          mask|=1<<i;
        }
      }
      grid[j]=mask;
      if(mask!==last[j])changed=true;
    }
    if(!changed)return;
    // Neighbouring cells, including empty gaps, form one span of the
    // sorted buffer. Keep its world view for later shifts in the batch.
    const {world,runs}=v;
    let n=0,used=0,begin=0;
    for(let i=0;i<=SQUARES;i++){
      if(i<SQUARES&&(cuts[i]===cuts[i+1]||(grid[Math.floor(i/SIDE)]&(1<<(i%SIDE)))))continue;
      const end=cuts[i];
      if(end>begin){
        target.set(original.subarray(begin,end),n);
        runs[used++]=world.subarray(2*begin,2*end);
        n+=end-begin;
      }
      if(i<SQUARES)begin=cuts[i+1];
    }
    runs.length=used;
    geometry.instanceCount=n;
    tile.dirty=true;
    last.set(grid);
    v.prepared=true;
  }

  function see(camera) {
    const eye=shared.uCamPos.value;
    matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    const same=matrix.equals(previous)&&eye.x===lastX&&eye.z===lastZ&&full===lastFull;
    if(!same){
      previous.copy(matrix);lastX=eye.x;lastZ=eye.z;lastFull=full;
      frustum.setFromProjectionMatrix(matrix);
    }
    for(const r of rings){
      if(!r.compact)continue;
      // A blade can stand or bend, but it cannot extend its full length
      // in both directions at once. Enclose its arc in a hemisphere.
      // Tip curl is sideways, at most .131 of the length, so its chord
      // needs a factor sqrt(1 + .131²), rounded up for shader precision.
      const h=r.uniforms.uHeight.value*MAX_STEM*1.02;
      const unchanged=same&&r.windowHeight===h;
      // Wind and foot contact remain live in the shader. A fixed view
      // needs no clipping or batch uploads until a tile changes.
      if(unchanged&&r.drawRevision===r.revision)continue;
      r.drawRevision=r.revision;
      r.windowHeight=h;
      const w=Math.max(.061,.021*r.ring.width+.022);
      // The seeded root is displaced by at most .028 m per axis.
      const pad=r.ring.tile/(2*SIDE)+r.ring.cell+.031;
      for(let i=0;i<6;i++){
        const {normal:{x,y,z},constant}=planes[i];
        planeData[3*i]=x;
        planeData[3*i+1]=z;
        // A raised lawn is encoded in one byte of millimetres. For
        // downward normals, only horizontal lean can cross the plane.
        const reach=y<0?Math.sqrt(x*x+z*z):1;
        planeData[3*i+2]=constant+pad*(Math.abs(x)+Math.abs(z))+h*reach+w+Math.max(0,y*.255);
      }
      for(const tile of r.tiles){
        // Wind and foot contacts are shader inputs. With the same view,
        // only newly visible or recycled patches can need different cells.
        if(unchanged&&tile.drawn&&tile.mesh.visible&&!tile.pending)continue;
        tile.drawn=false;
        if(!tile.mesh.visible||!frustum.intersectsSphere(tile.bounds))continue;
        if(tile.pending){
          tile.pending=false;
          if(!prepare(r,tile)){
            tile.alive=tile.mesh.visible=false;
            continue;
          }
        }
        clip(tile,r.ring,eye);
        tile.drawn=tile.mesh.geometry.instanceCount>0;
      }
      submit(r);
    }
  }
  return {see,fullDetail(value){full=!!value}};
}
