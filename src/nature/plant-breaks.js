// One short-lived opening per struck crown or strip section. Both the
// collision query and the renderer read it. No mesh copies or rigid bodies.
export const releaseSeconds=5;
export const maxOpenings=32;
const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
export const springBack=age=>age<=0?1:(1-smooth((age-.34)/(releaseSeconds-.34)))*(.78+.22*Math.exp(-2.35*age));

export function brokenBranches(shadows=new Float32Array(24)){
  const live=[];
  let now=0,quietUntil=0;
  function release(c){
    const cuts=c.plant.cuts;
    cuts.splice(cuts.indexOf(c),1);
    if(!cuts.length)c.plant.cuts=null;
  }
  function clear(){
    for(const c of live)release(c);
    live.length=0;
    shadows.fill(0);
    now=quietUntil=0;
  }
  function update(dt,p,hit,riding,reduced,stamp){
    now+=dt;
    const part=hit?.part;
    const kind=part?.plant.kind;
    const round=kind==='shrub'||(kind==='flower'&&!part.plant.run&&part.length<.24);
    const distance=part?hit.distance-part.r:Infinity;
    let retained=0,held=false;
    if(live.length)shadows.fill(0);
    for(const c of live){
      if(part?.plant===c.plant&&distance<.235&&
        (c.round||Math.hypot(c.x-hit.x,c.z-hit.z)<c.spacing)){
        if(now-c.last>dt+.001){
          // Press an already recovering branch from its current pose.
          c.start=now;
          c.initial=c.open;
        }
        c.last=now;
        held=true;
        // Stay open up to the point the body has reached, including
        // when it stops halfway or immediately backs out.
        c.front=Math.max(c.front,(p.x-c.x)*c.dx+(p.z-c.z)*c.dz+c.lead);
      }
      const age=now-c.last;
      if(age>=releaseSeconds-1e-8||reduced){
        release(c);
        continue;
      }
      const pulse=Math.min(1,(now-c.start)/.132);
      const bend=c.initial+(1-c.initial)*smooth(pulse);
      c.open=bend*(1-smooth((age-.71)/(releaseSeconds-.71)));
      const j=(retained%3)*8;
      shadows[j]=c.x;shadows[j+1]=c.z;shadows[j+2]=c.radius;
      shadows[j+3]=c.top+.146;
      // A positive width marks an individual crown, negative a strip.
      shadows[j+4]=c.dx;shadows[j+5]=c.dz;
      shadows[j+6]=(c.round?1:-1)*(c.inner+.197);
      shadows[j+7]=c.open*c.weight;
      // A wave runs from the point of entry to the outer leaves. Keep
      // the same footprint while the body remains in that opening.
      if(c.wide&&(age===0||pulse<1)){
        const f=smooth(pulse);
        stamp(c.x,c.z,c.base,c.outer,.28*c.dx,.28*c.dz,c.inner,c.amplitude*f,c.dx,c.dz);
      }
      live[retained++]=c;
    }
    live.length=retained;
    if(!part||held||reduced||!(dt>0)||distance>(riding?.24:.118)||
      kind==='pot'||p.y>part.top-.104||p.y+1.33<part.base)return;
    const speed=Math.hypot(p.vx||0,p.vz||0);
    if(speed<.36)return;
    const dx=p.vx/speed,dz=p.vz/speed;
    const a=hit.x-p.x,b=hit.z-p.z;
    const forward=a*dx+b*dz;
    if(forward<-.06&&distance>-.12)return;
    // Only the normal component delivers a hard hit. Running along a
    // border can shed a few tips without mowing down the entire row.
    const tangent=Math.abs(a*dz-b*dx);
    const aim=round?1-smooth((tangent/part.r-.16)/.84):
      Math.max(.13,Math.abs(dx*part.dz-dz*part.dx));
    const overlap=smooth((part.top-p.y-.08)/Math.min(.69,part.top-part.base));
    const energy=(1-Math.exp(-speed*speed*(riding?.068:.047)))*overlap;
    const force=Math.min(1,.13+Math.sqrt(energy)*(.24+.71*aim));
    const supported=kind==='crown';
    const crush=supported?0:smooth((speed*aim*(riding?1.15:1)-2.88)/2.77)*overlap;
    const offset=round?Math.min(part.r,tangent)*(1-crush):0;
    const side=Math.sign(a*dz-b*dx);
    const x=hit.x-dz*side*offset,z=hit.z+dx*side*offset;
    const inner=.211+.101*force+(round?Math.min(1.15,part.r*1.22):.095)*crush;
    const outer=inner+.336+.121*force;
    const lead=(riding?.553:.347)+.284*crush;
    const c={plant:part.plant,x,z,dx,dz,base:part.base,top:part.top,round,lead,
      front:lead-forward,weight:supported?.36:.31+.69*smooth((aim-.05)/.71),
      inner,outer,force,crush,wide:crush>.02,amplitude:.43+.57*crush,
      radius:round?part.r*1.413+.186:part.r+.17,
      crossing:Math.min(.49,part.r*1.04/Math.max(.8,speed)),
      start:now,last:now,initial:0,open:0,spacing:.635+.227*force};
    if(live.length>=maxOpenings)release(live.shift());
    (part.plant.cuts??=[]).push(c);
    live.push(c);
    if(now<quietUntil)return;
    quietUntil=now+.116;
    return c;
  }
  return {update,clear,get count(){return live.length;},get entries(){return live;}};
}
