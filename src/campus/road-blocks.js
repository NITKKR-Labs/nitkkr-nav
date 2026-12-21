// Keep full precision distances for walking, full half-floats for the
// shader and both dash bytes. For most of the campus these are constant.
// One index serves the four layers and the exact CPU sampling path.
import {blockMap,blockRows} from './static-grid.js';
import {toHalfFloat} from 'three/src/extras/DataUtils.js';

export function storeStrip({N,REACH},rows,field,packed,foot) {
  const {offsets,count}=blockMap(N,rows,i=>field.kind[i]!==0||field.feet[i]!==foot);
  const edge=new Float32Array(count);
  const kinds=new Uint16Array(count);
  const dashes=new Uint16Array(count);
  const half=new Uint32Array(2*count);
  // Read native-endian pairs in the same order as they will be written.
  const rgba=new Uint32Array(packed.half.buffer);
  const type=new Uint16Array(packed.kinds.buffer);
  const paint=new Uint16Array(packed.surface.buffer);
  edge.fill(REACH,0,32);
  blockRows(N,offsets,(i,p)=>{
    for(let j=0;j<8;j++){
      edge[p+j]=field.edge[i+j];
      kinds[p+j]=type[i+j];
      dashes[p+j]=paint[2*(i+j)+1];
      half[2*(p+j)]=rgba[2*(i+j)];
      half[2*(p+j)+1]=rgba[2*(i+j)+1];
    }
  });
  return {offsets,edge,kinds,dashes,half};
}

export function transferRoads(grid) {
  return grid.strips.flatMap(({offsets,edge,kinds,dashes,half})=>
    [offsets.buffer,edge.buffer,kinds.buffer,dashes.buffer,half.buffer]);
}

function visit(grid,write) {
  const {N,rows}=grid;
  for(let b=0;b<grid.strips.length;b++){
    const strip=grid.strips[b],base=b*rows*N;
    blockRows(N,strip.offsets,(i,p)=>write(strip,base+i,p));
  }
}

// These dense arrays are only needed by CPU baking, which also works
// if the terrain asset could not be read or the browser lacks gzip.
export function readRoads(grid) {
  let edge,kind,path;
  function expand(){
    if(edge)return;
    const n=grid.N*grid.N;
    edge=new Float32Array(n).fill(grid.REACH);
    kind=new Uint8Array(n);
    path=new Uint8Array(n);
    visit(grid,(s,i,p)=>{
      const bytes=s.kindBytes;
      for(let j=0;j<8;j++){
        edge[i+j]=s.edge[p+j];
        kind[i+j]=bytes[2*(p+j)];
        path[i+j]=bytes[2*(p+j)+1]&127;
      }
    });
  }
  for(const strip of grid.strips)strip.kindBytes=new Uint8Array(strip.kinds.buffer);
  return {grid,get edge(){expand();return edge;},get kind(){expand();return kind;},get path(){expand();return path;}};
}

function lookup(grid,x,y,kind) {
  const b=Math.floor(y/grid.rows);
  const s=grid.strips[b];
  const row=y-b*grid.rows;
  const start=s.offsets[(row>>2)*(grid.N>>3)+(x>>3)];
  const k=start+(row&3)*8+(x&7);
  if(!kind)return s.edge[k];
  return (s.kindBytes??=new Uint8Array(s.kinds.buffer))[2*k];
}
export function roadClass(grid,k) {
  if(!Number.isInteger(k)||k<0||k>=grid.N*grid.N)return undefined;
  return lookup(grid,k%grid.N,Math.floor(k/grid.N),true);
}
export function sampleEdge(grid,x,y,u,v) {
  if(!(x>=0&&y>=0&&x<grid.N-1&&y<grid.N-1))return NaN;
  const a=lookup(grid,x,y,false),b=lookup(grid,x+1,y,false);
  const c=lookup(grid,x,y+1,false),d=lookup(grid,x+1,y+1,false);
  const top=a+(b-a)*u,bottom=c+(d-c)*u;
  return top+(bottom-top)*v;
}

// Recreate each map independently, using the same defaults and channel
// order as the dense path. Earth and litter remain CPU-readable.
export function distances(grid) {
  const data=new Uint16Array(grid.N*grid.N*4);
  const off=toHalfFloat(grid.REACH),far=toHalfFloat(grid.foot);
  for(let i=0;i<data.length;i+=4){data[i]=off;data[i+3]=far;}
  const pairs=new Uint32Array(data.buffer);
  visit(grid,({half},i,p)=>{
    for(let j=0;j<16;j++)pairs[2*i+j]=half[2*p+j];
  });
  return data;
}
export function classes(grid) {
  const data=new Uint16Array(grid.N*grid.N);
  visit(grid,({kinds},i,p)=>{
    for(let j=0;j<8;j++)data[i+j]=kinds[p+j];
  });
  return new Uint8Array(data.buffer);
}
// Scale once per possible input instead of once per map pixel on upload.
const litterByte=Uint8Array.from({length:256},(_,i)=>Math.round(i*.4));
export function pavement(grid,earth,litter,land,water) {
  const n=grid.N*grid.N,data=new Uint8Array(n*4);
  for(let i=0;i<n;i++){
    data[i*4]=earth[i];
    data[i*4+1]=land[i]===water?255:litterByte[litter[i]];
    data[i*4+2]=255;data[i*4+3]=128;
  }
  const pairs=new Uint16Array(data.buffer);
  visit(grid,({dashes},i,p)=>{
    for(let j=0;j<8;j++)pairs[2*(i+j)+1]=dashes[p+j];
  });
  return data;
}
