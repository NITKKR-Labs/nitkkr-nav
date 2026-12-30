// The low, woody forks and exposed folds all go into the same material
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

// Five forked stems carry the inner whorls and a staggered canopy of
// branch tips. There are no solid caps or side walls under the leaves.
export function shrub(m,x,z,base,r,h,colour,blossom=0,leaves=58,stemRadius=r*.17,kind=base<.29?'shrub':'crown'){
  const rand=variation(x,z),turn=tau*rand(),lean=rand()*tau;
  const rooted=kind==='shrub',glow=m.glow;
  m.planting?.(x,base,z,r*1.691,r*1.691,h,kind);
  const reach=Math.min(r*.691,.462);
  const shift=.066+.041*rand();
  const profile=t=>Math.sqrt(Math.max(.0,1-(t-.493)**2*3.858));
  const girth=(a,t)=>.746+.072*Math.cos(5*a+turn-t*.72)+.061*Math.sin(3*a-lean-t);
  function point(a,t,rad){
    const bias=r*t*t*shift;
    return [x+rad*Math.cos(a)+bias*Math.cos(lean),base+h*t,z+rad*Math.sin(a)+bias*Math.sin(lean)];
  }
  // Forks rise from a fixed root and end under the green shoots. Keep
  // the rigid post on raised topiary independent from the flexible tips.
  m.finish=F.timber;m.param=.02;m.glow=rooted?-24-base:0;
  const forks=[];
  for(let j=0;j<5;j++){
    const a=turn+j*tau/5+.189*rand();
    const foot=point(a,.012,stemRadius*.73),joint=point(a+.193,.184,r*.245);
    const end=point(a,.372+.132*rand(),r*(.461+.094*rand()));
    // Keep the lower fork on its own side of the split. Sampling each
    // corner independently could shear a thin branch across the path.
    m.bud=end;
    m.colour=[.103,.057,.021];
    m.tube(foot,joint,.027*r,3);
    m.colour=[.172,.105,.053];
    m.tube(joint,end,.017*r,3);
    const high=point(a+.421,.602+.142*rand(),r*(.087+.258*rand()));
    m.bud=high;
    m.tube(joint,high,.012*r,3);
    forks.push({a,high,end,joint});
    m.bud=null;
  }
  m.finish=F.leaf;
  if(!rooted)m.glow=-1-base;
  const inner=Math.min(h*.588,r*.801);
  for(const {a,high,end,joint} of forks){
    // Cross the shoots over the centre as well as around the sides.
    // The sunlit top should have individual leaf edges in a drone view.
    for(let k=0;k<4;k++){
      const top=(k&1)===0,heading=a+k*1.61-.13;
      const light=top?.913+.329*rand():.491+.162*rand();
      shoot(m,top?high:end,heading,top?.49+.37*rand():.18+.45*rand(),
        inner*(top?.888:1.),tint(colour,light),rand,1.744*(rand()-.5));
    }
    shoot(m,high,a+Math.PI,.257,inner*.902,tint(colour,.872),rand,.17);
    shoot(m,high,a+Math.PI*.67,-.162,inner*.822,tint(colour,.714),rand,-.35);
    shoot(m,joint,a,.42,inner*1.14,tint(colour,.456),rand,.631);
    shoot(m,end,a,-.31,inner,tint(colour,.524),rand,-.579);
  }
  // Two low whorls straddle each fork, leaving a glimpse of the wood
  // beneath. Isolate this stream so upper clusters retain their pose.
  const floor=variation(z+19,x-71);
  for(const {a,joint} of forks){
    const colourLow=tint(colour,.533+.133*floor());
    shoot(m,joint,a-.568,.043,inner*1.147,colourLow,floor,-1.272);
    shoot(m,joint,a+.685,.215,inner*1.103,colourLow,floor,1.033);
  }
  // The younger leaf pair at a branch end has a lighter face and its
  // own fold, yet all three pieces return about the very same anchor.
  const count=Math.min(89,Math.ceil(31+leaves*.299));
  for(let j=0;j<count;j++){
    const t=.081+.762*(j+rand())/count;
    const a=turn+2.39996*j+.219*(rand()-.5);
    const fan=.779+.387*rand();
    const dist=r*profile(t)*girth(a,t)*.945;
    const anchor=point(a,t,dist);
    const angle=a+.307*(rand()-.5);
    const rise=Math.min(.949,-.182+1.163*t+.457*(rand()-.5));
    const light=.416+.738*t+.276*rand();
    const tone=tint(colour,light);
    const size=reach*fan*.927;
    shoot(m,anchor,angle-.494,rise,size,tone,rand,.17+rand()*.974);
    shoot(m,anchor,angle+.684,Math.min(.966,rise+.161),size*.933,
      tint(tone,.88+.34*rand()),rand,-.137-rand()*.946);
    const leaf=Math.min(.206,r*.371)*(.867+.297*rand());
    const flush=blossom>0&&t>.399&&floor()<blossom*.307;
    const bud=flush?[.384,.119,.054]:[tone[0]*(j%9===0?1.73:1.22),tone[1]*1.131,tone[2]*.929];
    foldedLeaf(m,anchor,a+.71*(rand()-.5),Math.min(.939,rise+.114),
      leaf,leaf*(.217+.076*rand()),leaf*.16,bud,j%3===1);
    if(j%5===0)foldedLeaf(m,anchor,a-1.14,.267+t*.54,
      leaf*.87,leaf*.203,leaf*.121,tone,true);
  }
  m.glow=glow;
}

export function clippedBed(m,x,y,z,w,h,d,lite){
  const previous=m.glow;
  m.glow=y<.39?-24-y:-1-y;
  m.planting?.(x,y,z,w,d,h,y<.39?'hedge':'pot');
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
  m.colour=base;m.param=buds;m.glow=previous;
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
