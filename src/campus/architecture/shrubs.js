// A trimmed shrub has a dark core and a layer of young leaves standing
// proud of the shears' cut. Keep the outer leaves in the same indexed
// batch as the host. Variable-size rings avoid a straight-sided silhouette.
import { FINISH as F } from '../things/paint.js';

function variation(x,z) {
  let state = (Math.round(x*19343) ^ Math.round(z*373667)) >>> 0;
  return () => ((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
}

function leaf(m, colour, a, x, y, z, lift, size, rand) {
  const c=Math.cos(a), s=Math.sin(a);
  const reach=size*Math.sqrt(1-lift*lift);
  const dx=reach*c, dz=reach*s, dy=lift*size;
  const w=size*(.19+.17*rand()), tilt=(rand()-.5)*w;
  const scale=.82+.57*rand();
  m.param=-1;
  m.colour=[colour[0]*scale*1.14,colour[1]*scale,colour[2]*scale*.84];
  m.quad([x,y,z],[x+dx*.47+s*w,y+dy*.44+tilt,z+dz*.47-c*w],
    [x+dx,y+dy,z+dz],[x+dx*.51-s*w,y+dy*.51-tilt,z+dz*.51+c*w]);
}

export function shrub(m,x,z,base,r,h,colour,blossom=0,leaves=58) {
  const rand=variation(x,z), sides=leaves>70?14:10;
  m.finish=F.leaf; m.param=blossom; m.glow=0;
  let prev;
  for(const [t,radius] of [[0,.44],[.15,.78],[.4,.97],[.63,1],[.83,.88],[.96,.57],[1,.24]]){
    const ring=Array.from({length:sides},(_,j)=>{
      const a=j*Math.PI*2/sides+t*.37;
      const width=r*radius*(.946+rand()*.108);
      return [x+Math.cos(a)*width, base+h*(t===1?1:t+.033*(rand()-.5)), z+Math.sin(a)*width];
    });
    if(prev)for(let j=0;j<sides;j++){
      const next=(j+1)%sides, light=.38+.63*t+rand()*.13;
      m.colour=colour.map(v=>v*light);
      m.quad(prev[next],prev[j],ring[j],ring[next]);
    }
    prev=ring;
  }
  m.flat(prev.map(([a,,b])=>[a,b]),base+h);
  for(let j=0;j<leaves;j++){
    const a=j*2.39996+rand()*.31, t=.08+.94*(j+rand())/leaves;
    const radius=r*(.91+rand()*.077)*Math.sqrt(Math.max(0,1-Math.pow(Math.abs((t-.544)/.519),2.5)));
    leaf(m,colour,a+(rand()-.5)*1.89,x+Math.cos(a)*radius,base+h*t,z+Math.sin(a)*radius,
      Math.min(.96,t*.79-.14+rand()*.47),(.048+.081*rand())*Math.min(1,r*2),rand);
  }
}

// Small shoots along a long hedge. One or two pairs per metre reach above
// its top and trail over either edge.
export function shoots(m,x,z,y,w,d,colour) {
  const rand=variation(x,z);
  for(let j=0;j<d*5;j++){
    let side=j%2?1:-1;
    leaf(m,colour,side>0?rand()-.5:Math.PI+rand()-.5,
      x+side*w*(.29+rand()*.218),y-.029,z+d*(rand()-.5),.52+.44*rand(),.082+rand()*.099,rand);
  }
}
