import {BufferGeometry,Float32BufferAttribute,Uint8BufferAttribute,TorusGeometry} from 'three';
import {bell,circle,skin,smooth,lerp,stroke} from './lines.js';
import {armSkin,handScale} from '../arm-frames.js';

const {cos,sin,PI}=Math;
// The outside edge is a long arc from shoulder to wrist. The inner edge
// draws the biceps, the elbow crease and a second, shorter forearm arc.
const armLines=[
  [128,1524,1481,33,-60],[159,1547,1464,48,-61],[181,1559,1460,55,-65],
  [203,1563,1458,56,-68],[224,1561,1459,54,-69],[252,1556,1461,49,-71],
  [280,1553,1462,44,-72],[321,1553,1461,44,-73],[363,1550,1460,43,-76],
  [403,1546,1468,37,-78],[428,1543,1474,34,-79],[444,1543,1476,34,-80],
  [454,1544,1477,35,-80],[465,1544,1475,36,-79],[482,1544,1469,37,-79],
  [510,1546,1466,38,-78],[545,1545,1469,36,-77],[580,1540,1477,32,-76],
  [625,1534,1483,28,-76],[659,1531,1486,27,-75],[682,1530,1488,26.5,-75],
  [696,1530,1489,26,-75],[710,1529,1490,26,-75],[723,1528,1491,26.7,-75],
];
// knuckle, middle hinge, last hinge, tip, finger axis, nail slant, radius
const fingers=[
  ['index',838,868,894,921,-43,1504,3.6,10.5],
  ['middle',839,877,908,933,-66.6,1508,-2.8,10.8],
  ['ring',833,867,895,921,-90,1508,-4.9,10.2],
  ['pinky',823,847,864,893,-111,1504,-6.1,8.96]
];

export function arm(b,J,P,s){
  const suffix=s===1?'_l':'_r',palm=J['hand'+suffix];
  const xyz=[],ix=[],ids=[],wt=[],pen=[];
  const vertex=(x,y,z,weight,uv=[0,0,0])=>{
    xyz.push(.001*s*x,.001*y,.001*z);
    ids.push(...weight[0]);wt.push(...weight[1]);pen.push(...uv);
    return xyz.length/3-1;
  };
  const digit=(x,y,z,w,uv)=>vertex(lerp(723,x,handScale),lerp(1509,y,handScale),lerp(-75,z,handScale),w,uv);
  function tri(a,c,d){if(s>0)ix.push(a,c,d);else ix.push(a,d,c);}
  function join(a,c,thumbWindow=false){
    for(let k=0;k<a.length;k++){
      if(thumbWindow&&(k===0||k>=17))continue;
      const j=(k+1)%a.length;
      tri(a[k],c[k],a[j]);tri(c[k],c[j],a[j]);
    }
  }
  function pole(r,k){for(let j=0;j<r.length;j++)tri(r[j],k,r[(j+1)%r.length]);}
  const loop=(n,draw)=>Array.from({length:n},(_,i)=>draw(circle*i/n,i));
  let last;
  for(const [x,top,base,breadth,z] of armLines){
    const w=armSkin(J,s,x);
    const r=loop(20,a=>vertex(x,(top+base)*.5+(top-base)*.5*sin(a)+2.7*sin(2*a)*bell(x-489,94),
      z+cos(a)*breadth+2.6*sin(a)*bell(x-568,99),w));
    if(last)join(last,r);
    else pole([...r].reverse(),vertex(x,(top+base)/2,z,w));
    last=r;
  }
  // The thumb leaves the palm through a shaped saddle, not a capped
  // tube. Both sides of each interdigital web reuse the same three points.
  const heel=[];
  const root=J['thumb_01'+suffix];
  for(const [x,z,wide,deep] of [[736,-75,32,20],[750,-74,36,21],[772,-73,42,21],[795,-74,47,18],[813,-75,48,15]]){
    const r=loop(20,(a,k)=>{
      if(x===772&&(k>17||k===0))return -1;
      const sn=sin(a),cs=cos(a);
      const y=1508+deep*sn-4.6*cs*cs-4.6*bell(cs-.68,.41)*bell(sn+.63,.36);
      const fold=smooth(x,746,778)*smooth(cs,.41,.92)*(1-smooth(sn,-.43,.73));
      const w=x===736?armSkin(J,s,735):skin(palm,root,.38*fold);
      return digit(x,y,z+wide*Math.sign(cs)*Math.abs(cs)**.844,w);
    });
    join(last,r,x===772||x===795);
    last=r;heel.push(r);
  }
  const fan=[],web=[];
  for(let k=0;k<=8;k++){
    const x=[829,836,838,840,836,834,826,823,816][k];
    const z=[-32,-43,-55,-66,-78,-89.8,-101.4,-111,-120][k];
    const y=[1504,1504,1506,1508,1508,1507,1505,1504,1503][k];
    const r=[6.4,12,8.7,12.26,8.2,11.74,7.2,10.06,6.4][k];
    const w=k%2?skin(palm,J[fingers[(k-1)/2][0]+'_01'+suffix],.38):skin(palm);
    fan[1+k]=digit(x-4.6,y+r,z,w);
    fan[19-k]=digit(x+1,y-r,z,w);
    if(!(k%2))web.push(digit(x+2,y,z+(k===0?3:k===8?-2:0),w));
  }
  fan[0]=web[0];fan[10]=web[4];
  join(last,fan);
  function joints(name,x0,x1,x2){
    const [a,c,d]=[1,2,3].map(i=>J[name+'_0'+i+suffix]);
    return x=>x<x0+12?skin(palm,a,smooth(x,x0-13,x0+12)):x<x1+8?
      skin(a,c,smooth(x,x1-8,x1+8)):skin(c,d,smooth(x,x2-7,x2+7));
  }
  for(const [i,[name,base,mid,end,tip,z,y,spread,r]] of fingers.entries()){
    const w=joints(name,base,mid,end),k=i*2;
    last=[web[i],fan[k+1],fan[k+2],fan[k+3],web[i+1],fan[17-k],fan[18-k],fan[19-k]];
    for(const [x,q] of [[base+7,1.01],[mid-6,.928],[mid,.969],[mid+5,.885],
      [end-4,.793],[end,.845],[end+5,.788],[tip-8,.749],[tip-3,.599]]){
      const t=(x-base)/(tip-base),weight=w(x);
      const row=loop(8,a=>{
        const h=sin(a),l=cos(a);
        const py=y-3.9*t*t+r*q*h*(h<0?1.06:1.-.17*smooth(t,.63,.89));
        return digit(x,py,z+spread*t+l*r*q,weight,[l,t,h]);
      });
      join(last,row);last=row;
    }
    pole(last,digit(tip,y-4.7,z+spread,w(tip),[0,1,.43]));
  }
  const [,u,m,v]=heel;
  last=[u[19],u[0],u[1],m[1],v[1],v[0],v[19],v[18],v[17],m[17],u[17],u[18]];
  const thumb=joints('thumb',764,792,825);
  for(const [x,y,z,r,slant,wrap] of [
    [776,1494,-32,15.6,.27,.45],[785,1488,-28,14.83,.62,.71],[794,1484,-24,13.55,.82,.94],
    [805,1479,-20,12.42,.96,1],[821,1473,-14,11.37,1.02,1],[826,1471,-11,11.62,1.06,1],
    [837,1465,-6,10.54,1.1,1],[846,1459,-2,7.67,1.11,1],[849,1457,-.75,4.3,1.1,1]
  ]){
    const st=sin(slant),ct=cos(slant);
    const row=loop(12,a=>{
      const across=r*cos(a),up=r*sin(a);
      const w=wrap<1?skin(palm,root,wrap):thumb(x);
      return digit(x-ct*across+.45*st*up,y+.89*up,z+st*across+.45*ct*up,w,[0,0,0]);
    });
    join(last,row);last=row;
  }
  pole(last,digit(850,1456,.35,thumb(850)));
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(xyz,3));
  g.setAttribute('aInk',new Float32BufferAttribute(pen,3));
  g.setAttribute('skinIndex',new Uint8BufferAttribute(ids,4));
  g.setAttribute('skinWeight',new Float32BufferAttribute(wt,4));
  g.setIndex(ix);g.computeVertexNormals();b.append(g,P.SKIN,palm);

  const cuff=J['cuff'+suffix]??J['lowerarm'+suffix];
  function band(id,x,r,t,crimp=0){
    const g=new TorusGeometry(r,t,6,24);
    const a=g.attributes.position;
    for(let i=0;i<a.count;i++){
      const u=Math.atan2(a.getY(i),a.getX(i)),k=crimp*cos(7*u);
      a.setXYZ(i,a.getX(i)*(1+k),a.getY(i)*(.815+k),a.getZ(i)+.024*k);
    }
    g.computeVertexNormals();b.append(g.rotateY(PI/2).translate(s*x,1.509,-.075),id,cuff);
  }
  if(s>0){
    band(P.RIBBON,.681,.029,.0072,.075);band(P.RIBBON,.692,.028,.0053,.043);
    b.oval(P.RIBBON,cuff,[.687,1.536,-.078],[.014,.011,.013],8);
    for(const d of [-1,1]){
      b.append(stroke([[688,1536,-75,5],[685+8*d,1549,-77+10*d,11],
        [683+15*d,1558,-73+16*d,10],[685+22*d,1561,-75+29*d,.36]],
        {joint:cuff,steps:9,n:6,depth:.29,axis:[0,1,0]}),P.RIBBON,cuff);
    }
    band(P.WATCH,.673,.0296,.0092);
    b.box(P.WATCHCASE,cuff,[.674,1.535,-.074],[.036,.011,.033],.004);
  }else{
    band(P.BANGLE,.674,.0295,.0023);band(P.BANGLE,.684,.0296,.0018);
  }
}
