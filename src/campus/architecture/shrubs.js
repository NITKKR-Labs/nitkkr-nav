// The low, woody core and exposed folds all go into the same material
// batch as the architecture. Keep growth anchored in the planted beds.
import { FINISH as F } from '../things/paint.js';
import { foldedLeaf,shoot,dress } from './sprig.js';
import { mulberry } from '../../lib/noise.js';

const variation=(x,z)=>mulberry(Math.round(x*19343)^Math.round(z*373667));
const tau=2*Math.PI;
const tint=(c,k)=>[c[0]*k,c[1]*k,c[2]*k];
function tuft(m,root,angle,rise,size,colour,count,rand,lite=false){
  for(let i=0;i<count;i++){
    const young=i===0;
    const b=angle+(i-(count-1)*.5)*.92+.37*rand();
    const lift=Math.max(-.67,Math.min(.93,rise+.453*(rand()-.5)+(young?.187:0)));
    const l=size*(.747+.464*rand());
    const w=l*(.164+.144*rand());
    const hue=.818+rand()*.486;
    const tone=[colour[0]*hue*(young?1.24:1.),colour[1]*hue,colour[2]*hue*1.09];
    foldedLeaf(m,root,b,lift,l,w,l*(.08+.112*rand()),tone,lite);
  }
}

export function shrub(m,x,z,base,r,h,colour,blossom=0,leaves=58,stemRadius=r*.17){
  const rand=variation(x,z),turn=tau*rand();
  m.planting?.(x,base,z,r*1.691,r*1.691);
  const sides=leaves>70?14:12;
  m.finish=F.timber;m.colour=[.087,.059,.031];m.param=.02;m.glow=0;
  for(let i=0;i<3;i++){
    const a=turn+i*tau/3;
    const foot=[x+stemRadius*Math.cos(a),base,z+stemRadius*Math.sin(a)];
    const fork=[x+r*.557*Math.cos(a),base+h*.348,z+r*.557*Math.sin(a)];
    m.tube(foot,fork,.042*r,4);
  }
  m.finish=F.leaf;m.param=blossom*.29;
  const lobes=(a,t)=>.82+.07*Math.cos(4*a+turn+t*1.4)+.077*Math.sin(5*a-turn-.55*t);
  const profile=[[.071,.377],[.2,.806],[.406,1.],[.651,1.],[.819,.846],[.943,.561],[.974,.131]];
  let prev;
  for(const [t,radius] of profile){
    const ring=Array.from({length:sides},(_,j)=>{
      const a=j*tau/sides+.071*t;
      const width=r*radius*lobes(a,t);
      const y=base+h*(t+.022*Math.sin(3*a+t+turn)+.017*(rand()-.5));
      return [x+Math.cos(a)*width,y,z+Math.sin(a)*width];
    });
    if(prev)for(let j=0;j<sides;j++){
      const next=(j+1)%sides;
      m.colour=tint(colour,.479+.453*t+.144*rand());
      const face=[prev[next],prev[j],ring[j],ring[next]];
      m.quad(...face);
      dress(m,face,tint(colour,.752+.367*t),rand);
      m.param=blossom*.29;
    }
    prev=ring;
  }
  m.flat(prev.map(([a,,b])=>[a,b]),base+h*.969);
  const bunches=Math.min(132,Math.ceil(18+leaves*.449));
  for(let j=0;j<bunches;j++){
    const angle=j*2.39996+.33*rand()+turn;
    const t=.155+.804*(j+rand())/bunches;
    let index=1;
    while(t>profile[index][0])index++;
    const [u,ra]=profile[index-1],[v,rb]=profile[index];
    const dist=r*lobes(angle,t)*(ra+(rb-ra)*(t-u)/(v-u))*.955;
    const root=[x+Math.cos(angle)*dist,base+h*t,z+Math.sin(angle)*dist];
    const light=.62+.359*t+.276*rand();
    const reach=Math.min(r*.727,.412);
    const rise=Math.max(-.619,Math.min(.92,.37+.541*rand()+.38*(t-.49)));
    shoot(m,root,angle+1.03*(rand()-.5),rise,reach*(.721+.43*rand()),rand()<.047&&t>.55?[.187,.16,.043]:tint(colour,light),rand);
    if(j%4===0)tuft(m,root,angle,-.36+1.05*t,Math.min(r*.337,.173),tint(colour,light),2,rand);
  }
}

export function clippedBed(m,x,y,z,w,h,d,lite){
  m.planting?.(x,y,z,w,d);
  const rand=variation(x,z),along=w>d,length=Math.max(w,d),r=Math.min(w,d)*.5;
  const base=m.colour,buds=m.param,turn=along?0:Math.PI*.5;
  const half=length*.5;
  // Shallow clipped borders are largely seen from above. A five-face
  // profile leaves a continuous crown and room for individual sprays.
  const low=h<=.41&&r<=.294;
  const count=Math.max(5,Math.ceil(length/(low?(lite?.541:.44):lite?.438:.341)));
  const angle=rand()*tau;
  const at=(u,v,level)=>along?[x+u,y+level,z+v]:[x-v,y+level,z+u];
  const size=Math.min(.159,.37*h,.571*r);
  function spray(a,b,c,d,heading,high){
    const u=.06+.88*rand(),v=.07+.86*rand();
    const pos=k=>(1-v)*((1-u)*a[k]+u*b[k])+v*((1-u)*d[k]+u*c[k]);
    const root=[pos(0),pos(1)-size*.041,pos(2)];
    const light=(high?.84:.656)+.321*rand();
    const angle=heading+.71*(rand()-.5);
    const rise=Math.min(.952,(high?.283:.627)+.437*rand());
    const flush=high&&rand()<.056;
    const colour=flush?[.217,.137,.044]:tint(base,light);
    shoot(m,root,angle,rise,size*(1.73+.694*rand()),colour,rand);
    if(rand()<.176)tuft(m,root,angle,high?.423:.18,size*.912,colour,2,rand,lite);
    if(buds>.13&&rand()<buds*.224)tuft(m,root,heading,.581,size*.67,[.669,.039,.057],3,rand,true);
    m.param=buds;
  }
  const layers=low?2:4, last=layers*2+1;
  const sections=[-half,-half+Math.min(r*.39,.121)];
  for(let i=1;i<count;i++)sections.push(half*(2*i/count-1));
  sections.push(half-Math.min(r*.39,.121),half);
  let old;
  for(let sector=0;sector<sections.length;sector++){
    const u=sections[sector];
    const edge=Math.min(1,(half-Math.abs(u))/Math.min(.477,r*1.03));
    const end=.123+.877*Math.sqrt(edge*(2.-edge));
    const node=angle+u*(4.76+.191*Math.sin(.637*u));
    const crown=.857+.082*Math.sin(node)+.061*Math.sin(node*.61+.97);
    const top=h*crown*(.517+.483*end);
    if(!lite&&h>.41&&sector%3===2){
      m.finish=F.timber;m.param=0;m.colour=[.116,.077,.034];
      const stump=at(u,0,0);
      for(const s of [-1,1])m.tube(stump,at(u+.057*s,.501*s*r,top*.37),.018,4);
      m.finish=F.leaf;m.param=buds;
    }
    const wing=s=>{
      const width=r*end*(.86+.079*Math.sin(node+.49*s));
      if(low)return [
        at(u,s*width*.623,0),
        at(u,s*width,top*(.486+.145*rand())),
        at(u,s*width*(.481+.127*rand()),top*(1.-.061*rand()))
      ];
      return [
        at(u,s*width*.419,h>.41?.041:0),
        at(u,s*width*.9,top*(.231+.047*rand())),
        at(u,s*width,top*(.61+.086*rand())),
        at(u,s*width*(.719+.127*rand()),top*(.852+.094*rand())),
        at(u,s*width*.279,top*(1.-.042*rand()))
      ];
    };
    const row=[...wing(1),...wing(-1).reverse()];
    if(old)for(let j=0;j<last;j++){
      const height=(layers-Math.abs(layers-j))*(low?2:1);
      m.colour=tint(base,.516+.104*height+.091*rand());
      const face=[old[j],row[j],row[j+1],old[j+1]];
      m.quad(...face);
      if(height<3||rand()<(lite?.66:.821)){
        dress(m,face,tint(base,.804+.079*height),rand);
        m.param=buds;
      }
      if(rand()>(height===0?0:lite?.571:.771))continue;
      const side=Math.sign(layers-j)||Math.sign(rand()-.5);
      const a=turn+Math.atan2(side*end,Math.sign(u)*(1.-end));
      spray(...face,a,height>1);
    }
    if(Math.abs(u)===half)for(let j=0;j<layers;j++){
      m.colour=tint(base,.512+.131*j*(low?2:1));
      const face=[row[last-j],row[j],row[j+1],row[last-1-j]];
      m.quad(...(u>0?face.reverse():face));
      dress(m,face,tint(base,.913),rand);
      m.param=buds;
      if(j>0)spray(...face,turn+(u>0?0:Math.PI),j>1);
    }
    old=row;
  }
  m.colour=base;m.param=buds;
}

export function shoots(m,x,z,y,w,d,colour){
  m.finish=F.leaf;
  const rand=variation(x,z);
  for(let j=0;j<d*3;j++){
    const s=j%2?1:-1;
    const root=[x+s*w*(.212+rand()*.155),y-.068,z+(d-.26)*(rand()-.5)];
    tuft(m,root,s>0?0:Math.PI,.62,.164,colour,2,rand);
  }
}
