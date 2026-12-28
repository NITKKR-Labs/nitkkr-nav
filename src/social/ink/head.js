import {circle,smooth,bell,skin,surface,signed,stroke} from './lines.js';
import {TorusGeometry} from 'three';
const {cos,sin,abs,max}=Math;

// A broad forehead, an unbroken cheek plane and an angled jaw in profile.
// The fourth column controls the nape. The last lifts the jaw into the ear.
const profile=[
  [1593,3,86,81,0],[1595,15,97,59,5],[1601,29,101,34,9],
  [1610,45,102,4,14],[1619,57,101,-27,18],[1627,67,100,-54,21],
  [1634,74,104,-71,21],[1638,78,107,-76,21],[1642,80.8,105,-82,21],[1646,84,108,-88,20],[1652,87,105,-96,20],
  [1660,92.5,105,-105,18],[1666,95,106,-111,16],[1671,98,107,-116,14],
  [1676,100,107,-119,12],[1683,103,108,-122,10],[1694,105,107,-125,6],
  [1707,107,107,-129,3],[1721,108,108,-130,1],[1739,109,110,-131,0],
  [1756,109,109,-131,0],[1778,107,105,-126,0],[1799,102,99,-118,0],
  [1820,92,89,-106,0],[1839,73,71,-85,0],[1854,49,44,-53,0],
  [1862,25,19,-27,0],[1866,.5,-4,-5,0],
];

export function head(b,J,P,low=false){
  const node=skin(J.Head);
  const mask=surface(low?14:54,profile.length,(u,j)=>{
    const [level,r,front,back,rise]=profile[j];
    let a=(u>.5?u-1:u)*circle;
    a*=.60+.4*(Math.abs(a)/Math.PI)**1.65;
    const s=sin(a),c=cos(a);
    const x=r*s,dist=abs(x);
    const y=level+rise*(1-c)*.53;
    const cheek=4*bell(dist-49,28)*bell(level-1684,26);
    const tip=8.74*bell(dist,10.7)*bell(level-1671,7.1);
    const bridge=8.4*bell(dist,9.9)*bell(level-1685,23);
    const eyes=3.4*bell(dist-47,35)*bell(level-1712,23);
    const line=signed(c,.78+.22*smooth(level,1731,1839));
    const z=(front+back)*.5+(front-back)*.5*line+(tip+bridge+cheek-eyes)*max(0,c);
    return [x,y,z,node];
  },true);
  b.append(mask,P.EYE,J.Head);
  const neck=[[1490,76,-17],[1526,64,-18],[1561,48,-20],[1588,45,-24],
    [1622,48,-25],[1648,52,-24],[1669,46,-22]];
  b.append(surface(low?10:24,neck.length,(u,j)=>{
    const [y,r,z]=neck[j],a=circle*u;
    const at=y>1582?skin(J.neck_01,J.Head,smooth(y,1582,1651)):skin(J.spine_03,J.neck_01,smooth(y,1510,1583));
    return [r*sin(a),y,z+cos(a)*r*1.05,at];
  },true),P.SKIN,J.neck_01);
  if(low)return;
  for(const s of [-1,1]){
    // Low-set ears with a single interior ink stroke. Keep the earring
    // hole at the back of the lobe as the actor nods.
    const ear=surface(17,8,(u,j)=>{
      const a=u*circle,f=[.025,.33,.59,.73,.86,1,.82,.18][j],c=f*cos(a),v=f*sin(a);
      const inset=[-5,-3,1,5,8,5,-5,-17][j];
      return [s*(101+13*v+4*c+inset),1689+29*c-3*v,6-18*v-6*c+inset*.85,
        node,[c,v,Math.max(0,1-j/6)]];
    },s<0);
    b.append(ear,P.EAR,J.Head);
    b.append(stroke([[s*105,1701,19,.4],[s*115,1704,11,1.65],
      [s*115,1694,8,1.4],[s*109,1682,10,.4]],{n:5,steps:7,depth:.9,joint:J.Head}),P.PEN,J.Head);
    const hoop=new TorusGeometry(.0127,.00223,6,21);
    hoop.rotateY(s*.54).rotateZ(-s*.21).translate(.103*s,1.654,.017);
    b.append(hoop,P.HOOP,J.Head);
  }
}
