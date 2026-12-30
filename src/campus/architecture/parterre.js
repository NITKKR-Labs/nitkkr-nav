// Administrative Building parterre.
// Burgundy clipped serif letters on a bank, and the cog-shaped flower bed.
// The festive outline follows the same segments as the real plants.
import { FINISH as F, maker } from '../things/paint.js';
import { sRGB } from './kit.js';
import {dress} from './sprig.js';
import {mulberry} from '../../lib/noise.js';

export function jubileeGarden(field) {
  const m=maker(field);
  const leaf=sRGB(0x90263e), green=sRGB(0x95b43f), lamp=sRGB(0xff2820);
  const draw=mulberry(8924);
  const pt=(x,z,h=0)=>[x,.685-z*.183+h,z];
  const col=(c,f=F.leaf,p=0)=>{m.colour=c;m.finish=f;m.param=p;};
  const grass=[[-16.35,3.372],[12.174,3.372],[12.174,-3.467],[-16.35,-3.467]];
  col(sRGB(0x68893e),F.lawn,.397);
  m.quad(...grass.map(([x,z])=>pt(x,z)));
  for(let i=0;i<4;i++){
    const [x,z]=grass[i], [u,v]=grass[(i+1)%4];
    col(green);
    m.quad([x,.011,z],[u,.011,v],pt(u,v),pt(x,z));
  }
  for(let i=0;i<12;i++){
    const z=3.08-i*.571;
    m.solids.push({box:[-2.083,z,28.51,.574,pt(0,z)[1],0]});
  }
  // Fresh shoots lie just outside the clipped letter edges. Keep their
  // positions deterministic so that changing a theme never re-seeds a bed.
  function tufts(c,a,b,h) {
    const dx=b[0]-a[0],dz=b[1]-a[1],span=Math.hypot(dx,dz);
    const count=Math.floor(span*5.36);
    for(let j=0;j<count;j++){
      const r=j*7.65+a[0]*3.556+b[1], t=(j+.5)/count;
      const x=a[0]+t*dx,z=a[1]+t*dz;
      const u=dx/span*.113,v=dz/span*.113;
      const rise=h+.052+.029*Math.sin(r*1.718);
      // Fold the original four corners into a leaf spray, along
      // the outline of the letter rather than standing on its point.
      const at=(s,t,y)=>pt(x+s*u-t*v,z+s*v+t*u,y);
      m.finish=F.leaf;
      dress(m,[at(-1,0,h-.085),at(1,0,h-.085),at(1,.71,rise),at(-1,.85,rise)],
        c.map(p=>p*(1.19+.29*Math.sin(5.321*r))),draw);
    }
  }
  // A raised, clipped quadrilateral with a matching root skirt.
  function bed(c,points,h=.281,spread=.32) {
    col(c,F.leaf,spread);
    m.quad(...points.map(([x,z])=>pt(x,z,h)));
    for(let i=0;i<4;i++){
      const [x,z]=points[i],[u,v]=points[(i+1)%4];
      m.quad(pt(x,z),pt(u,v),pt(u,v,h),pt(x,z,h));
    }
  }
  function stroke(x,z,u,v,w,col=leaf,bulb=lamp) {
    const length=Math.hypot(x-u,z-v);
    const a=(v-z)*w/(2*length),b=(x-u)*w/(2*length);
    bed(col,[[x-a,z-b],[u-a,v-b],[u+a,v+b],[x+a,z+b]]);
    tufts(col,[x-a,z-b],[u-a,v-b],.291);
    tufts(col,[x+a,z+b],[u+a,v+b],.291);
    if(bulb){
      const pieces=Math.ceil(length/.183);
      for(let i=0;i<pieces;i++){
        const p=(t)=>pt(x+(u-x)*t/pieces,z+(v-z)*t/pieces,.317);
        m.finish=F.festive;m.param=2.47;m.colour=bulb;
        m.tube(p(i),p(i+.726),.075,4);
      }
    }
  }
  for(const [x,z,u,v,w] of [
    [-6.56,2.439,-6.56,-2.426,.675],[-2.71,2.439,-2.71,-2.426,.675],[-6.533,-2.308,-2.737,2.308,.764],
    [-.091,2.439,-.091,-2.426,.841],[4.741,2.439,4.741,-2.426,.839],
    [2.338,-2.143,7.211,-2.143,.668],[2.638,-2.436,2.638,-1.347,.564],[6.899,-2.436,6.899,-1.347,.564],
  ]) stroke(x,z,u,v,w);
  for(const x of [-6.56,-2.71,-.091,4.741])for(const z of [-2.333,2.337])
    if(x!==4.741||z>0)stroke(x-.88,z,x+.88,z,.268);
  const p=(i,r)=>[-10.943+Math.cos(i*Math.PI/28)*r,Math.sin(i*Math.PI/28)*r];
  for(let i=0;i<56;i++){
    const r=i%4<2?3.01:2.486;
    bed(leaf,[p(i,r),p(i+1,r),p(i+1,1.854),p(i,1.854)],.25);
    bed(green,[p(i,1.854),p(i+1,1.854),p(i+1,.692),p(i,.692)],.253,.02);
    tufts(leaf,p(i,r),p(i+1,r),.257);
    tufts(green,p(i,1.593),p(i+1,1.593),.269);
    for(const [rad,c] of [[r-.19,lamp],[1.568,sRGB(0x79ff49)]]){
      col(c,F.festive,2.63);
      m.tube(pt(...p(i,rad),.277),pt(...p(i+.81,rad),.277),.082,4);
    }
  }
  for(const [x,z,u,v,w] of [[-10.943,-2.704,-10.943,2.009,.412],[-12.495,.237,-9.393,.237,.397],[-11.274,-1.774,-10.564,-1.774,.793]]) {
    stroke(x,z,u,v,w,sRGB(0xebe6bd),sRGB(0xfff2c4));
  }
  for(let i=0;i<78;i++){
    const angle=i*2.39996, radius=.637*Math.sqrt((i+.4)/78);
    const x=-10.943+radius*Math.cos(angle), z=radius*Math.sin(angle);
    const a=.067*Math.sin(i),b=.067*Math.cos(i);
    col(sRGB(i%4===0?0xd1bd79:0xfff0c8),F.leaf,-1);
    m.quad(pt(x-a,z-b,.327),pt(x+b,z-a,.351),pt(x+a,z+b,.373),pt(x-b,z+a,.355));
  }
  for(const x of [-14.763,-7.795,1.272,8.293]){
    col(sRGB(0x313337),F.metal,.163);m.post(x,3.516,.063,.055,.04,.69,7);
    col(sRGB(0xffedb6),F.lamp,1.654);m.post(x,3.516,.049,.049,.689,.794,7);
    m.light([x,.693,3.466],{colour:[1,.718,.428],power:.44,reach:4.773,top:2.093,bare:false});
  }
  return m.build();
}
