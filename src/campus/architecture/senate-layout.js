// Senate Hall, from Flights 0004 at 00:00, 0012 at 01:26–01:30
// and the overhead trace. Use the Main Building grid for all three
// outlines so water contacts, cartography, kerbs and coping agree.
import {aeWorld} from './ae-layout.js';

export const senateBasin={
  u:125.05,v:-12.97,radius:2.55,neck:.778,end:4.489,
  wall:.271, lip:.326, jetRadius:1.853,
};
export const senatePorch={u:129.37,v:-13.23,depth:9.15,width:10.23};

// Two short square-ended extensions along the axis of a circular bowl.
// Keep all the rings in vertex correspondence for the bevelled coping.
export function senateOutline(extra=0){
  const {u,v,radius,neck,end}=senateBasin;
  const r=radius+extra,w=neck+extra,l=end+extra;
  const a=Math.acos(w/r);
  const ring=[];
  for(const s of [1,-1]){
    ring.push([u+s*w,v-s*l]);
    for(let j=0;j<=24;j++){
      const t=a*(j/12-1);
      ring.push([u+s*r*Math.cos(t),v+s*r*Math.sin(t)]);
    }
    ring.push([u+s*w,v+s*l]);
  }
  return ring;
}

// Replace just the approximate oval, leaving the raw survey available.
export function senateWater(body){
  if(body.id!=='traced/pond1')return body;
  const {u,v}=senateBasin;
  const polygon=senateOutline().map(p=>aeWorld(...p));
  const area=polygon.reduce((sum,[x,z],i)=>{
    const [a,b]=polygon[(i+1)%polygon.length];
    return sum+x*b-z*a;
  },0)/2;
  return {...body,polygon,centroid:aeWorld(u,v),area_m2:+area.toFixed(2),
    note:'Senate Hall ornamental basin. The shallow water level varies with the weather.'};
}
