import {fielderContact} from '../social/cricket.js';

// Two close fielders on opposite sides of the strip. Chase decisions are
// made at impact, against the actual projected trajectory. A fielder must
// get there on foot and have time to set before claiming a catch.
const starts=[{x:-16.17,z:-13.18},{x:21.18,z:-9.33}];
const react=.144,run=6.77;
const clamp=t=>Math.max(0,Math.min(1,t));
const delta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const heading=(x,z)=>Math.atan2(-x,-z);
const stance=(x,z)=>heading(-x,8.5-z);
const delay=t=>t<=.64?t:.64+(t-.64)/1.58;
const duration=kind=>kind==='catch'?.428:.558;

// Look for the descending side of the first arc at chest height, then
// examine each subsequent contact with the turf and finally the roll.
export function defend(shot){
  if(!shot.hit||shot.runs===6)return null;
  const end=Math.min(shot.cross,shot.stop,5.4);
  const sin=Math.sin(shot.angle),cos=Math.cos(shot.angle);
  function attempt(kind,t){
    if(t>=end-.006||t<=.313)return null;
    const p=shot.sample(t);
    if(p.d<11.32)return null;
    const hand=fielderContact(kind),time=delay(t),span=duration(kind);
    const x=p.x+hand.z*sin,z=p.z-hand.z*cos;
    const half=span*hand.phase;
    for(let i=0;i<starts.length;i++){
      const dx=x-starts[i].x,dz=z-starts[i].z;
      const length=Math.hypot(dx,dz);
      if(length>Math.max(0,time-react-half-.045)*run)continue;
      const stop=time-half;
      return {x,z,i,kind,t,time,d:p.d,hand,span,dx,dz,length,stop,
        yaw:heading(-sin,cos),bearing:heading(dx,dz),start:Math.max(react,stop-length/5.614-.122)};
    }
    return null;
  }
  let lo=0,hi=shot.landing;
  const catchY=fielderContact('catch').y;
  // The first arc is a parabola. Its peak occurs just before the
  // midpoint of flight since the bat is above ground level.
  const y=shot.sample(0).y;
  lo=Math.max(0,hi*.5-(y-fielderContact('pickup').y)/(9.81*hi));
  if(shot.sample(lo).y>catchY){
    for(let i=0;i<24;i++){
      const m=(lo+hi)/2;
      if(shot.sample(m).y>catchY)lo=m;
      else hi=m;
    }
    const catchIt=attempt('catch',hi);
    if(catchIt)return catchIt;
  }
  for(const t of shot.bounces){
    const get=attempt('pickup',t);
    if(get)return get;
  }
  for(let t=shot.bounces.at(-1)+.08;t<end;t+=.062){
    const get=attempt('pickup',t);
    if(get)return get;
  }
  return null;
}

export function fieldPoses(shot,elapsed){
  const event=shot?.fielded;
  return starts.map((p,i)=>{
    const base=stance(p.x,p.z);
    const ready={...p,yaw:base,kind:'ready',phase:0};
    if(!event||event.i!==i||elapsed<=event.start)return ready;
    const r=clamp((elapsed-event.start)/Math.max(.002,event.stop-event.start));
    if(r<1){
      const left=event.stop-elapsed;
      const yaw=base+delta(event.bearing,base)*clamp((elapsed-event.start)/.103);
      return {x:p.x+event.dx*r,z:p.z+event.dz*r,kind:'chase',weight:Math.min(1,(elapsed-event.start)/.107,left/.123),phase:(event.length*r/2.67)%1,
        yaw:yaw+delta(event.yaw,yaw)*(1-clamp(left/.123))};
    }
    const phase=clamp((elapsed-event.stop)/event.span);
    return {x:event.x,z:event.z,yaw:event.yaw,kind:phase<1?event.kind:'ready',phase:phase%1};
  });
}

