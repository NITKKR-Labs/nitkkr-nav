import {circle,signed,smooth,skin,surface,lerp,stroke,bell} from './lines.js';
import {armSkin} from '../arm-frames.js';
import {Vector3,BufferGeometry,Float32BufferAttribute,Uint8BufferAttribute} from 'three';
const {abs,sin,cos,max,PI,pow}=Math;

// The upper arm carries its own sleeve and the clavicle lifts the yoke.
// Make the weights a function of the pattern, including raised trim.
export function trunk(J,x,y){
  if(y<1095)return skin(J.pelvis,J.spine_01,smooth(y,979,1095));
  if(y<1233)return skin(J.spine_01,J.spine_02,smooth(y,1095,1233));
  if(y<1390)return skin(J.spine_02,J.spine_03,smooth(y,1233,1390));
  const w=smooth(y,1390,1565)*smooth(abs(x),59,179)*.68;
  return skin(J.spine_03,x>0?J.clavicle_l:J.clavicle_r,w);
}

function patch(points,J,s){
  const g=new BufferGeometry(),vertices=[],bones=[],weights=[],ink=[];
  for(const [x,y,z,u=0,v=0] of points){
    const [ids,w]=trunk(J,s*x,y);
    vertices.push(s*x*.001,y*.001,z*.001);
    bones.push(...ids);weights.push(...w);ink.push(u,v,0);
  }
  const faces=[];
  for(let i=1;i<points.length-1;i++)if(s>0)faces.push(0,i+1,i);else faces.push(0,i,i+1);
  g.setAttribute('position',new Float32BufferAttribute(vertices,3));
  g.setAttribute('aInk',new Float32BufferAttribute(ink,3));
  g.setAttribute('skinIndex',new Uint8BufferAttribute(bones,4));
  g.setAttribute('skinWeight',new Float32BufferAttribute(weights,4));
  g.setIndex(faces);g.computeVertexNormals();return g;
}

function shirt(b,J,P){
  const rows=[
    [964,183,112,-164],[956,204,134,-184],[960,209,138,-188],
    [973,211,139,-188],[985,208,138,-187],[1007,207,136,-184],
    [1050,201,133,-174],[1103,186,121,-154],[1147,185,126,-149],
    [1190,191,129,-154],[1240,188,130,-149],[1300,194,137,-154],
    [1362,199,143,-161],[1386,206,141,-169],
    [1425,211,136,-175],[1460,212,128,-179],[1497,208,108,-173],
    [1527,199,96,-158],[1542,182,89,-146],[1553,159,85,-132],
    [1562,133,82,-119],[1568,109,78,-109],[1571,94,76,-105],
    [1574,87,77,-104],[1575,81,77,-103],[1572,72,74,-94],[1560,57,59,-81]
  ];
  const n=36,start=13,end=20;
  const torso=surface(n,rows.length,(u,j)=>{
    const a=circle*u,cs=cos(a),sn=sin(a),[h,r,front,back]=rows[j];
    const hem=1.-smooth(h,980,1110);
    const waist=bell(h-1110,104),top=smooth(h,1497,1570);
    const push=sin(7*a+.011*h)*4.7+cos(4*a-.018*h)*3.3;
    const ripple=(push+waist*(sin(11*a+.03*h)*6+cos(3*a-.041*h)*5))*(1-top);
    const x=signed(sn,.89)*(r+ripple);
    const y=h-55*pow(max(0,cs),3)*top+hem*(6.4*sin(a*3)+4.7*cos(5*a+.77))
      +waist*7.5*sin(4*a+.018*h)-18*top*sn*sn;
    const z=(front+back)*.5+signed(cs,.88)*((front-back)*.5+ripple);
    return [x,y,z,trunk(J,x,y),[sn,cs,h]];
  },true);
  // A continuous raglan gusset from the chest to each sleeve. Along the
  // pattern boundary position, surface normal and all joint weights agree.
  const take=[];
  for(let i=0;i<torso.index.count;i+=6){
    const ix=torso.index.getX(i),j=Math.floor(ix/n),k=ix%n;
    if(j>=start&&j<end&&((k>=5&&k<14)||(k>=22&&k<31)))continue;
    for(let t=0;t<6;t++)take.push(torso.index.getX(i+t));
  }
  torso.setIndex(take);torso.computeVertexNormals();
  for(const s of [-1,1]){
    const seam=[];
    const add=(j,k)=>seam.push(j*n+(s>0?k:n-k));
    for(let j=start;j<end;j++)add(j,5);
    for(let k=5;k<14;k++)add(end,k);
    for(let j=end;j>start;j--)add(j,14);
    for(let k=14;k>5;k--)add(start,k);
    const path=[[228,85],[248,89],[273,91],[308,93],[344,95],[364,94],
      [367,95],[387,94],[390,90],[387,82],[385,71]];
    const count=seam.length,g=torso.attributes;
    const wrap=(u,i,k)=>{
      const angle=u*circle-7*PI/count;
      const sn=sin(angle),cs=cos(angle),[along,r]=path[max(0,i-4)];
      const hem=smooth(along,310,383);
      const roll=1-smooth(along,228,310);
      const fold=(4*sin(4*angle+.016*along)+3.1*cos(7*angle-.005*along))*(1-hem);
      const x=along+roll*(max(-sn,0)*71+cs*18)+5.1*hem*cos(2*angle);
      const y=1490+sn*(r+fold-9*roll)+cs*3.2;
      const z=-74+cs*(r+fold+11*roll);
      if(i>=4)return [s*x,y,z,armSkin(J,s,x),[sn,cs,along]];
      const idx=seam[k],read=a=>Array.from(a.array.subarray(idx*4,idx*4+4));
      const old=read(g.skinWeight),ids=read(g.skinIndex);
      const t=[0,.134,.351,.668][i],curve=sin(t*PI);
      const arm=s>0?J.upperarm_l:J.upperarm_r;
      const weight=[[ids[0],ids[1],arm,0],[old[0]*(1-t),old[1]*(1-t),t,0]];
      return [lerp(1000*g.position.getX(idx),s*x,t)+s*curve*4.65,
        lerp(1000*g.position.getY(idx),y,t)+curve*7.7*sn,
        lerp(1000*g.position.getZ(idx),z,t)+curve*8.1*cs,weight,[sn,cs,172+44*t]];
    };
    const g1=surface(count,path.length+4,wrap,s<0);
    const normal=g1.attributes.normal;
    const v=new Vector3(),c=new Vector3();
    for(const [i,k] of seam.entries()){
      v.fromBufferAttribute(g.normal,k).add(c.fromBufferAttribute(normal,i)).normalize();
      g.normal.setXYZ(k,v.x,v.y,v.z);normal.setXYZ(i,v.x,v.y,v.z);
    }
    b.append(g1,P.SLEEVE,J.spine_03);
    const long=[[298,72],[368,84],[399,80],[438,76],[466,70],[492,73],[522,66],[548,61],
      [568,67],[577,57],[596,59],[608,45],[616,42],[641,41],[645,37],[643,27]];
    b.append(surface(16,long.length,(u,j)=>{
      const a=circle*u,[x,r]=long[j];
      const crease=(sin(4*a+.047*x)+1.3*cos(3*a-.026*x))*2.6*bell(x-517,83);
      return [x*s,1509+sin(a)*(r+crease)-14*bell(x-430,147),-76+cos(a)*(r+crease),armSkin(J,s,x),[sin(a),cos(a),x]];
    },s<0),P.LONG,J.spine_03);
    const collar=[[6,1496,115,0,0],[58,1570,60,0,1],[96,1567,66,1,1],[137,1479,97,1,0]];
    b.append(patch(collar,J,s),P.POLO,J.spine_03);
  }
  b.append(torso,P.UNIFORM,J.spine_03);
}

// A tailored sleeveless set. The tank, open indigo panels and two turned
// lapels have independent silhouettes, so an arm can clear the shoulder.
function danceTop(b,J,P){
  const bands=[
    [1040,145,84,-128],[1077,146,88,-129],[1082,149,91,-131],[1087,148,90,-129],
    [1115,143,88,-127],[1151,138,85,-119],[1198,139,85,-116],
    [1254,149,91,-126],[1308,162,107,-129],[1344,172,126,-132],[1374,176,137,-137],
    [1402,178,132,-139],[1445,175,112,-140],[1491,172,94,-132],[1522,161,82,-124],
    [1549,132,71,-106],[1552,98,65,-92],[1553,77,61,-81],[1546,49,49,-71]
  ];
  function form(a,j,extra=0){
    const [h,r,f,z]=bands[j];
    const sn=sin(a),cs=cos(a),c=signed(cs,.899);
    const fit=bell(h-1351,76),gather=bell(h-1178,81);
    const ripple=gather*(2.6*sin(6*a+.062*h)+1.72*cos(7*a-.039*h));
    const x=signed(sn,.928)*(r+ripple+extra);
    const y=h-11*cs*smooth(h,1480,1553)+2.3*gather*sn;
    const depth=(f+z)*.5+((f-z)*.5+ripple+extra)*c+fit*max(0,c)*4.2*sin(3.15*sn)**2;
    return [x,y,depth];
  }
  b.append(surface(36,bands.length,(u,j)=>{
    const p=form(u*circle,j);
    return [...p,trunk(J,p[0],p[1])];
  },true),P.TANK,J.spine_03);
  for(const s of [-1,1]){
    const rows=[5,6,7,8,9,10,11,12,13,14,15,16];
    const panel=surface(24,rows.length,(u,i)=>{
      const j=rows[i],h=bands[j][0],lift=smooth(h,1386,1554);
      const opening=lerp(.426,.708,lift);
      const a=lerp(opening,PI,u);
      const pad=11+6*bell(h-1190,68)+smooth(cos(a),.19,.99)*9;
      const p=form(a,j,pad);
      const inset=32*bell(a-1.43,.62)*smooth(h,1320,1480);
      const x=(p[0]-inset)*s,y=p[1]+bell(a-1.6,.689)*9*lift-8*bell(h-1151,21)*cos(a);
      return [x,y,p[2],trunk(J,x,y),[u,i/(rows.length-1),a]];
    },s>0,true);
    b.append(panel,P.WAISTCOAT,J.spine_03);
    // A notch above each lapel, with top stitching following both edges.
    b.append(patch([[69,1564,86,0,1],[114,1543,81,1,1],[150,1448,119,1,0],[76,1461,136,0,0]],J,s),P.COLLAR,J.spine_03);
    b.append(patch([[56,1255,116,0,0],[80,1459,136,0,1],[139,1419,140,1,1],
      [99,1358,161,.65,.62]],J,s),P.LAPEL,J.spine_03);
  }
}
export function tops(b,J,P){shirt(b,J,P);danceTop(b,J,P);}
