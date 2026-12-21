// Copings, thresholds and sills. A broad bevel catches light well below
// the sun at midday. Colours remain in the wall material's original batch.
import { FINISH as F } from '../things/paint.js';

export function coping(k,x,y,z,w,h,d,c,finish=F.cement,bevel=.019) {
  const m=k.draw(c,finish,.46);
  const b=Math.min(bevel,.29*h,w*.096,d*.096);
  const rim=(inset)=>{
    const l=x-w/2+inset,r=x+w/2-inset,t=z-d/2+inset,u=z+d/2-inset,v=b*1.38-inset*.59;
    return [[l+v,t],[r-v,t],[r,t+v],[r,u-v],[r-v,u],[l+v,u],[l,u-v],[l,t+v]];
  };
  const outer=rim(0),inner=rim(b);
  const vertex=([a,t],height)=>[a,height,t];
  m.prism(outer,y,y+h-b,false);
  for(let j=0;j<8;j++){
    const i=(j+1)%8;
    m.quad(vertex(outer[i],y+h-b),vertex(outer[j],y+h-b),vertex(inner[j],y+h),vertex(inner[i],y+h));
  }
  m.flat(inner,y+h);
  // A dark, slightly recessed underside casting the drip edge.
  k.box(x,y-.016,z,w-.041,.018,d-.042,c.map(v=>v*.54),finish,.66);
}

// A narrow mitre bends the frame in to the glass. Eight triangles for a
// bay, with the top edge recessed and the sill edge catching skylight.
export function revealTrim(k,x,y,z,w,h,colour,reveal) {
  const m=k.draw(colour,F.enamel);
  const corners=(inset,front)=>{
    const l=x-w/2+inset,r=x+w/2-inset,b=y+inset,t=y+h-inset;
    return [[l,b,front],[r,b,front],[r,t,front],[l,t,front]];
  };
  const outer=corners(.012,z+reveal+.059),inner=corners(.077,z+reveal+.008);
  for(let i=0;i<4;i++){
    const j=(i+1)%4;
    m.quad(outer[i],outer[j],inner[j],inner[i]);
  }
}
