// Refit the inferred paving alignment between surveyed points. Input is
// a local collision survey produced by tools/avenue-survey.mjs.
import overrides from '../src/campus/data/overrides.json' with {type:'json'};
import {readFileSync,writeFileSync} from 'node:fs';
const road=overrides['way/258374580'].centre_line;
const {solids,trees}=JSON.parse(readFileSync((process.env.OUT||'/tmp/nit-recon/avenue')+'.json'));
function axis(x){
  const j=road.findIndex((p,k)=>k>0&&x<=p[0]);
  const [x1,z1]=road[j-1],[x2,z2]=road[j];
  return z1+(z2-z1)*(x-x1)/(x2-x1);
}
const active=solids.filter(s=>s.high>.46);
function obstructions(x){
  const fixed=active.filter(p=>Math.abs(p.x-x)<=(p.radius??((p.wide+p.deep)*.5))+2);
  const woods=trees.filter(t=>Math.abs(x-t[0])<2.5);
  return z=>{
    let hard=20,bark=20;
    for(const s of fixed){
      const dx=x-s.x,dz=z-s.z;
      const d=s.radius?Math.hypot(dx,dz)-s.radius:Math.hypot(
        Math.max(0,Math.abs(dx*s.a-dz*s.b)-s.wide/2),Math.max(0,Math.abs(dx*s.b+dz*s.a)-s.deep/2));
      hard=Math.min(hard,d);
    }
    for(const p of woods)bark=Math.min(bark,Math.hypot(x-p[0],z-p[1]));
    return {hard,bark};
  };
}
const at=i=>5.4+i*.2,px=i=>i*7+3;
const from=-149,to=526;
let states=[];
for(let x=from;x<=to;x++){
  const test=obstructions(x),costs=[];
  const pref=x<119?7.52:x<175?6.44:x<240?8.1:x<495?9.82:7.35;
  const min=x<196?6.48:5.73;
  for(let i=0;i<=34;i++){
    const d=at(i),z=axis(x)-d;
    const {hard,bark}=test(z);
    const sq=a=>Math.max(0,a)**2;
    costs.push(.43*(pref-d)**2+sq(min-d)*490+sq(1.28-hard)*3200+sq(1.66-bark)*470+
      (x>65&&x<91?10*(d-7.48)**2:0)+(x>=525?40*(d-7.14)**2:0));
  }
  const next=[];
  for(let i=0;i<costs.length;i++){
    if(x===from){next[px(i)]={cost:costs[i],v:0,d:at(i),x};continue;}
    for(let v=-2;v<=2;v++){
      const start=px(i-v);
      let val=Infinity,prev;
      for(let old=-2;old<=2;old++){
        const p=states[start+old];
        if(!p)continue;
        const c=p.cost+3*v*v+8*(old-v)**2;
        if(c<val){val=c;prev=p;}
      }
      if(prev)next[px(i)+v]={x,d:at(i),cost:val+costs[i],v,prev};
    }
  }
  states=next;
}
let best=states.filter(Boolean).sort((a,b)=>a.cost-b.cost)[0];
const p=[];
while(best){p.unshift([best.x,best.d]);best=best.prev;}
const smooth=p.map(([x,d],i)=>[x, (d*6+4*((p[i-1]?.[1]??d)+(p[i+1]?.[1]??d))+(p[i-2]?.[1]??d)+(p[i+2]?.[1]??d))/16]);
let collisions=[],closest=99,min=99;
for(const [x,d] of smooth){
  const {hard,bark}=obstructions(x)(axis(x)-d);
  closest=Math.min(closest,bark);min=Math.min(min,hard);
  if(hard<1.03||bark<1.1)collisions.push([x,d,hard,bark].map(n=>+n.toFixed(2)));
}
console.log({min,closest,collisions:collisions.slice(0,21)});
function bend(a,b){
  let err=.079,k=-1;
  for(let j=a+1;j<b;j++){
    const delta=Math.abs(smooth[a][1]+(smooth[b][1]-smooth[a][1])*(j-a)/(b-a)-smooth[j][1]);
    if(delta>err){k=j;err=delta;}
  }
  return k<0?[a]:[...bend(a,k),...bend(k,b)];
}
const pts=[...bend(0,p.length-1),p.length-1].map(i=>[p[i][0],+smooth[i][1].toFixed(2)]);
console.log(pts.length,'controls',JSON.stringify(pts));
if(process.argv.includes('--write'))writeFileSync('src/campus/data/avenue.json',JSON.stringify(pts)+'\n');

