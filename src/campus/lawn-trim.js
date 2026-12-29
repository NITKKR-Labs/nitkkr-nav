// Raised lawns can share a 25 × 50 cm paving cell with a narrow path.
// Resolve just their boundaries at 6.25 cm. The ordinary field and CPU
// collision grid stay untouched. No work or uploads during the walk.
const size=8, precision=16, side=size*precision/4;

// Both maps pack four consecutive columns into a nibble. At an edge
// keep just the bits whose centres survived the conservative clip.
export function columnMask(from,to,col){
  return (15<<Math.max(0,from-col))&(15>>Math.max(0,col+3-to));
}

// A triangle intersects a scanline in a single interval. Compute its
// outward bounds, then use the original edge tests at the two ends so
// division cannot change which side of an edge owns a centre.
export function rowSpan(out,left,right,ox,scale,u,e,s,f,m,g){
  if((!u&&e>0)||(!s&&f>0)||(!m&&g>0))return false;
  const lo=Math.max(u>0?e/u:-Infinity,s>0?f/s:-Infinity,m>0?g/m:-Infinity);
  const hi=Math.min(u<0?e/u:Infinity,s<0?f/s:Infinity,m<0?g/m:Infinity);
  let from=Math.max(left,Math.floor((lo-ox)*scale-.5));
  let to=Math.min(right,Math.ceil((hi-ox)*scale-.5));
  // Preserve the operation order of each grid at exact centre ties.
  while(from<=to){
    const x=scale===4?ox+.25*from+.125:ox+(from+.5)/scale;
    if(u*x>=e&&s*x>=f&&m*x>=g)break;
    from++;
  }
  while(to>=from){
    const x=scale===4?ox+.25*to+.125:ox+(to+.5)/scale;
    if(u*x>=e&&s*x>=f&&m*x>=g)break;
    to--;
  }
  out.from=from;out.to=to;
  return from<=to;
}

export function lawnTrim(width,x0,z0,onSoil) {
  const n=Math.max(side,Math.ceil(width/size));
  const pages=new Array(n*n);
  const span={from:0,to:0};
  let allocated=0;
  function raster(ax,az,bx,bz,cx,cz,height){
    const plant=height>0;
    const minX=Math.min(ax,bx,cx),maxX=Math.max(ax,bx,cx);
    const minZ=Math.min(az,bz,cz),maxZ=Math.max(az,bz,cz);
    const firstX=Math.max(0,Math.floor((minX-x0)/size));
    const firstZ=Math.max(0,Math.floor((minZ-z0)/size));
    const lastX=Math.min(n-1,Math.floor((maxX-x0)/size));
    const lastZ=Math.min(n-1,Math.floor((maxZ-z0)/size));
    if(!plant&&firstX===lastX&&firstZ===lastZ&&!pages[firstX+firstZ*n])return;
    const mm=Math.min(255,Math.round(height*1000));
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
      const xa=Math.max(0,Math.floor((minX-ox)*precision));
      const xb=Math.min(4*side-1,Math.floor((maxX-ox)*precision));
      const za=Math.max(0,Math.floor((minZ-oz)*precision));
      const zb=Math.min(4*side-1,Math.floor((maxZ-oz)*precision));
      // A diagonal path can cross the bounding box of several lawns
      // while missing most of their pages. Test each edge at its most
      // favourable corner before visiting any of those 128 rows.
      const left=ox+(xa+.5)/precision,right=ox+(xb+.5)/precision;
      const front=oz+(za+.5)/precision,back=oz+(zb+.5)/precision;
      if(u*(u>0?right:left)<a-v*(v>0?back:front)||
         s*(s>0?right:left)<b-t*(t>0?back:front)||
         m*(m>0?right:left)<c-l*(l>0?back:front))continue;
      for(let z=za;z<=zb;z++){
        const wz=oz+(z+.5)/precision;
        const e=a-v*wz,f=b-t*wz,g=c-l*wz;
        if(!rowSpan(span,xa,xb,ox,precision,u,e,s,f,m,g))continue;
        const {from,to}=span;
        // Each texel contains four columns. Fill or clear complete
        // nibbles in the middle and mask the two edges of the span.
        const row=4*side*(z>>2),half=(z>>1)&1,shift=4*(z&1);
        const first=from&~3,last=to&~3;
        for(let col=first;col<=last;col+=4){
          const bits=columnMask(from,to,col)<<shift;
          const p=row+col;
          if(plant){
            page[p+half]|=bits;
            page[p+2]=Math.max(page[p+2],mm);
          }else page[p+half]&=~bits;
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
