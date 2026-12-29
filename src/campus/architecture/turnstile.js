// Mechanical pedestrian gate at the Library Road end of the AE crossing.
// Its post stands between the two passages, just off the bridge centreline.
// The opening and type come from a field correction. The hardware dimensions
// and colour of the original paint are estimates.
import { aeWorld, aeLocal, bridge } from './ae-layout.js';

export const spindle={u:-49.88,v:bridge.z+.653,r:1.16,height:.961};
export const gateCentre=aeWorld(spindle.u,spindle.v);
const third=Math.PI*2/3;
const limit=(x,lo,hi)=>Math.min(hi,Math.max(lo,x));

export function createSpindle(){
  const state={angle:-Math.PI/2,rate:0,contacts:0,travel:0};
  let prevX=0,prevZ=0,wasHere=false;
  function update(dt,p){
    if(!p||!(dt>0))return;
    const dx=p.x-gateCentre[0],dz=p.z-gateCentre[1];
    if(dx*dx+dz*dz>11.56||p.y>spindle.height){
      wasHere=false;
      if(state.rate===0)return;
      // Solve viscous drag analytically. A thrown arm keeps turning as
      // the pedestrian leaves it. Never accumulate time across a pause.
      const t=Math.exp(-5.31*Math.min(.18,dt));
      const drift=state.rate*(1-t)/5.31;
      state.angle+=drift;
      state.travel+=Math.abs(drift);
      state.rate*=t;
      if(Math.abs(state.rate)<.008)state.rate=0;
      return;
    }
    const [X,Z]=aeLocal(dx,dz);
    let dX=X-prevX,dZ=Z-prevZ;
    if(!wasHere||Math.hypot(dX,dZ)>1.49){
      dX=dZ=0;prevX=X;prevZ=Z;state.rate=0;
    }
    wasHere=true;
    const steps=Math.max(1,Math.ceil(Math.max(dt*60,Math.hypot(dX,dZ)/.073)));
    const step=Math.min(dt,.145)/steps;
    for(let i=1;i<=steps;i++){
      const x=prevX+dX*i/steps,z=prevZ+dZ*i/steps;
      const dist=Math.hypot(x,z),before=state.angle;
      state.rate*=Math.exp(-5.31*step);
      let next=before+state.rate*step;
      if(dist<spindle.r+.299&&dist>.14){
        const phi=Math.atan2(z,x);
        // Only the nearest arm can meet the waist. Near the end cap the
        // angular clearance decreases to zero, avoiding a release snap.
        const tip=Math.max(0,dist-spindle.r);
        const gap=Math.min(third*.473,Math.asin(limit(Math.sqrt(Math.max(0,.299**2-tip**2))/dist,0,.999)));
        const off=next+Math.round((phi-next)/third)*third-phi;
        if(Math.abs(off)<gap){
          const side=Math.abs(off)>.005?Math.sign(off):Math.sign(x*dZ-z*dX)||1;
          const pushed=side*gap-off;
          next+=pushed;
          state.rate=limit((next-before)/step,-8.6,8.6);
          if(Math.abs(pushed)>.0001)state.contacts++;
        }
      }
      state.angle=next;
      state.travel+=Math.abs(next-before);
      if(Math.abs(state.rate)<.008)state.rate=0;
    }
    prevX=X;prevZ=Z;
  }
  return {state,update};
}
