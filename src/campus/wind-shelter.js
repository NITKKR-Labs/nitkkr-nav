import {DataTexture,LinearFilter,RGBAFormat} from 'three';

// Eight metres per texel. Four directional wind shadows fit in one
// 256 KiB texture, built once from the campus itself. A change of wind
// only rotates the blend weights. No ray casts and no per-frame writes.
export function windShelter(origin,extent,trees,wallAt,radius){
  const n=extent/8;
  const minX=origin.x,minZ=origin.y;
  const data=new Uint8Array(n*n*4),obstacle=new Float32Array(n*n);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=minX+8*i,z=minZ+8*j;
    let hits=0;
    for(let a=1;a<8;a+=2)for(let b=1;b<8;b+=2)if(wallAt(x+a,z+b))hits++;
    obstacle[i+n*j]=Math.min(1,hits*.132);
  }
  // Tree belts leak air even under a continuous crown.
  for(const tree of trees){
    const i=Math.floor((tree[0]-minX)/8),j=Math.floor((tree[1]-minZ)/8);
    if(i<0||j<0||i>=n||j>=n)continue;
    const p=i+n*j;
    if(obstacle[p]<.57)obstacle[p]=Math.min(.57,obstacle[p]+.073+.48*radius(tree));
  }
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const k=i+j*n;
    for(let dir=0;dir<4;dir++){
      const sign=(dir&1)?1:-1;
      const step=dir<2?sign:n*sign;
      const edge=dir<2?i:j;
      let shadow=.59*obstacle[k],decay=1;
      for(let s=1;s<=5;s++){
        if(edge+s*sign<0||edge+s*sign>=n)break;
        const block=obstacle[k+s*step];
        shadow=Math.max(shadow,decay*block)+.068*decay*block;
        decay*=.715;
      }
      data[k*4+dir]=Math.round(255*(1-.81*Math.min(1,shadow)));
    }
  }
  const texture=new DataTexture(data,n,n,RGBAFormat);
  texture.magFilter=texture.minFilter=LinearFilter;
  texture.needsUpdate=true;
  return {data,n,minX,minZ,scale:1/8,texture};
}
