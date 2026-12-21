// A grass tile comes with many possible blades. A projected sphere can
// include a tile behind the eye, a patch right under the feet, or a tile
// where only one edge overlaps a ring. Window the instances themselves
// without splitting the tile into dozens of additional draw calls.
import {Frustum,Matrix4} from 'three';

const SIDE=8, SQUARES=SIDE*SIDE;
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
    original:new Uint16Array(src.length/2),target:pairs(src),
    cuts:new Uint16Array(SQUARES+1),grid:new Uint8Array(SIDE),last:new Uint8Array(SIDE),
  };
  const {original,target,cuts}=v;
  cuts.fill(0);
  for(let i=0;i<count*2;i+=2){
    const cell=Math.floor(src[i]*scale)+SIDE*Math.floor(src[i+1]*scale);
    cuts[cell+1]++;
  }
  for(let i=0;i<SQUARES;i++) {
    scratch[i]=cuts[i];
    cuts[i+1]+=cuts[i];
  }
  for(let i=0;i<count;i++){
    const cell=Math.floor(src[i*2]*scale)+SIDE*Math.floor(src[i*2+1]*scale);
    original[scratch[cell]++]=target[i];
  }
  v.prepared=false;
}

export function grassWindow(shared,rings,prepare){
  const frustum=new Frustum(),matrix=new Matrix4();
  const planes=frustum.planes;
  const planeData=new Float64Array(6*3);
  let full=false;

  function clip(tile,ring,eye){
    const v=tile.blocks;
    const {original,target,cuts,grid,last}=v;
    const geometry=tile.mesh.geometry;
    const width=ring.tile/SIDE,r=width*.5;
    const {x:ex,z:ez}=eye;
    const inside=Math.max(0,ring.fade[0])**2,outside=ring.fade[3]**2;
    // Extra cell width covers subdivisions on non-integer grid edges.
    const margin=r+ring.cell+.002;
    let changed=!v.prepared;
    for(let j=0;j<SIDE;j++){
      const z=tile.mapZ+(j+.5)*width;
      const dz=Math.abs(z-ez);
      const near2=Math.max(dz-margin,0)**2,far2=(dz+margin)**2;
      let mask=0;
      if(full)mask=255;
      else if(near2<outside) {
        cell: for(let i=0;i<SIDE;i++){
          const k=i+j*SIDE;
          if(cuts[k]===cuts[k+1])continue;
          const x=tile.mapX+(i+.5)*width,dx=Math.abs(x-ex);
          if((dx+margin)**2+far2<=inside||Math.max(dx-margin,0)**2+near2>=outside)continue;
          for(let p=0;p<18;p+=3){
            if(x*planeData[p]+z*planeData[p+1]+planeData[p+2]<0)continue cell;
          }
          mask|=1<<i;
        }
      }
      grid[j]=mask;
      if(mask!==last[j])changed=true;
    }
    if(!changed)return;
    // Upload just the visible prefix. A still camera reuses this forever.
    let n=0;
    for(let j=0;j<SIDE;j++){
      if(!grid[j])continue;
      for(let i=0;i<SIDE;i++)if(grid[j]&(1<<i)){
        const k=i+j*SIDE;
        for(let t=cuts[k];t<cuts[k+1];t++)target[n++]=original[t];
      }
    }
    geometry.instanceCount=n;
    if(n) {
      const attr=geometry.attributes.aCell;
      attr.clearUpdateRanges();
      attr.addUpdateRange(0,2*n);
      attr.needsUpdate=true;
    }
    last.set(grid);
    v.prepared=true;
  }

  function see(camera) {
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for(const r of rings){
      if(!r.compact)continue;
      // On a flat campus even the tallest bent seed head remains inside
      // this envelope. Height includes lean, clumping, stalks and snow.
      const realistic=shared.uRealism?.value??0;
      const h=r.uniforms.uHeight.value*4.1*(1-.20*realistic);
      const w=.016*r.ring.width;
      const pad=r.ring.tile/(2*SIDE)+h+w+r.ring.cell+.004;
      for(let i=0;i<6;i++){
        const {normal:{x,y,z},constant}=planes[i];
        planeData[3*i]=x;
        planeData[3*i+1]=z;
        planeData[3*i+2]=constant+pad*(Math.abs(x)+Math.abs(z))+Math.max(0,y*h)+Math.abs(y)*w;
      }
      for(const tile of r.tiles){
        if(!tile.mesh.visible||!frustum.intersectsObject(tile.mesh))continue;
        if(tile.pending){
          tile.pending=false;
          if(!prepare(r,tile)){
            tile.alive=tile.mesh.visible=false;
            continue;
          }
        }
        clip(tile,r.ring,shared.uCamPos.value);
      }
    }
  }
  return {see,fullDetail(value){full=!!value}};
}
