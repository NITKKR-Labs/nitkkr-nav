import {mulberry} from '../../lib/noise.js';
import {FINISH} from '../things/paint.js';

// Soil remains below the neighbouring slab. Small flush faces travel in
// its existing batch and never add a step or a separate collision shape.
export function treeWell(m,foot,height,radius,seed,depth=1,chips=13){
  const random=mulberry(4127+seed),old=[m.finish,m.colour,m.param];
  m.finish=FINISH.plaster;m.param=.05;
  const up=[0,1,0];
  const at=(x,z,y)=>[x,height+y,z*depth,x,z*depth];
  const edges=[],steps=13;
  for(let i=0;i<steps;i++){
    const a=6.283185*i/steps;
    const d=foot*(.807+.367*random());
    edges.push(at(Math.cos(a)*d,Math.sin(a)*d,.003));
  }
  for(let i=0;i<steps;i++){
    const level=.042+.021*random();
    m.colour=[level,.716*level,.537*level];
    m.face([at(0,0,.015),edges[(i+1)%steps],edges[i]],up);
  }
  // A few chips and dark leaves lie in corners the broom misses.
  for(let i=0;i<chips;i++){
    const angle=i*2.39996+random()*.69,c=Math.cos(angle),s=Math.sin(angle);
    const bound=radius/Math.max(Math.abs(c),Math.abs(s));
    const d=foot*.868+(bound-foot*.868)*(.19+.72*random());
    const ox=d*c,oz=d*s;
    const turn=angle+random()*4.21,dx=Math.cos(turn),dz=Math.sin(turn);
    const dry=i%5===0,large=i%4===1;
    const w=(dry?.093:large?.059:.032)*(.52+.49*random());
    const h=w*(dry?.277:.74);
    const y=.008+.005*random();
    const point=(a,b,lift=0)=>at(ox+dx*w*a-dz*h*b,oz+dz*w*a+dx*h*b,y+lift);
    const level=.021+.243*random();
    m.colour=dry?[.176,.117,.047]:[level,.79*level,.63*level];
    const p=point(-1,0),q=point(1,.1,.002),a=point(-.163,-1,.003),b=point(.251,.94,.001);
    if(large||dry){
      const tip=point(.023,.093,h*.417);
      for(const [u,v] of [[p,b],[b,q],[q,a],[a,p]])m.face([u,v,tip],up);
    }else m.face([p,b,q,a],up);
  }
  [m.finish,m.colour,m.param]=old;
}
