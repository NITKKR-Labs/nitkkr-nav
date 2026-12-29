// Raised lawns can share a 25 × 50 cm paving cell with a narrow path.
// Resolve just their boundaries at 6.25 cm. The ordinary field and CPU
// collision grid stay untouched. No work or uploads during the walk.
const size=8, precision=16, side=size*precision/4;
export function lawnTrim(width,x0,z0,onSoil) {
  const n=Math.max(side,Math.ceil(width/size));
  const pages=new Array(n*n);
  let allocated=0;
  function raster(ax,az,bx,bz,cx,cz,height){
    const plant=height>0,mm=Math.min(255,Math.round(height*1000));
    const firstX=Math.max(0,Math.floor((Math.min(ax,bx,cx)-x0)/size));
    const firstZ=Math.max(0,Math.floor((Math.min(az,bz,cz)-z0)/size));
    const lastX=Math.min(n-1,Math.floor((Math.max(ax,bx,cx)-x0)/size));
    const lastZ=Math.min(n-1,Math.floor((Math.max(az,bz,cz)-z0)/size));
    const dir=Math.sign((bx-ax)*(cz-az)-(cx-ax)*(bz-az));
    if(!dir)return;
    const u=dir*(az-bz),v=dir*(bx-ax);
    const s=dir*(bz-cz),t=dir*(cx-bx);
    const m=dir*(cz-az),l=dir*(ax-cx);
    // A blade cannot start on any part of a sloping pavement edge.
    const r=plant?0:.5001/precision;
    const a=u*ax+v*az-r*(Math.abs(u)+Math.abs(v));
    const b=s*bx+t*bz-r*(Math.abs(s)+Math.abs(t));
    const c=m*cx+l*cz-r*(Math.abs(m)+Math.abs(l));
    for(let j=firstZ;j<=lastZ;j++)for(let i=firstX;i<=lastX;i++){
      const k=i+j*n;
      if(!pages[k]){
        if(!plant)continue;
        pages[k]=new Uint8Array(side*side*4);
        allocated++;
      }
      const page=pages[k],ox=x0+i*size,oz=z0+j*size;
      const xa=Math.max(0,Math.floor((Math.min(ax,bx,cx)-ox)*precision));
      const xb=Math.min(4*side-1,Math.floor((Math.max(ax,bx,cx)-ox)*precision));
      const za=Math.max(0,Math.floor((Math.min(az,bz,cz)-oz)*precision));
      const zb=Math.min(4*side-1,Math.floor((Math.max(az,bz,cz)-oz)*precision));
      for(let z=za;z<=zb;z++){
        const wz=oz+(z+.5)/precision;
        const e=a-v*wz,f=b-t*wz,g=c-l*wz;
        const row=side*(z>>2),half=(z>>1)&1,start=4*(z&1);
        for(let x=xa;x<=xb;x++){
          const wx=ox+(x+.5)/precision;
          if(u*wx<e||s*wx<f||m*wx<g)continue;
          const p=4*(row+(x>>2));
          const bit=1<<(start+(x&3));
          if(plant){
            page[p+half]|=bit;
            page[p+2]=Math.max(page[p+2],mm);
          }else page[p+half]&=~bit;
        }
      }
    }
  }
  // Cache the same metre sample used by the terrain. The first alpha
  // component in its 4 × 4 texel block is free during construction.
  function soilAt(x,z){
    const u=Math.floor(x-x0),v=Math.floor(z-z0);
    const page=pages[(u>>3)+n*(v>>3)];
    if(!page)return onSoil(x,z);
    const p=16*((u&7)+side*(v&7))+3;
    if(!page[p])page[p]=onSoil(x,z)?1:2;
    return page[p]===1;
  }
  function finish(){
    if(!allocated)return null;
    const across=Math.floor(n/side);
    const rows=n+Math.ceil(allocated/across)*side;
    const data=new Uint8Array(n*rows*4);
    let slot=0;
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const k=i+j*n,page=pages[k];
      if(!page)continue;
      const u=(slot%across)*side,v=n+Math.floor(slot/across)*side;
      slot++;
      data[k*4]=slot&255;
      data[k*4+1]=slot>>8;
      for(let b=0;b<size;b++)for(let a=0;a<size;a++){
        const start=16*(b*side+a);
        let live=false;
        for(let y=0;y<4&&!live;y++)for(let x=0;x<4;x++){
          const p=start+4*(y*side+x);
          if(page[p]||page[p+1]){live=true;break;}
        }
        if(!live||soilAt(x0+i*size+a+.375,z0+j*size+b+.25))continue;
        for(let r=0;r<4;r++){
          const p=4*((4*b+r)*side+4*a);
          page.fill(0,p,p+16);
        }
      }
      for(let y=0;y<side;y++)data.set(page.subarray(y*side*4,(y+1)*side*4),4*((v+y)*n+u));
    }
    return {data,width:n,height:rows,count:allocated};
  }
  return {raster,soilAt,finish};
}
