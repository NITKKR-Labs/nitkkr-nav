// Sky obstruction and diffuse colour surrounding a pedestrian. This is a
// static, direction-independent estimate. Direct sunlight still comes
// from the moving shadow maps. Work from the same meshes as the renderer
// so moving a door, awning or wall also moves its contribution.
import {tile,side,columns,header,maxExtent,pageIndex} from '../lib/shelter-grid.js';
const clamp=x=>Math.max(0,Math.min(1,x));

// One triangle per record, with coordinates relative to the terrain.
// A wall stores a negative height. A positive height is a projected roof.
// Do not send the entire scene graph or its vertex buffers to the worker.
export function shelterFaces(roots,x0,z0) {
  let data=new Float32Array(32768),n=0;
  function visit(mesh){
    if(!mesh.isMesh||mesh.isInstancedMesh||mesh.isSkinnedMesh)return;
    const g=mesh.geometry,{aPaint:paint,position}=g.attributes;
    if(!paint||!position||position.isInterleavedBufferAttribute)return;
    const m=mesh.matrixWorld.elements,v=position.array,ix=g.index?.array;
    const count=ix?ix.length:position.count;
    const dx=m[12]-x0,dz=m[14]-z0;
    for(let i=0;i<count;i+=3){
      const a=ix?3*ix[i]:i*3,b=ix?3*ix[i+1]:a+3,c=ix?3*ix[i+2]:a+6;
      const y=m[1]*v[a]+m[5]*v[a+1]+m[9]*v[a+2]+m[13];
      const y1=m[1]*v[b]+m[5]*v[b+1]+m[9]*v[b+2]+m[13];
      const y2=m[1]*v[c]+m[5]*v[c+1]+m[9]*v[c+2]+m[13];
      const low=Math.min(y,y1,y2),high=Math.max(y,y1,y2);
      if(high<1.08||low>9.5)continue;
      const roof=high-low<.33;
      if(roof?low<1.85:low>2.54||high-low<1.04)continue;
      const ax=m[0]*v[a]+m[4]*v[a+1]+m[8]*v[a+2]+dx;
      const az=m[2]*v[a]+m[6]*v[a+1]+m[10]*v[a+2]+dz;
      const bx=m[0]*v[b]+m[4]*v[b+1]+m[8]*v[b+2]+dx;
      const bz=m[2]*v[b]+m[6]*v[b+1]+m[10]*v[b+2]+dz;
      const cx=m[0]*v[c]+m[4]*v[c+1]+m[8]*v[c+2]+dx;
      const cz=m[2]*v[c]+m[6]*v[c+1]+m[10]*v[c+2]+dz;
      if(roof){
        if(Math.abs((bx-ax)*(cz-az)-(bz-az)*(cx-ax))<.52)continue;
      }else if(Math.abs(ax-bx)+Math.abs(ax-cx)+Math.abs(az-bz)+Math.abs(az-cz)<.46)continue;
      if(n+10>data.length){
        const larger=new Float32Array(2*data.length);
        larger.set(data);data=larger;
      }
      data[n++]=ax;data[n++]=az;data[n++]=bx;data[n++]=bz;
      data[n++]=cx;data[n++]=cz;data[n++]=roof?low:-high;
      data[n++]=paint.getX(a/3);data[n++]=paint.getY(a/3);data[n++]=paint.getZ(a/3);
    }
  }
  for(const root of roots){
    root.updateMatrixWorld(true);
    root.traverse(visit);
  }
  return data.slice(0,n);
}

// The same eight addresses serve every colour channel. Compute the four
// offsets once per ring and per row or column, outside the channel loop.
function ring(mask,p,left,right,up,down){
  const sides=mask[p+left]+mask[p+right]+mask[p+up]+mask[p+down];
  const corners=mask[p+left+up]+mask[p+right+up]+mask[p+left+down]+mask[p+right+down];
  return sides*.155+corners*.095;
}

// 1 m samples, allocated only in the neighbourhood of a structure. A
// border from the adjoining page keeps hardware interpolation continuous.
// The lookup table in the first 16 rows uses unfiltered texelFetch.
export function bakeShelter(faces,size=2048) {
  if(size%tile || size>maxExtent || size<tile)throw Error('Invalid shelter grid');
  const stride=size/tile,pages=new Uint8Array(stride*stride);
  const mask=new Uint8Array(size*size*4);
  let red,green,blue,weight;
  function put(x,z){
    if(x<0||x>=size||z<0||z>=size)return;
    const i=(z*size+x)*4;
    if(mask[i+3]>=weight)return;
    mask[i]=red;mask[i+1]=green;mask[i+2]=blue;mask[i+3]=weight;
    const x0=Math.max(0,x-5)>>4,x1=Math.min(size-1,x+5)>>4;
    const z0=Math.max(0,z-5)>>4,z1=Math.min(size-1,z+5)>>4;
    for(let v=z0;v<=z1;v++)for(let u=x0;u<=x1;u++)pages[v*stride+u]=1;
  }
  function wall(ax,az,bx,bz){
    const count=Math.max(1,Math.ceil(Math.max(Math.abs(ax-bx),Math.abs(az-bz))*1.8));
    for(let i=0;i<=count;i++){
      put(Math.floor(ax+(bx-ax)*i/count),Math.floor(az+(bz-az)*i/count));
    }
  }
  for(let i=0;i<faces.length;i+=10){
    const ax=faces[i],az=faces[i+1],bx=faces[i+2],bz=faces[i+3];
    const cx=faces[i+4],cz=faces[i+5],height=faces[i+6];
    const solid=height<0;
    const factor=solid?255:79;
    red=Math.round(factor*clamp(faces[i+7]));
    green=Math.round(factor*clamp(faces[i+8]));
    blue=Math.round(factor*clamp(faces[i+9]));
    if(solid){
      weight=Math.round(255*clamp(.38-.14*height));
      wall(ax,az,bx,bz);wall(bx,bz,cx,cz);wall(cx,cz,ax,az);
    }else{
      weight=Math.round(255*clamp(.921-.071*height));
      const sign=Math.sign((bx-ax)*(cz-az)-(bz-az)*(cx-ax));
      if(!sign)continue;
      const endX=Math.min(size,Math.ceil(Math.max(ax,bx,cx)));
      const endZ=Math.min(size,Math.ceil(Math.max(az,bz,cz)));
      const beginX=Math.max(0,Math.floor(Math.min(ax,bx,cx)));
      for(let z=Math.max(0,Math.floor(Math.min(az,bz,cz)));z<endZ;z++){
        for(let x=beginX;x<endX;x++){
          const u=x+.5,v=z+.5;
          if(sign*((bx-ax)*(v-az)-(bz-az)*(u-ax))<0)continue;
          if(sign*((cx-bx)*(v-bz)-(cz-bz)*(u-bx))<0)continue;
          if(sign*((ax-cx)*(v-cz)-(az-cz)*(u-cx))<0)continue;
          put(x,z);
        }
      }
    }
  }

  // Convolve the screen of nearby walls and eaves with a compact tent
  // kernel. A wider second ring gives the tint a softer falloff than AO.
  let count=0;
  for(const active of pages)count+=active;
  const width=columns*side,height=header+Math.ceil(count/columns)*side;
  const data=new Uint8Array(width*height*4);
  const line=size*4;
  let slot=0;
  for(let page=0;page<pages.length;page++){
    if(!pages[page])continue;
    const col=page%stride,row=Math.floor(page/stride);
    const meta=pageIndex(col,row,width);
    const tx=slot%columns,ty=Math.floor(slot/columns);
    data[meta]=tx+1;data[meta+1]=ty;
    slot++;
    for(let j=0;j<side;j++){
      const z=Math.min(size-1,Math.max(0,row*tile+j-1));
      const up=z>=1?-line:0,down=z+1<size?line:0;
      const up2=z>=2?-2*line:0,down2=z+2<size?2*line:0;
      const up3=z>=3?-3*line:0,down3=z+3<size?3*line:0;
      const up4=z>=4?-4*line:0,down4=z+4<size?4*line:0;
      for(let i=0;i<side;i++){
        const x=Math.min(size-1,Math.max(0,col*tile+i-1));
        const k=(z*size+x)*4;
        const start=(tx*side+i+(header+ty*side+j)*width)*4;
        const left=x>=1?-4:0,right=x+1<size?4:0;
        const left2=x>=2?-8:0,right2=x+2<size?8:0;
        const left3=x>=3?-12:0,right3=x+3<size?12:0;
        const left4=x>=4?-16:0,right4=x+4<size?16:0;
        for(let channel=0;channel<4;channel++){
          const n=k+channel;
          const near=ring(mask,n,left,right,up,down)*.69+ring(mask,n,left2,right2,up2,down2)*.31;
          const far=(ring(mask,n,left3,right3,up3,down3)+ring(mask,n,left4,right4,up4,down4))*.5;
          data[start+channel]=Math.round(channel===3?
            mask[n]*.29+near*.57+far*.14:mask[n]*.147+near*.573+far*.28);
        }
      }
    }
  }
  return {data,width,height,count};
}
